import calendar
import math
from odoo import api, fields, models, Command, _
from odoo.exceptions import UserError, AccessError, ValidationError

_TOKEN=object()

class SupplierPayment(models.Model):
    _name='somot.supplier.payment.batch'
    _description='HO supplier payment across branches'
    _inherit=['mail.thread','mail.activity.mixin']
    _order='id desc'
    name=fields.Char(default='New',readonly=True,copy=False)
    company_id=fields.Many2one('res.company',string='Head Office',required=True,default=lambda s:s._default_ho())
    partner_id=fields.Many2one('res.partner',string='Supplier',required=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    date_from=fields.Date(required=True,default=lambda s:fields.Date.context_today(s).replace(day=1))
    date_to=fields.Date(required=True,default=lambda s:fields.Date.context_today(s).replace(day=calendar.monthrange(fields.Date.context_today(s).year,fields.Date.context_today(s).month)[1]))
    date=fields.Date(string='Actual Payment Date',required=True,default=fields.Date.context_today)
    journal_id=fields.Many2one('account.journal',string='HO Bank',check_company=True)
    reference=fields.Char(string='Transfer Reference / Memo')
    line_ids=fields.One2many('somot.supplier.payment.line','batch_id',copy=False)
    total=fields.Monetary(compute='_compute_total',store=True)
    state=fields.Selection([('draft','Draft'),('recorded','Payment Recorded'),('reversed','Reversed')],default='draft',readonly=True,copy=False,tracking=True)
    ho_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    outstanding_account_id=fields.Many2one('account.account',readonly=True,copy=False)
    bank_reconciled=fields.Boolean(compute='_compute_bank_status',store=True)
    bank_status=fields.Char(compute='_compute_bank_status',store=True)
    reversal_reason=fields.Text()
    reversal_move_ids=fields.Many2many('account.move',readonly=True,copy=False)

    @api.model
    def _default_ho(self):
        return self.env['somot.treasury.route'].search([('treasury_company_id','in',self.env.companies.ids)],limit=1).treasury_company_id

    @api.model
    def action_open_batches(self):
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):raise AccessError(_('Accounting access is required.'))
        routes=self.env['somot.treasury.route'].with_context(allowed_company_ids=self.env.user.company_ids.ids).search([('treasury_company_id','in',self.env.user.company_ids.ids)])
        if not routes:raise UserError(_('Your user needs HO and operating-company access to open Supplier Payments.'))
        return {'type':'ir.actions.act_window','name':'Supplier Payments','res_model':self._name,'view_mode':'list,form','context':dict(self.env.context,allowed_company_ids=self.env.user.company_ids.ids)}

    @api.depends('line_ids.amount')
    def _compute_total(self):
        for batch in self:batch.total=sum(batch.line_ids.mapped('amount'))

    @api.depends('state','ho_move_id.line_ids.reconciled','outstanding_account_id')
    def _compute_bank_status(self):
        for batch in self:
            lines=batch.ho_move_id.line_ids.filtered(lambda l:l.account_id==batch.outstanding_account_id)
            done=batch.state=='recorded' and bool(lines) and all(lines.mapped('reconciled'))
            batch.bank_reconciled=done
            batch.bank_status='Reversed' if batch.state=='reversed' else 'Not recorded' if batch.state=='draft' else 'Bank reconciled' if done else 'Awaiting bank statement reconciliation'

    @api.model_create_multi
    def create(self,vals_list):
        for vals in vals_list:
            if set(vals)&{'state','ho_move_id','outstanding_account_id','reversal_move_ids'}:raise AccessError(_('Use Record Payment to create accounting entries.'))
        records=super().create(vals_list)
        for record in records:super(SupplierPayment,record).write({'name':'SUPPAY-%05d'%record.id})
        return records

    def write(self,vals):
        vals=dict(vals);token=vals.pop('_supplier_payment_token',None)
        if set(vals)&{'state','ho_move_id','outstanding_account_id','reversal_move_ids','name'} and token is not _TOKEN:raise AccessError(_('Payment state and journal links are controlled by the payment actions.'))
        if any(b.state!='draft' for b in self) and set(vals)-{'reversal_reason','message_follower_ids','message_ids'} and token is not _TOKEN:raise UserError(_('Recorded payments are locked. Reverse the payment to correct it.'))
        if set(vals)&{'company_id','partner_id'} and self.line_ids:raise UserError(_('Remove draft bill selections before changing HO or supplier.'))
        return super().write(vals)

    def unlink(self):
        if any(b.state!='draft' for b in self):raise UserError(_('Keep recorded payment history.'))
        return super().unlink()

    def _lock(self):
        self.ensure_one();self.check_access('write')
        self.env.cr.execute('SELECT id FROM somot_supplier_payment_batch WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()

    def _validate_header(self):
        self.ensure_one()
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):raise AccessError(_('Accounting access is required.'))
        if self.company_id.parent_id or (self.journal_id and (self.journal_id.company_id!=self.company_id or self.journal_id.type!='bank')):raise UserError(_('Choose a Head Office bank journal.'))
        if self.partner_id.commercial_partner_id.ref_company_ids.filtered('active'):raise UserError(_('Use Settle via HO for internal companies, not Supplier Payments.'))
        if self.date_from>self.date_to:raise UserError(_('The start date must not be after the end date.'))

    def action_load_bills(self):
        self._lock();self._validate_header()
        if self.state!='draft':raise UserError(_('Only draft payments can load bills.'))
        routes=self.env['somot.treasury.route'].search([('treasury_company_id','=',self.company_id.id)])
        bills=self.env['account.move'].search([('move_type','=','in_invoice'),('state','=','posted'),('payment_state','!=','blocked'),('commercial_partner_id','=',self.partner_id.commercial_partner_id.id),('company_id','child_of',routes.source_company_id.ids),('currency_id','=',self.currency_id.id),('amount_residual','>',0),('invoice_date','>=',self.date_from),('invoice_date','<=',self.date_to)],order='invoice_date,id')
        existing=set(self.line_ids.bill_id.ids)
        values=[]
        for bill in bills:
            reserved=sum(self.env['somot.treasury.payment'].search([('bill_id','=',bill.id),('state','=','draft')]).mapped('amount'))
            amount=self.currency_id.round(bill.amount_residual-reserved)
            if bill.id not in existing and amount>0:values.append({'batch_id':self.id,'bill_id':bill.id,'amount':amount})
        self.env['somot.supplier.payment.line'].create(values)
        return True

    def action_record_payment(self):
        self._lock();self._validate_header()
        if self.state!='draft':raise UserError(_('This payment has already been recorded.'))
        if not self.line_ids or self.currency_id.is_zero(self.total):raise UserError(_('Select unpaid bills and positive payment amounts.'))
        if self.date>fields.Date.context_today(self):raise UserError(_('Record an actual payment on today or a prior date. Future plans can remain Draft.'))
        if not self.journal_id:raise UserError(_('Select the HO bank used for the actual transfer.'))
        account=self.journal_id.outbound_payment_method_line_ids.payment_account_id[:1]
        if not account or not account.reconcile or self.company_id not in account.company_ids or account==self.journal_id.default_account_id or account.account_type not in ('asset_current','liability_current'):raise UserError(_('Configure a reconcilable Outstanding Payments account on this HO bank payment method.'))
        bills=self.line_ids.bill_id.sorted('id');bills.check_access('read')
        self.env.cr.execute('SELECT id FROM account_move WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(bills.ids)])
        bills.invalidate_recordset(['amount_residual','payment_state'])
        self.line_ids._validate_bills()
        lines=[];prepared=[]
        for line in self.line_ids:
            bill=line.bill_id
            route=self.env['somot.treasury.route']._for_payment(self.company_id,bill.company_id)
            payable=bill.line_ids.filtered(lambda l:l.account_id.account_type=='liability_payable' and not l.reconciled)
            if len(payable.account_id)!=1 or len(payable.partner_id)!=1:raise UserError(_('Review the bill payable account and partner.'))
            amount=self.currency_id.round(line.amount)
            lines.append(Command.create({'name':bill.name,'account_id':route.advanced_funds_account_id.id,'partner_id':bill.company_id.partner_id.id,'debit':amount}))
            prepared.append((line,route,payable,amount))
        lines.append(Command.create({'name':self.reference or self.name,'account_id':account.id,'partner_id':self.partner_id.commercial_partner_id.id,'credit':self.currency_id.round(self.total)}))
        ctx=dict(self.env.context,supplier_payment_token=_TOKEN,tracking_disable=True,mail_create_nosubscribe=True)
        ho=self.env['account.move'].with_company(self.company_id).with_context(ctx).create({'move_type':'entry','company_id':self.company_id.id,'journal_id':self.journal_id.id,'date':self.date,'ref':self.name+' / '+(self.reference or self.partner_id.name),'somot_supplier_payment_batch_id':self.id,'line_ids':lines})
        ho.action_post()
        for line,route,payable,amount in prepared:
            unit=line.bill_id.company_id
            move=self.env['account.move'].with_company(unit).with_context(ctx).create({'move_type':'entry','company_id':unit.id,'journal_id':route.source_journal_id.id,'date':self.date,'ref':self.name+' / '+line.bill_id.name,'somot_supplier_payment_line_id':line.id,'line_ids':[
                Command.create({'name':line.bill_id.name,'account_id':payable.account_id.id,'partner_id':payable.partner_id.id,'debit':amount}),
                Command.create({'name':'HO paid supplier on behalf','account_id':route.due_to_ho_account_id.id,'partner_id':self.company_id.partner_id.id,'credit':amount})]})
            move.action_post();(payable|move.line_ids.filtered(lambda l:l.account_id==payable.account_id)).reconcile()
        self.write({'state':'recorded','ho_move_id':ho.id,'outstanding_account_id':account.id,'_supplier_payment_token':_TOKEN})
        return True

    def action_reverse_payment(self):
        self._lock()
        if self.state!='recorded' or not (self.reversal_reason or '').strip():raise UserError(_('Enter a reversal reason on a recorded payment.'))
        if self.bank_reconciled:raise UserError(_('Reset the actual bank reconciliation before reversing this payment.'))
        moves=self.ho_move_id|self.line_ids.settlement_move_ids
        reversals=moves.with_context(supplier_payment_token=_TOKEN)._reverse_moves([{'date':fields.Date.context_today(self),'ref':'Reverse '+self.name+' / '+self.reversal_reason} for m in moves],cancel=True)
        self.write({'state':'reversed','reversal_move_ids':[Command.set(reversals.ids)],'_supplier_payment_token':_TOKEN})
        return True

    def action_open_bank_matching(self):
        self.ensure_one();self.check_access('read')
        return {'type':'ir.actions.act_window','name':'Match '+self.name+' on HO bank statement','res_model':'account.bank.statement.line','view_mode':'list,form','domain':[('journal_id','=',self.journal_id.id),('amount','<',0),('is_reconciled','=',False)],'context':dict(self.env.context,create=False)}

class SupplierPaymentLine(models.Model):
    _name='somot.supplier.payment.line'
    _description='Bill paid in an HO supplier payment'
    batch_id=fields.Many2one('somot.supplier.payment.batch',required=True,ondelete='cascade',index=True)
    company_id=fields.Many2one(related='batch_id.company_id',store=True,index=True)
    currency_id=fields.Many2one(related='batch_id.currency_id')
    bill_id=fields.Many2one('account.move',required=True,ondelete='restrict',index=True)
    branch_id=fields.Many2one(related='bill_id.company_id',string='Branch')
    bill_date=fields.Date(related='bill_id.invoice_date')
    bill_balance=fields.Monetary(related='bill_id.amount_residual')
    amount=fields.Monetary(required=True)
    settlement_move_ids=fields.One2many('account.move','somot_supplier_payment_line_id',readonly=True)
    _unique_bill=models.Constraint('unique(batch_id,bill_id)','This bill is already selected in the payment.')

    @api.model_create_multi
    def create(self,vals_list):
        for vals in vals_list:
            batch=self.env['somot.supplier.payment.batch'].browse(vals['batch_id']);batch._lock()
            if batch.state!='draft':raise UserError(_('Recorded payment selections are locked.'))
        records=super().create(vals_list);records._validate_bills();return records

    def write(self,vals):
        for batch in self.batch_id:
            batch._lock()
            if batch.state!='draft':raise UserError(_('Recorded payment selections are locked.'))
        if set(vals)&{'batch_id','bill_id'}:raise UserError(_('Remove and reselect the bill to change it.'))
        result=super().write(vals);self._validate_bills();return result

    def unlink(self):
        for batch in self.batch_id:
            batch._lock()
            if batch.state!='draft':raise UserError(_('Recorded payment selections are locked.'))
        return super().unlink()

    @api.onchange('bill_id')
    def _onchange_bill_amount(self):
        for line in self:line.amount=line.bill_id.amount_residual if line.bill_id else 0

    def _validate_bills(self):
        for line in self:
            batch=line.batch_id;bill=line.bill_id;bill.check_access('read')
            if bill.payment_state=='blocked':
                raise ValidationError(_('Payment is blocked for %s. Remove it or ask Accounting to review.',bill.display_name))
            if bill.state!='posted' or bill.move_type!='in_invoice' or bill.commercial_partner_id!=batch.partner_id.commercial_partner_id or bill.currency_id!=batch.currency_id:raise ValidationError(_('Select posted bills for this supplier in the same currency.'))
            if not bill.invoice_date or not batch.date_from<=bill.invoice_date<=batch.date_to:raise ValidationError(_('The selected bill date is outside this payment period.'))
            if not math.isfinite(line.amount) or line.amount<=0 or abs(line.amount-batch.currency_id.round(line.amount))>1e-9 or batch.currency_id.compare_amounts(line.amount,bill.amount_residual)>0:raise ValidationError(_('Payment amount must be positive and cannot exceed the remaining bill balance.'))
            reserved=sum(self.env['somot.treasury.payment'].search([('bill_id','=',bill.id),('state','=','draft')]).mapped('amount'))
            if batch.currency_id.compare_amounts(line.amount,bill.amount_residual-reserved)>0:raise ValidationError(_('This bill is already linked to a pending HO bank transaction. Complete/remove that link or select only the unallocated balance.'))
            self.env['somot.treasury.route']._for_payment(batch.company_id,bill.company_id)

class PaymentMove(models.Model):
    _inherit='account.move'
    somot_supplier_payment_batch_id=fields.Many2one('somot.supplier.payment.batch',readonly=True,copy=False,ondelete='restrict')
    somot_supplier_payment_line_id=fields.Many2one('somot.supplier.payment.line',readonly=True,copy=False,ondelete='restrict')
    somot_supplier_payment_line_ids=fields.One2many('somot.supplier.payment.line','bill_id',readonly=True)

    @api.model_create_multi
    def create(self,vals_list):
        if any(v.get('somot_supplier_payment_batch_id') or v.get('somot_supplier_payment_line_id') for v in vals_list) and self.env.context.get('supplier_payment_token') is not _TOKEN:raise AccessError(_('Supplier payment entry links are assigned by Record Payment.'))
        return super().create(vals_list)

    def write(self,vals):
        if set(vals)&{'somot_supplier_payment_batch_id','somot_supplier_payment_line_id'} and self.env.context.get('supplier_payment_token') is not _TOKEN:raise AccessError(_('Supplier payment entry links are protected.'))
        return super().write(vals)

    def button_draft(self):
        if self.filtered(lambda m:m.state=='posted' and (m.somot_supplier_payment_batch_id or m.somot_supplier_payment_line_id or m.somot_supplier_payment_line_ids.filtered(lambda l:l.batch_id.state=='recorded'))) and self.env.context.get('supplier_payment_token') is not _TOKEN:
            raise UserError(_('Use Reverse Payment on the supplier payment batch.'))
        return super().button_draft()

    def button_cancel(self):
        if self.filtered(lambda m:m.somot_supplier_payment_batch_id or m.somot_supplier_payment_line_id or m.somot_supplier_payment_line_ids.filtered(lambda l:l.batch_id.state=='recorded')) and self.env.context.get('supplier_payment_token') is not _TOKEN:
            raise UserError(_('Use Reverse Payment on the supplier payment batch.'))
        return super().button_cancel()

    def _reverse_moves(self,default_values_list=None,cancel=False):
        if self.filtered(lambda m:m.somot_supplier_payment_batch_id or m.somot_supplier_payment_line_id) and self.env.context.get('supplier_payment_token') is not _TOKEN:
            raise UserError(_('Use Reverse Payment on the supplier payment batch.'))
        return super()._reverse_moves(default_values_list=default_values_list,cancel=cancel)

    @api.depends('somot_supplier_payment_line_ids.batch_id.state','somot_supplier_payment_line_ids.batch_id.bank_reconciled')
    def _compute_payment_state(self):
        super()._compute_payment_state()
        for bill in self:
            if bill.move_type=='in_invoice' and bill.state=='posted' and bill.currency_id.is_zero(bill.amount_residual) and bill.payment_state=='paid':
                if bill.somot_supplier_payment_line_ids.filtered(lambda l:l.batch_id.state=='recorded' and not l.batch_id.bank_reconciled):bill.payment_state='in_payment'

class ExistingHOAllocation(models.Model):
    _inherit='somot.treasury.payment'

    @api.constrains('amount','bank_line_id','bill_id')
    def _check_allocation(self):
        super()._check_allocation()
        for allocation in self:
            pending=allocation.bill_id.somot_supplier_payment_line_ids.filtered(lambda l:l.batch_id.state=='recorded' and not l.batch_id.bank_reconciled)
            if pending:raise ValidationError(_('This bill has a recorded supplier payment awaiting bank reconciliation. Match the SUPPAY Outstanding Payments entry; do not pay the bill again through HO Pay on Behalf.'))

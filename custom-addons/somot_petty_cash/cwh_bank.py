import math
from collections import defaultdict
from odoo import api, fields, models, Command
from odoo.exceptions import AccessError, UserError, ValidationError
from .models import TOKEN, internal, treasury, lock

_PAY=object()

class Fund(models.Model):
    _inherit='somot.petty.fund'
    replenishment_method=fields.Selection([('cash_sales','Retain branch cash sales'),('ho_bank','HO bank transfer')],default='cash_sales',required=True)
    employee_payable_id=fields.Many2one('account.account',string='Employee Advances Payable',ondelete='restrict')
    cash_transit_id=fields.Many2one('account.account',string='Fund Replenishment in Transit',ondelete='restrict')
    bank_recipient_id=fields.Many2one('res.partner',string='Default Fund Recipient')
    bank_account_id=fields.Many2one('res.partner.bank',string='Recipient Bank Account')
    ho_journal_id=fields.Many2one('account.journal',string='Default HO Payment Bank')
    @api.constrains('employee_payable_id','cash_transit_id','bank_account_id','bank_recipient_id','replenishment_method')
    def _bank_accounts(self):
        for f in self.filtered(lambda f:f.replenishment_method=='ho_bank'):
            for a,kind in [(f.employee_payable_id,'liability_current'),(f.cash_transit_id,'asset_current')]:
                if a and (f.company_id.root_id not in a.company_ids or a.account_type!=kind or not a.reconcile):raise ValidationError('Use separate reconcilable CWH employee-payable and transit accounts.')
            if f.bank_account_id and f.bank_account_id.partner_id!=f.bank_recipient_id:raise ValidationError('Fund recipient must own the selected bank account.')
    def write(self,vals):
        if {'replenishment_method','employee_payable_id','cash_transit_id'}&vals.keys() and any(b.state!='draft' or b.expense_ids for f in self for b in f.batch_ids):raise UserError('Funding method and accounting accounts are locked after fund activity.')
        return super().write(vals)
    @api.depends('batch_ids.expense_ids.cwh_source','batch_ids.expense_ids.cwh_split_amount','batch_ids.expense_ids.total_amount','batch_ids.state','batch_ids.expense_ids.petty_move_id.state','batch_ids.expense_ids.petty_recovered','batch_ids.cwh_payout_ids.state')
    def _balances(self):return super()._balances()

class Expense(models.Model):
    _inherit='hr.expense'
    cwh_bank_mode=fields.Boolean(related='petty_batch_id.cwh_bank_mode')
    cwh_source=fields.Selection([('fund','CWH cash fund'),('employee','Employee advance'),('mixed','Fund + employee')],default='fund',required=True,string='Paid From')
    cwh_payer_id=fields.Many2one('res.partner',string='Employee / Paid By',ondelete='restrict')
    cwh_split_amount=fields.Monetary(string='Employee Paid Amount',currency_field='currency_id')
    cwh_employee_amount=fields.Monetary(compute='_cwh_parts',store=True)
    cwh_cash_amount=fields.Monetary(compute='_cwh_parts',store=True,string='Fund Paid Amount')
    @api.depends('total_amount','cwh_source','cwh_split_amount','cwh_bank_mode')
    def _cwh_parts(self):
        for e in self:
            personal=(e.total_amount if e.cwh_source=='employee' else e.cwh_split_amount if e.cwh_source=='mixed' else 0) if e.cwh_bank_mode else 0
            e.cwh_employee_amount=personal;e.cwh_cash_amount=e.total_amount-personal
    @api.model_create_multi
    def create(self,vals_list):
        if any(set(v)&{'cwh_employee_amount','cwh_cash_amount','cwh_bank_mode'} for v in vals_list):raise AccessError('Funding totals are calculated from the source split.')
        records=super().create(vals_list)
        for e in records.filtered(lambda e:e.cwh_bank_mode and e.cwh_source=='employee'):
            e.write({'cwh_split_amount':e.total_amount})
        return records

    @api.onchange('cwh_source','total_amount_currency')
    def _onchange_cwh_split(self):
        for e in self:
            if e.cwh_source=='employee':e.cwh_split_amount=e.total_amount_currency
            elif e.cwh_source=='fund':e.cwh_split_amount=0

    def _petty_cash_amount(self):
        self.ensure_one()
        return self.cwh_cash_amount if self.cwh_bank_mode else super()._petty_cash_amount()
    @api.constrains('cwh_source','cwh_payer_id','cwh_split_amount','total_amount','petty_batch_id')
    def _validate_cwh_parts(self):
        for e in self:
            if not e.cwh_bank_mode and (e.cwh_source!='fund' or e.cwh_split_amount or e.cwh_payer_id):raise ValidationError('Employee advances are enabled only for HO-bank funded cash funds.')
            if e.cwh_bank_mode:
                if not math.isfinite(e.cwh_split_amount) or abs(e.cwh_split_amount-e.currency_id.round(e.cwh_split_amount))>1e-8 or e.cwh_split_amount<0 or e.cwh_employee_amount<0 or e.cwh_employee_amount>e.total_amount+.005:raise ValidationError('Employee paid amount must be between zero and the expense total.')
                if e.cwh_source in ('employee','mixed') and (not e.cwh_payer_id or e.cwh_employee_amount<=0):raise ValidationError('Select who advanced the money and a positive employee-paid amount.')
    def write(self,vals):
        if {'cwh_employee_amount','cwh_cash_amount','cwh_bank_mode'}&vals.keys():raise AccessError('Funding totals are calculated from the source split.')
        if {'cwh_source','cwh_payer_id','cwh_split_amount'}&vals.keys() and self.filtered(lambda e:e.petty_batch_id and e.petty_batch_id.state not in ('draft','returned')):raise UserError('Submitted funding sources are locked. Return the batch for correction.')
        result=super().write(vals)
        for e in self.filtered(lambda e:e.cwh_bank_mode and e.cwh_source=='employee' and e.cwh_split_amount!=e.total_amount):e.write({'cwh_split_amount':e.total_amount})
        return result

class Batch(models.Model):
    _inherit='somot.petty.batch'
    cwh_bank_mode=fields.Boolean(compute='_bank_mode')
    cwh_employee_due=fields.Monetary(compute='_amount')
    cwh_payout_ids=fields.One2many('somot.petty.payout','batch_id',copy=False)
    cwh_stage=fields.Selection([('draft','Draft'),('submitted','Submitted'),('approved','Ready to Transfer'),('paid','Awaiting Fund Receipt'),('partial','Partly Transferred'),('done','Completed'),('closed','No Payment')],compute='_bank_mode')
    cwh_has_pending=fields.Boolean(compute='_bank_mode')
    cwh_can_receive=fields.Boolean(compute='_bank_mode')
    cwh_opening_recorded=fields.Boolean(compute='_bank_mode')
    @api.depends('fund_id.replenishment_method','fund_id.opening_move_id','state','cwh_payout_ids.state')
    def _bank_mode(self):
        for b in self:
            b.cwh_bank_mode=b.fund_id.replenishment_method=='ho_bank'
            b.cwh_has_pending=any(p.state=='draft' for p in b.cwh_payout_ids)
            b.cwh_can_receive=any(p.purpose=='fund' and p.state=='paid' for p in b.cwh_payout_ids)
            b.cwh_opening_recorded=bool(b.fund_id.opening_move_id)
            b.cwh_stage='done' if b.state=='retained' else 'closed' if b.state in ('closed','reversed','merged') else 'paid' if b.state=='approved' and b.cwh_payout_ids and all(p.state!='draft' for p in b.cwh_payout_ids) else 'partial' if b.state=='approved' and any(p.state!='draft' for p in b.cwh_payout_ids) else 'draft' if b.state=='returned' else b.state
    @api.depends('expense_ids.total_amount','expense_ids.petty_decision','expense_ids.cwh_employee_amount','expense_ids.cwh_cash_amount','opening_amount','kind','fund_id.replenishment_method')
    def _amount(self):
        super()._amount()
        for b in self:
            b.cwh_employee_due=0
            if b.cwh_bank_mode:
                accepted=b.expense_ids.filtered(lambda e:e.petty_decision=='accept')
                b.amount=sum(e.cwh_cash_amount for e in accepted)
                b.cwh_employee_due=sum(e.cwh_employee_amount for e in accepted)
    @api.depends('fund_id','fund_id.book_balance','fund_id.pending','state','expense_ids.total_amount','expense_ids.cwh_cash_amount','expense_ids.petty_move_id','expense_ids.petty_recovered')
    def _cash_on_hand(self):return super()._cash_on_hand()
    @api.depends('fund_id','state','spent_total','amount','fund_id.batch_ids.cwh_payout_ids.state','fund_id.batch_ids.cwh_payout_ids.amount')
    def _sheet_pipeline(self):
        super()._sheet_pipeline()
        for b in self.filtered('cwh_bank_mode'):
            pending=self.search([('fund_id','=',b.fund_id.id),('state','=','approved')]).cwh_payout_ids
            b.sheet_waiting_replenishment=sum(p.amount for p in pending if p.state=='draft' or (p.purpose=='fund' and p.state=='paid'))

    def _lock_source(self):
        if self.cwh_bank_mode:return False
        return super()._lock_source()
    def _expense_move_lines(self,e,analytic):
        if not self.cwh_bank_mode:return super()._expense_move_lines(e,analytic)
        lines=[Command.create({'name':e.name,'product_id':e.product_id.id,'account_id':e.account_id.id,'debit':e.total_amount,'analytic_distribution':analytic})]
        if e.cwh_cash_amount:lines.append(Command.create({'name':self.name,'account_id':self.fund_id.account_id.id,'credit':e.cwh_cash_amount}))
        if e.cwh_employee_amount:lines.append(Command.create({'name':e.name,'account_id':self.fund_id.employee_payable_id.id,'partner_id':e.cwh_payer_id.id,'credit':e.cwh_employee_amount}))
        return lines
    def action_submit(self):
        for b in self.filtered('cwh_bank_mode'):
            if b.kind!='expenses':raise UserError('For CWH, record the existing opening fund in Fund settings; bank replenishment uses expense batches.')
            b.expense_ids._validate_cwh_parts()
            if any(e.date>fields.Date.context_today(b) for e in b.expense_ids):raise UserError('Use actual expense dates, not future dates, for CWH cash spending.')
        return super().action_submit()
    def action_approve(self):
        for b in self.filtered('cwh_bank_mode'):
            if not b.fund_id.employee_payable_id or not b.fund_id.cash_transit_id:raise UserError('Configure CWH employee-payable and fund-transit accounts.')
            b.fund_id._bank_accounts()
        result=super().action_approve()
        for b in self.filtered('cwh_bank_mode'):
            if b.amount or b.cwh_employee_due:
                internal(b).write({'state':'approved'})
                lines=[];fund=b.fund_id
                if b.amount:lines.append({'batch_id':b.id,'purpose':'fund','amount':b.amount,'partner_id':fund.bank_recipient_id.id,'bank_id':fund.bank_account_id.id,'journal_id':fund.ho_journal_id.id})
                personal=b._employee_allocations()
                for pid,amount in personal.items():
                    if amount:lines.append({'batch_id':b.id,'purpose':'employee','partner_id':pid,'amount':amount,'journal_id':fund.ho_journal_id.id})
                self.env['somot.petty.payout'].create(lines)
                b.message_post(body='CWH settlement posted once. Prepare recipients/bank accounts below. Matching recipient accounts are grouped into one HO transfer; fund cash increases only after confirmed receipt.')
        return result
    def write(self,vals):
        if 'fund_id' in vals and self.filtered('expense_ids'):
            target=self.env['somot.petty.fund'].browse(vals['fund_id'])
            if any(b.fund_id!=target and (b.cwh_bank_mode or target.replenishment_method=='ho_bank') for b in self):raise UserError('Remove draft expense lines before changing between CWH and another fund.')
        if 'cwh_payout_ids' in vals and self.env.context.get('petty_internal') is not TOKEN:
            treasury(self)
            if set(vals)!={'cwh_payout_ids'}:raise UserError('Save payment allocations separately from other batch changes.')
            if self.filtered(lambda b:not b.cwh_bank_mode or b.state!='approved'):raise UserError('Edit transfers only on approved CWH batches.')
            return super(Batch,internal(self)).write(vals)
        return super().write(vals)
    def action_retain(self):
        if self.filtered('cwh_bank_mode'):raise UserError('CWH replenishment uses HO bank transfers and Confirm Fund Received, not cash-sales retention.')
        return super().action_retain()
    def action_cancel_reservation(self):
        if self.filtered('cwh_bank_mode'):raise UserError('Use a reviewed correction for a CWH bank-funded settlement.')
        return super().action_cancel_reservation()
    def action_reverse_retention(self):
        if self.filtered('cwh_bank_mode'):raise UserError('Bank-funded settlement corrections require a reviewed accounting reversal.')
        return super().action_reverse_retention()
    def action_record_cwh_transfers(self):
        self.ensure_one();treasury(self);lock(self,'somot_petty_batch')
        self.cwh_payout_ids.filtered(lambda p:p.state=='draft')._record_groups()
        return True
    def action_receive_cwh_fund(self):
        self.ensure_one()
        for line in self.cwh_payout_ids.filtered(lambda p:p.purpose=='fund' and p.state=='paid'):line.action_confirm_received()
        return True
    def _employee_allocations(self):
        personal=defaultdict(float)
        for e in self.expense_ids.filtered(lambda e:e.petty_decision=='accept'):
            if e.cwh_employee_amount:personal[e.cwh_payer_id.id]+=e.cwh_employee_amount
        return personal
    def _employee_credit_lines(self,partner):
        return self.expense_ids.petty_move_id.line_ids.filtered(lambda x:x.account_id==self.fund_id.employee_payable_id and x.partner_id==partner and not x.reconciled)
    def _validate_payout_budget(self):
        self.ensure_one()
        if not self.cwh_bank_mode or self.state!='approved':raise UserError('Transfer an approved CWH batch only.')
        expected=defaultdict(float);actual=defaultdict(float)
        expected[('fund',0)]=self.amount
        for pid,amount in self._employee_allocations().items():expected[('employee',pid)]+=amount
        for p in self.cwh_payout_ids:actual[(p.purpose,p.partner_id.id if p.purpose=='employee' else 0)]+=p.amount
        if any(not self.currency_id.is_zero(actual[k]-expected[k]) for k in set(expected)|set(actual)):raise UserError('Transfer allocations must exactly match approved fund replenishment and employee reimbursements. Split rows if needed; do not add another expense.')
    def _complete_cwh(self):
        self.ensure_one()
        if self.cwh_payout_ids and all(p.state=='received' if p.purpose=='fund' else p.state=='paid' for p in self.cwh_payout_ids):internal(self).write({'state':'retained'})

class Payout(models.Model):
    _name='somot.petty.payout'
    _description='Petty cash transfer allocation'
    batch_id=fields.Many2one('somot.petty.batch',required=True,ondelete='restrict')
    company_id=fields.Many2one(related='batch_id.company_id',store=True,index=True)
    currency_id=fields.Many2one(related='batch_id.currency_id')
    purpose=fields.Selection([('fund','Replenish Fund'),('employee','Reimburse Employee')],required=True)
    partner_id=fields.Many2one('res.partner',string='Recipient')
    bank_id=fields.Many2one('res.partner.bank',string='Recipient Account')
    journal_id=fields.Many2one('account.journal',string='HO Bank')
    amount=fields.Monetary(required=True)
    date=fields.Date(default=fields.Date.context_today,string='Actual Transfer Date')
    reference=fields.Char(string='Transfer Reference')
    received_date=fields.Date(string='Fund Received On')
    state=fields.Selection([('draft','Planned'),('paid','Transferred'),('received','Fund Received')],default='draft',readonly=True,copy=False)
    ho_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    source_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    receipt_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    correction_move_ids=fields.Many2many('account.move',readonly=True,copy=False,string='Correction History')
    bank_reconciled=fields.Boolean(compute='_bank_status')
    transfer_name=fields.Char(related='ho_move_id.name',string='Linked Transfer')
    @api.depends('ho_move_id.line_ids.reconciled','state')
    def _bank_status(self):
        for p in self:
            lines=p.ho_move_id.line_ids.filtered(lambda l:l.credit>0)
            p.bank_reconciled=bool(lines) and all(lines.mapped('reconciled'))
    @api.model_create_multi
    def create(self,vals_list):
        treasury(self)
        for vals in vals_list:
            if set(vals)&{'company_id','currency_id','state','ho_move_id','source_move_id','receipt_move_id','correction_move_ids'}:raise AccessError('Transfer audit fields are controlled by workflow actions.')
            b=self.env['somot.petty.batch'].browse(vals['batch_id']);b.check_access('write');lock(b,'somot_petty_batch')
            if not b.cwh_bank_mode or b.state!='approved':raise UserError('Prepare transfers on an approved CWH batch.')
        records=super().create(vals_list)
        records.batch_id._sync_petty_tasks()
        return records
    def write(self,vals):
        if self.env.context.get('cwh_payment_token') is not _PAY:
            treasury(self)
            if set(vals)&{'batch_id','company_id','state','ho_move_id','source_move_id','receipt_move_id','correction_move_ids'}:raise AccessError('Transfer linkage and audit fields are immutable.')
            if self.filtered(lambda p:p.state=='received'):raise UserError('Confirmed receipt audit is locked.')
            if self.filtered(lambda p:p.state!='draft') and set(vals)-{'received_date'}:raise UserError('Recorded transfers are locked.')
            for b in self.batch_id:lock(b,'somot_petty_batch')
        result=super().write(vals)
        if 'state' in vals:self.batch_id._sync_petty_tasks()
        return result
    def unlink(self):
        treasury(self)
        if self.filtered(lambda p:p.state!='draft'):raise UserError('Recorded transfers cannot be deleted.')
        for b in self.batch_id:lock(b,'somot_petty_batch')
        return super().unlink()
    @api.constrains('amount','bank_id','partner_id')
    def _validate(self):
        for p in self:
            if not math.isfinite(p.amount) or p.amount<=0 or abs(p.amount-p.currency_id.round(p.amount))>1e-8:raise ValidationError('Use a positive currency-rounded transfer amount.')
            if p.bank_id and p.bank_id.partner_id!=p.partner_id:raise ValidationError('The recipient must own the chosen bank account.')
            if p.bank_id.currency_id and p.bank_id.currency_id!=p.currency_id:raise ValidationError('This flow currently supports PHP recipient accounts only.')
    def _record_groups(self):
        treasury(self)
        if len(self.batch_id)!=1:raise UserError('Record one expense batch at a time.')
        b=self.batch_id;b.check_access('write');lock(b,'somot_petty_batch');b._validate_payout_budget()
        if self.filtered(lambda p:p.state!='draft'):raise UserError('A selected transfer was already recorded.')
        groups=defaultdict(lambda:self.env['somot.petty.payout'])
        for p in self:
            p._validate()
            if not p.partner_id or not p.bank_id or not p.journal_id or not p.reference or not p.date or p.date>fields.Date.context_today(p):raise UserError('Choose recipient/account/HO bank and enter the actual date and transfer reference. This records a completed external transfer; Odoo does not send money.')
            if any(p.date<e.date for e in b.expense_ids.filtered(lambda e:e.petty_decision=='accept')):raise UserError('The actual transfer date must not precede the approved expenses.')
            groups[(p.partner_id.id,p.bank_id.id,p.journal_id.id,p.date,p.reference) ]|=p
        for lines in groups.values():
            p=lines[:1];journal=p.journal_id;ho=journal.company_id
            if journal.type!='bank' or ho not in self.env.companies:raise UserError('Select the HO bank company together with CWH in the company switcher.')
            route=self.env['somot.treasury.route']._for_payment(ho,b.company_id)
            account=journal.outbound_payment_method_line_ids.payment_account_id[:1]
            if not account or not account.reconcile or account.account_type not in ('asset_current','liability_current') or ho not in account.company_ids or account==journal.default_account_id:raise UserError('Configure the HO bank Outstanding Payments account.')
            total=b.currency_id.round(sum(lines.mapped('amount')))
            if b.currency_id!=ho.currency_id or (journal.currency_id and journal.currency_id!=b.currency_id):raise UserError('Use PHP operating and bank currencies.')
            ctx=dict(self.env.context,petty_internal=TOKEN)
            hm=self.env['account.move'].with_context(ctx).with_company(ho).create({'company_id':ho.id,'journal_id':journal.id,'date':p.date,'ref':b.name+' / '+p.reference,'petty_batch_id':b.id,'line_ids':[Command.create({'name':b.name,'account_id':route.advanced_funds_account_id.id,'partner_id':b.company_id.partner_id.id,'debit':total}),Command.create({'name':p.reference,'account_id':account.id,'partner_id':p.partner_id.id,'credit':total})]})
            hm.action_post()
            entries=[]
            for line in lines:
                debit=b.fund_id.cash_transit_id if line.purpose=='fund' else b.fund_id.employee_payable_id
                entries.append(Command.create({'name':b.name+' / '+line.purpose,'account_id':debit.id,'partner_id':line.partner_id.id,'debit':line.amount}))
            entries.append(Command.create({'name':'Paid by HO','account_id':route.due_to_ho_account_id.id,'partner_id':ho.partner_id.id,'credit':total}))
            sm=self.env['account.move'].with_context(ctx).with_company(b.company_id).create({'company_id':b.company_id.id,'journal_id':b.fund_id.journal_id.id,'date':p.date,'ref':b.name+' / '+p.reference,'petty_batch_id':b.id,'line_ids':entries});sm.action_post()
            for line in lines.filtered(lambda x:x.purpose=='employee'):
                credits=b._employee_credit_lines(line.partner_id)
                debits=sm.line_ids.filtered(lambda x:x.account_id==b.fund_id.employee_payable_id and x.partner_id==line.partner_id and not x.reconciled)
                if credits and debits:(credits|debits).reconcile()
            lines.with_context(cwh_payment_token=_PAY).write({'state':'paid','ho_move_id':hm.id,'source_move_id':sm.id})
            b.message_post(body='HO transfer recorded: %s / %s. Allocations remain linked individually; fund cash awaits confirmation of receipt.' % (hm.name,p.reference))
        b._complete_cwh()
        return True
    def action_record_payment(self):
        self.ensure_one()
        same=self.batch_id.cwh_payout_ids.filtered(lambda p:p.state=='draft' and p.partner_id==self.partner_id and p.bank_id==self.bank_id and p.journal_id==self.journal_id and p.date==self.date and p.reference==self.reference)
        return same._record_groups()
    def action_confirm_received(self):
        self.ensure_one();b=self.batch_id;b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
        if not self.env.su and not self.env.user.has_group('somot_petty_cash.group_treasurer') and b.employee_id.user_id!=self.env.user:raise AccessError('The fund custodian or treasurer must confirm actual receipt into the fund.')
        if self.purpose!='fund' or self.state!='paid' or self.receipt_move_id:raise UserError('Confirm a transferred fund allocation once only.')
        day=self.received_date or fields.Date.context_today(self)
        if day<self.date or day>fields.Date.context_today(self):raise UserError('Fund receipt must be on or after payment and not in the future.')
        if b.fund_id.book_balance+self.amount>b.fund_id.limit+.005:raise UserError('Receipt would exceed the fund limit.')
        move=self.env['account.move'].sudo().with_company(b.company_id).with_context(petty_internal=TOKEN).create({'company_id':b.company_id.id,'journal_id':b.fund_id.journal_id.id,'date':day,'ref':'Fund received / '+b.name,'petty_batch_id':b.id,'line_ids':[Command.create({'name':b.name,'account_id':b.fund_id.account_id.id,'debit':self.amount}),Command.create({'name':b.name,'account_id':b.fund_id.cash_transit_id.id,'partner_id':self.partner_id.id,'credit':self.amount})]});move.action_post()
        incoming=self.sudo().source_move_id.line_ids.filtered(lambda x:x.account_id==b.fund_id.cash_transit_id and x.partner_id==self.partner_id and not x.reconciled)
        outgoing=move.line_ids.filtered(lambda x:x.account_id==b.fund_id.cash_transit_id and not x.reconciled)
        if incoming and outgoing:(incoming.sudo()|outgoing).reconcile()
        self.sudo().with_context(cwh_payment_token=_PAY).write({'received_date':day,'state':'received','receipt_move_id':move.id})
        b.sudo()._complete_cwh()
        b.message_post(body='Actual fund receipt confirmed. Cash increased; no additional expense was created.')
        return True
    def action_reverse_transfer(self):
        self.ensure_one();treasury(self)
        b=self.batch_id;b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
        if self.state=='draft' or not self.ho_move_id or not (b.correction_note or '').strip():raise UserError('Enter the transfer correction reason before reversing a recorded transfer.')
        group=b.cwh_payout_ids.filtered(lambda p:p.ho_move_id==self.ho_move_id)
        credit=self.ho_move_id.line_ids.filtered(lambda l:l.credit>0)
        if any(l.matched_debit_ids or l.matched_credit_ids for l in credit):raise UserError('Reset the bank reconciliation before reversing this transfer group.')
        received=sum(p.amount for p in group if p.purpose=='fund' and p.state=='received')
        if b.fund_id.available+.005<received:raise UserError('Received fund cash has been spent or is reserved in another batch. Recover/review it before reversing.')
        moves=group.receipt_move_id|group.source_move_id|group.ho_move_id
        if any(m.state!='posted' for m in moves):raise UserError('Review the transfer accounting states before correction.')
        reversals=internal(moves)._reverse_moves([{'date':fields.Date.context_today(self),'ref':'CWH transfer correction / '+b.name+' / '+b.correction_note,'petty_batch_id':b.id} for m in moves],cancel=True)
        group.with_context(cwh_payment_token=_PAY).write({'state':'draft','ho_move_id':False,'source_move_id':False,'receipt_move_id':False,'received_date':False,'correction_move_ids':[Command.link(m.id) for m in moves|reversals]})
        internal(b).write({'state':'approved','retained_by':False})
        b.fund_id._check_cash_history()
        b.message_post(body='Transfer group accounting reversed for review: '+b.correction_note+'. Expense recognition is unchanged. This action does not send or recall bank money; historical entries remain linked.')
        return True

    def action_open_transfer(self):
        self.ensure_one();self.check_access('read')
        return {'type':'ir.actions.act_window','res_model':'account.move','res_id':self.ho_move_id.id,'view_mode':'form','target':'current'}

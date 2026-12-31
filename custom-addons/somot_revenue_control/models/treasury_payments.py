from odoo import api, fields, models, Command
from odoo.exceptions import UserError, ValidationError


class PaymentRoute(models.Model):
    _inherit='somot.treasury.route'
    advanced_funds_account_id=fields.Many2one('account.account',string='HO: due from operating units',ondelete='restrict')
    due_to_ho_account_id=fields.Many2one('account.account',string='Operating unit: due to HO',ondelete='restrict')

    @api.constrains('treasury_company_id','source_company_id','advanced_funds_account_id','due_to_ho_account_id')
    def _check_payment_accounts(self):
        for route in self:
            for company,account,kind in [(route.treasury_company_id,route.advanced_funds_account_id,'asset_receivable'),(route.source_company_id,route.due_to_ho_account_id,'liability_payable')]:
                if account and (company not in account.company_ids or account.account_type!=kind or not account.reconcile):
                    raise ValidationError('Use a reconcilable receivable at HO and a reconcilable payable at the operating company for payments on behalf.')

    @api.model
    def _for_payment(self,bank_company,source_company):
        route=self._for_collection(bank_company,source_company)
        if not route or not route.advanced_funds_account_id or not route.due_to_ho_account_id:
            raise UserError('Configure both payment-on-behalf accounts in the HO Treasury Route.')
        route._check_payment_accounts()
        return route


class PaymentAllocation(models.Model):
    _name='somot.treasury.payment'
    _description='HO payment on behalf vendor bill allocation'
    _inherit=['mail.thread']
    _order='id desc'
    active=fields.Boolean(default=True)
    bank_line_id=fields.Many2one('account.bank.statement.line',required=True,ondelete='restrict',index=True)
    company_id=fields.Many2one(related='bank_line_id.company_id',store=True)
    bill_id=fields.Many2one('account.move',required=True,ondelete='restrict',index=True)
    operating_company_id=fields.Many2one(related='bill_id.company_id',store=True)
    vendor_id=fields.Many2one(related='bill_id.partner_id')
    currency_id=fields.Many2one(related='bank_line_id.currency_id')
    amount=fields.Monetary(required=True,tracking=True)
    state=fields.Selection([('draft','Linked / Not Paid'),('posted','Paid by HO')],default='draft',readonly=True,tracking=True)
    source_move_ids=fields.One2many('account.move','somot_ho_payment_id',readonly=True)
    _unique_bill_bank=models.Constraint('unique(bank_line_id,bill_id)','This bill is already allocated to this bank transaction.')

    @api.constrains('amount','bank_line_id','bill_id')
    def _check_allocation(self):
        for line in self:
            if line.amount<=0 or line.bank_line_id.amount>=0:
                raise ValidationError('Select an outgoing bank transaction and a positive amount.')
            if line.bill_id.payment_state=='blocked':raise UserError('This vendor bill is blocked for payment.')
            if line.bill_id.move_type!='in_invoice' or line.bill_id.state!='posted':
                raise ValidationError('Select a posted vendor bill.')
            if line.bill_id.currency_id!=line.currency_id or line.currency_id!=line.company_id.currency_id:
                raise ValidationError('Payments on behalf currently support matching company currencies only.')
            if line.bill_id.company_id.root_id==line.company_id.root_id:
                raise ValidationError('Use native reconciliation for HO own bills.')
            if line.bill_id.partner_id.commercial_partner_id.ref_company_ids.filtered('active'):
                raise ValidationError('Internal-company bills must use an internal settlement, not an external supplier payment.')

    @api.model_create_multi
    def create(self,vals_list):
        # Serialize before inserting FK references, using the same order as reconciliation.
        banks=self.env['account.bank.statement.line'].browse(sorted({v.get('bank_line_id') for v in vals_list if v.get('bank_line_id')}))
        banks.check_access('write')
        if banks:self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(banks.ids)])
        banks.invalidate_recordset(['is_reconciled'])
        bills=self.env['account.move'].browse(sorted({v.get('bill_id') for v in vals_list if v.get('bill_id')}))
        bills.check_access('read')
        if bills:self.env.cr.execute('SELECT id FROM account_move WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(bills.ids)])
        # All entry points, including generic import/RPC, must obey the same controls.
        for vals in vals_list:
            bank=self.env['account.bank.statement.line'].browse(vals.get('bank_line_id')).exists()
            bill=self.env['account.move'].browse(vals.get('bill_id')).exists()
            bank.check_access('write');bill.check_access('read')
            if not bank or not bill or bank.is_reconciled:raise UserError('Select an unreconciled HO bank payment and a vendor bill.')
            bank._somot_collection_route(bill.company_id)
            vals['state']='draft'
        records=super().create(vals_list)
        records._validate_available_amounts()
        return records

    def _validate_available_amounts(self):
        banks=self.bank_line_id.sorted('id');bills=self.bill_id.sorted('id')
        if banks:self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(banks.ids)])
        if bills:self.env.cr.execute('SELECT id FROM account_move WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(bills.ids)])
        bills.invalidate_recordset(['amount_residual'])
        for bank in banks:
            if bank.currency_id.compare_amounts(sum(bank.somot_ho_payment_ids.mapped('amount')),-bank.amount)>0:
                raise UserError('Allocated vendor bills exceed the actual bank payment.')
        for bill in bills:
            pending=self.search([('bill_id','=',bill.id),('state','=','draft')])
            if bill.currency_id.compare_amounts(sum(pending.mapped('amount')),bill.amount_residual)>0:
                raise UserError('The bill balance is already paid or reserved by other pending HO payments.')

    def write(self,vals):
        banks=self.bank_line_id.sorted('id');banks.check_access('write')
        if banks:self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(banks.ids)])
        banks.invalidate_recordset(['is_reconciled'])
        self.invalidate_recordset(['state'])
        if set(vals)&{'bank_line_id','bill_id','company_id','operating_company_id'}:
            raise UserError('Remove the draft allocation and select the correct bank/bill instead of changing its identity.')
        if any(line.bank_line_id.is_reconciled or line.state=='posted' for line in self) and set(vals)-{'message_follower_ids','message_ids'}:
            raise UserError('Reset the bank reconciliation before changing a payment allocation.')
        if 'state' in vals:raise UserError('Payment state is managed by bank reconciliation.')
        result=super().write(vals)
        if set(vals)&{'amount','active'}:self.filtered('active')._validate_available_amounts()
        return result

    def _set_state(self,state):
        # Private, server-only state transition for paired accounting.
        return super(PaymentAllocation,self).write({'state':state})

    def unlink(self):
        banks=self.bank_line_id.sorted('id');banks.check_access('write')
        if banks:self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(banks.ids)])
        self.invalidate_recordset(['state','source_move_ids'])
        if any(line.state=='posted' or line.source_move_ids for line in self):
            raise UserError('Keep payment history. Reset the bank reconciliation and remove the draft link instead.')
        return super().unlink()

    def action_remove(self):
        self.write({'active':False})
        return {'type':'ir.actions.client','tag':'reload'}


class PaymentMove(models.Model):
    _inherit='account.move'
    somot_ho_payment_id=fields.Many2one('somot.treasury.payment',readonly=True,copy=False,ondelete='restrict',index=True)
    somot_ho_payment_reversed=fields.Boolean(readonly=True,copy=False)


class PaymentBankLine(models.Model):
    _inherit='account.bank.statement.line'
    somot_ho_payment_ids=fields.One2many('somot.treasury.payment','bank_line_id',string='Bills paid on behalf')
    somot_ho_payment_move_ids=fields.One2many('account.move','somot_ho_payment_bank_id',readonly=True)
    somot_ho_payment_allocated=fields.Monetary(compute='_compute_payment_totals',currency_field='currency_id')
    somot_ho_payment_remaining=fields.Monetary(compute='_compute_payment_totals',currency_field='currency_id')
    somot_ho_payment_ready=fields.Boolean(compute='_compute_payment_totals')

    @api.depends('amount','somot_ho_payment_ids.amount','somot_ho_payment_ids.active')
    def _compute_payment_totals(self):
        for bank in self:
            total=sum(bank.somot_ho_payment_ids.mapped('amount'))
            bank.somot_ho_payment_allocated=total
            bank.somot_ho_payment_remaining=bank.currency_id.round(-bank.amount-total)
            bank.somot_ho_payment_ready=bool(bank.somot_ho_payment_ids) and bank.amount<0 and bank.currency_id.is_zero(bank.somot_ho_payment_remaining)

    def action_somot_add_vendor_bill(self):
        self.ensure_one();self.check_access('write')
        if self.is_reconciled or self.amount>=0:raise UserError('Select an unreconciled outgoing HO bank payment.')
        return {'type':'ir.actions.act_window','name':'HO Payment on Behalf','res_model':'somot.treasury.pay.wizard','view_mode':'form','target':'new','context':{'default_bank_line_id':self.id}}

    def action_somot_reconcile_payment(self):
        self.ensure_one();self.reconcile_bank_line()
        return {'type':'ir.actions.client','tag':'reload'}

    def action_somot_payment_entries(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','name':'HO Payment Entries','res_model':'account.move','view_mode':'list,form','domain':[('somot_ho_payment_bank_id','=',self.id)],'context':{'create':False}}

    def _prepare_somot_ho_payment(self):
        self.ensure_one()
        allocations=self.somot_ho_payment_ids
        if not self.somot_ho_payment_ready:raise UserError('Allocate the complete outgoing bank payment to vendor bills before reconciling.')
        if allocations.bill_id:
            self.env.cr.execute('SELECT id FROM account_move WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(allocations.bill_id.ids)])
            allocations.bill_id.invalidate_recordset(['payment_state','amount_residual'])
        allocations._check_allocation();allocations._validate_available_amounts()
        payable=allocations.bill_id.line_ids.filtered(lambda l:l.account_id.account_type=='liability_payable')
        if payable:
            self.env.cr.execute('SELECT id FROM account_move_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(payable.ids)])
            payable.invalidate_recordset(['amount_residual','reconciled'])
            allocations.bill_id.invalidate_recordset(['amount_residual'])
        if any(line.state!='draft' for line in allocations):raise UserError('Review the existing posted HO payment before continuing.')
        if any(x.get('kind') not in ('liquidity','suspense') for x in self.reconcile_data_info.get('data',[])):
            raise UserError('Reset existing manual reconciliation lines before using HO Payment on Behalf.')
        data=[x for x in self._default_reconcile_data()['data'] if x.get('kind')=='liquidity']
        groups={}
        for line in allocations:
            route=self.env['somot.treasury.route']._for_payment(self.company_id,line.operating_company_id)
            if self.currency_id.compare_amounts(line.amount,line.bill_id.amount_residual)>0:raise UserError('A selected bill has changed or has already been paid.')
            key=(route.advanced_funds_account_id.id,line.operating_company_id.partner_id.id)
            item=groups.setdefault(key,{'account':route.advanced_funds_account_id,'partner':line.operating_company_id.partner_id,'amount':0,'names':[]})
            item['amount']+=line.amount;item['names'].append(line.bill_id.name)
        for index,item in enumerate(groups.values(),start=2):
            amount=self.currency_id.round(item['amount'])
            data.append({'reference':'reconcile_auxiliary;%s'%index,'id':False,'kind':'other','account_id':[item['account'].id,item['account'].display_name],
                'partner_id':[item['partner'].id,item['partner'].display_name],'name':'HO paid on behalf / '+', '.join(item['names']),'date':self.date,
                'amount':amount,'debit':amount,'credit':0,'currency_amount':amount,'currency_id':self.currency_id.id,'line_currency_id':self.currency_id.id,
                'analytic_distribution':False,'counterpart_line_ids':[]})
        self.reconcile_data_info=self._recompute_suspense_line(data,len(data)+1,False)
        self.can_reconcile=self.reconcile_data_info.get('can_reconcile',False)
        if not self.can_reconcile:raise UserError('HO payment entries do not balance the actual bank transaction.')

    def _post_somot_ho_payment(self):
        self.ensure_one()
        for allocation in self.somot_ho_payment_ids.sorted('id'):
            bill=allocation.bill_id
            route=self.env['somot.treasury.route']._for_payment(self.company_id,bill.company_id)
            payable=bill.line_ids.filtered(lambda l:l.account_id.account_type=='liability_payable' and not l.reconciled)
            if len(payable.account_id)!=1:raise UserError('Review the vendor bill payable lines before settling it through HO.')
            amount=self.currency_id.round(allocation.amount)
            move=self.env['account.move'].with_company(bill.company_id).create({'move_type':'entry','company_id':bill.company_id.id,'journal_id':route.source_journal_id.id,'date':self.date,
                'ref':'HO paid vendor / %s / %s'%(self.move_id.name,bill.name),'somot_ho_payment_id':allocation.id,'somot_ho_payment_bank_id':self.id,
                'line_ids':[Command.create({'name':bill.name,'account_id':payable.account_id.id,'partner_id':bill.partner_id.id,'debit':amount}),
                            Command.create({'name':'Supplier paid by HO','account_id':route.due_to_ho_account_id.id,'partner_id':route.treasury_company_id.partner_id.id,'credit':amount})]})
            move.action_post()
            debit=move.line_ids.filtered(lambda l:l.account_id==payable.account_id)
            (payable|debit).reconcile()
            if not self.currency_id.is_zero(debit.amount_residual):raise UserError('The bill balance is smaller than this HO payment.')
            allocation._set_state('posted')
            allocation.message_post(body='HO bank payment reconciled; vendor payable settled against a due-to-HO balance. No duplicate expense or bank transaction was created.')

    def reconcile_bank_line(self):
        self.ensure_one()
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset()
        if self.is_reconciled:return True
        self.env['somot.treasury.route']._lock_unit_funds(self.somot_ho_payment_ids.operating_company_id)
        if self.somot_ho_payment_ids:self._prepare_somot_ho_payment()
        result=super().reconcile_bank_line()
        if self.is_reconciled and self.somot_ho_payment_ids:self._post_somot_ho_payment()
        return result

    def unreconcile_bank_line(self):
        banks=self.sorted('id')
        if banks:self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(banks.ids)])
        self.env['somot.treasury.route']._lock_unit_funds(self.somot_ho_payment_ids.operating_company_id)
        for bank in banks:
            for allocation in bank.somot_ho_payment_ids:
                if bank.company_id.root_id not in self.env.companies or allocation.operating_company_id.root_id not in self.env.companies:
                    raise UserError('Select both HO and the operating company before reversing a payment on behalf.')
                for move in allocation.source_move_ids.filtered(lambda m:not m.somot_ho_payment_reversed):
                    if move.state!='posted':raise UserError('Review the payment entry before resetting bank reconciliation.')
                    move._reverse_moves([{'date':bank.date,'ref':'Undo HO vendor payment / '+move.name}],cancel=True)
                    move.somot_ho_payment_reversed=True
                allocation._set_state('draft')
        return super().unreconcile_bank_line()


class PaymentBankMove(models.Model):
    _inherit='account.move'
    somot_ho_payment_bank_id=fields.Many2one('account.bank.statement.line',readonly=True,copy=False,ondelete='restrict',index=True)

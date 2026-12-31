from odoo import api, fields, models, Command
from odoo.exceptions import UserError, ValidationError


class TreasuryRoute(models.Model):
    _name = 'somot.treasury.route'
    _description = 'HO collection accounting route'
    name = fields.Char(required=True)
    active = fields.Boolean(default=True)
    treasury_company_id = fields.Many2one('res.company', required=True, ondelete='restrict')
    source_company_id = fields.Many2one('res.company', required=True, ondelete='restrict')
    held_funds_account_id = fields.Many2one('account.account', required=True, ondelete='restrict')
    due_from_ho_account_id = fields.Many2one('account.account', required=True, ondelete='restrict')
    source_journal_id = fields.Many2one('account.journal', required=True, ondelete='restrict')
    _unique_source = models.Constraint('unique(source_company_id)', 'Configure only one HO collection route per operating company.')

    @api.constrains('treasury_company_id','source_company_id','held_funds_account_id','due_from_ho_account_id','source_journal_id')
    def _check_route(self):
        for r in self:
            if r.treasury_company_id.parent_id or r.source_company_id.parent_id or r.treasury_company_id == r.source_company_id:
                raise ValidationError('Choose two different root companies for HO and the operating company.')
            if r.treasury_company_id.currency_id != r.source_company_id.currency_id:
                raise ValidationError('HO collections currently require the same company currency.')
            for company, account, kind in [(r.treasury_company_id,r.held_funds_account_id,'liability_payable'),(r.source_company_id,r.due_from_ho_account_id,'asset_receivable')]:
                if company not in account.company_ids or account.account_type != kind or not account.reconcile:
                    raise ValidationError('Use a reconcilable payable at HO and a reconcilable receivable at the operating company, in the correct company.')
            if r.source_journal_id.company_id != r.source_company_id or r.source_journal_id.type != 'general':
                raise ValidationError('Choose an operating-company miscellaneous journal for HO collections.')

    @api.model
    def _for_collection(self, bank_company, source_company):
        bank_company=bank_company.root_id;source_company=source_company.root_id
        if bank_company==source_company:return self.browse()
        route=self.search([('treasury_company_id','=',bank_company.id),('source_company_id','=',source_company.id)],limit=1)
        if not route or bank_company not in self.env.companies or source_company not in self.env.companies:
            raise UserError('Select both HO and the operating company in the company switcher, and configure an active HO Collection Route.')
        route._check_route()
        return route

    @api.model
    def _source_companies(self, bank_company):
        root=bank_company.root_id
        routes=self.search([('treasury_company_id','=',root.id),('source_company_id','in',self.env.companies.ids)]) if root in self.env.companies else self.browse()
        return (root|routes.source_company_id).ids

    @api.model
    def _bank_companies(self, source_company):
        root=source_company.root_id
        routes=self.search([('source_company_id','=',root.id),('treasury_company_id','in',self.env.companies.ids)]) if root in self.env.companies else self.browse()
        return (root|routes.treasury_company_id).ids


class TreasuryMove(models.Model):
    _inherit='account.move'
    somot_ho_bank_line_id=fields.Many2one('account.bank.statement.line',readonly=True,copy=False,ondelete='restrict',index=True)
    somot_ho_allocation_id=fields.Many2one('somot.revenue.match.line',readonly=True,copy=False,ondelete='restrict',index=True)
    somot_ho_collection_reversed=fields.Boolean(readonly=True,copy=False)

    def action_post(self):
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            return super().action_post()
        days=self.env['somot.revenue.day'].search([('account_move_id','in',self.ids)])
        if days:self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(days.ids)])
        result=super().action_post()
        # Revenue may be posted after HO has already received the money.
        for day in days:
            collections=self.search([('state','=','posted'),('somot_ho_collection_reversed','=',False),
                '|',('somot_ho_allocation_id.receipt_id.day_id','=',day.id),('somot_ho_allocation_id.expectation_id.day_id','=',day.id)])
            for account in day.account_move_id.line_ids.filtered(lambda l:l.debit and l.account_id.reconcile).account_id:
                debits=day.account_move_id.line_ids.filtered(lambda l:l.account_id==account and l.amount_residual>0)
                credits=collections.line_ids.filtered(lambda l:l.account_id==account and l.amount_residual<0)
                if debits and credits:(debits|credits).reconcile()
        return result

    def _somot_check_treasury_protected(self):
        if self.env.context.get('somot_treasury_internal'):
            return
        for move in self:
            offset = getattr(move, 'somot_ho_offset_id', False)
            if offset and offset.state == 'posted':
                raise UserError('Use Reverse Settlement on Internal Settlement %s instead of resetting or cancelling this entry directly.' % offset.name)
            if (move.somot_ho_bank_line_id or move.somot_ho_allocation_id) and not move.somot_ho_collection_reversed:
                raise UserError('Reset the HO bank reconciliation to reverse HO collection entries instead of resetting or cancelling %s directly.' % (move.name or move.id))
            ho_pay = getattr(move, 'somot_ho_payment_id', False)
            if ho_pay and not getattr(move, 'somot_ho_payment_reversed', False):
                raise UserError('Reset the HO bank reconciliation to reverse HO Pay-on-Behalf entries instead of resetting or cancelling %s directly.' % (move.name or move.id))

    def button_draft(self):
        self.filtered(lambda m: m.state == 'posted')._somot_check_treasury_protected()
        return super().button_draft()

    def button_cancel(self):
        self._somot_check_treasury_protected()
        return super().button_cancel()


class TreasuryBankLine(models.Model):
    _inherit='account.bank.statement.line'
    somot_ho_collection_move_ids=fields.One2many('account.move','somot_ho_bank_line_id',readonly=True,string='Operating-unit collection entries')

    def action_somot_ho_collection_entries(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','name':'HO Collection Entries','res_model':'account.move','view_mode':'list,form','domain':[('somot_ho_bank_line_id','=',self.id)],'context':{'create':False}}

    def _somot_source_company_ids(self):
        return self.env['somot.treasury.route']._source_companies(self.company_id)

    def _somot_collection_route(self, source_company):
        self.ensure_one()
        return self.env['somot.treasury.route']._for_collection(self.company_id,source_company)

    def _somot_post_ho_collections(self):
        self.ensure_one()
        if not self.is_reconciled:raise UserError('Complete HO bank reconciliation before posting operating-unit collections.')
        days=(self.somot_control_ids.line_ids.receipt_id.day_id|self.somot_control_ids.line_ids.expectation_id.day_id)
        if days:
            self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(days.ids)])
            days.invalidate_recordset(['account_move_id'])
        for allocation in self.somot_control_ids.line_ids.sorted('id'):
            source=allocation.receipt_id or allocation.expectation_id
            if source.company_id==self.company_id.root_id:continue
            route=self._somot_collection_route(source.company_id)
            existing=self.somot_ho_collection_move_ids.filtered(lambda m:m.somot_ho_allocation_id==allocation and not m.somot_ho_collection_reversed)
            if existing:
                if len(existing)!=1 or existing.state!='posted':raise UserError('Review the existing HO collection entry before continuing.')
                continue
            code='bank_transfer' if allocation.receipt_id else allocation.expectation_id.channel
            channel=self.env['somot.revenue.channel'].search([('company_id','=',source.company_id.id),('code','=',code)],limit=1)
            account=channel.clearing_account_id
            if not account or not account.reconcile or source.company_id not in account.company_ids:
                raise UserError('Configure a reconcilable operating-unit channel clearing account.')
            amount=self.currency_id.round(allocation.amount)
            move=self.env['account.move'].with_company(source.branch_id).create({
                'move_type':'entry','company_id':source.branch_id.id,'journal_id':route.source_journal_id.id,'date':self.date,
                'ref':'HO collection / %s / %s'%(self.move_id.name,source.name),
                'somot_ho_bank_line_id':self.id,'somot_ho_allocation_id':allocation.id,
                'line_ids':[Command.create({'name':'Funds received and held by HO','account_id':route.due_from_ho_account_id.id,'partner_id':route.treasury_company_id.partner_id.id,'debit':amount}),
                            Command.create({'name':source.name,'account_id':account.id,'credit':amount})]})
            move.action_post()
            day=source.day_id
            if day.account_move_id.state=='posted':
                remaining=amount
                credit=move.line_ids.filtered(lambda l:l.account_id==account)
                for debit in day.account_move_id.line_ids.filtered(lambda l:l.account_id==account and l.amount_residual>0).sorted('id'):
                    if remaining<=0:break
                    (credit|debit).reconcile()
                    remaining=abs(credit.amount_residual)
                if not self.currency_id.is_zero(remaining):raise UserError('The posted source clearing balance is smaller than the HO collection allocation.')
            move.message_post(body='Bank receipt collected by HO. This entry transfers channel clearing to a due-from-HO balance; it does not recognize sales again.')

    def _somot_reverse_ho_collections(self):
        for bank in self:
            for move in bank.somot_ho_collection_move_ids.filtered(lambda m:not m.somot_ho_collection_reversed):
                if bank.company_id.root_id not in self.env.companies or move.company_id.root_id not in self.env.companies:
                    raise UserError('Select both HO and the operating company before reversing their collection entries.')
                if move.state!='posted':raise UserError('Review the operating-unit collection entry before resetting bank reconciliation.')
                offsets=move.line_ids.matched_credit_ids.credit_move_id.move_id.somot_ho_offset_id.filtered(lambda o:o.state=='posted')
                if offsets:raise UserError('Reverse the internal settlements using these collected funds before resetting this bank receipt: %s' % ', '.join(offsets.mapped('name')))
                move._reverse_moves([{'date':bank.date,'ref':'Undo HO collection / '+move.name}],cancel=True)
                move.somot_ho_collection_reversed=True

    def reconcile_bank_line(self):
        self.ensure_one()
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset()
        if self.is_reconciled:return True
        units=self.somot_allocation_ids.receipt_id.branch_id|self.somot_allocation_ids.expectation_id.branch_id
        self.env['somot.treasury.route']._lock_unit_funds(units)
        if self.somot_allocation_ids and not self.somot_sources_reconcile_ready:
            raise UserError('Allocate the complete bank receipt before reconciling revenue sources.')
        result=super().reconcile_bank_line()
        if self.is_reconciled:self._somot_post_ho_collections()
        return result

    def unreconcile_bank_line(self):
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(self.ids)])
        units=self.somot_allocation_ids.receipt_id.branch_id|self.somot_allocation_ids.expectation_id.branch_id
        self.env['somot.treasury.route']._lock_unit_funds(units)
        self._somot_reverse_ho_collections()
        result=super().unreconcile_bank_line()
        for bank in self:
            bank.reconcile_data_info=bank._default_reconcile_data()
            bank.can_reconcile=False
        return result

    def clean_reconcile(self):
        if any(self.mapped('is_reconciled')) or any(self.mapped('somot_ho_collection_move_ids').filtered(lambda m:not m.somot_ho_collection_reversed)):
            raise UserError('Use Reset reconciliation to reverse HO collection entries before clearing this transaction.')
        return super().clean_reconcile()


class TreasuryControl(models.Model):
    _inherit='somot.revenue.match'
    allowed_source_company_ids=fields.Many2many('res.company',compute='_compute_ho_source_companies')

    @api.depends('company_id')
    @api.depends_context('allowed_company_ids')
    def _compute_ho_source_companies(self):
        for rec in self:rec.allowed_source_company_ids=[Command.set(self.env['somot.treasury.route']._source_companies(rec.company_id))] if rec.company_id else False

    def action_reset(self):
        if any(self.bank_line_ids.mapped('is_reconciled')):
            raise UserError('Reset bank reconciliation before changing its source control.')
        return super().action_reset()

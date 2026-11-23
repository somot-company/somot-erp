from odoo import api, fields, models, Command
from odoo.exceptions import UserError

class BankSourceAllocation(models.TransientModel):
    _name='somot.revenue.bank.allocate'
    _description='Select revenue source from OCA bank reconciliation'
    bank_line_id=fields.Many2one('account.bank.statement.line',required=True,readonly=True)
    company_id=fields.Many2one(related='bank_line_id.company_id.root_id')
    allowed_source_company_ids=fields.Many2many('res.company',compute='_compute_source_companies')

    @api.depends('bank_line_id')
    @api.depends_context('allowed_company_ids')
    def _compute_source_companies(self):
        for rec in self:rec.allowed_source_company_ids=[Command.set(rec.bank_line_id._somot_source_company_ids())] if rec.bank_line_id else False

    currency_id=fields.Many2one(related='bank_line_id.currency_id')
    source_type=fields.Selection([('receipt','Individual POS Transfer'),('summary','Cash / Card / Delivery')],required=True,default='receipt')
    receipt_id=fields.Many2one('somot.revenue.receipt')
    expectation_id=fields.Many2one('somot.revenue.expectation')
    amount=fields.Monetary(required=True)
    note=fields.Text()
    bank_remaining=fields.Monetary(compute='_compute_remaining')

    @api.depends('bank_line_id')
    def _compute_remaining(self):
        for rec in self:
            controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',rec.bank_line_id.ids)])
            rec.bank_remaining=rec.bank_line_id.amount-sum(controls.line_ids.mapped('amount'))

    @api.onchange('receipt_id','expectation_id','source_type','bank_line_id')
    def _onchange_source(self):
        if self.source_type=='receipt':
            self.expectation_id=False
            self.amount=self.receipt_id.amount if self.receipt_id else 0
        else:
            self.receipt_id=False
            source=self.expectation_id
            remaining=source.remaining_amount if source else 0
            self.amount=max(0,min(self.bank_remaining,remaining)) if source and source.amount_confirmed else max(0,min(self.bank_remaining,remaining) if remaining>0 else self.bank_remaining)

    def action_allocate(self):
        self.ensure_one();bank=self.bank_line_id
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[bank.id])
        if bank.amount<=0 or bank.currency_id!=bank.company_id.root_id.currency_id:
            raise UserError('This revenue flow accepts positive PHP bank receipts only.')
        source=self.receipt_id if self.source_type=='receipt' else self.expectation_id
        if not source or source.company_id.id not in bank._somot_source_company_ids() or source.is_sample:
            raise UserError('Select an operational source under this legal company.')
        if bank.is_reconciled:raise UserError('Reset bank reconciliation before changing revenue sources.')
        bank._somot_collection_route(source.company_id)
        if self.amount<=0:raise UserError('Enter a positive actual amount allocated from this bank transaction.')
        controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',bank.ids)])
        if len(controls)>1 or (controls and len(controls.bank_line_ids)!=1):
            raise UserError('This bank belongs to a multi-bank/legacy batch. Review that control before allocating here.')
        control=controls
        if control and control.state=='confirmed':raise UserError('This bank receipt is already fully source-linked. Reset/remove the allocation before changing it.')
        if self.source_type=='receipt':
            self.env.cr.execute('SELECT id FROM somot_revenue_receipt WHERE id=%s FOR UPDATE',[source.id])
            drafts=source.allocation_ids.filtered(lambda a:a.match_id.state=='draft')
            if drafts:
                raise UserError('This POS receipt is already in a draft allocation: %s. Continue there or remove that draft link first.' % ', '.join(drafts.match_id.mapped('name')))
            if source.matched or abs(self.amount-source.amount)>.005:raise UserError('Use the full POS receipt once; do not duplicate or split it here.')
        elif source.channel=='bank_transfer' or source.control_state!='ready':
            raise UserError('Review the selected cash/card/platform source first; use individual details for direct transfers.')
        if source._name=='somot.revenue.expectation' and source.amount_confirmed and self.amount>source.remaining_amount+.005:
            raise UserError('Amount exceeds the confirmed source balance.')
        used=sum(control.line_ids.mapped('amount')) if control else 0
        if self.amount+used>bank.amount+.005:raise UserError('Selected sources exceed the actual bank receipt.')
        if not control:
            control=self.env['somot.revenue.match'].create({'name':'%s / %s' % (bank.journal_id.name,bank.payment_ref or bank.id),
                'company_id':bank.company_id.root_id.id,'bank_line_ids':[Command.set(bank.ids)],'note':self.note})
        target_field='receipt_id' if self.source_type=='receipt' else 'expectation_id'
        if control.line_ids.filtered(lambda l:l[target_field]==source):raise UserError('This source is already selected on the current bank receipt.')
        self.env['somot.revenue.match.line'].create({'match_id':control.id,target_field:source.id,'amount':self.amount})
        if abs(control.difference)<.005:control.action_confirm()
        return {'type':'ir.actions.act_window_close'}

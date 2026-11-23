from odoo import api, fields, models, Command
from odoo.exceptions import UserError

class TreasuryPayWizard(models.TransientModel):
    _name='somot.treasury.pay.wizard'
    _description='Select a vendor bill paid by HO'
    bank_line_id=fields.Many2one('account.bank.statement.line',required=True,readonly=True)
    allowed_company_ids=fields.Many2many('res.company',compute='_compute_companies')
    currency_id=fields.Many2one(related='bank_line_id.currency_id')
    bill_id=fields.Many2one('account.move',required=True)
    amount=fields.Monetary(required=True)
    remaining=fields.Monetary(related='bank_line_id.somot_ho_payment_remaining')

    @api.depends('bank_line_id')
    @api.depends_context('allowed_company_ids')
    def _compute_companies(self):
        for wizard in self:
            roots=wizard.bank_line_id._somot_source_company_ids() if wizard.bank_line_id else []
            wizard.allowed_company_ids=[Command.set([i for i in roots if i!=wizard.bank_line_id.company_id.root_id.id])]

    @api.onchange('bill_id','bank_line_id')
    def _onchange_bill(self):
        self.amount=max(0,min(self.remaining,self.bill_id.amount_residual)) if self.bill_id else 0

    def action_allocate(self):
        self.ensure_one();bank=self.bank_line_id;bill=self.bill_id
        bank.check_access('write');bill.check_access('read')
        self.env['somot.treasury.route']._for_payment(bank.company_id,bill.company_id)
        old=self.env['somot.treasury.payment'].with_context(active_test=False).search([('bank_line_id','=',bank.id),('bill_id','=',bill.id)])
        if old:
            if old.active:raise UserError('This bill is already linked to the bank transaction.')
            old.write({'active':True,'amount':self.amount})
        else:self.env['somot.treasury.payment'].create({'bank_line_id':bank.id,'bill_id':bill.id,'amount':self.amount})
        return {'type':'ir.actions.act_window_close'}

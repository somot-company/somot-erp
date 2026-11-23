from odoo import api, fields, models, _
from odoo.exceptions import UserError

class SaleInvoiceNavigation(models.Model):
    _inherit='sale.order'
    somot_has_draft_invoice=fields.Boolean(compute='_compute_somot_draft_invoice')

    @api.depends('invoice_ids.state')
    def _compute_somot_draft_invoice(self):
        for order in self:order.somot_has_draft_invoice=bool(order.invoice_ids.filtered(lambda m:m.state=='draft' and m.move_type=='out_invoice'))

    def action_somot_open_draft_invoice(self):
        self.ensure_one();self.check_access('read')
        invoices=self.invoice_ids.filtered(lambda m:m.state=='draft' and m.move_type=='out_invoice')
        if not invoices:raise UserError(_('No draft invoice remains. Use Open Invoices to view existing documents.'))
        invoices.check_access('read')
        return self.action_view_invoice(invoices=invoices)

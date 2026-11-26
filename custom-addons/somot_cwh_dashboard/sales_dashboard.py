from odoo import api, models


class SalesOrderDashboard(models.Model):
    _inherit = 'sale.order'

    @api.model
    def somot_sales_dashboard(self):
        # Native ACLs, record rules and active companies apply to every count.
        self.check_access('read')
        linked = self.search([('auto_purchase_order_id', '!=', False)]).mapped('auto_purchase_order_id').ids
        disputed = self.env['purchase.order'].sudo().search([
            ('id', 'in', linked), ('somot_receipt_case_state', '=', 'disputed')]).ids
        definitions = [
            ('new', 'New', [('state', '=', 'draft')]),
            ('sent', 'Quotation Sent', [('state', '=', 'sent')]),
            ('confirmed', 'Confirmed Orders', [('state', '=', 'sale')]),
            ('delivery', 'Awaiting Delivery', [('state', '=', 'sale'), ('delivery_status', 'in', ['pending', 'started', 'partial'])]),
            ('to_invoice', 'Not Fully Invoiced', [('state', '=', 'sale'), ('invoice_status', 'in', ['no', 'to invoice', 'upselling'])]),
            ('invoiced', 'Fully Invoiced', [('state', '=', 'sale'), ('invoice_status', '=', 'invoiced')]),
            ('disputed', 'Receipt Disputes', [('state', '=', 'sale'), ('auto_purchase_order_id', 'in', disputed)]),
        ]
        result = []
        for key, label, domain in definitions:
            mine = domain + [('user_id', '=', self.env.uid)]
            result.append(dict(key=key, label=label, domain=domain, my_domain=mine,
                               all=self.search_count(domain), my=self.search_count(mine)))
        return result

from odoo import api, models


class SalesOrderDashboard(models.Model):
    _inherit = 'sale.order'

    @api.model
    def somot_sales_dashboard(self):
        # Native ACLs, record rules and active companies apply to every count.
        self.check_access('read')
        linked_sales = self.search([('state', '=', 'sale'), ('auto_purchase_order_id', '!=', False)])
        issue_po_ids = []
        for sale in linked_sales:
            po = sale.sudo().auto_purchase_order_id
            if not (po and po.company_id != sale.company_id
                    and po.partner_id.commercial_partner_id == sale.company_id.partner_id.commercial_partner_id
                    and po.state in ('purchase', 'done')):
                continue
            open_bo = po.picking_ids.filtered(
                lambda p: p.picking_type_code == 'incoming' and p.backorder_id and p.state not in ('done', 'cancel'))
            done_in = po.picking_ids.filtered(lambda p: p.picking_type_code == 'incoming' and p.state == 'done')
            partial = po.receipt_status == 'partial' and bool(done_in)
            if po.somot_receipt_case_state in ('reported', 'disputed', 'backorder') or open_bo or partial:
                issue_po_ids.append(po.id)
        definitions = [
            ('new', 'New', [('state', '=', 'draft')]),
            ('sent', 'Quotation Sent', [('state', '=', 'sent')]),
            ('confirmed', 'Confirmed Orders', [('state', '=', 'sale')]),
            ('delivery', 'Awaiting Delivery', [('state', '=', 'sale'), ('delivery_status', 'in', ['pending', 'started', 'partial'])]),
            ('to_invoice', 'Not Fully Invoiced', [('state', '=', 'sale'), ('invoice_status', 'in', ['no', 'to invoice', 'upselling'])]),
            ('invoiced', 'Fully Invoiced', [('state', '=', 'sale'), ('invoice_status', '=', 'invoiced')]),
            ('disputed', 'Receipt Issues', [('state', '=', 'sale'), ('auto_purchase_order_id', 'in', issue_po_ids)]),
        ]
        result = []
        for key, label, domain in definitions:
            mine = domain + [('user_id', '=', self.env.uid)]
            result.append(dict(key=key, label=label, domain=domain, my_domain=mine,
                               all=self.search_count(domain), my=self.search_count(mine)))
        return result

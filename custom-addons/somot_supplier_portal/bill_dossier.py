from markupsafe import Markup
from odoo import api, fields, models, _
from odoo.exceptions import UserError

class BillDossier(models.Model):
    _inherit='account.move'
    somot_supplier_source_po_ids=fields.Many2many('purchase.order',compute='_compute_supplier_dossier',string='Source Supply Orders')
    somot_supplier_dossier=fields.Html(compute='_compute_supplier_dossier',string='Operational Evidence',sanitize=True)
    somot_supplier_document_status=fields.Char(compute='_compute_supplier_dossier',string='Supplier Document Status')

    @api.depends('somot_supplier_auto_po_id','invoice_line_ids.purchase_line_id','somot_evidence_exception','somot_evidence_approved_by')
    def _compute_supplier_dossier(self):
        for bill in self:
            candidates=bill.somot_supplier_auto_po_id | bill.invoice_line_ids.purchase_line_id.order_id
            # Scope any elevated proof read to orders explicitly linked to this bill, same branch/vendor.
            orders=candidates.sudo().filtered(lambda p:p.somot_supplier_request and p.company_id==bill.company_id and p.partner_id.commercial_partner_id==bill.commercial_partner_id)
            bill.somot_supplier_source_po_ids=orders
            if bill._somot_has_bill_evidence():status=_('Supplier/supporting document attached — accountant must verify its nature')
            elif bill.somot_evidence_approved_by:status=_('Missing-document exception approved')
            elif bill.somot_evidence_exception:status=_('Missing-document exception selected — accounting approval required at posting')
            else:status=_('No supplier document attached — review or approved exception required')
            bill.somot_supplier_document_status=status
            parts=[Markup('<div class="alert alert-info">Operational order and receiving evidence. This is not a supplier tax invoice and is not automatically attached as bill evidence.</div>')]
            for order in orders:
                parts.append(Markup('<h4>%s · %s</h4><p><strong>Supplier:</strong> %s<br/><strong>Supplier response:</strong> %s · %s<br/><strong>Branch receipt:</strong> %s</p>') % (order.name,order.company_id.name,order.partner_id.name,dict(order._fields['somot_supplier_response'].selection).get(order.somot_supplier_response,''),order.somot_supplier_responded_at or '',order._supplier_receipt_status()))
                parts.append(Markup('<table class="table table-sm"><thead><tr><th>Product</th><th>Ordered</th><th>Received</th><th>Fixed Unit Price</th></tr></thead><tbody>'))
                for line in order.order_line.filtered(lambda l:not l.display_type):
                    parts.append(Markup('<tr><td>%s</td><td>%s %s</td><td>%s %s</td><td>%s %s</td></tr>') % (line.name,line.product_qty,line.product_uom_id.name,line.qty_received,line.product_uom_id.name,line.price_unit,order.currency_id.name))
                parts.append(Markup('</tbody></table><h5>Shared messages and proofs</h5>'))
                for msg in order._supplier_shared_messages():
                    parts.append(Markup('<div class="border rounded p-2 mb-2"><strong>%s · %s</strong><div>%s</div>') % (msg.author_id.name or 'So Mot',msg.date or '',Markup(msg.body or '')))
                    for file in msg.attachment_ids:
                        parts.append(Markup('<a class="btn btn-sm btn-outline-secondary me-2" href="/web/content/%s?download=false" target="_blank" rel="noopener">%s</a>') % (file.id,file.name))
                    parts.append(Markup('</div>'))
            if not orders:parts.append(Markup('<p>No direct supplier purchase order is linked to this bill.</p>'))
            bill.somot_supplier_dossier=Markup('').join(parts)

    def action_supplier_bill_source(self):
        self.ensure_one();self.check_access('read')
        orders=self.somot_supplier_source_po_ids
        if not orders:raise UserError(_('No direct supplier order is linked to this bill.'))
        orders.check_access('read')
        return {'type':'ir.actions.act_window','name':_('Source Orders & Proof'),'res_model':'purchase.order','view_mode':'list,form','views':[(False,'form')] if len(orders)==1 else [(False,'list'),(False,'form')],'res_id':orders.id if len(orders)==1 else False,'domain':[('id','in',orders.ids)],'target':'current'}

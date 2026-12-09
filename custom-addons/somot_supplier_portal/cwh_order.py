import math

from odoo import Command, api, fields, models, _
from odoo.exceptions import AccessError, UserError


_APPROVAL = object()


class CwhOrderRequest(models.Model):
    _name = 'somot.cwh.order.request'
    _description = 'CWH Order Request'
    _order = 'id desc'

    name = fields.Char(required=True, readonly=True)
    purchase_id = fields.Many2one('purchase.order', required=True, readonly=True, ondelete='restrict')
    company_id = fields.Many2one('res.company', required=True, readonly=True, index=True, string='Warehouse Company')
    branch_id = fields.Many2one('res.company', required=True, readonly=True, string='Requesting Branch')
    line_ids = fields.One2many('somot.cwh.order.request.line', 'request_id')
    state = fields.Selection([
        ('pending', 'Awaiting CWH Approval'), ('approved', 'Approved'),
        ('declined', 'Declined'), ('cancelled', 'Withdrawn'),
    ], required=True, default='pending', readonly=True)
    reviewed_by = fields.Many2one('res.users', readonly=True)
    reviewed_at = fields.Datetime(readonly=True)
    sale_reference = fields.Char(readonly=True)
    _unique_purchase = models.Constraint('unique(purchase_id)', 'This purchase already has a CWH request.')

    def write(self, vals):
        if not self.env.su:
            if set(vals) != {'line_ids'} or any(
                command[0] != Command.UPDATE or set(command[2]) != {'approved_qty'}
                for command in vals['line_ids']
            ):
                raise AccessError(_('Only approved quantities can be edited.'))
        return super().write(vals)

    def _check_reviewer(self):
        self.check_access('read')
        if not self.env.user.has_group('purchase.group_purchase_manager') or self.company_id not in self.env.companies:
            raise AccessError(_('Select the CWH company and use a warehouse purchase manager account.'))

    def _lock_pending_order(self):
        self.ensure_one()
        self._check_reviewer()
        order = self.sudo().purchase_id
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id = %s FOR UPDATE', [order.id])
        self.invalidate_recordset()
        order.invalidate_recordset()
        if self.state != 'pending' or order.state != 'draft':
            raise UserError(_('This order request is no longer awaiting approval.'))
        companies = order.partner_id.commercial_partner_id.ref_company_ids
        if companies != self.company_id or not companies._somot_is_cwh() or order.company_id != self.branch_id:
            raise UserError(_('The source branch or warehouse has changed. Withdraw and resubmit the request.'))
        return order.with_company(self.branch_id).with_context(
            allowed_company_ids=[self.branch_id.id, self.company_id.id],
            somot_cwh_approval=_APPROVAL, validate_analytic=True,
        )

    def action_approve(self):
        order = self._lock_pending_order()
        lines = order.order_line.filtered(lambda line: not line.display_type)
        snapshots = self.line_ids.sudo()
        if set(lines.ids) != set(snapshots.purchase_line_id.ids):
            raise UserError(_('The order lines have changed. Withdraw and resubmit the request.'))
        for snapshot in snapshots:
            line = snapshot.purchase_line_id
            if (line.product_id != snapshot.product_id or line.product_uom_id != snapshot.uom_id
                    or line.product_qty != snapshot.requested_qty):
                raise UserError(_('The original order was edited. Withdraw and resubmit the request.'))
        approved = snapshots.filtered(lambda row: row.approved_qty > 0)
        if not approved:
            raise UserError(_('Approve at least one positive quantity, or decline the request.'))
        for snapshot in approved:
            line = order.order_line.browse(snapshot.purchase_line_id.id)
            line.write({'product_qty': snapshot.approved_qty, 'price_unit': line.price_unit,
                        'discount': line.discount, 'tax_ids': [Command.set(line.tax_ids.ids)]})
        order.order_line.browse((snapshots - approved).purchase_line_id.ids).unlink()
        if not self.company_id.sudo().so_from_po:
            raise UserError(_('Enable the CWH intercompany sale order rule before approving requests.'))
        order.button_confirm()
        sale = order.intercompany_sale_order_id
        if order.state != 'purchase' or not sale or sale.company_id != self.company_id:
            raise UserError(_('Odoo could not confirm the purchase and create its CWH sale order. Check the intercompany setup.'))
        self.sudo().write({
            'state': 'approved', 'reviewed_by': self.env.uid,
            'reviewed_at': fields.Datetime.now(), 'sale_reference': sale.name,
        })
        return True

    def action_decline(self):
        order = self._lock_pending_order()
        order.button_cancel()
        self.sudo().write({'state': 'declined', 'reviewed_by': self.env.uid, 'reviewed_at': fields.Datetime.now()})
        return True


class CwhOrderRequestLine(models.Model):
    _name = 'somot.cwh.order.request.line'
    _description = 'CWH Order Request Line'

    request_id = fields.Many2one('somot.cwh.order.request', required=True, ondelete='cascade', index=True)
    company_id = fields.Many2one(related='request_id.company_id', store=True, index=True)
    purchase_line_id = fields.Many2one('purchase.order.line', readonly=True, ondelete='set null')
    product_id = fields.Many2one('product.product', required=True, readonly=True, ondelete='restrict')
    product_name = fields.Char(required=True, readonly=True)
    uom_id = fields.Many2one('uom.uom', required=True, readonly=True, ondelete='restrict')
    requested_qty = fields.Float(readonly=True, digits='Product Unit')
    approved_qty = fields.Float(digits='Product Unit')

    def write(self, vals):
        if not self.env.su:
            self.check_access('write')
            if set(vals) != {'approved_qty'}:
                raise AccessError(_('Only approved quantities can be edited.'))
            for request in self.request_id.sorted(lambda request: request.sudo().purchase_id.id):
                request._lock_pending_order()
        return super().write(vals)

    @api.constrains('approved_qty', 'requested_qty')
    def _check_approved_qty(self):
        for line in self:
            if not math.isfinite(line.approved_qty) or not 0 <= line.approved_qty <= line.requested_qty:
                raise UserError(_('The approved quantity must be between zero and the requested quantity.'))


class Purchase(models.Model):
    _inherit = 'purchase.order'

    somot_cwh_request_ids = fields.One2many('somot.cwh.order.request', 'purchase_id', copy=False)
    somot_cwh_request_state = fields.Char(compute='_compute_cwh_request_state')

    @api.depends('somot_cwh_request_ids.state')
    def _compute_cwh_request_state(self):
        for order in self:
            order.somot_cwh_request_state = order.sudo().somot_cwh_request_ids.state or False

    def _check_cwh_approval(self):
        if self.env.context.get('somot_cwh_approval') is not _APPROVAL and self.sudo().somot_cwh_request_ids.filtered(
            lambda request: request.state != 'approved'
        ):
            raise UserError(_('This order must be approved by CWH from its Order Requests inbox.'))

    def _check_cwh_order_line_changes(self):
        if self.env.context.get('somot_cwh_approval') is not _APPROVAL and self.sudo().somot_cwh_request_ids.filtered(
            lambda request: request.state == 'pending'
        ):
            raise UserError(_('Withdraw the CWH request before changing its items, units or quantities.'))

    def button_confirm(self):
        self.filtered(lambda order: order.state in ('draft', 'sent'))._check_cwh_approval()
        return super().button_confirm()

    def button_approve(self, force=False):
        self._check_cwh_approval()
        return super().button_approve(force=force)

    def action_rfq_send(self):
        self.filtered(lambda order: order.state in ('draft', 'sent'))._check_cwh_approval()
        return super().action_rfq_send()

    def write(self, vals):
        if {'company_id', 'partner_id'}.intersection(vals):
            self._check_cwh_order_line_changes()
        if vals.get('state') in ('sent', 'to approve', 'purchase', 'done'):
            self._check_cwh_approval()
        result = super().write(vals)
        if vals.get('state') == 'cancel':
            self.sudo().somot_cwh_request_ids.filtered(lambda request: request.state == 'pending').write({'state': 'cancelled'})
        return result


class PurchaseLine(models.Model):
    _inherit = 'purchase.order.line'

    @api.model_create_multi
    def create(self, vals_list):
        self.env['purchase.order'].browse([vals['order_id'] for vals in vals_list if vals.get('order_id')])._check_cwh_order_line_changes()
        return super().create(vals_list)

    def write(self, vals):
        if {'order_id', 'product_id', 'product_uom_id', 'product_qty', 'display_type'}.intersection(vals):
            orders = self.order_id | self.env['purchase.order'].browse(vals.get('order_id') or [])
            orders._check_cwh_order_line_changes()
        return super().write(vals)

    def unlink(self):
        self.order_id._check_cwh_order_line_changes()
        return super().unlink()


class Inventory(models.Model):
    _inherit = 'somot.inventory.sheet'

    def _create_cwh_order_requests(self, orders):
        Request = self.env['somot.cwh.order.request'].sudo()
        warehouse_orders = self.env['purchase.order']
        for order in orders:
            companies = order.sudo().partner_id.commercial_partner_id.ref_company_ids
            if len(companies) != 1 or not companies._somot_is_cwh() or companies == order.company_id:
                continue
            Request.create({
                'name': order.name, 'purchase_id': order.id, 'company_id': companies.id, 'branch_id': order.company_id.id,
                'line_ids': [Command.create({
                    'purchase_line_id': line.id, 'product_id': line.product_id.id,
                    'product_name': line.product_id.display_name, 'uom_id': line.product_uom_id.id,
                    'requested_qty': line.product_qty, 'approved_qty': line.product_qty,
                }) for line in order.order_line if not line.display_type],
            })
            warehouse_orders |= order
        return warehouse_orders

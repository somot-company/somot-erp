from odoo import api, fields, models, _
from odoo.exceptions import AccessError, UserError
from odoo.tools.float_utils import float_compare
from .models import _PROTECTED

_PROTECTED.update({'somot_receipt_case_state', 'somot_receipt_case_note'})

STATES = [('none', 'No case'), ('reported', 'Short receipt reported'),
          ('disputed', 'Disputed delivery'), ('accepted', 'Supplier accepted shortage'),
          ('backorder', 'Replacement / backorder agreed'), ('closed', 'Shortage closed by agreement'),
          ('received', 'Resolved: receipt completed')]


class ReceiptCasePurchase(models.Model):
    _inherit = 'purchase.order'
    somot_receipt_case_state = fields.Selection(STATES, default='none', readonly=True, copy=False)
    somot_receipt_case_note = fields.Text(readonly=True, copy=False)
    somot_receipt_case_summary = fields.Text(compute='_compute_receipt_case_summary')

    @api.depends('order_line.product_qty', 'order_line.qty_received')
    def _compute_receipt_case_summary(self):
        for order in self:
            order.somot_receipt_case_summary = '\n'.join(
                '%s: ordered %g | received %g | difference %g %s' %
                (line.product_id.display_name, line.product_qty, line.qty_received,
                 line.product_qty - line.qty_received, line.product_uom_id.name)
                for line in order.order_line if not line.display_type)

    def _receipt_case_has_shortage(self):
        self.ensure_one()
        return any(float_compare(l.qty_received, l.product_qty,
                   precision_rounding=l.product_uom_id.rounding) < 0
                   for l in self.order_line if not l.display_type and l.product_qty > 0)

    def _supplier_receipt_case_respond(self, user, operation, note, files=None):
        self.ensure_one()
        self._supplier_check_owner(user)
        if operation not in ('accept', 'dispute') or not (note or '').strip():
            raise UserError(_('Choose a response and explain the quantity difference.'))
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id=%s FOR UPDATE', [self.id])
        self.invalidate_recordset()
        if self.state not in ('purchase', 'done') or self.somot_receipt_case_state not in ('reported', 'disputed'):
            raise UserError(_('No branch shortage report is awaiting a response.'))
        if operation == 'dispute' and not files:
            raise UserError(_('Attach proof supporting the full-delivery claim.'))
        target = 'accepted' if operation == 'accept' else 'disputed'
        body = '%s\n%s\n%s' % (dict(STATES)[target], note.strip(), self.somot_receipt_case_summary)
        self._supplier_share_message(user, body, files, operation='message')
        self.write(self._private_values({'somot_receipt_case_state': target, 'somot_receipt_case_note': note.strip()[:8000]}))
        return True

    def action_receipt_case(self):
        self.ensure_one()
        self.check_access('write')
        if not self.env.user.has_group('purchase.group_purchase_user'):
            raise AccessError(_('Purchase access is required.'))
        return {'type': 'ir.actions.act_window', 'name': _('Delivery Quantity Review'),
                'res_model': 'somot.receipt.case.wizard', 'view_mode': 'form', 'target': 'new',
                'context': {'default_purchase_id': self.id, 'default_operation': 'report'}}


class ReceiptCaseSale(models.Model):
    _inherit = 'sale.order'
    somot_receipt_case_state = fields.Selection(STATES, compute='_compute_receipt_case_state')

    def _receipt_case_purchase(self):
        self.ensure_one()
        self.check_access('read')
        if (not self.env.user.has_group('sales_team.group_sale_salesman') or
                self.company_id not in self.env.companies):
            raise AccessError(_('Sales access in the supplying company is required.'))
        # The OCA relation, not a user-provided branch/company, authorizes cross-company access.
        order = self.sudo().auto_purchase_order_id
        if order and order.partner_id.commercial_partner_id == self.company_id.partner_id.commercial_partner_id:
            return order
        return self.env['purchase.order'].sudo().browse()

    def _compute_receipt_case_state(self):
        for sale in self:
            if self.env.user.has_group('sales_team.group_sale_salesman') and sale.company_id in self.env.companies:
                purchase = sale._receipt_case_purchase()
                sale.somot_receipt_case_state = purchase.somot_receipt_case_state or 'none'
            else:
                sale.somot_receipt_case_state = 'none'

    def action_receipt_case(self):
        self.ensure_one()
        order = self._receipt_case_purchase()
        if not order:
            raise UserError(_('This sales order has no linked branch purchase order.'))
        return {'type': 'ir.actions.act_window', 'name': _('Respond to Branch Receipt'),
                'res_model': 'somot.receipt.case.wizard', 'view_mode': 'form', 'target': 'new',
                'context': {'default_purchase_id': order.id, 'default_sale_id': self.id,
                            'default_operation': 'dispute'}}


class ReceiptCaseWizard(models.TransientModel):
    _name = 'somot.receipt.case.wizard'
    _description = 'Delivery quantity review'
    purchase_id = fields.Many2one('purchase.order', required=True, readonly=True)
    sale_id = fields.Many2one('sale.order', readonly=True)
    supplier_side = fields.Boolean(compute='_compute_case_details')
    summary = fields.Text(compute='_compute_case_details')
    previous_note = fields.Text(string='Latest Review Note', compute='_compute_case_details')
    case_state = fields.Selection(STATES, compute='_compute_case_details')
    operation = fields.Selection([
        ('report', 'Report short receipt'), ('accept', 'Accept shortage'),
        ('dispute', 'Dispute: delivery was complete'), ('backorder', 'Agree replacement / backorder'),
        ('close', 'Close shortage by agreement'), ('received', 'Resolve after completed receipt')], required=True)
    note = fields.Text(required=True)
    attachment_ids = fields.Many2many('ir.attachment', string='Evidence photos / documents')

    def _authorized_order(self):
        self.ensure_one()
        if self.sale_id:
            order = self.sale_id._receipt_case_purchase()
            if not order or order.id != self.purchase_id.id:
                raise AccessError(_('Invalid sales / purchase link.'))
            return order
        order = self.purchase_id
        order.check_access('write')
        if not self.env.user.has_group('purchase.group_purchase_user'):
            raise AccessError(_('Purchase access is required.'))
        return order

    @api.depends('purchase_id', 'sale_id')
    def _compute_case_details(self):
        for wizard in self:
            order = wizard._authorized_order()
            wizard.supplier_side = bool(wizard.sale_id)
            wizard.summary = order.somot_receipt_case_summary
            wizard.previous_note = order.somot_receipt_case_note
            wizard.case_state = order.somot_receipt_case_state or 'none'

    def action_report(self):
        self.operation = 'report'
        return self.action_apply()

    def action_accept(self):
        self.operation = 'accept'
        return self.action_apply()

    def action_dispute(self):
        self.operation = 'dispute'
        return self.action_apply()

    def action_backorder(self):
        self.operation = 'backorder'
        return self.action_apply()

    def action_close_shortage(self):
        self.operation = 'close'
        return self.action_apply()

    def action_received(self):
        self.operation = 'received'
        return self.action_apply()

    def action_apply(self):
        self.ensure_one()
        order = self._authorized_order()
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id=%s FOR UPDATE', [order.id])
        order.invalidate_recordset()
        state = order.somot_receipt_case_state or 'none'
        operation = self.operation
        note = (self.note or '').strip()
        if not note:
            raise UserError(_('Describe the quantity difference or agreed outcome.'))
        if order.state not in ('purchase', 'done'):
            raise UserError(_('Review quantities on a confirmed purchase order.'))
        supplier = bool(self.sale_id)
        if supplier and operation not in ('accept', 'dispute'):
            raise AccessError(_('Suppliers can accept the shortage or dispute the reported receipt.'))
        if not supplier and operation in ('accept', 'dispute'):
            raise AccessError(_('The supplying company must record its own response on the linked Sales Order.'))
        if operation == 'report':
            if state not in ('none', 'received') or not order._receipt_case_has_shortage():
                raise UserError(_('An open case already exists, or no short quantity remains.'))
            if not any(l.qty_received > 0 for l in order.order_line if not l.display_type):
                raise UserError(_('Validate the actual partial receipt before reporting a shortage.'))
            target = 'reported'
        elif operation in ('accept', 'dispute'):
            if state not in ('reported', 'disputed'):
                raise UserError(_('A branch shortage report is required before the supplier response.'))
            if operation == 'dispute' and not self.attachment_ids:
                raise UserError(_('Attach a delivery slip or photo supporting the full-delivery claim.'))
            target = 'accepted' if operation == 'accept' else 'disputed'
        elif operation in ('backorder', 'close'):
            if state != 'accepted':
                raise UserError(_('The supplier must accept the shortage before agreeing replacement or closure.'))
            target = 'backorder' if operation == 'backorder' else 'closed'
        elif operation == 'received':
            if state not in ('reported', 'disputed', 'accepted', 'backorder') or order._receipt_case_has_shortage():
                raise UserError(_('Validate the remaining actual receipt before resolving this case.'))
            target = 'received'
        else:
            raise UserError(_('Invalid review operation.'))
        files = []
        from odoo.tools.mimetypes import guess_mimetype
        from .delivery import _ALLOWED
        for attachment in self.attachment_ids:
            attachment.check_access('read')
            if attachment.create_uid != self.env.user or attachment.res_model != self._name or attachment.res_id != self.id:
                raise AccessError(_('Upload evidence directly into this review.'))
            if attachment.file_size > 10 * 1024 * 1024:
                raise UserError(_('Each evidence file must be at most 10 MB.'))
            if guess_mimetype(attachment.raw or b'') not in _ALLOWED:
                raise UserError(_('Evidence must be a photo or PDF.'))
            files.append((attachment.name, attachment.raw))
        if len(files) > 5:
            raise UserError(_('Attach at most five evidence files.'))
        label = dict(STATES)[target]
        body = '%s — %s\n%s\n%s' % (label, self.env.user.name, note, order.somot_receipt_case_summary)
        order.write(order._private_values({'somot_receipt_case_state': target, 'somot_receipt_case_note': note}))
        # Audit on both documents; no stock moves, invoices, payments or emails are created.
        for document in [order, self.sale_id] if self.sale_id else [order]:
            document.with_context(mail_create_nosubscribe=True, mail_post_autofollow=False,
                                  mail_notify_force_send=False).message_post(
                body=body, message_type='comment',
                subtype_xmlid='mail.mt_comment' if document._name == 'purchase.order' and document.somot_supplier_request else 'mail.mt_note',
                author_id=self.env.user.partner_id.id, attachments=files)
        return {'type': 'ir.actions.act_window_close'}

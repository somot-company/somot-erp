from markupsafe import Markup, escape
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, UserError
from odoo.tools.float_utils import float_compare
from .models import _PROTECTED

_PROTECTED.update({'somot_receipt_case_state', 'somot_receipt_case_note'})

STATES = [('none', 'No case'), ('reported', 'Short receipt reported'),
          ('disputed', 'Disputed delivery'), ('accepted', 'Supplier accepted shortage'),
          ('backorder', 'Replacement / backorder agreed'), ('closed', 'Shortage closed by agreement'),
          ('received', 'Resolved: receipt completed')]


def _fmt_qty_clean(val):
    return ('%g' % (val or 0.0))


def _render_receipt_alert_html(payload):
    if not payload:
        return False
    title = escape(payload.get('title') or _('Branch Receipt Alert'))
    meta = escape(payload.get('meta') or '')
    case_label = escape(payload.get('case_label') or '')
    note = escape(payload.get('note') or '')
    items = payload.get('items') or []
    badge_text = escape(
        _('%d items remaining', len(items)) if len(items) > 1
        else (_('1 item remaining') if len(items) == 1 else (payload.get('case_label') or _('Review')))
    )
    meta_html = Markup('<span class="sm-alert-meta">· %s</span>') % meta if meta else Markup('')
    case_html = Markup('<div class="sm-alert-case-line">%s</div>') % case_label if case_label else Markup('')
    note_html = Markup('<div class="sm-alert-note"><strong>%s:</strong> %s</div>') % (escape(_('Branch note')), note) if note else Markup('')
    table_html = Markup('')
    if items:
        rows = []
        for it in items:
            rows.append(Markup(
                '<tr>'
                '<td>%(product)s</td>'
                '<td class="is-num">%(ordered)s</td>'
                '<td class="is-num">%(received)s</td>'
                '<td class="is-short">%(remaining)s<span class="sm-alert-uom">%(uom)s</span></td>'
                '</tr>'
            ) % {
                'product': escape(it['product']),
                'ordered': escape(it['ordered']),
                'received': escape(it['received']),
                'remaining': escape(it['remaining']),
                'uom': escape(it['uom']),
            })
        open_attr = Markup(' open="open"') if len(items) <= 4 else Markup('')
        summary_label = escape(
            _('View %d remaining items', len(items)) if len(items) > 1 else _('View 1 remaining item')
        )
        table_html = Markup(
            '<details class="sm-alert-details"%(open)s>'
            '<summary>%(summary)s</summary>'
            '<div class="sm-alert-table-wrap">'
            '<table class="sm-alert-mini-table">'
            '<thead><tr><th>%(h_item)s</th><th class="is-num">%(h_ord)s</th><th class="is-num">%(h_recv)s</th><th class="is-num">%(h_rem)s</th></tr></thead>'
            '<tbody>%(rows)s</tbody>'
            '</table>'
            '</div>'
            '</details>'
        ) % {
            'open': open_attr,
            'summary': summary_label,
            'h_item': escape(_('Product')),
            'h_ord': escape(_('Ordered')),
            'h_recv': escape(_('Received')),
            'h_rem': escape(_('Remaining')),
            'rows': Markup('').join(rows),
        }
    return Markup(
        '<div class="sm-alert-box">'
        '<div class="sm-alert-head">'
        '<div class="sm-alert-head-main">'
        '<span class="sm-alert-dot" aria-hidden="true"></span>'
        '<span class="sm-alert-title">%(title)s</span>'
        '%(meta)s'
        '</div>'
        '<span class="sm-alert-badge">%(badge)s</span>'
        '</div>'
        '%(case)s%(note)s%(table)s'
        '</div>'
    ) % {
        'title': title,
        'meta': meta_html,
        'badge': badge_text,
        'case': case_html,
        'note': note_html,
        'table': table_html,
    }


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

    def _receipt_case_alert_payload(self):
        self.ensure_one()
        labels = dict(STATES)
        state = self.somot_receipt_case_state or 'none'
        items = []
        for line in self.order_line:
            if line.display_type or line.product_qty <= 0:
                continue
            diff = line.product_qty - line.qty_received
            if float_compare(line.qty_received, line.product_qty, precision_rounding=line.product_uom_id.rounding) < 0:
                items.append({
                    'product': line.product_id.display_name,
                    'ordered': _fmt_qty_clean(line.product_qty),
                    'received': _fmt_qty_clean(line.qty_received),
                    'remaining': _fmt_qty_clean(diff),
                    'uom': line.product_uom_id.name or '',
                })
        if not items and not self.somot_receipt_case_note and state == 'none':
            return None
        return {
            'title': _('Purchase receipt review'),
            'meta': f'{self.partner_id.display_name} · {self.name}',
            'case_label': labels.get(state, state) if state != 'none' else '',
            'note': self.somot_receipt_case_note or '',
            'items': items,
        }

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
    somot_branch_receipt_alert = fields.Boolean(compute='_compute_branch_receipt_alert')
    somot_branch_receipt_summary = fields.Text(compute='_compute_branch_receipt_alert')
    somot_branch_receipt_alert_html = fields.Html(compute='_compute_branch_receipt_alert', sanitize=False)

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

    def _branch_receipt_alert_payload(self):
        self.ensure_one()
        labels = dict(STATES)
        if (self.state != 'sale'
                or not self.env.user.has_group('sales_team.group_sale_salesman')
                or self.company_id not in self.env.companies):
            return None
        po = self._receipt_case_purchase()
        if not po or po.state not in ('purchase', 'done'):
            return None
        open_bo = po.picking_ids.filtered(
            lambda p: p.picking_type_code == 'incoming' and p.backorder_id and p.state not in ('done', 'cancel'))
        done_in = po.picking_ids.filtered(lambda p: p.picking_type_code == 'incoming' and p.state == 'done')
        partial = po.receipt_status == 'partial' and bool(done_in)
        open_case = po.somot_receipt_case_state in ('reported', 'disputed', 'backorder')
        if not (open_bo or partial or open_case):
            return None
        if open_bo:
            title = _('Branch backorder open')
            meta = f"{po.company_id.name} · {', '.join(open_bo.mapped('name'))}"
            header_text = _('Branch backorder open (%s): %s', po.company_id.name, ', '.join(open_bo.mapped('name')))
        elif partial:
            title = _('Branch partial receipt')
            meta = f'{po.company_id.name} · {po.name}'
            header_text = _('Branch partial receipt (%s · %s)', po.company_id.name, po.name)
        else:
            title = _('Branch receipt review')
            meta = f'{po.company_id.name} · {po.name}'
            header_text = ''
        case_label = _('Delivery review: %s', labels.get(po.somot_receipt_case_state, po.somot_receipt_case_state)) if open_case else ''
        items = []
        raw_lines = []
        for line in po.order_line:
            if line.display_type or line.product_qty <= 0:
                continue
            if float_compare(line.qty_received, line.product_qty, precision_rounding=line.product_uom_id.rounding) < 0:
                rem = line.product_qty - line.qty_received
                items.append({
                    'product': line.product_id.display_name,
                    'ordered': _fmt_qty_clean(line.product_qty),
                    'received': _fmt_qty_clean(line.qty_received),
                    'remaining': _fmt_qty_clean(rem),
                    'uom': line.product_uom_id.name or '',
                })
                raw_lines.append(_('%s: ordered %g | branch received %g | remaining %g %s',
                                   line.product_id.display_name, line.product_qty, line.qty_received,
                                   rem, line.product_uom_id.name))
        note = po.somot_receipt_case_note if (po.somot_receipt_case_note and open_case) else ''
        headers = [h for h in (header_text, case_label) if h]
        if note:
            raw_lines.append(_('Branch note: %s', note))
        return {
            'title': title,
            'meta': meta,
            'case_label': case_label,
            'note': note,
            'items': items,
            'summary_text': '\n'.join(headers + raw_lines),
        }

    def _compute_branch_receipt_alert(self):
        for sale in self:
            payload = sale._branch_receipt_alert_payload()
            if not payload:
                sale.somot_branch_receipt_alert = False
                sale.somot_branch_receipt_summary = False
                sale.somot_branch_receipt_alert_html = False
                continue
            sale.somot_branch_receipt_alert = True
            sale.somot_branch_receipt_summary = payload['summary_text']
            sale.somot_branch_receipt_alert_html = _render_receipt_alert_html(payload)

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
        linked_sale = self.sale_id
        if not linked_sale:
            candidate = self.env['sale.order'].sudo().search([('auto_purchase_order_id', '=', order.id)], limit=1)
            if (candidate and candidate.company_id != order.company_id
                    and order.partner_id.commercial_partner_id == candidate.company_id.partner_id.commercial_partner_id):
                linked_sale = candidate
        documents = [order, linked_sale] if linked_sale else [order]
        for document in documents:
            doc = document.sudo() if document._name == 'sale.order' and not self.sale_id else document
            doc.with_company(doc.company_id).with_context(
                mail_create_nosubscribe=True, mail_post_autofollow=False,
                mail_notify_force_send=False).message_post(
                body=body, message_type='comment',
                subtype_xmlid='mail.mt_comment' if doc._name == 'purchase.order' and doc.somot_supplier_request else 'mail.mt_note',
                author_id=self.env.user.partner_id.id, attachments=files)
        if linked_sale and not self.sale_id:
            sale_rec = linked_sale.sudo().with_company(linked_sale.company_id).with_context(
                mail_activity_quick_update=True, mail_create_nosubscribe=True, mail_notify_force_send=False)
            prefix = 'Branch Short Receipt [%s] ' % order.name
            if operation == 'report':
                summary = prefix + _('%s reported short receipt', order.company_id.name)
                users = self.env['res.users'].sudo().search([
                    ('company_ids', 'in', sale_rec.company_id.ids), ('share', '=', False)])
                for user in users:
                    target_so = sale_rec.with_user(user).with_context(allowed_company_ids=sale_rec.company_id.ids)
                    if not target_so.has_access('read') or not target_so.env.user.has_group('sales_team.group_sale_salesman'):
                        continue
                    tasks = sale_rec.activity_ids.filtered(lambda a: a.user_id == user and (a.summary or '').startswith(prefix))
                    if tasks:
                        tasks.write({'summary': summary, 'note': body})
                    else:
                        sale_rec.activity_schedule('mail.mail_activity_data_todo', user_id=user.id, summary=summary, note=body)
                    user._bus_send('simple_notification', {
                        'title': sale_rec.company_id.name, 'message': summary, 'type': 'warning', 'sticky': False})
            elif operation in ('received', 'closed'):
                sale_rec.activity_ids.filtered(lambda a: (a.summary or '').startswith(prefix)).action_done()
        return {'type': 'ir.actions.act_window_close'}

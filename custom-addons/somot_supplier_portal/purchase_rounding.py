import math

from odoo import api, fields, models, _
from odoo.exceptions import UserError, ValidationError


class PurchaseOrder(models.Model):
    _inherit = 'purchase.order'

    somot_show_supplier_line_total = fields.Boolean(compute='_compute_show_supplier_line_total')

    @api.depends('company_id.name')
    def _compute_show_supplier_line_total(self):
        for order in self:
            order.somot_show_supplier_line_total = bool(order.company_id) and order.company_id._somot_is_cwh()


class PurchaseOrderLine(models.Model):
    _inherit = 'purchase.order.line'

    somot_supplier_line_rounding = fields.Monetary(currency_field='currency_id', readonly=True)
    somot_supplier_line_total = fields.Monetary(
        string='Supplier Line Total', currency_field='currency_id',
        compute='_compute_supplier_line_total', inverse='_inverse_supplier_line_total',
        help='Enter the supplier’s rounded line total without VAT. Vendor bills inherit the adjustment.',
    )

    def _supplier_line_unrounded_total(self):
        self.ensure_one()
        return self.product_qty * self.price_unit * (1 - self.discount / 100)

    @api.depends('product_qty', 'price_unit', 'discount', 'currency_id', 'somot_supplier_line_rounding')
    def _compute_supplier_line_total(self):
        for line in self:
            amount = line._supplier_line_unrounded_total() + line.somot_supplier_line_rounding
            line.somot_supplier_line_total = line.currency_id.round(amount) if line.currency_id else amount

    def _inverse_supplier_line_total(self):
        for line in self:
            amount = line.somot_supplier_line_total
            if not math.isfinite(amount):
                raise ValidationError(_('Enter a valid supplier line total.'))
            base = line._supplier_line_unrounded_total()
            line.somot_supplier_line_rounding = (
                0 if line.currency_id.is_zero(amount - line.currency_id.round(base)) else amount - base
            )

    @api.onchange('somot_supplier_line_total')
    def _onchange_supplier_line_total(self):
        self._inverse_supplier_line_total()

    @api.depends('somot_supplier_line_rounding')
    def _compute_amount(self):
        return super()._compute_amount()

    def _prepare_base_line_for_taxes_computation(self):
        values = super()._prepare_base_line_for_taxes_computation()
        if self.somot_supplier_line_rounding and self.product_qty:
            values.update({
                'price_unit': self.somot_supplier_line_total / self.product_qty,
                'discount': 0.0,
            })
        return values

    def _prepare_account_move_line(self, move=False):
        values = super()._prepare_account_move_line(move)
        if not self.somot_supplier_line_rounding or not values.get('quantity'):
            return values
        currency = move.currency_id if move else self.currency_id
        date = move.date if move else fields.Date.today()
        adjusted_unit = self.currency_id._convert(
            self.somot_supplier_line_total / self.product_qty, currency, self.company_id, date, round=False,
        )
        # Difference of cumulative rounded totals avoids applying the entire PO adjustment on each receipt.
        old_qty = self.qty_invoiced
        new_qty = old_qty + self.qty_to_invoice
        target = currency.round(new_qty * adjusted_unit) - currency.round(old_qty * adjusted_unit)
        if move and move.move_type == 'in_refund':
            target = -target
        base = values['quantity'] * values['price_unit'] * (1 - values['discount'] / 100)
        values['somot_supplier_line_rounding'] = target - currency.round(base)
        return values

    @api.constrains('somot_supplier_line_rounding', 'product_qty', 'tax_ids', 'display_type', 'is_downpayment')
    def _check_supplier_line_rounding(self):
        for line in self.filtered('somot_supplier_line_rounding'):
            if not line.order_id.somot_show_supplier_line_total or line.display_type or line.is_downpayment:
                raise ValidationError(_('Supplier line totals can be adjusted only on CWH purchase order items.'))
            if line.product_qty <= 0 or not math.isfinite(line.somot_supplier_line_rounding):
                raise ValidationError(_('Enter a valid quantity and supplier line total.'))
            if line.tax_ids.filtered(lambda tax: tax.amount or tax.amount_type == 'group'):
                raise ValidationError(_('Supplier line rounding is available for lines without VAT. Check the taxes on this line.'))
            base_abs = abs(line._supplier_line_unrounded_total())
            limit = max(50.0, base_abs * 0.02)
            if abs(line.somot_supplier_line_rounding) > limit:
                raise ValidationError(_(
                    'Supplier line rounding (%.2f) exceeds allowed tolerance (max %.2f — 2%% or ₱50). '
                    'Update Unit Price or Quantity instead.',
                    line.somot_supplier_line_rounding, limit,
                ))

    def write(self, vals):
        if ({'somot_supplier_line_total', 'somot_supplier_line_rounding'}.intersection(vals)
                and self.filtered(lambda line: line.state not in ('draft', 'sent') or line.qty_invoiced)):
            raise UserError(_('Adjust supplier line totals on a draft purchase order before invoicing.'))
        return super().write(vals)

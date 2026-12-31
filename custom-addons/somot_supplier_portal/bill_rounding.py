import math
from contextlib import contextmanager

from odoo import api, fields, models, _
from odoo.exceptions import UserError, ValidationError


class AccountMove(models.Model):
    _inherit = 'account.move'

    somot_show_supplier_line_total = fields.Boolean(compute='_compute_show_supplier_line_total')

    @api.depends('move_type', 'company_id.name')
    def _compute_show_supplier_line_total(self):
        for move in self:
            move.somot_show_supplier_line_total = (
                move.move_type in ('in_invoice', 'in_refund')
                and bool(move.company_id) and move.company_id._somot_is_cwh()
            )

    def _prepare_product_base_line_for_taxes_computation(self, product_line):
        values = super()._prepare_product_base_line_for_taxes_computation(product_line)
        rounding = product_line.somot_supplier_line_rounding
        if (rounding and self.somot_show_supplier_line_total
                and product_line.display_type == 'product' and product_line.quantity):
            values.update({
                'price_unit': product_line.somot_supplier_line_total / product_line.quantity,
                'discount': 0.0,
            })
        return values

    @contextmanager
    def _sync_tax_lines(self, container):
        # Run after native base-line sync (which can keep supplied balances)
        # and before Odoo derives the payment terms from those balances.
        def products():
            return container['records'].filtered(
                lambda m: m.state == 'draft' and m.somot_show_supplier_line_total
            ).line_ids.filtered(lambda l: l.display_type == 'product')

        adjusted = set(products().filtered('somot_supplier_line_rounding').ids)
        with super()._sync_tax_lines(container):
            yield
        for line in products():
            if not line.somot_supplier_line_rounding and line.id not in adjusted:
                continue
            if line.tax_ids.filtered(lambda t: t.amount or t.amount_type == 'group'):
                continue
            amount = line.move_id.direction_sign * line.price_subtotal
            balance = line.company_currency_id.round(amount / line.currency_rate)
            if (line.currency_id.compare_amounts(line.amount_currency, amount)
                    or line.company_currency_id.compare_amounts(line.balance, balance)):
                line.with_context(skip_invoice_sync=True, skip_invoice_line_sync=True,
                                  check_move_validity=False).write({
                    'amount_currency': amount, 'balance': balance,
                })

    def _check_supplier_totals(self):
        for bill in self.filtered('somot_show_supplier_line_total'):
            products = bill.invoice_line_ids.filtered(lambda l: l.display_type == 'product')
            adjusted = products.filtered('somot_supplier_line_rounding')
            if not adjusted:
                continue
            compare = bill.currency_id.compare_amounts
            sign = bill.direction_sign
            for line in adjusted:
                expected = sign * line.somot_supplier_line_total
                if (compare(line.price_subtotal, line.somot_supplier_line_total)
                        or compare(line.amount_currency, expected)
                        or line.company_currency_id.compare_amounts(line.balance, expected / line.currency_rate)):
                    raise UserError(_('Check the rounded supplier total and accounting amount for %s.', line.name))
            terms = bill.line_ids.filtered(lambda l: l.display_type == 'payment_term')
            extras = bill.line_ids.filtered(lambda l: l.display_type in (
                'rounding', 'non_deductible_product', 'non_deductible_product_total'
            ) and not l.tax_repartition_line_id)
            expected = sum(products.mapped('price_subtotal')) + bill.amount_tax + sign * sum(extras.mapped('amount_currency'))
            if (compare(bill.amount_total, expected)
                    or compare(-sign * sum(terms.mapped('amount_currency')), bill.amount_total)):
                raise UserError(_('The bill total, product subtotals, taxes and payable do not agree. Review the draft before posting.'))

    def _post(self, soft=True):
        self._check_supplier_totals()
        return super()._post(soft=soft)


class AccountMoveLine(models.Model):
    _inherit = 'account.move.line'

    somot_supplier_line_rounding = fields.Monetary(
        string='Supplier Line Rounding', currency_field='currency_id', readonly=True,
    )
    somot_supplier_line_total = fields.Monetary(
        string='Supplier Line Total', currency_field='currency_id',
        compute='_compute_supplier_line_total', inverse='_inverse_supplier_line_total',
        help='Enter the supplier’s rounded line total on a draft CWH vendor bill with no VAT on this line.',
    )

    def _supplier_line_unrounded_total(self):
        self.ensure_one()
        return self.quantity * self.price_unit * (1 - self.discount / 100)

    @api.depends('quantity', 'price_unit', 'discount', 'currency_id', 'somot_supplier_line_rounding')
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
            base_rounded = line.currency_id.round(base)
            line.somot_supplier_line_rounding = 0 if line.currency_id.is_zero(amount - base_rounded) else amount - base

    @api.onchange('somot_supplier_line_total')
    def _onchange_supplier_line_total(self):
        self._inverse_supplier_line_total()

    @api.depends('somot_supplier_line_rounding')
    def _compute_totals(self):
        return super()._compute_totals()

    @api.constrains('somot_supplier_line_rounding', 'tax_ids', 'quantity', 'price_unit', 'discount', 'display_type')
    def _check_supplier_line_rounding(self):
        for line in self.filtered('somot_supplier_line_rounding'):
            if not line.move_id.somot_show_supplier_line_total or line.display_type != 'product':
                raise ValidationError(_('Supplier line totals can be adjusted only on CWH vendor bills and credit notes.'))
            if not line.quantity or not math.isfinite(line.somot_supplier_line_rounding):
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
                and self.filtered(lambda line: line.parent_state != 'draft')):
            raise UserError(_('Adjust supplier line totals on a draft bill.'))
        return super().write(vals)

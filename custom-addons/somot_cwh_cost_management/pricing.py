from odoo import _, api, fields, models
from odoo.exceptions import UserError
from odoo.addons.somot_cwh_employee_paid.purchase import cwh
from .ledger import costs, po_cost


def internal(pl):
    if not pl or not cwh(pl.company_id.sudo()):
        return False
    branches = pl.env["res.company"].sudo().search([("parent_id", "!=", False)])
    partners = branches.partner_id.with_company(pl.company_id)
    return pl in partners.mapped("specific_property_product_pricelist")


def quote(product, base, uom, company, currency, date):
    if base <= 0:
        raise UserError(_("Missing CWH cost for %s. Review Cost Management.", product.display_name))
    amount = product.uom_id._compute_price(base * 1.2, uom or product.uom_id)
    price = company.currency_id._convert(amount, currency, company, date)
    if price <= 0:
        raise UserError(_("The price for %s rounds to zero. Check its sales unit.", product.display_name))
    return price


class Product(models.Model):
    _inherit = "product.product"

    somot_cost_data = fields.Json(compute="_compute_cost_data", groups="purchase.group_purchase_manager")

    @api.depends_context("company", "uid")
    @api.depends("standard_price", "uom_id")
    def _compute_cost_data(self):
        rows = costs(self.sudo()) if cwh(self.env.company) else {}
        for product in self:
            product.somot_cost_data = rows.get(product.id, {})


class Rule(models.Model):
    _inherit = "product.pricelist.item"

    def _compute_price(self, product, quantity, uom, date, currency=None, **kwargs):
        if (self and self.base == "standard_price" and self.compute_price == "formula"
                and internal(self.pricelist_id)):
            company = self.pricelist_id.company_id.sudo()
            p = product.sudo().with_company(company)
            if p._name == "product.template":
                p = p.product_variant_id
            if p and p.type == "consu":
                return quote(p, p.somot_cost_data["base"], uom, company,
                             currency or self.pricelist_id.currency_id, date)
        return super()._compute_price(product, quantity, uom, date, currency=currency, **kwargs)


class Wizard(models.TransientModel):
    _inherit = "somot.draft.wizard"

    def _prepare_copy_line(self, line, values):
        values = super()._prepare_copy_line(line, values)
        if self.purchase_id and self.target == "sale" and cwh(self.env.company):
            source = self.purchase_id.order_line.filtered(
                lambda l: not l.display_type and not l.is_downpayment and l.product_qty > 0)
            idx = self.line_ids.ids.index(line.id)
            if idx >= len(source) or source[idx].product_id != line.product_id:
                raise UserError(_("The purchase lines changed. Reopen Create Draft."))
            if internal(self.partner_id.property_product_pricelist):
                values["somot_cost_line_id"] = source[idx].id
        return values


class SaleLine(models.Model):
    _inherit = "sale.order.line"

    somot_cost_line_id = fields.Many2one("purchase.order.line", copy=False,
                                        readonly=True, check_company=True, ondelete="set null")

    def _get_display_price(self):
        source = self.somot_cost_line_id
        if (source and cwh(self.company_id) and internal(self.order_id.pricelist_id)
                and self.product_id == source.product_id and source.order_id.state != "cancel"):
            product = self.product_id.sudo().with_company(self.company_id)
            data = product.somot_cost_data
            base = max(po_cost(source), data["avg"]) or data["base"]
            return quote(product, base, self.product_uom_id, self.company_id,
                         self.order_id.currency_id, self._get_order_date())
        return super()._get_display_price()

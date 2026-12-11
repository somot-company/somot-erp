from datetime import timedelta

from odoo.http import request

from odoo import api, fields, models
from odoo.addons.somot_cwh_employee_paid.purchase import cwh
from .ledger import day

MANAGER = "purchase.group_purchase_manager"
OPTIONS = dict(compute="_compute_cwh_report", groups=MANAGER)


class Product(models.Model):
    _inherit = "product.product"

    cwh_last = fields.Float("Last Purchase", digits=(16, 4), **OPTIONS)
    cwh_date = fields.Date("Last Purchase Date", **OPTIONS)
    cwh_avg = fields.Float("Moving Average", digits=(16, 4), **OPTIONS)
    cwh_qty = fields.Float("Pricing Qty", digits="Product Unit", **OPTIONS)
    cwh_base = fields.Float("Pricing Cost", digits=(16, 4), **OPTIONS)
    cwh_price = fields.Float("Branch Price", digits=(16, 2), **OPTIONS)
    cwh_delta = fields.Float("Change (%)", digits=(16, 2), **OPTIONS)
    cwh_filter = fields.Char(search="_search_cwh_filter", **OPTIONS)

    @api.depends_context("company", "uid")
    @api.depends("somot_cost_data")
    def _compute_cwh_report(self):
        for product in self:
            data = product.somot_cost_data
            for key in ("last", "date", "avg", "qty", "base", "delta"):
                product["cwh_" + key] = data.get(key, False)
            product.cwh_price = self.env.company.currency_id.round(product.cwh_base * 1.2)
            product.cwh_filter = False

    @api.model
    def _search_cwh_filter(self, operator, value):
        if operator not in ("in", "="):
            return NotImplemented
        if not cwh(self.env.company) or not self.env.user.has_group(MANAGER):
            return [("id", "=", 0)]
        limit = day(self, fields.Datetime.now()) - timedelta(days=30)
        checks = {
            "missing": lambda p: not p.cwh_base,
            "up": lambda p: p.cwh_delta > 0,
            "down": lambda p: p.cwh_delta < 0,
            "large": lambda p: abs(p.cwh_delta) > 10.000001,
            "old": lambda p: not p.cwh_date or p.cwh_date < limit,
        }
        keys = [value] if isinstance(value, str) else value
        products = self.search([("type", "=", "consu"), ("company_id", "in", [False, self.env.company.id])])
        ids = set()
        for key in keys:
            if key in checks:
                ids.update(products.filtered(checks[key]).ids)
            elif key == "below":
                lines = self.env["sale.order.line"].sudo().search([
                    ("company_id", "=", self.env.company.id), ("state", "in", ["draft", "sent"]),
                    ("product_id", "in", products.ids), ("product_uom_qty", ">", 0)])
                from .pricing import internal
                for line in lines:
                    if internal(line.order_id.pricelist_id):
                        product = line.product_id
                        amount = line.currency_id._convert(line.price_subtotal / line.product_uom_qty,
                            self.env.company.currency_id, self.env.company, line.order_id.date_order)
                        if self.env.company.currency_id.compare_amounts(
                                amount, product.uom_id._compute_price(product.cwh_price, line.product_uom_id)) < 0:
                            ids.add(product.id)
        return [("id", "in", list(ids))]


class Menu(models.Model):
    _inherit = "ir.ui.menu"

    def _cost_menu_company(self):
        # The GET menu endpoint can lack the RPC company context. Mirror web/core/user.js
        # without changing the request environment or trusting unassigned companies.
        if self.env.context.get("allowed_company_ids") or not request:
            return self.env.company
        raw = request.httprequest.cookies.get("cids", "")
        if not raw:
            return self.env.company
        try:
            ids = [int(part) for part in raw.replace(",", "-").split("-")]
        except ValueError:
            return self.env.company
        allowed = self.env.user.company_ids
        if not set(ids).issubset(allowed.ids):
            return self.env.company
        return allowed.browse(ids[0])

    @api.model
    def load_menus(self, debug):
        menus = super().load_menus(debug)
        if cwh(self._cost_menu_company()):
            return menus
        hidden = self.env.ref("somot_cwh_cost_management.menu_cost", raise_if_not_found=False)
        if not hidden or hidden.id not in menus:
            return menus
        return {k: dict(v, children=[i for i in v["children"] if i != hidden.id])
                if hidden.id in v["children"] else v for k, v in menus.items() if k != hidden.id}

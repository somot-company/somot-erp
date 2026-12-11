from odoo import api, fields, models, _
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_cwh_employee_paid.purchase import cwh
from odoo.addons.somot_supplier_portal.cwh_order import _APPROVAL

_LINK = object()


def check_scope(records):
    company = records.env.company
    if not cwh(company) or not records.env.user.has_group("base.group_user"):
        raise AccessError(_("Switch to Central Warehouse to create linked drafts."))
    records.check_access("read")
    if not records or any(r.company_id != company for r in records):
        raise AccessError(_("Select only documents owned by the active CWH company."))


def linked(source, target, field):
    source.ensure_one()
    check_scope(source)
    return {"type": "ir.actions.act_window", "name": _("Linked Orders"),
            "res_model": target, "view_mode": "list,form", "domain": [
                ("company_id", "=", source.company_id.id), (field, "in", source.ids)],
            "context": {"create": False}}


class DraftSource(models.AbstractModel):
    _name = "somot.draft.source"
    _description = "CWH order copying controls"

    can_copy_cwh_order = fields.Boolean(compute="_compute_can_copy_cwh_order")

    @api.depends_context("company", "uid")
    @api.depends("company_id", "state")
    def _compute_can_copy_cwh_order(self):
        for doc in self:
            doc.can_copy_cwh_order = bool(
                cwh(self.env.company) and doc.company_id == self.env.company
                and doc.state != "cancel" and self.env.user.has_group("base.group_user")
            )

    def _check_copy_fields(self, vals):
        if self.env.context.get("somot_draft_link") is not _LINK and any(
            key.startswith("somot_from_") and val for key, val in vals.items()
        ):
            raise AccessError(_("Use Create Draft to link an order to its source."))

    @api.model_create_multi
    def create(self, vals_list):
        if any(k.startswith("default_somot_from_") for k in self.env.context):
            raise AccessError(_("Draft source links cannot be supplied as defaults."))
        for vals in vals_list:
            self._check_copy_fields(vals)
        return super().create(vals_list)

    def write(self, vals):
        if self.env.context.get("somot_draft_link") is not _LINK and any(
            key.startswith("somot_from_") for key in vals
        ):
            raise AccessError(_("Draft source links cannot be changed."))
        return super().write(vals)


class Sale(models.Model):
    _name = "sale.order"
    _inherit = ["sale.order", "somot.draft.source"]

    _one_active_request_draft = models.UniqueIndex(
        "(somot_from_request_id) WHERE somot_from_request_id IS NOT NULL AND state != 'cancel'",
        "This branch request already has a live quotation.",
    )

    somot_from_purchase_id = fields.Many2one("purchase.order", string="Source CWH PO", readonly=True, copy=False)
    somot_from_request_id = fields.Many2one("somot.cwh.order.request", string="Source request", readonly=True, copy=False, index=True)

    def action_cwh_linked_purchases(self):
        return linked(self, "purchase.order", "somot_from_sale_id")

    def action_cwh_purchase_draft(self):
        self.ensure_one()
        return self.env["somot.draft.wizard"]._open(self, "purchase")

    def write(self, vals):
        if "auto_purchase_order_id" in vals and self.env.context.get("somot_cwh_approval") is not _APPROVAL and self.filtered("somot_from_request_id"):
            raise AccessError(_("Only request approval can link the branch purchase."))
        if vals.get("state") in ("sale", "done") or "company_id" in vals or "partner_id" in vals:
            for sale in self.filtered("somot_from_request_id"):
                req = sale.sudo().somot_from_request_id
                if vals.get("company_id", sale.company_id.id) != req.company_id.id or (
                    vals.get("partner_id", sale.partner_id.id) != req.branch_id.partner_id.id
                ):
                    raise UserError(_("Keep the original CWH and requesting branch on this quotation."))
                if vals.get("state") in ("sale", "done") and (
                    req.state != "approved" or sale.sudo().auto_purchase_order_id != req.purchase_id
                ):
                    raise UserError(_("Approve the original request in CWH Order Requests first."))
        return super().write(vals)


class Purchase(models.Model):
    _name = "purchase.order"
    _inherit = ["purchase.order", "somot.draft.source"]

    somot_from_sale_id = fields.Many2one("sale.order", string="Source CWH SO", readonly=True, copy=False)
    somot_from_request_ids = fields.Many2many("somot.cwh.order.request", "somot_po_draft_request_rel",
        "po_id", "request_id", string="Source requests", readonly=True, copy=False)

    def action_cwh_linked_sales(self):
        return linked(self, "sale.order", "somot_from_purchase_id")

    def action_cwh_sale_draft(self):
        self.ensure_one()
        return self.env["somot.draft.wizard"]._open(self, "sale")

    def _inter_company_create_sale_order(self, dest_company):
        # Only the existing, explicit branch approval can adopt a provisional quotation.
        if self.env.context.get("somot_cwh_approval") is not _APPROVAL or not cwh(dest_company):
            return super()._inter_company_create_sale_order(dest_company)
        self.ensure_one()
        sale = self.env["sale.order"].sudo().search([
            ("somot_from_request_id.purchase_id", "=", self.id),
            ("company_id", "=", dest_company.id), ("state", "!=", "cancel"),
        ])
        if not sale:
            return super()._inter_company_create_sale_order(dest_company)
        if len(sale) != 1:
            raise UserError(_("Keep only one active draft quotation for this request."))
        self.env.cr.execute("SELECT id FROM sale_order WHERE id=%s FOR UPDATE", [sale.id])
        sale.invalidate_recordset()
        mismatch = _("Review quotation %s. Match the branch, approved quantities, units and prices, or cancel that draft before approval.", sale.name)
        if (sale.state not in ("draft", "sent") or sale.auto_purchase_order_id
                or sale.partner_id != self.company_id.partner_id or sale.currency_id != self.currency_id
                or sale.pricelist_id.id != self.env.context["somot_cwh_pricelist_id"]
                or dest_company.sale_auto_validation):
            raise UserError(mismatch)
        self._check_intercompany_product(dest_company)
        lines = sale.order_line.filtered(lambda l: not l.display_type)
        for line in self.order_line.filtered(lambda l: not l.display_type):
            match = lines.filtered(lambda l: l.product_id == line.product_id
                and l.product_uom_id == line.product_uom_id
                and not l.product_uom_id.compare(l.product_uom_qty, line.product_qty)
                and not l.discount and not line.discount
                and not self.currency_id.compare_amounts(l.price_subtotal, line.price_subtotal)
                and not self.currency_id.compare_amounts(l.price_total, line.price_total))[:1]
            if not match:
                raise UserError(mismatch)
            match.write({"auto_purchase_line_id": line.id})
            lines -= match
        if lines:
            raise UserError(mismatch)
        sale.write({"auto_purchase_order_id": self.id, "client_order_ref": self.name})
        if not self.partner_ref:
            self.partner_ref = sale.name
        self._message_post_purchase_and_sale_link(sale)
        return sale


class Request(models.Model):
    _inherit = "somot.cwh.order.request"

    def action_cwh_purchase_draft(self):
        return self.env["somot.draft.wizard"]._open(self, "purchase")

    def action_cwh_sale_draft(self):
        self.ensure_one()
        return self.env["somot.draft.wizard"]._open(self, "sale")

    def action_cwh_linked_purchases(self):
        return linked(self, "purchase.order", "somot_from_request_ids")

    def action_cwh_linked_sales(self):
        return linked(self, "sale.order", "somot_from_request_id")

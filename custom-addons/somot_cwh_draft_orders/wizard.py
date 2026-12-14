import hashlib
import math
from collections import defaultdict

from odoo import api, fields, models, Command, _
from odoo.exceptions import UserError, AccessError
from odoo.tools import SQL

from .orders import check_scope, _LINK

REQUEST = "somot.cwh.order.request"
PO = "purchase.order"
SO = "sale.order"


class DraftWizard(models.TransientModel):
    _name = "somot.draft.wizard"
    _description = "Create CWH draft order"

    target = fields.Selection([("purchase", "Purchase Order"), ("sale", "Sales Order")], required=True, readonly=True)
    purchase_id = fields.Many2one(PO, readonly=True)
    sale_id = fields.Many2one(SO, readonly=True)
    request_ids = fields.Many2many(REQUEST, readonly=True)
    partner_id = fields.Many2one("res.partner", string="Partner")
    sources = fields.Text(readonly=True)
    snapshot = fields.Char(readonly=True)
    previous = fields.Text(readonly=True)
    acknowledge = fields.Boolean(string="I want another draft from these sources")
    line_ids = fields.One2many("somot.draft.line", "wizard_id")
    used = fields.Boolean(readonly=True)

    @api.model
    def _collect(self, docs, target, lock=False):
        check_scope(docs)
        purchase = target == "purchase"
        if not self.env[PO if purchase else SO].has_access("create"):
            raise AccessError(_("You need permission to create the destination order."))
        requests = docs._name == REQUEST
        if not (requests and purchase):
            docs.ensure_one()
        if not requests and docs._name != (SO if purchase else PO):
            raise UserError(_("Select the correct source document."))
        if len(docs) != len(set(docs.ids)):
            raise UserError(_("Select each request once."))
        if lock:
            if requests:
                for r in docs.sorted(lambda r: r.sudo().purchase_id.id):
                    r._check_reviewer()
                    if r.state == "pending":
                        r._lock_pending_order()
            else:
                table = "purchase_order" if docs._name == PO else "sale_order"
                self.env.cr.execute(SQL("SELECT id FROM %s WHERE id=%s FOR UPDATE", SQL.identifier(table), docs.id))
            docs.invalidate_recordset()
            check_scope(docs)
        rows, names, trace = [], [], []
        for doc in docs.sorted("id"):
            if requests:
                doc._check_reviewer()
                if doc.state not in ("pending", "approved") or (not purchase and doc.state != "pending"):
                    raise UserError(_("Use pending requests for sales. Only pending or approved requests can be purchased."))
                label = "%s / %s" % (doc.branch_id.name, doc.name)
                lines = doc.line_ids
            else:
                if doc.state == "cancel":
                    raise UserError(_("Cancelled orders cannot be used."))
                label = doc.name
                lines = doc.order_line.filtered(lambda l: not l.display_type and not l.is_downpayment)
            names.append(label)
            trace.append((doc.id, doc.state, label))
            start = len(rows)
            for line in lines:
                product = line.product_id
                unit = line.uom_id if requests else line.product_uom_id
                qty = line.approved_qty if requests else (
                    line.product_uom_qty if purchase else line.product_qty)
                if not qty:
                    continue
                if not unit or not product or not math.isfinite(qty) or qty < 0:
                    raise UserError(_("Check the product, quantity and unit on %s.", label))
                if product.company_id and product.company_id != self.env.company:
                    raise UserError(_("Product %s is not shared with CWH.", product.display_name))
                trace.append((line.id, product.id, unit.id, qty))
                if not purchase and unit not in (product.uom_id | product.uom_ids):
                    if requests:
                        raise UserError(_("Enable the requested sales unit on %s first.", product.display_name))
                    qty = unit._compute_quantity(qty, product.uom_id, round=False)
                    unit = product.uom_id
                rows.append((product.id, unit.id, qty))
            if len(rows) == start:
                raise UserError(_("No positive product quantities on %s.", label))
        if len(docs) > 1:
            groups = defaultdict(list)
            for pid, uid, qty in rows:
                groups[pid, uid].append(qty)
            rows = [(pid, uid, math.fsum(qs)) for (pid, uid), qs in groups.items()]
        field = "somot_from_request_ids" if requests and purchase else (
            "somot_from_request_id" if requests else "somot_from_sale_id" if purchase else "somot_from_purchase_id")
        domain = [("company_id", "=", self.env.company.id), (field, "in", docs.ids), ("state", "!=", "cancel")]
        existing = self.env[PO if purchase else SO].sudo().search(domain)
        if requests and not purchase and existing:
            raise UserError(_("A quotation already exists for this request. Open it from Linked Orders."))
        visible = existing.sudo(False)._filtered_access("read") if existing else existing
        previous = ", ".join(visible.mapped("name")) or (_("Another linked document exists.") if existing else "")
        return rows, ", ".join(names), hashlib.sha256(repr(trace).encode()).hexdigest(), previous, field

    @api.model
    def _open(self, docs, target):
        rows, names, snapshot, previous, field = self._collect(docs, target)
        values = dict(target=target, sources=names, snapshot=snapshot, previous=previous,
            line_ids=[Command.create(dict(product_id=p, uom_id=u, quantity=q)) for p, u, q in rows])
        if docs._name == REQUEST:
            values["request_ids"] = [Command.set(docs.ids)]
            if target == "sale":
                values["partner_id"] = docs.branch_id.sudo().partner_id.id
        else:
            values["purchase_id" if docs._name == PO else "sale_id"] = docs.id
        wizard = self.create(values)
        return {"type": "ir.actions.act_window", "res_model": self._name, "res_id": wizard.id,
                "view_mode": "form", "target": "new",
                "name": _("Create Consolidated PO") if len(docs) > 1 else _("Create Draft")}

    def _prepare_copy_line(self, line, values):
        return values

    def action_create(self):
        self.ensure_one()
        self.check_access("write")
        self.env.cr.execute("SELECT id FROM somot_draft_wizard WHERE id=%s FOR UPDATE", [self.id])
        self.invalidate_recordset()
        if self.used or sum(bool(x) for x in (self.purchase_id, self.sale_id, self.request_ids)) != 1:
            raise UserError(_("Open a new draft wizard from the source."))
        docs = self.purchase_id or self.sale_id or self.request_ids
        rows, names, snapshot, previous, field = self._collect(docs, self.target, lock=True)
        if snapshot != self.snapshot or previous != (self.previous or ""):
            raise UserError(_("Source quantities or linked orders changed. Reopen Create Draft."))
        if previous and not self.acknowledge:
            raise UserError(_("Review the existing orders and tick the confirmation to create another draft."))
        partner = self.partner_id
        if not partner or not partner.active:
            raise UserError(_("Select an active customer or vendor."))
        partner.check_access("read")
        purchase = self.target == "purchase"
        if not purchase and self.request_ids and partner != docs.branch_id.sudo().partner_id:
            raise UserError(_("Use the requesting branch as the customer."))
        if partner.commercial_partner_id == self.env.company.partner_id.commercial_partner_id:
            raise UserError(_("Select a partner other than CWH."))
        if partner.company_id and partner.company_id != self.env.company:
            raise UserError(_("Select a contact shared with CWH."))
        qty_field = "product_qty" if purchase else "product_uom_qty"
        commands = []
        available = [(p, u) for p, u, q in rows]
        for line in self.line_ids.filtered("selected"):
            product, unit, qty = line.product_id, line.uom_id, line.quantity
            key = (product.id, unit.id)
            if key not in available or not math.isfinite(qty) or qty <= 0 or unit.is_zero(qty):
                raise UserError(_("Choose original products and units with positive quantities."))
            available.remove(key)
            if not product.active or not unit.active or not (product.purchase_ok if purchase else product.sale_ok):
                raise UserError(_("Deselect %s or enable it for this order type.", product.display_name))
            values = {"product_id": product.id, "product_uom_id": unit.id, qty_field: qty}
            commands.append(Command.create(self._prepare_copy_line(line, values)))
        if not commands:
            raise UserError(_("Select at least one item."))
        # Recompute partner terms, pricelist/vendor cost, fiscal position and taxes in CWH.
        model = self.env[PO if purchase else SO].with_context(
            {}, allowed_company_ids=[self.env.company.id], lang=self.env.lang, tz=self.env.user.tz,
            mail_create_nosubscribe=True)
        vals = dict(company_id=self.env.company.id, partner_id=partner.id, origin=names,
                    state="draft", order_line=commands)
        if not purchase:
            pricelist = partner.with_company(self.env.company).property_product_pricelist
            if not pricelist or not pricelist.active or (pricelist.company_id and pricelist.company_id != self.env.company):
                raise UserError(_("Set an active CWH pricelist on this customer."))
            vals["pricelist_id"] = pricelist.id
        order = model.create(vals)
        if order.state != "draft" or len(order.order_line) != len(commands):
            raise UserError(_("The destination must be an unconfirmed draft with the selected lines."))
        for line, cmd in zip(order.order_line, commands):
            if (line.product_uom_id not in line.allowed_uom_ids or line.product_id.id != cmd[2]["product_id"] or line.product_uom_id.id != cmd[2]["product_uom_id"]
                    or line.product_uom_id.compare(line[qty_field], cmd[2][qty_field])):
                raise UserError(_("The destination changed a product, quantity or unit. Check its configuration."))
        link = [Command.set(docs.ids)] if field == "somot_from_request_ids" else docs.id
        order.with_context(somot_draft_link=_LINK).write({field: link})
        self.used = True
        return {"type": "ir.actions.act_window", "res_model": order._name, "res_id": order.id,
                "view_mode": "form", "target": "current", "name": order.name}


class DraftLine(models.TransientModel):
    _name = "somot.draft.line"
    _description = "CWH draft items"
    _order = "id"

    wizard_id = fields.Many2one("somot.draft.wizard", required=True, ondelete="cascade")
    selected = fields.Boolean(default=True, string="Include")
    product_id = fields.Many2one("product.product", required=True, readonly=True)
    uom_id = fields.Many2one("uom.uom", required=True, readonly=True, string="Unit")
    quantity = fields.Float(required=True, digits="Product Unit")

from odoo import _, api, fields, models, Command
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_cwh_employee_paid.purchase import cwh

_LINK = object()
_PREP = object()

CWH_RECEIPT_STAGES = [
    ("none", ""),
    ("waiting_cwh", "Waiting CWH"),
    ("dispatched", "CWH Dispatched"),
    ("backorder_wait", "Backorder · Wait CWH"),
    ("backorder_dispatched", "CWH Dispatched · Backorder"),
    ("received", "Received"),
]


class Purchase(models.Model):
    _inherit = "purchase.order"

    somot_dispatch_sale_id = fields.Many2one("sale.order", copy=False, readonly=True,
                                             ondelete="restrict", string="CWH dispatch")
    somot_cwh_receipt_stage = fields.Selection(
        CWH_RECEIPT_STAGES, string="CWH Delivery",
        compute="_compute_somot_cwh_receipt_info", search="_search_somot_cwh_receipt_stage",
    )
    somot_pending_receipt_id = fields.Many2one(
        "stock.picking", string="Pending Receipt", compute="_compute_somot_cwh_receipt_info",
    )
    somot_pending_receipt_summary = fields.Char(
        string="Delivery Status Summary", compute="_compute_somot_cwh_receipt_info",
    )
    somot_receipt_revision = fields.Integer(copy=False, readonly=True)
    _one_dispatch = models.Constraint("UNIQUE(somot_dispatch_sale_id)", "This CWH order already has a branch PO.")

    def _somot_linked_cwh_sale(self):
        self.ensure_one()
        sale = self.sudo().intercompany_sale_order_id or self.sudo().somot_dispatch_sale_id
        if (sale and sale.company_id != self.company_id and cwh(sale.company_id)
                and self.partner_id.commercial_partner_id == sale.company_id.partner_id.commercial_partner_id):
            return sale
        return self.env["sale.order"].sudo().browse()

    def _compute_somot_cwh_receipt_info(self):
        for order in self:
            order.somot_cwh_receipt_stage = "none"
            order.somot_pending_receipt_id = False
            order.somot_pending_receipt_summary = False
            if order.state not in ("purchase", "done"):
                continue
            incoming = order.picking_ids.filtered(lambda p: p.picking_type_code == "incoming" and p.state != "cancel")
            open_in = incoming.filtered(lambda p: p.state != "done")
            open_bo = open_in.filtered("backorder_id")
            assigned_in = open_in.filtered(lambda p: p.state == "assigned")
            pending = (open_bo.sorted("id", reverse=True)[:1]
                       or assigned_in.sorted("id")[:1]
                       or open_in.sorted("id")[:1])
            order.somot_pending_receipt_id = pending
            sale = order._somot_linked_cwh_sale()
            if not sale:
                continue
            done_in = incoming.filtered(lambda p: p.state == "done")
            cwh_done_out = sale.picking_ids.filtered(
                lambda p: p.picking_type_code == "outgoing" and p.state == "done")
            if not open_in and order.receipt_status == "full":
                order.somot_cwh_receipt_stage = "received"
                continue
            remaining = sum(
                max(0.0, line.product_qty - line.qty_received)
                for line in order.order_line if not line.display_type and line.product_qty > 0
            )
            rem_text = f"{remaining:,.4f}".rstrip("0").rstrip(".") if remaining > 0 else ""
            if open_bo or (done_in and open_in):
                latest_in = max((p.date_done for p in done_in if p.date_done), default=None)
                latest_out = max((p.date_done for p in cwh_done_out if p.date_done), default=None)
                if latest_out and (not latest_in or latest_out > latest_in):
                    order.somot_cwh_receipt_stage = "backorder_dispatched"
                    order.somot_pending_receipt_summary = _(
                        "%s · Pantry dispatched replacement (%s remaining) — open receipt to validate.",
                        pending.name, rem_text or _("backorder"),
                    )
                else:
                    order.somot_cwh_receipt_stage = "backorder_wait"
                    order.somot_pending_receipt_summary = _(
                        "%s · Backorder open (%s remaining) — waiting for Pantry replacement dispatch.",
                        pending.name, rem_text or _("pending"),
                    )
            elif cwh_done_out:
                order.somot_cwh_receipt_stage = "dispatched"
                order.somot_pending_receipt_summary = _(
                    "%s · Pantry dispatched goods — open receipt to check and validate.",
                    pending.name if pending else order.name,
                )
            else:
                order.somot_cwh_receipt_stage = "waiting_cwh"

    @api.model
    def _search_somot_cwh_receipt_stage(self, operator, value):
        targets = {value} if isinstance(value, str) else set(value or ())
        candidates = self.search([("state", "in", ("purchase", "done"))])
        matched = [
            po.id for po in candidates
            if (po.somot_cwh_receipt_stage in targets if operator in ("=", "in")
                else po.somot_cwh_receipt_stage not in targets)
        ]
        return [("id", "in", matched)]

    def action_open_pending_receipt(self):
        self.ensure_one()
        self.check_access("read")
        if not self.env.user.has_group("stock.group_stock_user"):
            raise AccessError(_("Inventory access is required to open warehouse receipts."))
        picking = self.somot_pending_receipt_id
        if not picking:
            raise UserError(_("No pending receipt remains for %s.", self.name))
        picking.check_access("read")
        return {
            "type": "ir.actions.act_window",
            "name": picking.display_name,
            "res_model": "stock.picking",
            "res_id": picking.id,
            "view_mode": "form",
            "views": [(False, "form")],
            "target": "current",
        }

    @api.model_create_multi
    def create(self, vals_list):
        if self.env.context.get("somot_dispatch_token") is not _LINK and (
                self.env.context.get("default_somot_dispatch_sale_id")
                or any(v.get("somot_dispatch_sale_id") for v in vals_list)):
            raise AccessError(_("Only CWH confirmation can link a dispatch."))
        return super().create(vals_list)

    def write(self, vals):
        if "somot_dispatch_sale_id" in vals:
            raise AccessError(_("Dispatch links cannot be changed."))
        return super().write(vals)

    def _inter_company_create_sale_order(self, dest_company):
        self.ensure_one()
        sale = self.sudo().somot_dispatch_sale_id
        if not sale:
            return super()._inter_company_create_sale_order(dest_company)
        if (sale.auto_purchase_order_id != self or sale.company_id != dest_company
                or sale._dispatch_branch() != self.company_id or sale.state != "sale"):
            raise UserError(_("Check the existing CWH sale link before confirming."))
        return sale


class Sale(models.Model):
    _inherit = "sale.order"

    def _dispatch_branch(self):
        self.ensure_one()
        companies = self.env["res.company"].sudo()
        if not cwh(self.company_id):
            return companies
        return companies.search([("parent_id.name", "=", "So Mot - Restaurants"),
                                 ("partner_id", "=", self.partner_id.id)])

    def action_confirm(self):
        pending = self.filtered(lambda s: s.state in ("draft", "sent"))
        if not self.env.context.get("somot_allow_zero_price"):
            for sale in pending.filtered(lambda s: cwh(s.company_id) and s._dispatch_branch()):
                zero_lines = sale.order_line.filtered(
                    lambda l: not l.display_type and not l.is_downpayment
                    and (l.product_uom_qty or 0.0) > 0.0 and (l.price_unit or 0.0) <= 0.0
                )
                if zero_lines:
                    names = ", ".join(zero_lines.mapped("product_id.display_name")[:10])
                    raise UserError(_(
                        "Cannot confirm internal CWH order %s with ₱0 unit price on: %s. "
                        "Set an approved sales price first.",
                        sale.name, names,
                    ))
        result = super().action_confirm()
        for sale in pending.sudo().filtered(lambda s: s.state == "sale" and cwh(s.company_id)):
            if sale._dispatch_branch():
                po = sale._ensure_branch_purchase()
                if not po.somot_dispatch_sale_id:
                    sale._dispatch_notice(shipped=False)
        return result

    def _action_cancel(self):
        # OCA calls action_cancel again from PO cancellation. Only process live SOs.
        linked = self.sudo().filtered(lambda s: s.state == "sale" and cwh(s.company_id)
                                      and s.auto_purchase_order_id.somot_dispatch_sale_id == s)
        for sale in linked:
            po = sale.auto_purchase_order_id
            if (sale.picking_ids | po.picking_ids).filtered(lambda p: p.state == "done"):
                raise UserError(_("Goods have moved for %s. Review returns before cancellation.", sale.name))
        result = super()._action_cancel()
        for sale in linked:
            po = sale.auto_purchase_order_id.with_company(sale.auto_purchase_order_id.company_id)
            po.button_cancel()
            prefix = "CWH [%s] " % sale.name
            po.picking_ids.activity_ids.filtered(lambda a: (a.summary or "").startswith(prefix)).unlink()
        return result

    def _ensure_branch_purchase(self):
        self.ensure_one()
        branch = self._dispatch_branch()
        if len(branch) != 1 or not self.env.su:
            raise UserError(_("Expected one CWH sale to a restaurant branch."))
        self.env.cr.execute("SELECT id FROM sale_order WHERE id=%s FOR UPDATE", [self.id])
        self.invalidate_recordset(["auto_purchase_order_id", "state"])
        if self.state != "sale":
            raise UserError(_("The sale is not confirmed."))
        vendor = self.company_id.partner_id
        model = self.env["purchase.order"].with_context(
            {}, allowed_company_ids=[branch.id], somot_dispatch_token=_LINK,
            mail_create_nosubscribe=True, mail_notify_force_send=False,
            mail_activity_quick_update=True).with_company(branch)
        existing = self.auto_purchase_order_id
        if existing:
            if existing.somot_dispatch_sale_id and existing.somot_dispatch_sale_id != self:
                raise UserError(_("This PO already belongs to another dispatch."))
            if (existing.company_id != branch or existing.partner_id.commercial_partner_id != vendor.commercial_partner_id
                    or existing.state not in ("purchase", "done")):
                raise UserError(_("Review the linked branch PO. No additional PO was created."))
            return existing
        if self.somot_from_request_id or self.order_line.auto_purchase_line_id or model.search_count([
                "|", ("somot_dispatch_sale_id", "=", self.id), "&", "&", "&",
                ("company_id", "=", branch.id), ("partner_id", "=", vendor.id),
                ("state", "!=", "cancel"), "|", ("origin", "=", self.name), ("partner_ref", "=", self.name)]):
            raise UserError(_("A possible branch purchase already exists for %s. Review its link.", self.name))
        wh = model.env["stock.warehouse"].search([("company_id", "=", branch.id)])
        if len(wh) != 1 or not wh.in_type_id:
            raise UserError(_("Check the receiving warehouse for %s.", branch.name))
        lines = self.order_line.filtered(lambda l: not l.display_type)
        commands = []
        for line in lines:
            if (line.is_downpayment or line.product_uom_qty <= 0 or line.price_total != line.price_subtotal or
                    line.product_id.company_id or line.product_id.type != "consu"):
                raise UserError(_("Check shared goods, positive quantities and tax-free prices for %s.", line.name))
            commands.append(Command.create(dict(product_id=line.product_id.id,
                name=line.name, product_qty=line.product_uom_qty, product_uom_id=line.product_uom_id.id,
                price_unit=line.price_unit * (1 - line.discount / 100), discount=0,
                date_planned=self.commitment_date or self.date_order, tax_ids=[Command.clear()])))
        po = model.create(dict(company_id=branch.id, partner_id=vendor.id, currency_id=self.currency_id.id,
            origin=self.name, partner_ref=self.name, picking_type_id=wh.in_type_id.id, date_order=self.date_order,
            somot_dispatch_sale_id=self.id, order_line=commands))
        if not lines or len(lines) != len(po.order_line):
            raise UserError(_("Check the dispatch lines."))
        for sl, pl in zip(lines, po.order_line):
            if (sl.product_id != pl.product_id or sl.product_uom_id != pl.product_uom_id
                    or sl.product_uom_id.compare(sl.product_uom_qty, pl.product_qty)
                    or self.currency_id.compare_amounts(sl.price_total, pl.price_total)):
                raise UserError(_("Branch quantity or amount differs for %s.", sl.name))
            sl.write({"auto_purchase_line_id": pl.id})
        self.write({"auto_purchase_order_id": po.id})
        po.button_confirm()
        if po.state == "to approve":
            po.sudo().button_approve()
        receipts = po.picking_ids.filtered(lambda p: p.picking_type_code == "incoming" and p.state != "cancel")
        if (po.state not in ("purchase", "done") or not receipts or po.currency_id != self.currency_id
                or self.currency_id.compare_amounts(po.amount_total, self.amount_total)):
            raise UserError(_("Check branch approval, receipt and order totals."))
        self.message_post(body=_("Branch purchase %s created.", po.name), subtype_xmlid="mail.mt_note")
        self._dispatch_notice(shipped=bool(self.picking_ids.filtered(
            lambda p: p.picking_type_code == "outgoing" and p.state == "done")))
        return po

    def _dispatch_notice(self, shipped):
        self.ensure_one()
        po = self.auto_purchase_order_id
        if not po or po.company_id != self._dispatch_branch():
            return
        receipts = po.picking_ids.filtered(lambda p: p.picking_type_code == "incoming"
                                          and p.state not in ("done", "cancel"))
        for receipt in receipts:
            receipt = receipt.with_company(po.company_id).with_context(mail_activity_quick_update=True,
                mail_create_nosubscribe=True, mail_notify_force_send=False)
            prefix = "CWH [%s] " % self.name
            is_backorder = bool(receipt.backorder_id)
            if shipped and is_backorder:
                summary = prefix + _("Replacement dispatched · validate backorder")
            elif shipped:
                summary = prefix + _("Dispatched · check received quantities")
            else:
                summary = prefix + _("Order confirmed")
            receipt.message_post(body=summary, subtype_xmlid="mail.mt_note")
            users = self.env["res.users"].search([("company_ids", "in", po.company_id.ids), ("share", "=", False)])
            for user in users:
                target = receipt.with_user(user).with_context(allowed_company_ids=po.company_id.ids)
                if not target.has_access("read") or not target.env.user.has_group("stock.group_stock_user"):
                    continue
                tasks = receipt.activity_ids.filtered(lambda a: a.user_id == user and (a.summary or "").startswith(prefix))
                if tasks:
                    tasks.write({"summary": summary})
                else:
                    receipt.activity_schedule("mail.mail_activity_data_todo", user_id=user.id, summary=summary)
                user._bus_send("simple_notification", {"title": po.company_id.name, "message": summary + " · " + receipt.name,
                                                       "type": "warning" if (shipped and is_backorder) else "info", "sticky": False})
        if shipped and receipts:
            po_rec = po.with_company(po.company_id).with_context(
                mail_activity_quick_update=True, mail_create_nosubscribe=True, mail_notify_force_send=False)
            prefix = "CWH [%s] " % self.name
            bo_receipts = receipts.filtered("backorder_id")
            po_summary = prefix + (
                _("Replacement dispatched · validate backorder (%s)", ", ".join(bo_receipts.mapped("name")))
                if bo_receipts else _("Dispatched · ready to receive (%s)", ", ".join(receipts.mapped("name")))
            )
            po_rec.message_post(body=po_summary, subtype_xmlid="mail.mt_note")
            users = self.env["res.users"].search([("company_ids", "in", po.company_id.ids), ("share", "=", False)])
            for user in users:
                target_po = po_rec.with_user(user).with_context(allowed_company_ids=po.company_id.ids)
                if not target_po.has_access("read") or not target_po.env.user.has_group("purchase.group_purchase_user"):
                    continue
                po_tasks = po_rec.activity_ids.filtered(lambda a: a.user_id == user and (a.summary or "").startswith(prefix))
                if po_tasks:
                    po_tasks.write({"summary": po_summary})
                else:
                    po_rec.activity_schedule("mail.mail_activity_data_todo", user_id=user.id, summary=po_summary)

    def _branch_short_receipt_notice(self, po, picking, backorders):
        self.ensure_one()
        if (not cwh(self.company_id) or not po or po.company_id == self.company_id
                or po.partner_id.commercial_partner_id != self.company_id.partner_id.commercial_partner_id):
            return
        short_lines = []
        for line in po.order_line:
            if line.display_type or line.product_qty <= 0:
                continue
            if line.product_uom_id.compare(line.qty_received, line.product_qty) < 0:
                remaining = line.product_qty - line.qty_received
                short_lines.append("%s: %g / %g %s (backorder %g)" % (
                    line.product_id.display_name, line.qty_received, line.product_qty,
                    line.product_uom_id.name, remaining))
        sale = self.with_company(self.company_id).with_context(
            mail_activity_quick_update=True, mail_create_nosubscribe=True, mail_notify_force_send=False)
        prefix = "Branch Backorder [%s] " % po.name
        bo_names = ", ".join(backorders.mapped("name")) if backorders else _("no backorder")
        summary = prefix + _("%s partial receipt (%s) · backorder %s", po.company_id.name, picking.name, bo_names)
        body = summary + ("\n" + "\n".join(short_lines) if short_lines else "")
        sale.message_post(body=body, subtype_xmlid="mail.mt_note")
        users = self.env["res.users"].sudo().search([("company_ids", "in", sale.company_id.ids), ("share", "=", False)])
        for user in users:
            target = sale.with_user(user).with_context(allowed_company_ids=sale.company_id.ids)
            if not target.has_access("read") or not target.env.user.has_group("sales_team.group_sale_salesman"):
                continue
            tasks = sale.activity_ids.filtered(lambda a: a.user_id == user and (a.summary or "").startswith(prefix))
            if tasks:
                tasks.write({"summary": summary, "note": body})
            else:
                sale.activity_schedule("mail.mail_activity_data_todo", user_id=user.id, summary=summary, note=body)
            user._bus_send("simple_notification", {"title": sale.company_id.name, "message": summary,
                                                   "type": "warning", "sticky": False})

    def _branch_short_receipt_resolve(self, po):
        self.ensure_one()
        if not cwh(self.company_id) or not po:
            return
        sale = self.with_company(self.company_id).with_context(
            mail_activity_quick_update=True, mail_create_nosubscribe=True, mail_notify_force_send=False)
        prefix = "Branch Backorder [%s] " % po.name
        open_tasks = sale.activity_ids.filtered(lambda a: (a.summary or "").startswith(prefix))
        if open_tasks:
            open_tasks.action_done()
            sale.message_post(body=_("Branch %s completed remaining receipt for %s.", po.company_id.name, po.name),
                              subtype_xmlid="mail.mt_note")


class Picking(models.Model):
    _inherit = "stock.picking"

    somot_dispatch_stage = fields.Selection([
        ("preparing", "Preparing Items"),
        ("ready_delivery", "Ready for Delivery"),
        ("out_for_delivery", "Out for Delivery"),
    ], default="preparing", string="Dispatch Stage", copy=False, index=True)
    somot_delivery_method = fields.Selection([
        ("inhouse", "In-house Driver (Tài xế nhà)"),
        ("third_party", "External Delivery (Grab / Lalamove)"),
        ("branch_pickup", "Branch Pickup (Chi nhánh tự lấy)"),
    ], default="inhouse", string="Delivery Unit", copy=False)
    somot_driver_id = fields.Many2one(
        "res.users", string="Driver", copy=False, domain="[('share', '=', False)]",
    )
    somot_driver_note = fields.Char(string="Driver / Vehicle / Booking", copy=False)
    somot_completed_trip_id = fields.Many2one(
        "stock.picking.batch", string="Delivered in Trip", copy=False, readonly=True, ondelete="set null", index=True,
    )
    somot_is_cwh_outgoing = fields.Boolean(compute="_compute_somot_dispatch_routing", store=True)
    somot_prep_warehouse = fields.Boolean(
        string="Warehouse Prep", compute="_compute_somot_dispatch_routing", store=True, index=True,
    )
    somot_prep_kitchen = fields.Boolean(
        string="Kitchen Prep", compute="_compute_somot_dispatch_routing", store=True, index=True,
    )
    somot_prep_teams = fields.Char(
        string="Prep Department", compute="_compute_somot_dispatch_routing", store=True,
    )

    @staticmethod
    def _somot_is_kitchen_category(categ):
        cur = categ
        while cur:
            name = (cur.name or "").strip().lower()
            if "processed product" in name or "vegetable" in name:
                return True
            cur = cur.parent_id
        return False

    @staticmethod
    def _somot_is_vegetable_category(categ):
        cur = categ
        while cur:
            if "vegetable" in (cur.name or "").strip().lower():
                return True
            cur = cur.parent_id
        return False

    def _somot_kitchen_product_ids(self, products):
        if not products:
            return set()
        boms = self.env["mrp.bom"].sudo().search([
            ("active", "=", True),
            ("type", "=", "normal"),
            "|",
            ("product_id", "in", products.ids),
            "&",
            ("product_id", "=", False),
            ("product_tmpl_id", "in", products.mapped("product_tmpl_id").ids),
        ])
        bom_pids = set(boms.filtered("product_id").mapped("product_id").ids)
        bom_tids = set(boms.filtered(lambda b: not b.product_id).mapped("product_tmpl_id").ids)
        kitchen_ids = set()
        for prod in products:
            if (prod.id in bom_pids
                    or prod.product_tmpl_id.id in bom_tids
                    or self._somot_is_vegetable_category(prod.categ_id)):
                kitchen_ids.add(prod.id)
        return kitchen_ids

    @api.depends("company_id", "picking_type_code", "move_ids.state", "move_ids.product_id",
                 "move_ids.product_id.categ_id", "move_ids.product_id.categ_id.parent_id")
    def _compute_somot_dispatch_routing(self):
        cwh_out = self.filtered(lambda p: p.picking_type_code == "outgoing" and cwh(p.company_id))
        all_products = cwh_out.mapped("move_ids").filtered(lambda m: m.state != "cancel" and m.product_id).mapped("product_id")
        kitchen_pids = self._somot_kitchen_product_ids(all_products)
        for picking in self:
            is_cwh_out = picking in cwh_out
            picking.somot_is_cwh_outgoing = is_cwh_out
            if not is_cwh_out:
                picking.somot_prep_warehouse = False
                picking.somot_prep_kitchen = False
                picking.somot_prep_teams = False
                continue
            moves = picking.move_ids.filtered(lambda m: m.state != "cancel" and m.product_id)
            kitchen = False
            warehouse = False
            for move in moves:
                if move.product_id.id in kitchen_pids:
                    kitchen = True
                else:
                    warehouse = True
            if not kitchen and not warehouse:
                warehouse = True
            picking.somot_prep_warehouse = warehouse
            picking.somot_prep_kitchen = kitchen
            if warehouse and kitchen:
                picking.somot_prep_teams = "Warehouse + Kitchen"
            elif kitchen:
                picking.somot_prep_teams = "Kitchen"
            else:
                picking.somot_prep_teams = "Warehouse"

    somot_prep_checks = fields.Json(readonly=True, copy=False)
    somot_warehouse_ready = fields.Boolean(compute="_compute_team_ready")
    somot_kitchen_ready = fields.Boolean(compute="_compute_team_ready")

    def _team_snapshot(self, team):
        moves = self.move_ids.sorted("id").filtered(lambda m: m.state != "cancel" and m.product_id)
        kitchen_pids = self._somot_kitchen_product_ids(moves.mapped("product_id"))
        return [[m.id, m.product_id.id, m.product_uom.id, m.product_uom_qty, m.quantity]
                for m in moves if (m.product_id.id in kitchen_pids) == (team == "kitchen")]

    @api.depends("somot_prep_checks", "move_ids.state", "move_ids.product_id.categ_id",
                 "move_ids.product_uom_qty", "move_ids.quantity", "move_ids.product_uom")
    def _compute_team_ready(self):
        for p in self:
            for team in ("warehouse", "kitchen"):
                saved = (p.somot_prep_checks or {}).get(team)
                p["somot_%s_ready" % team] = bool(saved and saved["items"] == p._team_snapshot(team))

    def _check_mixed_ready(self):
        for p in self:
            if not (p.somot_prep_warehouse and p.somot_prep_kitchen):
                continue
            if not p.somot_prep_checks and p.somot_dispatch_stage == "out_for_delivery":
                continue  # already on the road when the two-step workflow went live
            if not (p.somot_warehouse_ready and p.somot_kitchen_ready):
                raise UserError(_("Both Warehouse and Kitchen must confirm the current quantities for %s. If items changed, go back to Preparing.", p.name))

    @api.model_create_multi
    def create(self, vals_list):
        if any(vals.get("somot_prep_checks") for vals in vals_list) or self.env.context.get("default_somot_prep_checks"):
            raise AccessError(_("Use the team confirmation buttons."))
        picks = super().create(vals_list)
        picks.filtered(lambda p:p.somot_dispatch_stage in ("ready_delivery","out_for_delivery") or getattr(p,"batch_id",False))._check_mixed_ready()
        return picks

    def write(self, vals):
        if "somot_prep_checks" in vals and self.env.context.get("_prep_token") is not _PREP:
            raise AccessError(_("Use the team confirmation buttons."))
        if vals.get("somot_dispatch_stage") in ("ready_delivery", "out_for_delivery") or vals.get("batch_id"):
            self.filtered(lambda p:p.state not in ("done","cancel"))._check_mixed_ready()
        result = super().write(vals)
        if "somot_dispatch_stage" in vals and vals["somot_dispatch_stage"] == "preparing" and "somot_prep_checks" not in vals:
            self.filtered("somot_prep_checks").with_context(_prep_token=_PREP).write({"somot_prep_checks":False})
        return result

    def _team_ready(self, team):
        self.ensure_one()
        self.check_access("write")
        if not self.env.user.has_group("stock.group_stock_user"):
            raise AccessError(_("Inventory access is required."))
        self.env.cr.execute("SELECT id FROM stock_picking WHERE id=%s FOR UPDATE", [self.id])
        self.invalidate_recordset()
        if not (self.somot_prep_warehouse and self.somot_prep_kitchen and self.somot_dispatch_stage in ("preparing","ready_delivery")) or self.state in ("done","cancel"):
            raise UserError(_("Refresh the transfer before confirming preparation."))
        if self["somot_%s_ready" % team]:
            return True
        marks = dict(self.somot_prep_checks or {})
        marks[team] = dict(items=self._team_snapshot(team), uid=self.env.uid, at=str(fields.Datetime.now()))
        self.with_context(_prep_token=_PREP).write({"somot_prep_checks":marks})
        self.message_post(body=_("%s confirmed preparation.",team.title()),subtype_xmlid="mail.mt_note")
        if self.somot_warehouse_ready and self.somot_kitchen_ready:
            return self.action_somot_mark_ready_delivery()
        return True

    def action_somot_warehouse_ready(self):
        return self._team_ready("warehouse")

    def action_somot_kitchen_ready(self):
        return self._team_ready("kitchen")

    def _somot_set_dispatch_stage(self, stage, message_tpl):
        self.check_access("write")
        if not self.env.user.has_group("stock.group_stock_user"):
            raise AccessError(_("Inventory access is required to update dispatch stage."))
        method_labels = dict(self._fields["somot_delivery_method"].selection)
        for picking in self:
            if not picking.somot_is_cwh_outgoing or picking.state in ("done", "cancel"):
                continue
            if stage == "preparing":
                picking.with_context(_prep_token=_PREP).write({"somot_prep_checks":False})
            picking.somot_dispatch_stage = stage
            unit_label = method_labels.get(picking.somot_delivery_method or "inhouse", "")
            driver_parts = [p for p in [unit_label, picking.somot_driver_id.display_name if picking.somot_driver_id else "", picking.somot_driver_note or ""] if p]
            picking.message_post(body=message_tpl % (" · ".join(driver_parts) if driver_parts else "-"), subtype_xmlid="mail.mt_note")
        return True

    def action_somot_mark_ready_delivery(self):
        return self._somot_set_dispatch_stage("ready_delivery", _("Marked Ready for Delivery (%s)."))

    def action_somot_start_delivery(self):
        return self._somot_set_dispatch_stage("out_for_delivery", _("Loaded & Out for Delivery (%s)."))

    def action_somot_back_to_preparing(self):
        return self._somot_set_dispatch_stage("preparing", _("Moved back to Preparing Items (%s)."))

    def button_validate(self):
        for picking in self:
            if (
                picking.picking_type_code == "internal"
                and picking.location_id
                and picking.location_dest_id
                and picking.location_id == picking.location_dest_id
            ):
                raise UserError(_(
                    "Source and destination locations cannot be identical (%s) on internal transfer %s. "
                    "Choose a different destination location before validating.",
                    picking.location_id.complete_name, picking.name,
                ))
        if not self.env.su:
            for picking in self:
                if (
                    picking.picking_type_code == "incoming"
                    and not cwh(picking.company_id)
                    and picking.purchase_id
                    and (picking.purchase_id.somot_dispatch_sale_id or picking.purchase_id.intercompany_sale_order_id)
                    and cwh(self.env.company)
                ):
                    raise UserError(
                        _(
                            "Only the receiving branch (%s) can enter actual received quantities and validate %s. "
                            "Pantry can only view receipt status; switch to the receiving branch if you are authorized there.",
                            picking.company_id.name,
                            picking.name,
                        )
                    )
        return super().button_validate()

    @staticmethod
    def _net_moved(moves, usage, unit):
        total = 0.0
        for m in moves.filtered(lambda m:m.state == "done"):
            direction = int(m.location_dest_id.usage in usage) - int(m.location_id.usage in usage)
            total += direction * m.product_uom._compute_quantity(m.quantity, unit, round=False)
        return total

    def _receipt_limits(self, preview=False):
        for picking in self.sudo().filtered(lambda p:p.picking_type_code == "incoming" and (preview or p.state=="done")):
            tol_pct = float(self.env["ir.config_parameter"].sudo().get_param("somot.po_over_receipt_tolerance_pct", "0") or 0.0)
            for line in picking.move_ids.filtered(lambda m:m.state=="done" or (preview and m.picked and m.state!="cancel")).purchase_line_id:
                po = line.order_id
                sale = po._somot_linked_cwh_sale()
                if not sale:
                    product = line.product_id
                    if not product:
                        continue
                    unit = product.uom_id
                    ordered = line.product_uom_id._compute_quantity(line.product_qty, unit, round=False)
                    max_allowed = ordered * (1.0 + max(0.0, tol_pct) / 100.0)
                    received = -self._net_moved(line.move_ids, ("supplier", "transit"), unit)
                    if preview:
                        for move in line.move_ids.filtered(lambda m: m.picking_id in self and m.picked and m.state not in ("done", "cancel")):
                            received += move.product_uom._compute_quantity(move._get_picked_quantity(), unit, round=False)
                    if unit.compare(received, max_allowed) > 0:
                        raise UserError(_(
                            "Cannot receive %(product)s on %(po)s: ordered %(ordered)g %(unit)s, cumulative receipt would be %(qty)g %(unit)s. "
                            "Update the Purchase Order (and obtain manager approval if required) before receiving extra quantity.",
                            product=product.display_name, po=po.name, ordered=ordered, qty=received, unit=unit.name,
                        ))
                    continue
                product = line.product_id
                if any(m.product_id != product for m in line.move_ids if m.state=="done"):
                    raise UserError(_("Check the received product against the CWH order line."))
                lines = sale.order_line.filtered(lambda l:l.auto_purchase_line_id == line and l.product_id == product)
                if not lines:
                    lines = sale.order_line.filtered(lambda l:l.product_id == product and not l.auto_purchase_line_id)
                    if len(lines)!=1 or len(po.order_line.filtered(lambda l:l.product_id == product))!=1:
                        raise UserError(_("Review the CWH sale line link for %s before receiving.",product.display_name))
                unit = product.uom_id
                shipped = self._net_moved(lines.move_ids, ("customer","transit"), unit)
                received = -self._net_moved(line.move_ids, ("supplier","transit"), unit)
                if preview:
                    for move in line.move_ids.filtered(lambda m:m.picking_id in self and m.picked and m.state not in ("done","cancel")):
                        received += move.product_uom._compute_quantity(move._get_picked_quantity(),unit,round=False)
                if unit.compare(received,shipped)>0:
                    raise UserError(_("Cannot receive %(product)s on %(po)s. CWH shipped %(sent)s, cumulative receipt would be %(qty)s %(unit)s. Receive a partial quantity or wait for dispatch.",
                                      product=product.display_name,po=po.name,sent=shipped,qty=received,unit=unit.name))

    def _check_stock_and_return_limits(self):
        Quant = self.env["stock.quant"].sudo()
        for picking in self.sudo().filtered(lambda p: p.state == "done"):
            done_moves = picking.move_ids.filtered(lambda m: m.state == "done" and m.product_id)
            # E7b: Block returning more than original received/moved quantity
            checked_orig = set()
            for move in done_moves:
                orig = move.origin_returned_move_id
                if orig and orig.state == "done" and orig.id not in checked_orig:
                    checked_orig.add(orig.id)
                    unit = move.product_id.uom_id
                    orig_qty = orig.product_uom._compute_quantity(orig.quantity, unit, round=False)
                    ret_moves = orig.returned_move_ids.filtered(lambda r: r.state == "done")
                    total_ret = sum(r.product_uom._compute_quantity(r.quantity, unit, round=False) for r in ret_moves)
                    if unit.compare(total_ret, orig_qty) > 0:
                        raise UserError(_(
                            "Cannot return %(product)s on %(pick)s: cumulative return (%(ret)g %(unit)s) exceeds original received quantity (%(orig)g %(unit)s).",
                            product=move.product_id.display_name, pick=picking.name, ret=total_ret, orig=orig_qty, unit=unit.name,
                        ))
            # Fallback if picking.return_id is set without move.origin_returned_move_id
            if picking.return_id and picking.return_id.state == "done" and not checked_orig:
                orig_pick = picking.return_id
                all_rets = self.env["stock.picking"].sudo().search([("return_id", "=", orig_pick.id), ("state", "=", "done")])
                for prod in done_moves.mapped("product_id"):
                    unit = prod.uom_id
                    orig_qty = sum(
                        m.product_uom._compute_quantity(m.quantity, unit, round=False)
                        for m in orig_pick.move_ids.filtered(lambda x: x.state == "done" and x.product_id == prod)
                    )
                    ret_qty = sum(
                        m.product_uom._compute_quantity(m.quantity, unit, round=False)
                        for m in all_rets.mapped("move_ids").filtered(lambda x: x.state == "done" and x.product_id == prod)
                    )
                    if unit.compare(ret_qty, orig_qty) > 0:
                        raise UserError(_(
                            "Cannot return %(product)s on %(pick)s: cumulative return (%(ret)g %(unit)s) exceeds original received quantity (%(orig)g %(unit)s).",
                            product=prod.display_name, pick=picking.name, ret=ret_qty, orig=orig_qty, unit=unit.name,
                        ))

            # E7a: Block outgoing / internal dispatch driving internal source location stock negative
            checked_pairs = set()
            for ml in done_moves.mapped("move_line_ids"):
                prod = ml.product_id
                src = ml.location_id
                dst = ml.location_dest_id
                if not prod or not prod.is_storable or not src or src.usage != "internal" or src == dst:
                    continue
                pair = (prod.id, src.id)
                if pair in checked_pairs:
                    continue
                checked_pairs.add(pair)
                unit = prod.uom_id
                on_hand = sum(Quant.search([("product_id", "=", prod.id), ("location_id", "=", src.id)]).mapped("quantity"))
                if unit.compare(on_hand, 0.0) < 0:
                    moved = sum(
                        line.product_uom_id._compute_quantity(line.quantity, unit, round=False)
                        for line in done_moves.mapped("move_line_ids")
                        if line.product_id == prod and line.location_id == src and line.location_dest_id != src
                    )
                    before = on_hand + moved
                    raise UserError(_(
                        "Insufficient stock for %(product)s at %(loc)s: on hand %(avail)g %(unit)s, attempting to move %(qty)g %(unit)s. "
                        "Receive/produce stock or reduce the quantity.",
                        product=prod.display_name, loc=src.complete_name, avail=before, qty=moved, unit=unit.name,
                    ))

    def _action_done(self):
        pending = self.filtered(lambda p: p.state != "done")
        pending._check_mixed_ready()
        # Serialize competing partial receipts. A stale transaction must retry.
        orders = pending.sudo().filtered(lambda p:p.picking_type_code=="incoming").move_ids.purchase_line_id.order_id
        for po in orders.sorted("id"):
            if po._somot_linked_cwh_sale():
                po.somot_receipt_revision += 1
                po.flush_recordset(["somot_receipt_revision"])
        pending._receipt_limits(preview=True)
        result = super()._action_done()
        pending._receipt_limits()
        pending._check_stock_and_return_limits()
        for picking in pending.sudo().filtered(lambda p: p.state == "done"):
            if picking.picking_type_code == "outgoing" and cwh(picking.company_id) and picking.sale_id:
                picking.sale_id._dispatch_notice(shipped=True)
                linked_pos = (
                    picking.sale_id.sudo().auto_purchase_order_id
                    | self.env["purchase.order"].sudo().search([("somot_dispatch_sale_id", "=", picking.sale_id.id)])
                )
                for linked_po in linked_pos:
                    open_in = linked_po.picking_ids.filtered(
                        lambda p: p.picking_type_code == "incoming" and p.state in ("confirmed", "waiting") and p.move_ids
                    )
                    if open_in:
                        open_in.with_company(linked_po.company_id).action_assign()
            if picking.picking_type_code == "incoming":
                for po in picking.move_ids.purchase_line_id.order_id:
                    sale = po.intercompany_sale_order_id or po.somot_dispatch_sale_id
                    if sale and cwh(sale.company_id):
                        prefix = "CWH [%s] " % sale.name
                        picking.activity_ids.filtered(lambda a: (a.summary or "").startswith(prefix)).action_done()
                        po.activity_ids.filtered(lambda a: (a.summary or "").startswith(prefix)).action_done()
                        open_backorders = picking.backorder_ids.filtered(lambda p: p.state not in ("cancel", "done"))
                        if open_backorders or po.receipt_status == "partial":
                            sale._branch_short_receipt_notice(po, picking, open_backorders)
                        elif po.receipt_status == "full":
                            sale._branch_short_receipt_resolve(po)
        return result


class PickingBatch(models.Model):
    _inherit = "stock.picking.batch"

    somot_delivery_method = fields.Selection([
        ("inhouse", "In-house Driver (Tài xế nhà)"),
        ("third_party", "External Delivery (Grab / Lalamove)"),
        ("branch_pickup", "Branch Pickup (Chi nhánh tự lấy)"),
    ], default="inhouse", string="Delivery Unit", copy=False)
    somot_driver_note = fields.Char(string="Vehicle / Driver / Booking", copy=False)

    def action_somot_start_trip(self):
        self.check_access("write")
        if not self.env.user.has_group("stock.group_stock_user"):
            raise AccessError(_("Inventory access is required to start a delivery trip."))
        for batch in self:
            if batch.state == "draft":
                batch.action_confirm()
            open_picks = batch.picking_ids.filtered(lambda p: p.state not in ("done", "cancel"))
            if not open_picks:
                raise UserError(_("No open deliveries remain in trip %s.", batch.name))
            vals = {
                "somot_delivery_method": batch.somot_delivery_method or "inhouse",
                "somot_driver_id": batch.user_id.id or False,
                "somot_driver_note": batch.somot_driver_note or "",
            }
            open_picks.write(vals)
            open_picks.action_somot_start_delivery()
            batch.message_post(
                body=_("Delivery trip started (%s stops · %s).", len(open_picks), batch.somot_driver_note or batch.user_id.display_name or batch.somot_delivery_method),
                subtype_xmlid="mail.mt_note",
            )
        return True

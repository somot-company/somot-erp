from datetime import datetime, time, timedelta
import pytz
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, ValidationError


GROUPS = ("purchase.group_purchase_user", "stock.group_stock_user", "mrp.group_mrp_user", "sales_team.group_sale_salesman")
BUCKETS = [("requests", "Requests", "inbox"), ("buying", "Buy", "purchase-order"),
           ("receiving", "Receive", "open-box"), ("production", "Kitchen", "factory"),
           ("dispatch", "Deliver", "truck"), ("issues", "Stuck", "alert")]


class PantryToday(models.AbstractModel):
    _name = "somot.pantry.today"
    _description = "Pantry daily operations workspace"

    def _scope(self, company_id=None, warehouse_id=None):
        if not any(self.env.user.has_group(g) for g in GROUPS):
            raise AccessError(_("Purchase, inventory, production or sales access is required."))
        allowed = self.env.user.company_ids.filtered(lambda c:not c.parent_id and c._somot_is_cwh())
        if company_id:
            company = allowed.filtered(lambda c:c.id == int(company_id))
        else:
            company = allowed.filtered(lambda c:c == self.env.company)[:1] or allowed[:1]
        if len(company) != 1:
            raise AccessError(_("Central Warehouse is outside your permitted companies."))
        env = self.with_context(allowed_company_ids=company.ids).env
        Warehouse = env["stock.warehouse"]
        warehouses = Warehouse.search([("company_id", "=", company.id)]) if Warehouse.has_access("read") else Warehouse.browse()
        warehouse = warehouses.filtered(lambda w:w.id == int(warehouse_id)) if warehouse_id else warehouses[:1]
        if warehouse_id and not warehouse:
            raise AccessError(_("Choose a warehouse belonging to this CWH company."))
        return env, company, warehouses, warehouse

    def _selection(self, day, department, bucket, mode, page, limit):
        if department not in ("all", "orders", "purchasing", "warehouse", "production", "delivery") or mode not in ("team", "mine", "completed") or bucket not in ("all", *[b[0] for b in BUCKETS]):
            raise ValidationError(_("Choose a valid department, queue and view."))
        if type(page) is not int or page < 0 or page > 10000 or type(limit) is not int or not 1 <= limit <= 50:
            raise ValidationError(_("Choose a valid page size between 1 and 50."))
        try:
            date = fields.Date.to_date(day) if day else fields.Date.context_today(self)
        except (ValueError, TypeError):
            raise ValidationError(_("Choose a valid work date."))
        if not date:
            raise ValidationError(_("Choose a work date."))
        zone = pytz.timezone(self.env.context.get("tz") or self.env.user.tz or "Asia/Manila")
        lower = zone.localize(datetime.combine(date, time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        upper = zone.localize(datetime.combine(date+timedelta(days=1), time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        return date, lower, upper

    def _definitions(self, env, company, warehouse, completed=False):
        co = [("company_id", "=", company.id)]
        wh = [("picking_type_id.warehouse_id", "=", warehouse.id)] if warehouse else []
        defs = [
            dict(key="requests", bucket="requests", model="somot.cwh.order.request", department="orders", label=_("Branch request"),
                 domain=co+[("state", "in", ["approved", "declined"] if completed else ["pending"])], due=None, done="reviewed_at", owner="reviewed_by" if completed else None, action=_("Review Request")),
            dict(key="buying", bucket="buying", model="purchase.order", department="purchasing", label=_("Buy from supplier"),
                 domain=co+wh+[("partner_id", "!=", company.partner_id.id), ("state", "in", ["purchase", "done"] if completed else ["draft", "sent", "to approve"])], due="date_planned", done="date_approve", owner="user_id", action=_("Confirm Order")),
            dict(key="receiving", bucket="receiving", model="stock.picking", department="warehouse", label=_("Receive stock"),
                 domain=co+wh+[("picking_type_code", "=", "incoming"), ("state", "=", "done") if completed else ("state", "not in", ["done", "cancel"])], due="scheduled_date", done="date_done", owner="user_id", action=_("Receive Stock")),
            dict(key="production", bucket="production", model="mrp.production", department="production", label=_("Kitchen batch"),
                 domain=co+wh+[("state", "=", "done") if completed else ("state", "not in", ["done", "cancel"])], due="date_start", done="date_finished", owner="user_id", action=_("Update Kitchen")),
            dict(key="dispatch", bucket="dispatch", model="stock.picking", department="delivery", label=_("Deliver to branch"),
                 domain=co+wh+[("picking_type_code", "=", "outgoing"), ("state", "=", "done") if completed else ("state", "not in", ["done", "cancel"])]
                        + ([] if completed else [("batch_id", "=", False), ("somot_dispatch_stage", "in", ["ready_delivery", "out_for_delivery"])]),
                 due="scheduled_date", done="date_done", owner="user_id", action=_("Deliver Now")),
            dict(key="delivery_trip", bucket="dispatch", model="stock.picking.batch", department="delivery", label=_("Delivery trip"),
                 domain=co+wh+[("picking_type_code", "=", "outgoing"), ("state", "=", "done") if completed else ("state", "in", ["draft", "in_progress"])],
                 due="scheduled_date", done="write_date", owner="user_id", action=_("Open Trip")),
            dict(key="issue_purchase", bucket="issues", model="purchase.order", department="purchasing", label=_("Receipt mismatch"),
                 domain=co+wh+[("state", "in", ["purchase", "done"]), ("somot_receipt_case_state", "in", ["reported", "disputed", "backorder"])], due="date_planned", done=None, owner="user_id", action=_("Fix Difference")),
            dict(key="issue_production", bucket="issues", model="mrp.production", department="production", label=_("Missing ingredients"),
                 domain=co+wh+[("state", "not in", ["done", "cancel"]), ("components_availability_state", "in", ["late", "unavailable"])], due="date_start", done=None, owner="user_id", action=_("Check Stock")),
        ]
        if not completed:
            defs.append(dict(
                key="dispatch_prep", bucket="dispatch", model="stock.picking",
                department="warehouse", departments=("warehouse", "production"),
                label=_("Prepare dispatch"),
                domain=co+wh+[("picking_type_code", "=", "outgoing"), ("state", "not in", ["done", "cancel"]),
                              ("somot_dispatch_stage", "in", [False, "preparing"])],
                due="scheduled_date", done=None, owner="user_id", action=_("Prepare Items"),
            ))
        # Read only receiving status across a *verified existing* intercompany link.
        # Never broaden branch/company permissions or expose prices/finance to stock users.
        Sales = env["sale.order"]
        so_wh = [("warehouse_id", "=", warehouse.id)] if warehouse else []
        if Sales.has_access("read") and env.user.has_group("sales_team.group_sale_salesman"):
            defs.append(dict(
                key="branch_quotation", bucket="requests", model="sale.order", department="orders",
                label=_("Branch quotation"),
                domain=co+so_wh+[("state", "=", "sale") if completed else ("state", "in", ["draft", "sent"])],
                due="commitment_date", done="date_order", owner="user_id", action=_("Confirm Order"),
            ))
        if not completed and Sales.has_access("read") and env.user.has_group("sales_team.group_sale_salesman"):
            sales = Sales.search(co+[("state", "=", "sale"), ("delivery_status", "in", ["full", "partial"]), ("auto_purchase_order_id", "!=", False)])
            issue_ids = []
            for so in sales:
                po = so.sudo().auto_purchase_order_id
                if not (po and po.company_id != company and po.partner_id.commercial_partner_id == company.partner_id.commercial_partner_id and po.state in ("purchase", "done")):
                    continue
                if self._branch_po_shortage_info(po)["is_issue"]:
                    issue_ids.append(so.id)
            defs.append(dict(key="issue_branch_receipt", bucket="issues", model="sale.order", department="orders", label=_("Branch short receipt"),
                domain=co+[("id", "in", issue_ids)], due="commitment_date", done=None, owner="user_id", action=_("Review Shortage")))
        return defs

    @staticmethod
    def _fmt_qty(value):
        return f"{float(value or 0):,.4f}".rstrip("0").rstrip(".")

    @staticmethod
    def _branch_po_shortage_info(po):
        open_bo = po.picking_ids.filtered(
            lambda p: p.picking_type_code == "incoming" and p.backorder_id and p.state not in ("done", "cancel"))
        done_in = po.picking_ids.filtered(lambda p: p.picking_type_code == "incoming" and p.state == "done")
        partial = po.receipt_status == "partial" and bool(done_in)
        case_state = po.somot_receipt_case_state or "none"
        open_case = case_state in ("reported", "disputed", "backorder")
        lines = po.order_line.filtered(lambda l: not l.display_type and l.product_qty > 0)
        ordered = sum(lines.mapped("product_qty"))
        received = sum(lines.mapped("qty_received"))
        remaining = max(0.0, ordered - received)
        return dict(is_issue=bool(open_bo or partial or open_case), open_backorders=open_bo,
                    partial=partial, case_state=case_state, open_case=open_case,
                    ordered=ordered, received=received, remaining=remaining)

    def _can_read_definition(self, env, definition):
        groups = {
            "requests": "purchase.group_purchase_manager", "buying": "purchase.group_purchase_user",
            "receiving": "stock.group_stock_user", "dispatch_prep": "stock.group_stock_user",
            "dispatch": "stock.group_stock_user", "delivery_trip": "stock.group_stock_user",
            "production": "mrp.group_mrp_user", "issue_production": "mrp.group_mrp_user",
            "issue_purchase": "purchase.group_purchase_user", "issue_branch_receipt": "sales_team.group_sale_salesman",
            "branch_quotation": "sales_team.group_sale_salesman",
            "branch_receipt": "sales_team.group_sale_salesman", "sale": "sales_team.group_sale_salesman",
        }
        return env.user.has_group(groups[definition["key"]]) and env[definition["model"]].has_access("read")

    @staticmethod
    def _matches_department(definition, department):
        if department == "all":
            return True
        return department in (definition.get("departments") or (definition["department"],))

    def _domain(self, definition, lower, upper, mode, query, department="all"):
        domain = list(definition["domain"])
        if definition["key"] == "dispatch_prep":
            if department == "warehouse":
                domain += [("somot_prep_warehouse", "=", True)]
            elif department == "production":
                domain += [("somot_prep_kitchen", "=", True)]
        if mode == "completed":
            if not definition["done"]:
                return [("id", "=", 0)]
            domain += [(definition["done"], ">=", lower), (definition["done"], "<", upper)]
        elif definition["due"] and definition["key"] not in ("issue_branch_receipt", "branch_quotation"):
            domain = list(fields.Domain.AND([domain, fields.Domain.OR([[(definition["due"], "=", False)], [(definition["due"], "<", upper)]])]))
        if mode == "mine":
            if not definition["owner"]:
                return [("id", "=", 0)]
            domain += [(definition["owner"], "=", self.env.uid)]
        if query:
            domain += [("name", "ilike", query)]
        return domain

    def _step_info(self, rec, definition, completed):
        """Map real native Odoo states to an honest visual step indicator without inventing stages."""
        kind = definition["key"]
        state = rec.state
        if kind == "requests":
            if completed or state in ("approved", "declined"):
                return 2, 2, _("Approved") if state == "approved" else _("Declined")
            return 1, 2, _("Waiting review")
        if kind == "buying":
            if completed or state in ("purchase", "done"):
                return 3, 3, _("Order confirmed")
            if state in ("sent", "to approve"):
                return 2, 3, _("Waiting supplier / approval")
            return 1, 3, _("Draft — needs confirm")
        if kind == "receiving":
            if completed or state == "done":
                return 3, 3, _("Stock received")
            if state == "assigned":
                return 2, 3, _("Ready to receive")
            return 1, 3, _("Waiting delivery")
        if kind == "production":
            if completed or state == "done":
                return 3, 3, _("Batch finished")
            if rec.components_availability_state in ("late", "unavailable"):
                return 1, 3, _("Missing ingredients")
            if state == "to_close":
                return 2, 3, _("Ready to finish")
            if state == "progress":
                return 2, 3, _("Cooking / making now")
            return 1, 3, _("Scheduled to make")
        if kind == "dispatch_prep":
            if state == "assigned":
                return 1, 3, _("Ready to prepare")
            return 1, 3, _("Waiting stock")
        if kind == "delivery_trip":
            if completed or state == "done":
                return 3, 3, _("Trip completed")
            if state == "in_progress":
                return 2, 3, _("Out for delivery")
            return 1, 3, _("Ready for trip")
        if kind == "dispatch":
            if completed or state == "done":
                return 3, 3, _("Dispatched · Awaiting branch")
            if rec.somot_dispatch_stage == "out_for_delivery":
                return 2, 3, _("Out for delivery")
            return 2, 3, _("Ready for delivery")
        if kind == "branch_quotation":
            if completed or state == "sale":
                return 2, 2, _("Order confirmed")
            if state == "sent":
                return 1, 2, _("Quotation sent")
            return 1, 2, _("Draft — needs confirm")
        if kind == "branch_receipt":
            return 2, 3, _("Sent — waiting branch")
        if kind == "issue_branch_receipt":
            return 1, 2, _("Branch short receipt / backorder")
        if kind == "issue_purchase":
            return 1, 2, _("Check receipt difference")
        if kind == "issue_production":
            return 1, 3, _("Missing ingredients")
        return 1, 2, state

    def _row(self, rec, definition, date, completed):
        model = rec._name
        due = rec[definition["done"]] if completed and definition["done"] else rec[definition["due"]] if definition["due"] else False
        local = fields.Datetime.context_timestamp(rec, due) if due else None
        owner = rec[definition["owner"]] if definition["owner"] else False
        state_field = rec._fields["state"]
        status = dict(state_field._description_selection(rec.env)).get(rec.state, rec.state)
        detail = ""
        title = ""
        subnote = ""
        amount_display = ""
        if model == "somot.cwh.order.request":
            title = rec.branch_id.display_name or rec.name
            detail = rec.branch_id.display_name
        elif model == "mrp.production":
            qty = f"{rec.product_qty:g}"
            uom = rec.product_uom_id.name or ""
            title = f"{rec.product_id.display_name} · {qty} {uom}".strip()
            detail = rec.product_id.display_name
            if not completed and rec.components_availability_state in ("late", "unavailable"):
                subnote = rec.components_availability or _("Check missing ingredients")
                detail += " · " + subnote
        elif model == "stock.picking.batch":
            completed_stops = rec.env["stock.picking"].search([("somot_completed_trip_id", "=", rec.id), ("state", "!=", "cancel")])
            picks = (rec.picking_ids.filtered(lambda p: p.state != "cancel") | completed_stops).sorted("id")
            branches = []
            for p in picks:
                bname = p.partner_id.display_name
                if bname and bname not in branches:
                    branches.append(bname)
            if len(branches) > 2:
                title = f"{branches[0]}, {branches[1]} +{len(branches) - 2}"
            elif branches:
                title = ", ".join(branches)
            else:
                title = rec.name
            detail = title
            done_cnt = len(picks.filtered(lambda p: p.state == "done"))
            total_cnt = len(picks)
            metric_display = f"{done_cnt} / {total_cnt} stops" if done_cnt and done_cnt < total_cnt else (_("%s stop", total_cnt) if total_cnt == 1 else _("%s stops", total_cnt))
            metric_label = _("Branch stops in this delivery trip")
            method_label = dict(rec._fields["somot_delivery_method"]._description_selection(rec.env)).get(rec.somot_delivery_method or "inhouse", "")
            parts = [p for p in [method_label, rec.somot_driver_note or ""] if p]
            subnote = " · ".join(parts)
            if subnote:
                detail = (detail + " · " + subnote) if detail else subnote
        elif model in ("purchase.order", "stock.picking", "sale.order"):
            title = rec.partner_id.display_name or rec.origin or rec.name
            detail = rec.partner_id.display_name or rec.origin or ""
            if model == "stock.picking":
                parts = []
                if definition["key"] == "receiving" and rec.return_id:
                    parts.append(_("Return of %s", rec.return_id.name))
                elif definition["key"] == "dispatch_prep" and rec.somot_prep_teams:
                    parts.append(rec.somot_prep_teams)
                elif definition["key"] == "dispatch":
                    method_label = dict(rec._fields["somot_delivery_method"]._description_selection(rec.env)).get(rec.somot_delivery_method or "inhouse", "")
                    if method_label:
                        parts.append(method_label)
                    if rec.somot_driver_note:
                        parts.append(rec.somot_driver_note)
                n_items = len(rec.move_ids)
                if n_items:
                    parts.append(_("%s item", n_items) if n_items == 1 else _("%s items", n_items))
                if rec.backorder_id:
                    parts.append(_("Backorder of %s", rec.backorder_id.name))
                subnote = " · ".join(parts)
                if subnote:
                    detail = (detail + " · " + subnote) if detail else subnote
            elif model == "purchase.order":
                amount_display = rec.currency_id.format(rec.amount_total)
                if rec.currency_id.name == "PHP":
                    amount_display = "₱" + amount_display.replace(rec.currency_id.symbol, "").strip()
                n_lines = len(rec.order_line.filtered(lambda l: not l.display_type))
                if n_lines:
                    subnote = _("%s item", n_lines) if n_lines == 1 else _("%s items", n_lines)
        metric_display = amount_display or "—"
        metric_label = _("Order total") if amount_display else _("No metric available")
        if model == "stock.picking":
            n_products = len(rec.move_ids.filtered(lambda m: m.state != "cancel").mapped("product_id"))
            metric_display = _("%s item", n_products) if n_products == 1 else _("%s items", n_products)
            metric_label = _("Distinct products on this transfer")
        elif model == "stock.picking.batch":
            completed_stops = rec.env["stock.picking"].search([("somot_completed_trip_id", "=", rec.id), ("state", "!=", "cancel")])
            picks = rec.picking_ids.filtered(lambda p: p.state != "cancel") | completed_stops
            done_cnt = len(picks.filtered(lambda p: p.state == "done"))
            total_cnt = len(picks)
            metric_display = f"{done_cnt} / {total_cnt} stops" if done_cnt and done_cnt < total_cnt else (_("%s stop", total_cnt) if total_cnt == 1 else _("%s stops", total_cnt))
            metric_label = _("Branch stops in this delivery trip")
        elif model == "mrp.production":
            metric_display = f"{rec.product_qty:g} {rec.product_uom_id.name or ''}".strip()
            metric_label = _("Planned production quantity")
        elif model == "sale.order":
            n_products = len(rec.order_line.filtered(lambda l: not l.display_type).mapped("product_id"))
            metric_display = _("%s item", n_products) if n_products == 1 else _("%s items", n_products)
            metric_label = _("Distinct products on the sales order")
            if definition["key"] == "branch_quotation":
                amount_display = rec.currency_id.format(rec.amount_total)
                if rec.currency_id.name == "PHP":
                    amount_display = "₱" + amount_display.replace(rec.currency_id.symbol, "").strip()
                metric_display = amount_display
                metric_label = _("Order total")
                parts = []
                if rec.client_order_ref:
                    parts.append(rec.client_order_ref)
                if n_products:
                    parts.append(_("%s item", n_products) if n_products == 1 else _("%s items", n_products))
                subnote = " · ".join(parts)
                if subnote:
                    detail = (detail + " · " + subnote) if detail else subnote
            elif definition["key"] == "issue_branch_receipt":
                po = rec.sudo().auto_purchase_order_id
                if po:
                    info = self._branch_po_shortage_info(po)
                    if info["ordered"] > 0:
                        metric_display = f"{self._fmt_qty(info['received'])} / {self._fmt_qty(info['ordered'])}"
                        metric_label = _("Branch received / ordered")
                    parts = []
                    if info["open_backorders"] or info["remaining"] > 0:
                        parts.append(_("Backorder %s", self._fmt_qty(info["remaining"])) if info["remaining"] > 0 else _("Backorder open"))
                    if info["open_case"]:
                        case_label = dict(po._fields["somot_receipt_case_state"]._description_selection(po.env)).get(info["case_state"], info["case_state"])
                        parts.append(case_label)
                    subnote = " · ".join(parts)
                    if subnote:
                        detail = (detail + " · " + subnote) if detail else subnote
        if definition["key"] == "issue_purchase":
            status = dict(rec._fields["somot_receipt_case_state"]._description_selection(rec.env)).get(rec.somot_receipt_case_state)
        if definition["key"] == "issue_branch_receipt":
            po = rec.sudo().auto_purchase_order_id
            if po and po.somot_receipt_case_state in ("reported", "disputed", "backorder"):
                status = dict(po._fields["somot_receipt_case_state"]._description_selection(po.env)).get(po.somot_receipt_case_state)
            else:
                status = _("Branch backorder")
        if definition["key"] == "branch_receipt":
            status = _("Awaiting branch")
        if definition["key"] == "receiving" and rec.return_id:
            status = _("Return to CWH")
        if definition["key"] == "delivery_trip" and not completed:
            status = _("Out for Delivery") if rec.state == "in_progress" else _("Ready for Trip")
        if definition["key"] == "dispatch" and not completed:
            status = _("Out for Delivery") if rec.somot_dispatch_stage == "out_for_delivery" else _("Ready for Delivery")
        if definition["key"] == "dispatch_prep" and not completed:
            status = _("Preparing (%s)", rec.somot_prep_teams or _("Warehouse"))
            if rec.somot_prep_warehouse and rec.somot_prep_kitchen and rec.somot_warehouse_ready != rec.somot_kitchen_ready:
                status = _("Waiting for %s", "Kitchen" if rec.somot_warehouse_ready else "Warehouse")
        overdue = bool(local and local.date() < date and not completed)
        blocked = definition["bucket"] == "issues" or (model == "mrp.production" and not completed and rec.components_availability_state in ("late", "unavailable"))
        step, steps, step_label = self._step_info(rec, definition, completed)
        if completed:
            due_human = _("Done · %s", local.strftime("%H:%M")) if local else _("Completed")
        elif overdue:
            late_days = (date - local.date()).days
            due_human = _("Late 1 day") if late_days == 1 else _("Late %s days", late_days)
        elif local and local.date() == date:
            due_human = _("Today · %s", local.strftime("%H:%M"))
        elif local:
            due_human = local.strftime("%d %b · %H:%M")
        elif definition["due"]:
            due_human = _("Anytime today")
        else:
            due_human = _("Needs review")
        if completed:
            due_short = local.strftime("%H:%M") if local else _("Done")
        elif overdue:
            due_short = _("%s days overdue", (date - local.date()).days) if (date - local.date()).days != 1 else _("1 day overdue")
        elif local and local.date() == date:
            due_short = local.strftime("%H:%M")
        elif local:
            due_short = local.strftime("%d %b")
        else:
            due_short = _("No deadline")
        if completed or rec.state in ("done", "purchase", "approved"):
            status_tone = "success"
        elif blocked:
            status_tone = "warning"
        elif overdue:
            status_tone = "danger"
        elif rec.state in ("assigned", "progress", "sent", "to_close"):
            status_tone = "info"
        elif rec.state in ("confirmed", "waiting", "to approve") or definition["key"] == "branch_receipt":
            status_tone = "warning"
        else:
            status_tone = "neutral"
        action_label = _("View Record") if completed else definition["action"]
        if not completed and definition["key"] == "production" and rec.state == "to_close":
            action_label = _("Finish Batch")
        if definition["key"] == "dispatch" and rec.somot_driver_id:
            owner_name = rec.somot_driver_id.display_name
        elif owner:
            owner_name = owner.display_name
        elif definition["department"] == "orders":
            owner_name = _("Order Management")
        elif definition["key"] == "dispatch_prep":
            owner_name = rec.somot_prep_teams or _("Warehouse")
        elif definition["department"] == "delivery":
            owner_name = _("Delivery")
        else:
            owner_name = _("Unassigned")
        row_type = _("Return to CWH") if definition["key"] == "receiving" and rec.return_id else definition["label"]
        return dict(key=f"{model}:{rec.id}", kind=definition["key"], bucket=definition["bucket"], id=rec.id,
            name=rec.display_name, reference=rec.name, title=title or rec.name, subnote=subnote, detail=detail, amount_display=amount_display,
            metric_display=metric_display, metric_label=metric_label,
            type=row_type, department=definition["department"], is_return=bool(model == "stock.picking" and rec.return_id),
            owner=owner_name, owner_assigned=bool(owner), owner_id=owner.id if owner else False, native_state=rec.state,
            due=local.strftime("%d %b · %H:%M") if local else _("No scheduled date") if definition["due"] else _("Review needed"),
            due_human=due_human, due_short=due_short, sort=local.isoformat() if local else "9999", overdue=overdue, blocked=blocked,
            step=step, steps=steps, step_label=step_label,
            status=status, status_tone=status_tone, action=action_label)

    @api.model
    def overview(self, day=None, department="all", bucket="all", mode="team", page=0, limit=20, query="", company_id=None, warehouse_id=None):
        date, lower, upper = self._selection(day, department, bucket, mode, page, limit)
        if not isinstance(query, str) or len(query) > 120:
            raise ValidationError(_("Search by a reference of up to 120 characters."))
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        completed = mode == "completed"
        definitions = self._definitions(env, company, warehouse, completed)
        cards = {key:dict(key=key, label=_(label), icon=icon, count=0, all_count=0, my_count=0, available=False, my_available=False) for key,label,icon in BUCKETS}
        rows = []; total = 0; all_total = 0; team_total = 0; my_total = 0
        attention_by_key = {}
        day_start_utc = lower
        for definition in definitions:
            model = env[definition["model"]]
            if not self._can_read_definition(env, definition) or not self._matches_department(definition, department) or (completed and not definition["done"]):
                continue
            base_mode = "completed" if completed else "team"
            team_domain = self._domain(definition, lower, upper, base_mode, query.strip(), department=department)
            team_count = model.search_count(team_domain)
            if definition["owner"]:
                my_domain = list(team_domain) + [(definition["owner"], "=", self.env.uid)]
                mine_count = model.search_count(my_domain)
            else:
                my_domain = [("id", "=", 0)]
                mine_count = 0
            domain = my_domain if mode == "mine" else team_domain
            count = mine_count if mode == "mine" else team_count
            card = cards[definition["bucket"]]
            card["available"] = True
            card["all_count"] += team_count
            if definition["owner"]:
                card["my_available"] = True
                card["my_count"] += mine_count
            card["count"] += count
            if definition["key"] != "issue_production":
                all_total += count
                team_total += team_count
                if definition["owner"]:
                    my_total += mine_count
            # Collect global priority (overdue or blocked) items across all visible queues, independent of pagination.
            if not completed and count:
                priority_domain = None
                if definition["bucket"] == "issues":
                    priority_domain = domain
                elif definition["due"]:
                    priority_domain = list(fields.Domain.AND([domain, [(definition["due"], "!=", False), (definition["due"], "<", day_start_utc)]]))
                if priority_domain is not None:
                    p_field = definition["due"]
                    p_order = (p_field + " asc, " if p_field else "") + "id asc"
                    for rec in model.search(priority_domain, order=p_order, limit=25):
                        prow = self._row(rec, definition, date, False)
                        if prow["overdue"] or prow["blocked"]:
                            prev = attention_by_key.get(prow["key"])
                            if not prev or (prow["blocked"] and not prev["blocked"]):
                                attention_by_key[prow["key"]] = prow
            include = bucket == definition["bucket"] or (bucket == "all" and definition["key"] != "issue_production")
            if not include:
                continue
            total += count
            date_field = definition["done"] if completed else definition["due"]
            order = (date_field+" asc, " if date_field else "")+"id asc"
            records = model.search(domain, order=order, limit=(page+1)*limit)
            rows += [self._row(rec, definition, date, completed) for rec in records]
        rows.sort(key=lambda row:(row["sort"], row["kind"], row["id"]))
        attention_all = sorted(attention_by_key.values(), key=lambda r:(0 if r["blocked"] else 1, r["sort"], r["kind"], r["id"]))
        # Real daily progress: completed on selected day vs (open + completed) within the user's permitted scope.
        done_today = team_total if completed else 0
        open_today = 0 if completed else team_total
        counter_defs = self._definitions(env, company, warehouse, completed=not completed)
        for cdef in counter_defs:
            if not self._can_read_definition(env, cdef) or not self._matches_department(cdef, department):
                continue
            if not completed and not cdef["done"]:
                continue
            if completed and cdef["key"] == "issue_production":
                continue
            cdom = self._domain(cdef, lower, upper, "completed" if not completed else "team", query.strip(), department=department)
            cnt = env[cdef["model"]].search_count(cdom)
            if not completed:
                done_today += cnt
            else:
                open_today += cnt
        progress_total = done_today + open_today
        progress_pct = int(round((done_today * 100.0) / progress_total)) if progress_total else 100
        quick_actions = self._quick_actions(env)
        return dict(day=str(date), today=str(fields.Date.context_today(self)),
            company=dict(id=company.id,name=company.name), warehouse=warehouse.id or False,
            warehouses=[dict(id=w.id,name=w.name) for w in warehouses], cards=list(cards.values()),
            rows=rows[page*limit:(page+1)*limit], total=total, all_total=all_total, team_total=team_total, my_total=my_total,
            progress=dict(done=done_today, open=open_today, total=progress_total, percent=progress_pct),
            page=page, limit=limit,
            attention=attention_all[:5], attention_total=len(attention_all),
            quick_actions=quick_actions,
            updated=fields.Datetime.context_timestamp(self, fields.Datetime.now()).strftime("%H:%M"),
            mode=mode, department=department, bucket=bucket)

    def _board_state_domain(self, definition, stage):
        """Partition each native queue; never equate an overdue date with a blocked workflow."""
        kind = definition["key"]
        if stage == "done":
            return [] if definition["done"] else [("id", "=", 0)]
        if kind in ("requests", "issue_purchase", "issue_branch_receipt"):
            return [] if stage == "needs" else [("id", "=", 0)]
        if kind == "branch_quotation":
            return [("state", "=", "draft")] if stage == "needs" else [("state", "=", "sent")] if stage == "waiting" else [("id", "=", 0)]
        if kind == "branch_receipt":
            return [] if stage == "waiting" else [("id", "=", 0)]
        if kind == "buying":
            return [("state", "=", "draft")] if stage == "needs" else [("state", "in", ["sent", "to approve"])] if stage == "waiting" else [("id", "=", 0)]
        if kind in ("receiving", "dispatch_prep"):
            states = {"needs": ["draft", "assigned"], "progress": ["confirmed"], "waiting": ["waiting"]}
            return [("state", "in", states[stage])]
        if kind == "delivery_trip":
            return [("state", "=", "draft")] if stage == "needs" else [("state", "=", "in_progress")] if stage == "progress" else [("id", "=", 0)]
        if kind == "dispatch":
            if stage == "needs":
                return [("somot_dispatch_stage", "=", "ready_delivery")]
            if stage == "progress":
                return [("somot_dispatch_stage", "=", "out_for_delivery")]
            return [("id", "=", 0)]
        if kind == "production":
            return [("state", "in", ["draft", "confirmed", "to_close"])] if stage == "needs" else [("state", "=", "progress")] if stage == "progress" else [("id", "=", 0)]
        return [("id", "=", 0)]

    @api.model
    def work_board(self, day=None, department="all", query="", company_id=None, warehouse_id=None, pages=None, bucket="all"):
        date, lower, upper = self._selection(day, department, bucket, "team", 0, 20)
        if not isinstance(query, str) or len(query) > 120:
            raise ValidationError(_("Search by a reference of up to 120 characters."))
        stages = [("needs", _("Needs action")), ("progress", _("In progress")),
                  ("waiting", _("Awaiting confirmation")), ("done", _("Done"))]
        pages = pages or {}
        if not isinstance(pages, dict) or any(k not in dict(stages) or type(v) is not int or not 0 <= v <= 100 for k, v in pages.items()):
            raise ValidationError(_("Choose a valid board page."))
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        columns = []
        for stage, label in stages:
            page = pages.get(stage, 0)
            rows = []; total = 0
            for definition in self._definitions(env, company, warehouse, completed=stage == "done"):
                if definition["key"] == "issue_production" or not self._can_read_definition(env, definition):
                    continue
                if not self._matches_department(definition, department):
                    continue
                if bucket != "all" and definition["bucket"] != bucket:
                    continue
                if stage == "done" and not definition["done"]:
                    continue
                domain = list(fields.Domain.AND([
                    self._domain(definition, lower, upper, "completed" if stage == "done" else "team", query.strip(), department=department),
                    self._board_state_domain(definition, stage)]))
                model = env[definition["model"]]
                total += model.search_count(domain)
                dt = definition["done"] if stage == "done" else definition["due"]
                order = (dt + " asc, " if dt else "") + "id asc"
                for rec in model.search(domain, order=order, limit=(page + 1) * 12):
                    rows.append(self._row(rec, definition, date, stage == "done"))
            rows.sort(key=lambda r: (r["sort"], r["kind"], r["id"]))
            columns.append(dict(key=stage, label=label, total=total, page=page, rows=rows[page*12:(page+1)*12]))
        return dict(day=str(date), today=str(fields.Date.context_today(self)), company=dict(id=company.id, name=company.name),
            warehouse=warehouse.id or False, warehouses=[dict(id=w.id, name=w.name) for w in warehouses],
            columns=columns, quick_actions=self._quick_actions(env),
            updated=fields.Datetime.context_timestamp(self, fields.Datetime.now()).strftime("%H:%M"))

    @api.model
    def personal_work(self, day=None, department="all", mode="mine", page=0, query="", company_id=None, warehouse_id=None, stage="total"):
        if mode not in ("team", "mine"):
            raise ValidationError(_("Choose Team or My work."))
        if stage not in ("total", "overdue", "later", "completed"):
            raise ValidationError(_("Invalid task filter."))
        data = self.overview(day=day, department=department, mode=mode, page=page if stage == "total" else 0, limit=20, query=query,
                             company_id=company_id, warehouse_id=warehouse_id)
        open_total = data["total"]
        date, lower, upper = self._selection(day, department, "all", mode, page, 20)
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        done = 0
        filtered_rows = []
        fetch_limit = (page + 1) * 20
        for definition in self._definitions(env, company, warehouse, completed=True):
            if not definition["done"] or not self._can_read_definition(env, definition):
                continue
            if not self._matches_department(definition, department):
                continue
            if mode == "mine" and not definition["owner"]:
                continue
            domain = self._domain(definition, lower, upper, "completed", query.strip(), department=department)
            if mode == "mine":
                domain += [(definition["owner"], "=", env.uid)]
            Model = env[definition["model"]]
            done += Model.search_count(domain)
            if stage == "completed":
                dt = definition["done"]
                order = (dt + " desc, " if dt else "") + "id desc"
                for rec in Model.search(domain, order=order, limit=fetch_limit):
                    filtered_rows.append(self._row(rec, definition, date, True))
        overdue_count = 0
        priority_count = 0
        for definition in self._definitions(env, company, warehouse, completed=False):
            if definition["key"] == "issue_production" or not self._can_read_definition(env, definition):
                continue
            if not self._matches_department(definition, department):
                continue
            if mode == "mine" and not definition["owner"]:
                continue
            domain = self._domain(definition, lower, upper, "team", query.strip(), department=department)
            if mode == "mine":
                domain += [(definition["owner"], "=", env.uid)]
            Model = env[definition["model"]]
            late = [(definition["due"], "!=", False), (definition["due"], "<", lower)] if definition["due"] else [("id", "=", 0)]
            overdue_domain = list(fields.Domain.AND([domain, late]))
            overdue_count += Model.search_count(overdue_domain)
            if definition["bucket"] == "issues":
                priority_count += Model.search_count(domain)
                later_domain = None
            else:
                priority = late
                if definition["model"] == "mrp.production":
                    priority = list(fields.Domain.OR([late, [("components_availability_state", "in", ["late", "unavailable"])]]))
                priority_count += Model.search_count(list(fields.Domain.AND([domain, priority])))
                later_domain = list(fields.Domain(domain) & ~fields.Domain(priority))
            if stage == "overdue":
                dt = definition["due"]
                order = (dt + " asc, " if dt else "") + "id asc"
                for rec in Model.search(overdue_domain, order=order, limit=fetch_limit):
                    filtered_rows.append(self._row(rec, definition, date, False))
            elif stage == "later" and later_domain is not None:
                dt = definition["due"]
                order = (dt + " asc, " if dt else "") + "id asc"
                for rec in Model.search(later_domain, order=order, limit=fetch_limit):
                    filtered_rows.append(self._row(rec, definition, date, False))
        later_count = max(0, open_total - priority_count)
        if stage != "total":
            filtered_rows.sort(key=lambda r: (r["sort"], r["kind"], r["id"]))
            data["rows"] = filtered_rows[page * 20:(page + 1) * 20]
            data["total"] = dict(overdue=overdue_count, later=later_count, completed=done)[stage]
        data["stage"] = stage
        data["task_summary"] = dict(total=open_total, overdue=overdue_count, later=later_count, completed=done)
        data["completion"] = dict(done=done, total=open_total + done)
        return data

    @api.model
    def branch_readiness(self, day=None, company_id=None, warehouse_id=None):
        date, lower, upper = self._selection(day, "all", "all", "team", 0, 20)
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        Sales = env["sale.order"]
        if not env.user.has_group("sales_team.group_sale_salesman") or not Sales.has_access("read"):
            return dict(available=False, branches=[])
        domain = [("company_id", "=", company.id), ("state", "=", "sale")]
        if warehouse:
            domain.append(("warehouse_id", "=", warehouse.id))
        domain = list(fields.Domain.AND([domain, fields.Domain.OR([
            [("commitment_date", "!=", False), ("commitment_date", "<", upper)],
            [("commitment_date", "=", False), ("date_order", "<", upper)]])]))
        sales = Sales.search(domain, order="date_order desc, id desc", limit=501)
        truncated = len(sales) > 500
        sales = sales[:500]
        grouped = {}
        for sale in sales:
            partner = sale.partner_id
            grouped.setdefault(partner.id, dict(id=partner.id, name=partner.display_name, orders=[]))["orders"].append(sale)
        # Empty branches are sourced only from companies the user is already permitted to see.
        for branch in env.user.company_ids.filtered(lambda c: c.parent_id and c.parent_id.name == "So Mot - Restaurants"):
            partner = branch.partner_id
            grouped.setdefault(partner.id, dict(id=partner.id, name=partner.display_name, orders=[]))
        result = []
        stock_access = env.user.has_group("stock.group_stock_user") and env["stock.picking"].has_access("read")
        mrp_access = env.user.has_group("mrp.group_mrp_user") and env["mrp.production"].has_access("read")
        for item in grouped.values():
            orders = item.pop("orders")
            records = []; dispatch = []; kitchen = []; received = []; reasons = []
            for sale in orders:
                local_due = fields.Datetime.context_timestamp(sale, sale.commitment_date) if sale.commitment_date else None
                records.append(dict(kind="sale", id=sale.id, key=f"sale.order:{sale.id}", reference=sale.name,
                    label=_("Sales order"), owner=sale.user_id.display_name if sale.user_id else _("Unassigned"),
                    owner_id=sale.user_id.id or False, due=local_due.strftime("%d %b · %H:%M") if local_due else _("No scheduled date")))
                if stock_access:
                    outgoing = sale.picking_ids.filtered(lambda p: p.company_id == company and p.picking_type_code == "outgoing" and p.state != "cancel" and (not warehouse or p.picking_type_id.warehouse_id == warehouse))
                    dispatch.append("done" if outgoing and all(p.state == "done" for p in outgoing) else "pending" if outgoing else "unknown")
                    for picking in outgoing:
                        records.append(dict(kind="dispatch", id=picking.id, key=f"stock.picking:{picking.id}", reference=picking.name, label=_("Warehouse dispatch")))
                else:
                    dispatch.append("unknown")
                if mrp_access and "mrp_production_ids" in sale._fields:
                    mos = sale.mrp_production_ids.filtered(lambda mo: mo.company_id == company and mo.state != "cancel")
                    kitchen.append("done" if mos and all(mo.state == "done" for mo in mos) else "pending" if mos else "unknown")
                    if any(mo.components_availability_state in ("late", "unavailable") for mo in mos):
                        reasons.append(_("Linked manufacturing is waiting for ingredients."))
                else:
                    kitchen.append("unknown")
                # Bounded projection of existing intercompany receipt status only, as in _definitions.
                po = sale.sudo().auto_purchase_order_id
                valid = po and po.company_id != company and po.partner_id.commercial_partner_id == company.partner_id.commercial_partner_id
                if valid and self._branch_po_shortage_info(po)["is_issue"]:
                    reasons.append(_("Branch reported short receipt or open backorder."))
                received.append("done" if valid and po.receipt_status == "full" else "pending" if valid and po.state in ("purchase", "done") else "unknown")
            def aggregate(values):
                return "done" if values and all(v == "done" for v in values) else "pending" if "pending" in values else "unknown"
            milestones = [dict(key="kitchen", label=_("Kitchen ready"), state=aggregate(kitchen)),
                          dict(key="dispatch", label=_("Warehouse dispatch"), state=aggregate(dispatch)),
                          dict(key="receipt", label=_("Branch receipt"), state=aggregate(received))]
            status = _("No confirmed orders") if not orders else _("Receipt complete") if milestones[-1]["state"] == "done" else _("Awaiting branch receipt") if milestones[1]["state"] == "done" else _("Review linked dispatch")
            result.append(dict(**item, orders=len(orders), milestones=milestones, records=records,
                status=status, reason=reasons[0] if reasons else False,
                owner=records[0].get("owner", _("Unassigned")) if records else _("Unassigned"),
                owner_id=records[0].get("owner_id", False) if records else False,
                due=records[0].get("due", _("No scheduled date")) if records else _("No scheduled date")))
        result.sort(key=lambda b: (not bool(b["orders"]), b["name"]))
        return dict(available=True, branches=result, truncated=truncated)

    def _quick_action_defs(self):
        return [
            dict(key="purchase", label=_("New Purchase Order"), short=_("Purchase Order"), model="purchase.order", group="purchase.group_purchase_user"),
            dict(key="transfer", label=_("New Transfer"), short=_("Warehouse Transfer"), model="stock.picking", group="stock.group_stock_user"),
            dict(key="production", label=_("New Manufacturing Order"), short=_("Manufacturing Order"), model="mrp.production", group="mrp.group_mrp_user"),
        ]

    def _quick_actions(self, env):
        actions = []
        for item in self._quick_action_defs():
            if env.user.has_group(item["group"]) and env[item["model"]].has_access("create"):
                actions.append(dict(key=item["key"], label=item["label"], short=item["short"]))
        return actions

    @api.model
    def open_new(self, kind, company_id=None, warehouse_id=None):
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        item = next((d for d in self._quick_action_defs() if d["key"] == kind), None)
        if not item:
            raise ValidationError(_("Choose a valid action."))
        if not env.user.has_group(item["group"]):
            raise AccessError(_("This creation action is outside your role."))
        model = env[item["model"]]
        model.check_access("create")
        ctx = dict(allowed_company_ids=company.ids, default_company_id=company.id)
        if kind == "purchase" and warehouse and warehouse.in_type_id:
            ctx["default_picking_type_id"] = warehouse.in_type_id.id
        elif kind == "production" and warehouse and warehouse.manu_type_id:
            ctx["default_picking_type_id"] = warehouse.manu_type_id.id
        elif kind == "transfer" and warehouse and warehouse.int_type_id:
            ctx["default_picking_type_id"] = warehouse.int_type_id.id
        return dict(type="ir.actions.act_window", name=item["label"], res_model=item["model"],
                    views=[(False, "form")], target="current", context=ctx)

    def _resolve_record(self, kind, record_id, company_id=None, warehouse_id=None):
        if type(record_id) is not int or record_id <= 0:
            raise ValidationError(_("Choose a valid record."))
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        definitions = {d["key"]: d for d in self._definitions(env, company, warehouse, completed=False)}
        for d in self._definitions(env, company, warehouse, completed=True):
            definitions.setdefault(d["key"], d)
        definitions["sale"] = dict(key="sale", model="sale.order", department="orders", label=_("Sales order"))
        definition = definitions.get(kind)
        if not definition:
            raise ValidationError(_("This action is unavailable."))
        if not self._can_read_definition(env, definition):
            raise AccessError(_("This work queue is outside your role."))
        model = env[definition["model"]]
        model.check_access("read")
        base = [("company_id", "=", company.id), ("id", "=", record_id)]
        if warehouse and "picking_type_id" in model._fields:
            base += [("picking_type_id.warehouse_id", "=", warehouse.id)]
        if warehouse and model._name == "sale.order":
            base += [("warehouse_id", "=", warehouse.id)]
        record = model.search(base, limit=1)
        if not record:
            if not model.sudo().browse(record_id).exists():
                raise ValidationError(_("This task no longer exists (it may have been deleted or cancelled in another tab). Click Refresh to update Daily Work."))
            raise AccessError(_("This record is outside the selected CWH scope or your access rights."))
        return env, company, warehouse, definition, record

    @api.model
    def open_record(self, kind, record_id, company_id=None, warehouse_id=None):
        env, company, warehouse, definition, record = self._resolve_record(kind, record_id, company_id, warehouse_id)
        return dict(type="ir.actions.act_window", name=record.display_name, res_model=record._name, res_id=record.id,
                    views=[(False, "form")], target="current", context=dict(allowed_company_ids=company.ids))

    @staticmethod
    def _fmt_money(currency, amount):
        text = currency.format(amount)
        if currency.name == "PHP":
            return "₱" + text.replace(currency.symbol, "").strip()
        return text

    def _drawer_receipt_summary(self, lines):
        receipt_lines = [line for line in lines if line.get("receipt")]
        if receipt_lines:
            same_uom = len({line["receipt"]["uom_id"] for line in receipt_lines}) == 1
            short_lines = sum(line["receipt"]["remaining"] > 0 for line in receipt_lines)
            if same_uom:
                expected = sum(line["receipt"]["ordered"] for line in receipt_lines)
                received = sum(min(max(line["receipt"]["received"], 0), line["receipt"]["ordered"]) for line in receipt_lines)
                remaining = sum(line["receipt"]["remaining"] for line in receipt_lines)
                unit = receipt_lines[0]["uom"]
                return dict(percent=round(100 * received / expected) if expected else 0,
                    caption=_("%s of %s %s received", self._fmt_qty(received), self._fmt_qty(expected), unit),
                    label=_("Receipt progress"), pending=_("%s %s pending receipt", self._fmt_qty(remaining), unit),
                    outstanding=short_lines)
            else:
                complete = len(receipt_lines) - short_lines
                return dict(percent=round(100 * complete / len(receipt_lines)),
                    caption=_("%s of %s lines complete", complete, len(receipt_lines)),
                    label=_("Lines completed"), pending=_("%s product lines pending receipt", short_lines),
                    outstanding=short_lines)
        return None

    @api.model
    def task_detail(self, kind, record_id, company_id=None, warehouse_id=None):
        env, company, warehouse, definition, rec = self._resolve_record(kind, record_id, company_id, warehouse_id)
        model = rec._name
        can_write = rec.has_access("write")
        dept_labels = {
            "orders": _("Order Management"), "purchasing": _("Purchasing"),
            "warehouse": _("Warehouse"), "production": _("Kitchen"), "delivery": _("Delivery"),
        }
        res = dict(
            kind=kind, id=rec.id, model=model, reference=rec.name, title=rec.display_name,
            partner="", status="", status_tone="neutral",
            department_label=dept_labels.get(definition.get("department"), ""),
            owner="", due="", origin=getattr(rec, "origin", False) or "",
            total_display="", alert="", completed=False,
            lines=[], stops=[], delivery=None, actions=[],
        )
        from .production_plan import _bom_illustration_url
        def product_meta(product):
            return dict(title=product.name, code=product.default_code or "",
                        image_url=_bom_illustration_url(product.product_tmpl_id) or (("/web/image/product.product/%s/image_128" % product.id) if product.image_128 else False))

        if model == "somot.cwh.order.request":
            res["title"] = rec.branch_id.display_name
            res["partner"] = rec.branch_id.display_name
            res["status"] = dict(rec._fields["state"]._description_selection(env)).get(rec.state, rec.state)
            res["completed"] = rec.state in ("approved", "declined", "cancelled")
            res["status_tone"] = "success" if rec.state == "approved" else "warning" if rec.state == "pending" else "neutral"
            res["owner"] = rec.reviewed_by.display_name if rec.reviewed_by else _("Order Management")
            editable = rec.state == "pending" and env.user.has_group("purchase.group_purchase_manager")
            for line in rec.line_ids:
                res["lines"].append(dict(
                    id=line.id, name=line.product_name,
                    qty=self._fmt_qty(line.requested_qty), uom=line.uom_id.name,
                    approved_qty=line.approved_qty, max_qty=line.requested_qty, editable=editable,
                    qty_secondary=self._fmt_money(rec.currency_id, line.preview_price_unit) if line.preview_price_unit else "",
                    badge=_("Req %s", self._fmt_qty(line.requested_qty)), badge_tone="info",
                ))
            if editable:
                res["actions"] = [
                    dict(key="approve", label=_("Approve Request"), tone="primary", confirm=""),
                    dict(key="decline", label=_("Decline Request"), tone="danger", confirm=_("Decline this branch order request? The linked branch draft PO will be cancelled.")),
                ]
        elif model == "sale.order":
            res["title"] = rec.partner_id.display_name
            res["partner"] = rec.partner_id.display_name
            res["origin"] = rec.client_order_ref or rec.origin or ""
            res["owner"] = rec.user_id.display_name if rec.user_id else _("Order Management")
            local_due = fields.Datetime.context_timestamp(rec, rec.commitment_date) if rec.commitment_date else None
            res["due"] = local_due.strftime("%d %b · %H:%M") if local_due else _("No scheduled date")
            res["total_display"] = self._fmt_money(rec.currency_id, rec.amount_total)
            if kind == "branch_quotation":
                res["status"] = dict(rec._fields["state"]._description_selection(env)).get(rec.state, rec.state)
                res["completed"] = rec.state == "sale"
                res["status_tone"] = "success" if rec.state == "sale" else "warning"
                order_lines = rec.order_line.filtered(lambda l: not l.display_type)
                kit_pids = env["stock.picking"]._somot_kitchen_product_ids(order_lines.mapped("product_id"))
                for line in order_lines:
                    is_kit = line.product_id.id in kit_pids
                    res["lines"].append(dict(
                        id=line.id, name=line.product_id.display_name, **product_meta(line.product_id),
                        qty=self._fmt_qty(line.product_uom_qty), uom=line.product_uom_id.name,
                        qty_secondary=self._fmt_money(rec.currency_id, line.price_subtotal),
                        badge=_("Kitchen") if is_kit else _("Warehouse"),
                        badge_tone="warning" if is_kit else "info",
                    ))
                if rec.state in ("draft", "sent") and can_write:
                    res["actions"] = [dict(key="confirm_sale", label=_("Confirm Order → Send to Prep"), tone="primary", confirm="")]
            else:
                po = rec.sudo().auto_purchase_order_id
                alert_payload = rec._branch_receipt_alert_payload() if hasattr(rec, "_branch_receipt_alert_payload") else None
                if alert_payload:
                    res["alert_data"] = {
                        "title": alert_payload["title"],
                        "meta": alert_payload["meta"],
                        "case_label": alert_payload["case_label"],
                        "note": alert_payload["note"],
                        "items": alert_payload["items"],
                    }
                    res["alert"] = ""
                else:
                    res["alert"] = rec.somot_branch_receipt_summary or ""
                res["status"] = _("Branch backorder") if kind == "issue_branch_receipt" else _("Awaiting branch check-in")
                res["status_tone"] = "danger" if kind == "issue_branch_receipt" else "warning"
                if po and po.company_id != company and po.partner_id.commercial_partner_id == company.partner_id.commercial_partner_id:
                    for line in po.order_line.filtered(lambda l: not l.display_type and l.product_qty > 0):
                        rem = max(0.0, line.product_qty - line.qty_received)
                        res["lines"].append(dict(
                            id=line.id, name=line.product_id.display_name, **product_meta(line.product_id),
                            qty=f"{self._fmt_qty(line.qty_received)} / {self._fmt_qty(line.product_qty)}",
                            uom=line.product_uom_id.name,
                            qty_secondary=_("Short %s", self._fmt_qty(rem)) if rem > 0 else _("Complete"),
                            badge=_("Short %s", self._fmt_qty(rem)) if rem > 0 else _("Received"),
                            badge_tone="danger" if rem > 0 else "success",
                            receipt=dict(received=line.qty_received, ordered=line.product_qty,
                                         remaining=rem, uom_id=line.product_uom_id.id),
                        ))
        elif model == "stock.picking":
            res["title"] = rec.partner_id.display_name or rec.origin or rec.name
            res["partner"] = rec.partner_id.display_name or ""
            local_due = fields.Datetime.context_timestamp(rec, rec.scheduled_date) if rec.scheduled_date else None
            res["due"] = local_due.strftime("%d %b · %H:%M") if local_due else _("No scheduled date")
            res["completed"] = rec.state in ("done", "cancel")
            is_outgoing = rec.picking_type_code == "outgoing"
            if is_outgoing and not res["completed"]:
                stage = rec.somot_dispatch_stage or "preparing"
                stage_labels = dict(rec._fields["somot_dispatch_stage"]._description_selection(env))
                res["status"] = stage_labels.get(stage, stage)
                res["status_tone"] = "success" if stage == "out_for_delivery" else "warning" if stage == "ready_delivery" else "info"
                res["department_label"] = rec.somot_prep_teams if stage == "preparing" else _("Delivery")
                res["owner"] = (rec.somot_driver_id.display_name if stage != "preparing" and rec.somot_driver_id
                                else rec.user_id.display_name if rec.user_id
                                else (rec.somot_prep_teams or _("Warehouse")) if stage == "preparing" else _("Delivery"))
            else:
                res["status"] = _("Return to CWH") if rec.return_id and not res["completed"] else dict(rec._fields["state"]._description_selection(env)).get(rec.state, rec.state)
                res["status_tone"] = "success" if rec.state == "done" else "warning" if rec.return_id else "info" if rec.state == "assigned" else "warning"
                res["owner"] = rec.user_id.display_name if rec.user_id else _("Warehouse")
            active_moves = rec.move_ids.filtered(lambda m: m.state != "cancel")
            kit_pids = rec._somot_kitchen_product_ids(active_moves.mapped("product_id"))
            for move in active_moves:
                is_kit = move.product_id.id in kit_pids
                avail = move.state in ("assigned", "done") or move.forecast_availability >= move.product_uom_qty
                badge = (_("Kitchen") if is_kit else _("Warehouse")) if is_outgoing else (_("Ready") if avail else _("Waiting"))
                badge_tone = ("warning" if is_kit else "info") if is_outgoing else ("success" if avail else "warning")
                res["lines"].append(dict(
                    id=move.id, name=move.product_id.display_name, **product_meta(move.product_id),
                    qty=self._fmt_qty(move.product_uom_qty), uom=move.product_uom.name,
                    qty_secondary=_("Done %s", self._fmt_qty(move.quantity)) if move.quantity else (_("In stock") if avail else _("Check stock")),
                    badge=badge, badge_tone=badge_tone,
                ))
            if is_outgoing and rec.somot_is_cwh_outgoing:
                drivers = env["res.users"].sudo().search([
                    ("company_ids", "in", company.ids), ("share", "=", False), ("active", "=", True),
                ], order="name asc")
                res["delivery"] = dict(
                    stage=rec.somot_dispatch_stage or "preparing",
                    method=rec.somot_delivery_method or "inhouse",
                    methods=[dict(key=k, label=v) for k, v in rec._fields["somot_delivery_method"]._description_selection(env)],
                    driver_id=rec.somot_driver_id.id or "",
                    driver_note=rec.somot_driver_note or "",
                    drivers=[dict(id=u.id, name=u.name) for u in drivers],
                    prep_teams=rec.somot_prep_teams or _("Warehouse"),
                    editable=not res["completed"] and can_write and env.user.has_group("stock.group_stock_user"),
                )
            if not res["completed"] and can_write and env.user.has_group("stock.group_stock_user"):
                if is_outgoing and rec.somot_is_cwh_outgoing:
                    stage = rec.somot_dispatch_stage or "preparing"
                    stale = (stage == "ready_delivery" and rec.somot_prep_warehouse and rec.somot_prep_kitchen
                             and not (rec.somot_warehouse_ready and rec.somot_kitchen_ready))
                    if stage == "preparing" or stale:
                        if rec.somot_prep_warehouse and rec.somot_prep_kitchen:
                            pending = [t for t in ("warehouse", "kitchen") if not rec["somot_%s_ready" % t]]
                            res["status"] = _("Waiting for %s", " + ".join(t.title() for t in pending))
                            res["actions"] = [dict(key="ready_"+t, label=_("%s Ready",t.title()), tone="primary",
                                confirm=_("Confirm preparation for %s?", t.title())) for t in pending]
                        else:
                            res["actions"] = [dict(key="mark_ready_delivery", label=_("Mark Ready for Delivery"), tone="primary", confirm="")]
                    elif stage == "ready_delivery":
                        res["actions"] = [
                            dict(key="start_delivery", label=_("Load & Start Delivery"), tone="primary", confirm=""),
                            dict(key="back_to_preparing", label=_("Back to Preparing"), tone="secondary", confirm=""),
                        ]
                    else:
                        res["actions"] = [
                            dict(key="validate_delivery", label=_("Confirm Dispatched (Release CWH Stock)"), tone="primary",
                                 confirm=_("Confirm CWH has handed over %s for delivery? This releases CWH stock only; the receiving branch must enter actual received quantities separately.", rec.name)),
                            dict(key="back_to_preparing", label=_("Back to Preparing"), tone="secondary", confirm=""),
                        ]
                elif rec.picking_type_code == "incoming":
                    is_branch_dispatch_in = bool(rec.purchase_id and rec.purchase_id.somot_dispatch_sale_id and rec.company_id != company)
                    if is_branch_dispatch_in:
                        res["actions"] = []
                    elif rec.return_id:
                        res["actions"] = [
                            dict(key="validate_receipt", label=_("Confirm Return to CWH Stock"), tone="primary",
                                 confirm=_("Validate stock return %s back into CWH inventory?", rec.name)),
                        ]
                    else:
                        res["actions"] = [
                            dict(key="validate_receipt", label=_("Confirm Full Receipt"), tone="primary",
                                 confirm=_("Validate full receipt of %s? If actual received quantities differ, open the full form instead.", rec.name)),
                        ]
        elif model == "purchase.order":
            res["title"] = rec.partner_id.display_name
            res["partner"] = rec.partner_id.display_name
            res["owner"] = rec.user_id.display_name if rec.user_id else _("Purchasing")
            local_due = fields.Datetime.context_timestamp(rec, rec.date_planned) if rec.date_planned else None
            res["due"] = local_due.strftime("%d %b · %H:%M") if local_due else _("No scheduled date")
            res["total_display"] = self._fmt_money(rec.currency_id, rec.amount_total)
            res["completed"] = rec.state in ("purchase", "done", "cancel")
            res["status"] = dict(rec._fields["state"]._description_selection(env)).get(rec.state, rec.state)
            res["status_tone"] = "success" if rec.state in ("purchase", "done") else "warning"
            if kind == "issue_purchase":
                alert_payload = rec._receipt_case_alert_payload() if hasattr(rec, "_receipt_case_alert_payload") else None
                if alert_payload:
                    res["alert_data"] = alert_payload
                    res["alert"] = ""
                else:
                    res["alert"] = rec.somot_receipt_case_summary or rec.somot_receipt_case_note or ""
                res["status_tone"] = "danger"
            for line in rec.order_line.filtered(lambda l: not l.display_type):
                res["lines"].append(dict(
                    id=line.id, name=line.product_id.display_name, **product_meta(line.product_id),
                    qty=self._fmt_qty(line.product_qty), uom=line.product_uom_id.name,
                    qty_secondary=self._fmt_money(rec.currency_id, line.price_subtotal),
                    badge=_("Rcv %s", self._fmt_qty(line.qty_received)) if rec.state in ("purchase", "done") else "",
                    badge_tone="success" if line.qty_received >= line.product_qty else "warning",
                ))
            if kind == "buying" and rec.state in ("draft", "sent") and can_write:
                res["actions"] = [dict(key="confirm_purchase", label=_("Confirm Purchase Order"), tone="primary", confirm="")]
        elif model == "stock.picking.batch":
            completed_stops = env["stock.picking"].search([("somot_completed_trip_id", "=", rec.id), ("state", "!=", "cancel")])
            picks = (rec.picking_ids.filtered(lambda p: p.state != "cancel") | completed_stops).sorted("id")
            done_picks = picks.filtered(lambda p: p.state == "done")
            open_picks = picks.filtered(lambda p: p.state != "done")
            branches = []
            for p in picks:
                bname = p.partner_id.display_name
                if bname and bname not in branches:
                    branches.append(bname)
            res["title"] = ", ".join(branches[:3]) + (f" +{len(branches) - 3}" if len(branches) > 3 else "") if branches else rec.name
            res["partner"] = f"{len(done_picks)} / {len(picks)} stops delivered"
            res["owner"] = rec.user_id.display_name if rec.user_id else _("Delivery")
            local_due = fields.Datetime.context_timestamp(rec, rec.scheduled_date) if rec.scheduled_date else None
            res["due"] = local_due.strftime("%d %b · %H:%M") if local_due else _("Today")
            res["completed"] = rec.state in ("done", "cancel")
            res["status"] = _("Delivered") if rec.state == "done" else _("Out for Delivery") if rec.state == "in_progress" else _("Ready for Trip")
            res["status_tone"] = "success" if rec.state == "done" else "info" if rec.state == "in_progress" else "warning"
            drivers = env["res.users"].sudo().search([
                ("company_ids", "in", company.ids), ("share", "=", False), ("active", "=", True),
            ], order="name asc")
            editable = not res["completed"] and can_write and env.user.has_group("stock.group_stock_user")
            res["delivery"] = dict(
                stage="out_for_delivery" if rec.state == "in_progress" else "ready_delivery",
                method=rec.somot_delivery_method or "inhouse",
                methods=[dict(key=k, label=v) for k, v in rec._fields["somot_delivery_method"]._description_selection(env)],
                driver_id=rec.user_id.id or "",
                driver_note=rec.somot_driver_note or "",
                drivers=[dict(id=u.id, name=u.name) for u in drivers],
                prep_teams=_("Delivery"),
                editable=editable,
            )
            # Consolidated loading list (sum across all active moves in the trip)
            agg = {}
            for p in picks:
                stop_items = []
                for m in p.move_ids.filtered(lambda mv: mv.state != "cancel"):
                    stop_items.append(dict(name=m.product_id.display_name, qty=self._fmt_qty(m.product_uom_qty), uom=m.product_uom.name))
                    key = (m.product_id.id, m.product_uom.id)
                    if key not in agg:
                        agg[key] = dict(
                            id=f"{m.product_id.id}:{m.product_uom.id}",
                            name=m.product_id.display_name,
                            uom=m.product_uom.name,
                            qty_num=0.0,
                            branches=set(),
                        )
                    agg[key]["qty_num"] += m.product_uom_qty
                    if p.partner_id.display_name:
                        agg[key]["branches"].add(p.partner_id.display_name)
                res["stops"].append(dict(
                    id=p.id, reference=p.name, branch=p.partner_id.display_name or p.name,
                    origin=p.origin or "", done=p.state == "done",
                    status=_("Dispatched · Awaiting Branch") if p.state == "done" else _("Out for Delivery") if p.somot_dispatch_stage == "out_for_delivery" else _("Ready"),
                    items=stop_items,
                    can_deliver=editable and p.state != "done",
                    can_remove=editable and rec.state == "draft" and p.state != "done" and len(open_picks) > 1,
                ))
            for item in agg.values():
                n_b = len(item["branches"])
                res["lines"].append(dict(
                    id=item["id"], name=item["name"],
                    qty=self._fmt_qty(item["qty_num"]), uom=item["uom"],
                    qty_secondary=_("%s branches", n_b) if n_b > 1 else (next(iter(item["branches"])) if n_b == 1 else ""),
                    badge=_("Total load"), badge_tone="info",
                ))
            if editable and open_picks:
                if rec.state == "draft":
                    res["actions"] = [dict(key="start_trip", label=_("Start Trip (Load Vehicle · %s stops)", len(open_picks)), tone="primary", confirm="")]
                else:
                    res["actions"] = [
                        dict(key="deliver_all_stops", label=_("Dispatch All Remaining (%s stops)", len(open_picks)), tone="primary",
                             confirm=_("Release CWH stock for all %s remaining dispatches in %s? Branches still confirm actual received quantities separately.", len(open_picks), rec.name)),
                    ]
        elif model == "mrp.production":
            res["title"] = rec.product_id.display_name
            res["partner"] = f"{self._fmt_qty(rec.product_qty)} {rec.product_uom_id.name}".strip()
            res["owner"] = rec.user_id.display_name if rec.user_id else _("Kitchen")
            local_due = fields.Datetime.context_timestamp(rec, rec.date_start) if rec.date_start else None
            res["due"] = local_due.strftime("%d %b · %H:%M") if local_due else _("No scheduled date")
            res["completed"] = rec.state in ("done", "cancel")
            res["status"] = dict(rec._fields["state"]._description_selection(env)).get(rec.state, rec.state)
            res["status_tone"] = "success" if rec.state == "done" else "danger" if rec.components_availability_state in ("late", "unavailable") else "info"
            for move in rec.move_raw_ids.filtered(lambda m: m.state != "cancel"):
                short = move.forecast_availability < move.product_uom_qty and not res["completed"]
                res["lines"].append(dict(
                    id=move.id, name=move.product_id.display_name, **product_meta(move.product_id),
                    qty=self._fmt_qty(move.product_uom_qty), uom=move.product_uom.name,
                    qty_secondary=_("Needs stock") if short else _("Ready"),
                    badge=_("Short") if short else _("Ready"),
                    badge_tone="danger" if short else "success",
                ))
        summary = self._drawer_receipt_summary(res["lines"])
        if summary:
            res["receipt_summary"] = summary
        return res

    @api.model
    def task_action(self, kind, record_id, action_key, payload=None, company_id=None, warehouse_id=None):
        payload = payload or {}
        if not isinstance(payload, dict):
            raise ValidationError(_("Invalid action payload."))
        env, company, warehouse, definition, rec = self._resolve_record(kind, record_id, company_id, warehouse_id)
        rec.check_access("write")
        model = rec._name

        def _save_delivery_fields(picking):
            vals = {}
            if "method" in payload and payload["method"] in ("inhouse", "third_party", "branch_pickup"):
                vals["somot_delivery_method"] = payload["method"]
            if "driver_id" in payload:
                did = int(payload["driver_id"]) if payload["driver_id"] else False
                if did:
                    drv = env["res.users"].sudo().search([("id", "=", did), ("company_ids", "in", company.ids), ("share", "=", False)], limit=1)
                    if not drv:
                        raise ValidationError(_("Choose an active internal driver in this company."))
                vals["somot_driver_id"] = did
            if "driver_note" in payload:
                vals["somot_driver_note"] = str(payload["driver_note"] or "")[:200]
            if vals:
                picking.write(vals)

        if model == "somot.cwh.order.request" and action_key == "approve":
            edited = payload.get("lines") or []
            if edited:
                own_ids = set(rec.line_ids.ids)
                cmds = []
                for item in edited:
                    lid = int(item.get("id", 0))
                    if lid not in own_ids:
                        raise AccessError(_("Line does not belong to this request."))
                    qty = float(item.get("approved_qty", 0))
                    cmds.append((1, lid, {"approved_qty": qty}))
                if cmds:
                    rec.write({"line_ids": cmds})
            result = rec.action_approve()
            if isinstance(result, dict) and result.get("tag") == "display_notification":
                return dict(ok=True, close_drawer=False, warning=True, message=result.get("params", {}).get("message") or _("Prices refreshed. Review and approve again."))
            return dict(ok=True, close_drawer=True, message=_("Branch request %s approved.", rec.name))

        if model == "somot.cwh.order.request" and action_key == "decline":
            rec.action_decline()
            return dict(ok=True, close_drawer=True, message=_("Branch request %s declined.", rec.name))

        if model == "sale.order" and action_key == "confirm_sale":
            if rec.state not in ("draft", "sent"):
                raise ValidationError(_("This quotation is already confirmed."))
            rec.action_confirm()
            return dict(ok=True, close_drawer=True, message=_("Order %s confirmed and sent to Warehouse/Kitchen prep.", rec.name))

        if model == "purchase.order" and action_key == "confirm_purchase":
            if rec.state not in ("draft", "sent"):
                raise ValidationError(_("This purchase order is already confirmed."))
            rec.button_confirm()
            return dict(ok=True, close_drawer=True, message=_("Purchase order %s confirmed.", rec.name))

        if model == "stock.picking" and action_key in ("ready_warehouse","ready_kitchen"):
            _save_delivery_fields(rec)
            rec._team_ready(action_key.split("_")[1])
            msg = _("Ready for Delivery") if rec.somot_dispatch_stage=="ready_delivery" else _("Waiting for %s", "Kitchen" if rec.somot_warehouse_ready else "Warehouse")
            return dict(ok=True, close_drawer=True, message=msg)

        if model == "stock.picking" and action_key == "mark_ready_delivery":
            _save_delivery_fields(rec)
            rec.action_somot_mark_ready_delivery()
            return dict(ok=True, close_drawer=True, message=_("%s is now Ready for Delivery.", rec.name))

        if model == "stock.picking" and action_key == "start_delivery":
            _save_delivery_fields(rec)
            rec.action_somot_start_delivery()
            return dict(ok=True, close_drawer=False, message=_("%s marked Out for Delivery.", rec.name))

        if model == "stock.picking" and action_key == "back_to_preparing":
            rec.action_somot_back_to_preparing()
            return dict(ok=True, close_drawer=True, message=_("%s moved back to Preparing Items.", rec.name))

        if model == "stock.picking" and action_key in ("validate_delivery", "validate_receipt"):
            if action_key == "validate_receipt" and rec.purchase_id and rec.purchase_id.somot_dispatch_sale_id and rec.company_id != company:
                raise ValidationError(_("Only the receiving branch (%s) can enter actual received quantities and validate this receipt.", rec.company_id.name))
            if action_key == "validate_delivery":
                _save_delivery_fields(rec)
            for move in rec.move_ids.filtered(lambda m: m.state not in ("done", "cancel") and not m.quantity):
                move.quantity = move.product_uom_qty
            res = rec.button_validate()
            if isinstance(res, dict) and res.get("res_model"):
                return dict(ok=True, close_drawer=True, wizard_action=res, message=_("Complete confirmation in the popup."))
            return dict(ok=True, close_drawer=True, message=_("%s validated successfully.", rec.name))

        if model == "stock.picking.batch":
            if not env.user.has_group("stock.group_stock_user"):
                raise AccessError(_("Inventory access is required to manage delivery trips."))
            vals = {}
            if "method" in payload and payload["method"] in ("inhouse", "third_party", "branch_pickup"):
                vals["somot_delivery_method"] = payload["method"]
            if "driver_id" in payload:
                did = int(payload["driver_id"]) if payload["driver_id"] else False
                if did:
                    drv = env["res.users"].sudo().search([("id", "=", did), ("company_ids", "in", company.ids), ("share", "=", False)], limit=1)
                    if not drv:
                        raise ValidationError(_("Choose an active internal driver in this company."))
                vals["user_id"] = did
            if "driver_note" in payload:
                vals["somot_driver_note"] = str(payload["driver_note"] or "")[:200]
            if vals:
                rec.write(vals)
            if action_key == "start_trip":
                rec.action_somot_start_trip()
                return dict(ok=True, close_drawer=False, message=_("Delivery trip %s started.", rec.name))
            if action_key == "remove_stop":
                pid = int(payload.get("picking_id") or 0)
                pick = rec.picking_ids.filtered(lambda p: p.id == pid and p.state not in ("done", "cancel"))[:1]
                if not pick or rec.state != "draft":
                    raise ValidationError(_("Only unshipped stops in a draft trip can be removed."))
                pick.write({"batch_id": False})
                return dict(ok=True, close_drawer=not bool(rec.picking_ids), message=_("Removed %s from trip %s.", pick.name, rec.name))
            if action_key == "deliver_stop":
                pid = int(payload.get("picking_id") or 0)
                pick = rec.picking_ids.filtered(lambda p: p.id == pid and p.state not in ("done", "cancel"))[:1]
                if not pick:
                    raise ValidationError(_("Stop not found or already delivered."))
                pick.write({
                    "somot_delivery_method": rec.somot_delivery_method or "inhouse",
                    "somot_driver_id": rec.user_id.id or False,
                    "somot_driver_note": rec.somot_driver_note or "",
                    "somot_completed_trip_id": rec.id,
                })
                for move in pick.move_ids.filtered(lambda m: m.state not in ("done", "cancel") and not m.quantity):
                    move.quantity = move.product_uom_qty
                res = pick.button_validate()
                if isinstance(res, dict) and res.get("res_model"):
                    return dict(ok=True, close_drawer=True, wizard_action=res, message=_("Complete confirmation in the popup."))
                rec.message_post(body=_("Delivered stop: %s (%s).", pick.partner_id.display_name, pick.name), subtype_xmlid="mail.mt_note")
                remaining = rec.picking_ids.filtered(lambda p: p.state not in ("done", "cancel"))
                return dict(ok=True, close_drawer=not bool(remaining), message=_("Delivered %s (%s).", pick.partner_id.display_name, pick.name))
            if action_key == "deliver_all_stops":
                open_picks = rec.picking_ids.filtered(lambda p: p.state not in ("done", "cancel"))
                for pick in open_picks:
                    pick.write({
                        "somot_delivery_method": rec.somot_delivery_method or "inhouse",
                        "somot_driver_id": rec.user_id.id or False,
                        "somot_driver_note": rec.somot_driver_note or "",
                        "somot_completed_trip_id": rec.id,
                    })
                    for move in pick.move_ids.filtered(lambda m: m.state not in ("done", "cancel") and not m.quantity):
                        move.quantity = move.product_uom_qty
                    res = pick.button_validate()
                    if isinstance(res, dict) and res.get("res_model"):
                        return dict(ok=True, close_drawer=True, wizard_action=res, message=_("Complete confirmation in the popup."))
                return dict(ok=True, close_drawer=True, message=_("All stops in trip %s delivered.", rec.name))

        raise ValidationError(_("Unsupported drawer action."))

    @api.model
    def create_delivery_trip(self, picking_ids, delivery_method="inhouse", driver_id=False, driver_note="", company_id=None, warehouse_id=None):
        if not isinstance(picking_ids, list) or not picking_ids:
            raise ValidationError(_("Select at least one delivery to group into a trip."))
        if delivery_method not in ("inhouse", "third_party", "branch_pickup"):
            raise ValidationError(_("Choose a valid delivery unit."))
        env, company, warehouses, warehouse = self._scope(company_id, warehouse_id)
        if not env.user.has_group("stock.group_stock_user"):
            raise AccessError(_("Inventory access is required to create delivery trips."))
        Batch = env["stock.picking.batch"]
        Picking = env["stock.picking"]
        Batch.check_access("create")
        Picking.check_access("write")
        ids = [int(i) for i in picking_ids if int(i) > 0]
        domain = [
            ("id", "in", ids), ("company_id", "=", company.id),
            ("picking_type_code", "=", "outgoing"),
            ("state", "not in", ["done", "cancel"]), ("batch_id", "=", False),
        ]
        if warehouse:
            domain.append(("picking_type_id.warehouse_id", "=", warehouse.id))
        picks = Picking.search(domain)
        if len(picks) != len(set(ids)):
            raise ValidationError(_("All selected deliveries must be open CWH outgoing transfers not already in a trip."))
        did = int(driver_id) if driver_id else False
        if did:
            drv = env["res.users"].sudo().search([("id", "=", did), ("company_ids", "in", company.ids), ("share", "=", False)], limit=1)
            if not drv:
                raise ValidationError(_("Choose an active internal driver in this company."))
        note = str(driver_note or "")[:200]
        picks.write({
            "somot_dispatch_stage": "ready_delivery",
            "somot_delivery_method": delivery_method,
            "somot_driver_id": did,
            "somot_driver_note": note,
        })
        batch = Batch.with_company(company).create({
            "company_id": company.id,
            "picking_type_id": picks[0].picking_type_id.id,
            "user_id": did,
            "somot_delivery_method": delivery_method,
            "somot_driver_note": note,
            "picking_ids": [(6, 0, picks.ids)],
        })
        return dict(ok=True, id=batch.id, reference=batch.name, count=len(picks),
                    message=_("Created delivery trip %s with %s stops.", batch.name, len(picks)))


class PantryMenu(models.Model):
    _inherit = "ir.ui.menu"

    def _visible_menu_ids(self, debug=False):
        visible = super()._visible_menu_ids(debug=debug)
        if not self.env.user.company_ids.filtered(lambda c:not c.parent_id and c._somot_is_cwh()):
            hidden = set()
            for xmlid in ("somot_cwh_dashboard.menu_pantry_today_root", "somot_cwh_dashboard.menu_pantry_today_dashboard"):
                menu = self.env.ref(xmlid, raise_if_not_found=False)
                if menu:
                    hidden.add(menu.id)
            return visible - hidden
        return visible

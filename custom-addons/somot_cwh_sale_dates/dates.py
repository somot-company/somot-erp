from odoo import _, api, fields, models
from odoo.exceptions import UserError
from odoo.addons.somot_cwh_employee_paid.purchase import cwh
from odoo.addons.somot_demo_payment.payment import today, in_demo


def business_day(record, stamp):
    return fields.Datetime.context_timestamp(record.with_context(tz="Asia/Manila"), stamp).date()


class Wizard(models.TransientModel):
    _inherit = "somot.draft.wizard"

    def action_create(self):
        action = super().action_create()
        if self.purchase_id and action["res_model"] == "sale.order" and cwh(self.env.company):
            sale = self.env["sale.order"].browse(action["res_id"])
            stamp = self.purchase_id.date_order
            sale.write({"date_order": stamp, "commitment_date": stamp})
        return action


class Sale(models.Model):
    _inherit = "sale.order"

    somot_cwh_dates = fields.Boolean(compute="_show_dispatch_dates")
    somot_demo_dates = fields.Boolean(compute="_show_dispatch_dates")
    somot_demo_dispatch = fields.Boolean(
        string="Sync Historical Dates (Demo)", copy=False, tracking=True,
        help="For CWH branch orders entered retroactively in December 2026, dates sync automatically "
             "at confirmation. PO uses the order date. Stock and internal invoices use the delivery "
             "date, or the order date when no delivery date was entered.")

    @api.depends("company_id")
    def _show_dispatch_dates(self):
        for sale in self:
            sale.somot_cwh_dates = cwh(sale.company_id)
            sale.somot_demo_dates = sale.somot_cwh_dates and in_demo(today())

    def _prepare_confirmation_values(self):
        vals = super()._prepare_confirmation_values()
        if self and all(cwh(company) for company in self.company_id):
            vals.pop("date_order", None)
        return vals

    def action_confirm(self):
        warehouse = self.filtered(lambda sale: cwh(sale.company_id))
        historical = self.browse()
        if in_demo(today()):
            for sale in warehouse.filtered(lambda s: s.state in ("draft", "sent")):
                order_day = business_day(sale, sale.date_order)
                delivery = sale.commitment_date or sale.date_order
                # A real order left open overnight is not a historical import.
                backfill = (in_demo(order_day) and order_day < business_day(sale, sale.create_date)
                            and business_day(sale, delivery) < today() and sale.sudo()._dispatch_branch())
                if sale.somot_demo_dispatch or backfill:
                    sale.write({"somot_demo_dispatch": True, "commitment_date": delivery})
                    sale._check_demo_date()
                    historical |= sale
        if warehouse and self - warehouse:
            super(Sale, warehouse).action_confirm()
            result = super(Sale, self - warehouse).action_confirm()
        else:
            result = super().action_confirm()
        for sale in historical.sudo():
            if sale.state == "sale" and sale._dispatch_branch():
                sale._sync_branch_dates()
        return result

    def _sync_branch_dates(self):
        self.ensure_one()
        po = self.auto_purchase_order_id
        if (not self.env.su or not po or po.company_id != self._dispatch_branch()
                or po.partner_id != self.company_id.partner_id or po.intercompany_sale_order_id != self
                or po.state != "purchase" or self.state != "sale"):
            raise UserError(_("Check the linked branch purchase order."))
        stamp = self._check_demo_date()
        order_day = business_day(self, self.date_order)
        if not in_demo(order_day) or self.env["somot.inventory.closing"].sudo().search_count([
                ("company_id", "=", po.company_id.id), ("state", "=", "posted"),
                ("date", ">=", order_day)]):
            raise UserError(_("The branch dates must be in the open December demo period."))
        po = po.with_company(po.company_id)
        po.write({"date_order": self.date_order, "date_approve": self.date_order})
        po.order_line.filtered(lambda l: not l.display_type).write({"date_planned": stamp})
        for picking in (po.picking_ids | self.picking_ids).filtered(
                lambda p: p.state not in ("done", "cancel") and not p.backorder_id):
            picking.scheduled_date = stamp
        po.message_post(body=_("Demo order dates aligned with %s.", self.name), subtype_xmlid="mail.mt_note")

    def _check_demo_date(self):
        self.ensure_one()
        stamp = self.commitment_date
        if (not cwh(self.company_id) or not in_demo(today()) or not stamp
                or not in_demo(business_day(self, stamp)) or stamp > fields.Datetime.now()
                or business_day(self, stamp) < business_day(self, self.date_order)):
            raise UserError(_("Choose a past December 2026 delivery on or after the order day, "
                              "or turn off the demo stock date."))
        if self.env["somot.inventory.closing"].sudo().search_count([
                ("company_id", "=", self.company_id.id), ("state", "=", "posted"),
                ("date", ">=", business_day(self, stamp))]):
            raise UserError(_("Inventory has already been closed for this delivery date."))
        return stamp

    @api.depends("picking_ids.date_done")
    def _compute_effective_date(self):
        super()._compute_effective_date()
        for sale in self.filtered(lambda s: cwh(s.company_id)):
            # Odoo considers customer destinations only. Branch shipments use transit.
            dates = sale.picking_ids.filtered(lambda p: p.state == "done" and
                p.picking_type_code == "outgoing" and p.location_dest_id.usage == "transit").mapped("date_done")
            if dates:
                sale.effective_date = min(filter(None, dates + [sale.effective_date]), default=False)



class Picking(models.Model):
    _inherit = "stock.picking"

    def _action_done(self):
        if not in_demo(today()):
            return super()._action_done()
        pending = self.sudo().filtered(lambda p: p.state not in ("done", "cancel") and
            not p.backorder_id and not p.move_ids.origin_returned_move_id)
        sales = {}
        for picking in pending:
            if picking.picking_type_code == "outgoing" and cwh(picking.company_id):
                sale = picking.sale_id
            elif picking.picking_type_code == "incoming":
                orders = picking.move_ids.purchase_line_id.order_id
                sale = orders.intercompany_sale_order_id
                if not sale.filtered("somot_demo_dispatch"):
                    continue
                if len(orders) != 1 or len(sale) != 1 or sale._dispatch_branch() != picking.company_id:
                    raise UserError(_("Receive the historical purchase separately."))
                if not sale.picking_ids.filtered(lambda p: p.state == "done" and p.picking_type_code == "outgoing"):
                    raise UserError(_("Validate the historical CWH delivery first."))
            else:
                continue
            if sale and sale.somot_demo_dispatch and cwh(sale.company_id):
                sale._check_demo_date()
                sales[picking.id] = sale
        result = super()._action_done()
        for picking in pending.filtered(lambda p: p.state == "done" and p.id in sales):
            sale = sales[picking.id]
            if picking.picking_type_code == "incoming":
                po = sale.auto_purchase_order_id
                if po.somot_auto_bill_status == "error":
                    raise UserError(_("Historical billing failed: %s", po.somot_auto_bill_error))
            picking._apply_demo_date(sale)
        return result

    def _apply_demo_date(self, sale):
        self.ensure_one()
        sale.ensure_one()
        incoming = self.picking_type_code == "incoming" and self.company_id == sale._dispatch_branch() and (
            self.move_ids.purchase_line_id.order_id == sale.auto_purchase_order_id)
        outgoing = self.picking_type_code == "outgoing" and self.sale_id == sale and self.company_id == sale.company_id
        if (not self.env.su or self.state != "done" or sale.state != "sale" or not (incoming or outgoing)
                or self.backorder_id or self.move_ids.origin_returned_move_id):
            raise UserError(_("Expected a linked, completed demo transfer."))
        stamp = sale._check_demo_date()
        if incoming and self.env["somot.inventory.closing"].search_count([
                ("company_id", "=", self.company_id.id), ("state", "=", "posted"),
                ("date", ">=", business_day(self, stamp))]):
            raise UserError(_("Inventory has already been closed at the receiving branch."))
        old = self.date_done
        if not old or not in_demo(business_day(self, old)):
            raise UserError(_("Only December demo transfers can be adjusted."))
        moves = self.move_ids.filtered(lambda m: m.state == "done")
        self.write({"date_done": stamp, "scheduled_date": stamp})
        moves.write({"date": stamp, "date_deadline": stamp})
        moves.move_line_ids.write({"date": stamp})
        self.message_post(body=_("Demo transfer date correction (UTC): %(old)s → %(new)s. "
                                 "Quantities unchanged.", old=old, new=stamp), subtype_xmlid="mail.mt_note")


class Invoice(models.Model):
    _inherit = "account.move"

    def _post(self, soft=True):
        checked = {}
        if in_demo(today()):
            for move in self.filtered(lambda m: m.move_type in ("out_invoice", "in_invoice") and m.state == "draft"):
                source = move if move.move_type == "out_invoice" else move.sudo().auto_invoice_id
                if not source or not cwh(source.company_id):
                    continue
                orders = source.sudo().invoice_line_ids.sale_line_ids.order_id
                if not orders.filtered(lambda s: s.somot_demo_dispatch and s._dispatch_branch()):
                    continue
                if len(orders) != 1 or (move.move_type == "in_invoice" and move.company_id != orders._dispatch_branch()):
                    raise UserError(_("Keep historical CWH invoices separate per order."))
                stamp = orders._check_demo_date()
                day = business_day(orders, stamp)
                if move._get_violated_lock_dates(day, move._affect_tax_report()):
                    raise UserError(_("Historical invoice date is locked."))
                values = {"invoice_date": day, "date": day, "delivery_date": day}
                if not move.invoice_payment_term_id:
                    values["invoice_date_due"] = day
                move.write(values)
                checked[move.id] = day
        posted = super()._post(soft=soft)
        for move in self.filtered(lambda m: m.id in checked):
            if move.date != checked[move.id] or move.invoice_date != checked[move.id]:
                raise UserError(_("The historical accounting date was changed. Check the fiscal period."))
        return posted

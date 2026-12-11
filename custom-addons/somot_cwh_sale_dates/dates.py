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
        string="Use Delivery Date for Stock (Demo)", copy=False, tracking=True,
        help="For December 2026 historical orders only. On validation the CWH outbound transfer "
             "uses the selected Delivery Date. Branch receipts and accounting dates stay separate.")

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
        for sale in warehouse.filtered(lambda s: in_demo(today()) and s.somot_demo_dispatch):
            sale._check_demo_date()
        if warehouse and self - warehouse:
            super(Sale, warehouse).action_confirm()
            return super(Sale, self - warehouse).action_confirm()
        return super().action_confirm()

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
        pending = self.filtered(lambda p: p.state not in ("done", "cancel") and
            p.picking_type_code == "outgoing" and cwh(p.company_id) and not p.backorder_id
            and not p.move_ids.origin_returned_move_id and p.sudo().sale_id.somot_demo_dispatch)
        result = super()._action_done()
        for picking in pending.filtered(lambda p: p.state == "done"):
            picking.sudo()._apply_demo_dispatch()
        return result

    def _apply_demo_dispatch(self):
        self.ensure_one()
        sale = self.sale_id
        if (self.state != "done" or self.picking_type_code != "outgoing" or not sale
                or sale.state != "sale" or self.company_id != sale.company_id
                or self.backorder_id or self.move_ids.origin_returned_move_id):
            raise UserError(_("Expected an original completed CWH delivery."))
        stamp = sale._check_demo_date()
        old = self.date_done
        if old == stamp:
            return
        if not old or not in_demo(business_day(self, old)):
            raise UserError(_("Only December demo transfers can be adjusted."))
        moves = self.move_ids.filtered(lambda m: m.state == "done")
        self.write({"date_done": stamp, "scheduled_date": stamp})
        moves.write({"date": stamp, "date_deadline": stamp})
        moves.move_line_ids.write({"date": stamp})
        self.message_post(body=_("Demo delivery date correction (UTC): %(old)s → %(new)s. "
                                 "Quantities unchanged.", old=old, new=stamp), subtype_xmlid="mail.mt_note")

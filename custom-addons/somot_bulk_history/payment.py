from odoo import api, fields, models, Command
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_demo_payment.payment import today, in_demo
from odoo.addons.somot_cwh_employee_paid.purchase import cwh


class Actions(models.Model):
    _inherit = "ir.actions.actions"

    @api.model
    def get_bindings(self, model_name):
        result = super().get_bindings(model_name)
        if model_name == "account.move" and result.get("action") and (
                not cwh(self.env.company) or not in_demo(today())
                or self.env.context.get("default_move_type", "in_invoice") != "in_invoice"):
            action = self.env.ref("somot_bulk_history.bulk_action", raise_if_not_found=False)
            if action:
                result["action"] = [item for item in result["action"] if item["id"] != action.id]
        return result


class Bill(models.Model):
    _inherit = "account.move"

    def _bulk_snapshot(self, day=None):
        if not self.env.user.has_group("account.group_account_user"):
            raise AccessError("Accounting access required.")
        if not self or not cwh(self.env.company) or not in_demo(today()):
            raise UserError("Select CWH vendor bills during December 2026.")
        self.check_access("write")
        snapshot, errors, warnings = {}, [], []
        for bill in self:
            label = bill.invoice_origin or bill.name or "Bill #%s" % bill.id
            if bill.company_id != self.env.company or bill.move_type != "in_invoice":
                errors.append("%s — select only CWH vendor bills." % label)
            elif bill._employee_orders():
                errors.append("%s — Employee Paid. Use Petty Cash reimbursement." % label)
            elif not bill._demo_eligible():
                errors.append("%s — check supplier, December date and full unpaid balance." % label)
            elif not bill._somot_has_bill_evidence():
                errors.append("%s — attach the supplier document." % label)
            elif day and (bill.invoice_date > day or bill.date > day):
                errors.append("%s — payment precedes the invoice or accounting date." % label)
            else:
                drafts = bill.sudo().somot_supplier_payment_line_ids.filtered(lambda l: l.batch_id.state == "draft")
                if drafts:
                    warnings.append("%s also appears in %s. Verify there was no separate transfer. Do not pay twice." %
                                    (label, ", ".join(drafts.batch_id.mapped("name"))))
                if bill.invoice_origin and not bill.sudo().invoice_line_ids.purchase_line_id:
                    warnings.append("%s has no linked PO lines. Check for a replacement bill or employee advance." % label)
                snapshot[str(bill.id)] = [bill.partner_id.id, bill.amount_total, bill.state,
                                          str(bill.invoice_date), str(bill.date), bill.ref or "",
                                          bill.invoice_origin or "", str(bill.write_date)]
        if errors:
            raise UserError("No payments recorded. Review these bills and reselect the batch.\n" + "\n".join(errors))
        return snapshot, "\n".join(warnings)

    def action_somot_bulk_history(self):
        bills = self.browse(sorted(set(self.ids)))
        snapshot, warning = bills._bulk_snapshot()
        wizard = self.env["somot.bulk.history"].with_context(allowed_company_ids=self.env.companies.ids).create({
            "bill_ids": [Command.set(bills.ids)], "snapshot": snapshot, "warning": warning,
            "verified": False, "payment_date": False, "reference": False,
        })
        return dict(type="ir.actions.act_window", name="Bulk Historical Payment",
                    res_model=wizard._name, res_id=wizard.id, target="new",
                    views=[(self.env.ref("somot_bulk_history.bulk_form").id, "form")])


class Batch(models.TransientModel):
    _name = "somot.bulk.history"
    _description = "Bulk Historical Payment"

    bill_ids = fields.Many2many("account.move", readonly=True)
    snapshot = fields.Json(readonly=True, required=True)
    warning = fields.Text(readonly=True)
    currency_id = fields.Many2one("res.currency", compute="_totals")
    bill_count = fields.Integer(compute="_totals")
    amount = fields.Monetary(compute="_totals", string="Total")
    payment_date = fields.Date(string="Actual Payment Date")
    reference = fields.Char()
    verified = fields.Boolean(string="I verified all selected bills were paid in full outside Odoo on this date.")

    @api.depends("bill_ids.amount_total")
    def _totals(self):
        for batch in self:
            batch.currency_id = batch.bill_ids[:1].currency_id
            batch.bill_count = len(batch.bill_ids)
            batch.amount = sum(batch.bill_ids.mapped("amount_total"))

    def write(self, vals):
        if set(vals) - {"payment_date", "verified", "reference"}:
            raise UserError("Reselect the bills to change the batch.")
        return super().write(vals)

    def action_record(self):
        self.ensure_one()
        self.check_access("write")
        if not self.verified or not in_demo(self.payment_date) or self.payment_date > today():
            raise UserError("Confirm payment and enter a December 2026 payment date no later than today.")
        bills = self.bill_ids.sorted("id")
        if not bills:
            raise UserError("Select bills again.")
        bills.check_access("write")
        with self.env.cr.savepoint():
            self.env.cr.execute("SELECT id FROM account_move WHERE id IN %s ORDER BY id FOR UPDATE", [tuple(bills.ids)])
            if len(self.env.cr.fetchall()) != len(bills):
                raise UserError("A bill was removed. Reselect the batch.")
            bills.invalidate_recordset()
            orders = bills.sudo().invoice_line_ids.purchase_line_id.order_id
            if orders:
                self.env.cr.execute("SELECT id FROM purchase_order WHERE id IN %s ORDER BY id FOR UPDATE", [tuple(orders.ids)])
                orders.invalidate_recordset()
            snapshot, warning = bills._bulk_snapshot(self.payment_date)
            if snapshot != self.snapshot or warning != (self.warning or ""):
                raise UserError("The selection changed. Reopen the preview and verify the amounts.")
            for bill in bills:
                try:
                    single = self.env["somot.demo.payment"].create({
                        "bill_id": bill.id, "partner_id": bill.partner_id.id, "amount": bill.amount_total,
                        "payment_date": self.payment_date, "reference": self.reference, "paid": True,
                    })
                    single.action_record()
                except UserError as exc:
                    raise UserError("%s — %s\nNo payments recorded for this batch." %
                                    (bill.invoice_origin or bill.display_name, exc)) from exc
        return {"type": "ir.actions.client", "tag": "reload"}

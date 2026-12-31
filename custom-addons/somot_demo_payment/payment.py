from datetime import date, datetime
from zoneinfo import ZoneInfo

from odoo import _, api, fields, models, Command
from odoo.exceptions import UserError, AccessError


def today():
    return datetime.now(ZoneInfo("Asia/Manila")).date()


def in_demo(day):
    return bool(day and date(2026, 12, 1) <= day <= date(2026, 12, 31))


class Bill(models.Model):
    _inherit = "account.move"

    somot_can_demo_pay = fields.Boolean(compute="_compute_can_demo_pay")

    @api.depends("company_id", "state", "move_type", "invoice_date", "partner_id",
                 "amount_total", "amount_residual", "currency_id", "payment_state")
    def _compute_can_demo_pay(self):
        for bill in self:
            bill.somot_can_demo_pay = bill._demo_eligible()

    def _demo_eligible(self):
        self.ensure_one()
        company = self.company_id
        return bool(
            in_demo(today()) and self.move_type == "in_invoice"
            and self.state in ("draft", "posted") and company and not company.parent_id
            and company.name.strip() == "So Mot - Central Warehouse"
            and self.partner_id and not self.partner_id.commercial_partner_id.sudo().ref_company_ids
            and in_demo(self.invoice_date) and self.invoice_date <= today()
            and self.currency_id == company.currency_id and self.amount_total > 0
            and (self.state == "draft" or (
                self.payment_state == "not_paid"
                and self.currency_id.compare_amounts(self.amount_residual, self.amount_total) == 0
            ))
        )

    def _check_demo(self):
        self.ensure_one()
        if not self.env.user.has_group("account.group_account_user"):
            raise AccessError(_("Only accountants can record historical payments."))
        self.check_access("write")
        if self.company_id not in self.env.companies or not self._demo_eligible():
            raise UserError(_("Select an unpaid external CWH supplier bill dated in December 2026 during the demo."))

    def action_somot_demo_pay(self):
        self._check_demo()
        wizard = self.env["somot.demo.payment"].create({
            "bill_id": self.id, "amount": self.amount_total, "partner_id": self.partner_id.id,
        })
        return dict(type="ir.actions.act_window", res_model=wizard._name, res_id=wizard.id,
                    name=_("Historical Payment"), target="new", views=[(False, "form")])


class DemoPayment(models.TransientModel):
    _name = "somot.demo.payment"
    _description = "CWH historical supplier settlement"

    bill_id = fields.Many2one("account.move", required=True, ondelete="cascade")
    partner_id = fields.Many2one("res.partner", readonly=True, required=True)
    currency_id = fields.Many2one(related="bill_id.currency_id")
    amount = fields.Monetary(required=True, readonly=True)
    payment_date = fields.Date(required=False, string="Actual Payment Date")
    reference = fields.Char()
    paid = fields.Boolean()

    def action_record(self):
        self.ensure_one()
        self.check_access("write")
        bill = self.bill_id
        bill._check_demo()
        self.env.cr.execute("SELECT id FROM account_move WHERE id=%s FOR UPDATE", [bill.id])
        bill.invalidate_recordset()
        bill._check_demo()
        bill = bill.with_company(bill.company_id)
        company = bill.company_id
        if not self.paid or not in_demo(self.payment_date) or not bill.invoice_date <= self.payment_date <= today():
            raise UserError(_("Verify full payment and enter the actual date between the bill date and today in December 2026."))
        if not bill._somot_has_bill_evidence():
            raise UserError(_("Attach the supplier document to this bill first."))
        account = bill.env["account.account"].search([
            ("company_ids", "in", company.ids), ("code", "=", "209998"),
            ("account_type", "=", "liability_current"), ("reconcile", "=", True),
        ])
        journal = bill.env["account.journal"].search([
            ("company_id", "=", company.id), ("type", "=", "general"), ("code", "=", "MISC"),
        ])
        if len(account) != 1 or account.with_context(lang="en_US").name != "Historical Payment Clearing" or len(journal) != 1:
            raise UserError(_("Check the CWH historical clearing account and miscellaneous journal."))
        if bill.state == "draft":
            bill.action_post()
        if bill.state != "posted" or not in_demo(bill.date) or bill.date > self.payment_date:
            raise UserError(_("Check the accounting date and posting requirements before recording payment."))
        bill._check_demo()
        lines = bill.line_ids.filtered(lambda line: line.account_id.account_type == "liability_payable")
        if (self.partner_id != bill.partner_id or len(lines.account_id) != 1 or len(lines.partner_id) != 1
                or any(line.matched_debit_ids or line.matched_credit_ids for line in lines)
                or bill.currency_id.compare_amounts(self.amount, bill.amount_total)
                or bill.currency_id.compare_amounts(-sum(lines.mapped("balance")), self.amount)):
            raise UserError(_("The bill changed or already has a settlement. Review it again."))
        label = "CWH HISTORICAL / %s / %s" % (bill.name, self.reference or "Historical payment")
        common = dict(name=label, partner_id=lines.partner_id.id)
        entry = bill.env["account.move"].create({
            "move_type": "entry", "company_id": company.id, "journal_id": journal.id,
            "date": self.payment_date, "ref": label,
            "line_ids": [
                Command.create(dict(common, account_id=lines.account_id.id, debit=self.amount)),
                Command.create(dict(common, account_id=account.id, credit=self.amount)),
            ],
        })
        entry.action_post()
        if entry.state != "posted" or entry.date != self.payment_date:
            raise UserError(_("Check the payment date and fiscal lock before continuing."))
        (lines | entry.line_ids.filtered(lambda line: line.account_id == lines.account_id)).reconcile()
        if not bill.currency_id.is_zero(bill.amount_residual) or bill.payment_state != "paid":
            raise UserError(_("The full payable could not be settled. No payment was recorded."))
        bill.message_post(body=_("Historical payment %(entry)s on %(day)s for %(amount)s via 209998. Reference %(ref)s",
                                 entry=entry.name, day=self.payment_date, amount=self.amount, ref=self.reference or "-"))
        return {"type": "ir.actions.client", "tag": "reload"}

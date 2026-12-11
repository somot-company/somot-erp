from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_demo_payment.payment import today, in_demo
from .purchase import cwh, entry


class Claim(models.Model):
    _name = "somot.cwh.claim"
    _description = "CWH Employee Reimbursement"
    _rec_name = "order_id"
    _order = "date desc, id desc"
    _unique_bill = models.Constraint("UNIQUE(bill_id)", "A bill can only be reimbursed once.")

    company_id = fields.Many2one(related="fund_id.company_id", store=True)
    currency_id = fields.Many2one(related="company_id.currency_id")
    fund_id = fields.Many2one("somot.petty.fund", required=True, ondelete="restrict")
    employee_id = fields.Many2one("res.partner", required=True, ondelete="restrict", string="Employee")
    order_id = fields.Many2one("purchase.order", required=True, ondelete="restrict", string="Purchase Order")
    bill_id = fields.Many2one("account.move", required=True, ondelete="restrict", string="Vendor Bill")
    date = fields.Date(required=True, string="Employee Payment Date")
    amount = fields.Monetary(required=True)
    advance_id = fields.Many2one("account.move", required=True, ondelete="restrict", string="Employee Payable Entry")
    settlement_id = fields.Many2one("account.move", ondelete="restrict", string="Reimbursement Entry")
    ho_move_id = fields.Many2one("account.move", ondelete="restrict", string="HO Bank Entry")
    paid_date = fields.Date()
    reference = fields.Char()
    state = fields.Selection([("pending","Pending"),("cash","Paid from CWH Cash"),
                              ("bank","Paid by HO"),("history","Historically Reimbursed")],
                             required=True, default="pending")
    demo = fields.Boolean(compute="_compute_demo")

    @api.depends("date")
    def _compute_demo(self):
        for record in self:
            record.demo = in_demo(today()) and in_demo(record.date) and in_demo(record.bill_id.invoice_date)

    def _open_claim(self):
        return dict(type="ir.actions.act_window", name="Employee Reimbursement", res_model=self._name,
                    views=[(False,"form")], res_id=self.id, target="current")

    def _check_set(self):
        self.check_access("read")
        if not self.env.user.has_group("somot_petty_cash.group_treasurer"):
            raise AccessError("Petty Cash Treasurer access required.")
        if (not self or len(self.fund_id) != 1 or len(self.employee_id) != 1
                or not cwh(self.company_id) or self.company_id not in self.env.companies
                or any(r.state != "pending" for r in self)):
            raise UserError("Select pending CWH reimbursements for one employee and fund.")

    def action_pay(self):
        self._check_set()
        return dict(type="ir.actions.act_window", res_model="somot.cwh.pay", name="Record Reimbursement",
                    views=[(False,"form")], target="new",
                    context={"default_claim_ids":[(6, 0, self.ids)], "default_method":"cash"})

    def action_history(self):
        action = self.action_pay()
        action["context"]["default_method"] = "history"
        return action


class Payment(models.TransientModel):
    _name = "somot.cwh.pay"
    _description = "Record CWH employee reimbursement"

    claim_ids = fields.Many2many("somot.cwh.claim", required=True)
    employee_id = fields.Many2one("res.partner", compute="_totals")
    currency_id = fields.Many2one("res.currency", compute="_totals")
    amount = fields.Monetary(compute="_totals")
    method = fields.Selection([("cash","CWH Cash Fund"),("bank","HO Bank Transfer"),
                               ("history","Historical Reimbursement (Dec 2026)")], required=True)
    date = fields.Date(required=True, string="Actual Reimbursement Date")
    journal_id = fields.Many2one("account.journal", string="HO Bank")
    bank_id = fields.Many2one("res.partner.bank", string="Recipient Account")
    reference = fields.Char(string="Receipt / Transfer Reference", required=True)
    verified = fields.Boolean(string="I verified that the employee received this amount")

    @api.depends("claim_ids")
    def _totals(self):
        for wizard in self:
            wizard.amount = sum(wizard.claim_ids.mapped("amount"))
            wizard.employee_id = wizard.claim_ids[:1].employee_id
            wizard.currency_id = wizard.claim_ids[:1].currency_id

    def action_record(self):
        self.ensure_one()
        self.check_access("write")
        claims = self.claim_ids
        claims._check_set()
        self.env.cr.execute("SELECT id FROM somot_cwh_claim WHERE id IN %s ORDER BY id FOR UPDATE", [tuple(claims.ids)])
        claims.invalidate_recordset()
        claims._check_set()
        fund, company, person = claims.fund_id, claims.company_id, claims.employee_id
        if not self.verified or not (self.reference or "").strip() or not max(claims.mapped("date")) <= self.date <= today():
            raise UserError("Check the actual reimbursement date, receipt reference and confirmation.")
        amount = sum(claims.mapped("amount"))
        account = fund.employee_payable_id
        credits = claims.advance_id.line_ids.filtered(lambda l: l.account_id == account)
        if (len(credits) != len(claims) or any(l.partner_id != person or l.move_id.state != "posted"
                or l.matched_debit_ids or l.matched_credit_ids for l in credits)
                or company.currency_id.compare_amounts(-sum(credits.mapped("balance")), amount)
                or any(b.state != "posted" or b.amount_residual for b in claims.bill_id)):
            raise UserError("Review the supplier and employee balances before reimbursement.")
        label = "CWH reimbursement / %s / %s" % (", ".join(claims.order_id.mapped("name")), self.reference)
        ho_move = self.env["account.move"]
        partner = person
        if self.method == "history":
            if not in_demo(self.date) or not all(claims.mapped("demo")):
                raise UserError("Historical reimbursement is restricted to December 2026 CWH payments.")
            offset = self.env["account.account"].with_company(company).search([
                ("company_ids","in",company.ids),("code","=","209998"),
                ("account_type","=","liability_current"),("reconcile","=",True)])
            if len(offset) != 1 or offset == account or offset.with_context(lang="en_US").name != "Historical Payment Clearing":
                raise UserError("Check CWH historical clearing account 209998.")
        elif self.method == "cash":
            self.env.cr.execute("SELECT id FROM somot_petty_fund WHERE id=%s FOR UPDATE", [fund.id])
            fund.invalidate_recordset()
            if company.currency_id.compare_amounts(fund.available, amount) < 0:
                raise UserError("Insufficient available CWH cash after pending expenses.")
            offset = fund.account_id
        else:
            journal = self.journal_id
            ho = journal.company_id
            if (not journal or journal.type != "bank" or ho not in self.env.companies
                    or self.bank_id.partner_id != person or ho.currency_id != company.currency_id
                    or any(cur != company.currency_id for cur in (journal.currency_id, self.bank_id.currency_id) if cur)):
                raise UserError("Select HO and CWH, the PHP bank used, and the employee's recipient account.")
            route = self.env["somot.treasury.route"]._for_payment(ho, company)
            outstanding = journal.outbound_payment_method_line_ids.payment_account_id
            if (len(outstanding) != 1 or not outstanding.reconcile or outstanding == journal.default_account_id
                    or ho not in outstanding.company_ids or outstanding.account_type not in ("asset_current","liability_current")):
                raise UserError("Check the HO outstanding payments account.")
            ho_move = entry(self.env, journal, self.date, label, [
                (route.advanced_funds_account_id, company.partner_id, amount), (outstanding, person, -amount)])
            offset, partner = route.due_to_ho_account_id, ho.partner_id
        move = entry(self.env, fund.journal_id, self.date, label, [
            (account, person, amount), (offset, partner, -amount)])
        matched = credits | move.line_ids.filtered(lambda l: l.account_id == account)
        matched.with_company(company).reconcile()
        if not all(matched.mapped("reconciled")):
            raise UserError("Employee balance did not clear.")
        claims.sudo().write(dict(state=self.method, paid_date=self.date, reference=self.reference,
                                 settlement_id=move.id, ho_move_id=ho_move.id))
        for bill in claims.bill_id:
            bill.message_post(body="Employee reimbursement %s / %s / %s" % (move.name, self.method, self.reference))
        return {"type":"ir.actions.client","tag":"reload"}

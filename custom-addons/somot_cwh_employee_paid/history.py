"""Audited December cutover for company-paid historical batches, not a bank transfer."""
from collections import defaultdict
from odoo import api, fields, models, Command
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_petty_cash.models import internal, lock, treasury
from odoo.addons.somot_demo_payment.payment import in_demo, today
from .purchase import cwh

_HISTORY = object()
_AUDIT = {"cwh_company_history", "cwh_company_history_date", "cwh_company_history_reference"}


class Batch(models.Model):
    _inherit = "somot.petty.batch"

    cwh_company_history = fields.Boolean(readonly=True, copy=False, string="Historically Settled by Company")
    cwh_company_history_date = fields.Date(readonly=True, copy=False, string="Settlement Cutoff")
    cwh_company_history_reference = fields.Text(readonly=True, copy=False, string="Owner Confirmation")

    @api.model_create_multi
    def create(self, vals_list):
        if any(set(v) & _AUDIT for v in vals_list) or any(self.env.context.get("default_"+k) for k in _AUDIT):
            raise AccessError("Use the historical company settlement workflow.")
        return super().create(vals_list)

    def write(self, vals):
        if set(vals) & _AUDIT and self.env.context.get("company_history_token") is not _HISTORY:
            raise AccessError("Historical company settlement audit cannot be edited directly.")
        return super().write(vals)

    def _company_history_account(self):
        self.ensure_one()
        if (not self.cwh_company_history or not cwh(self.company_id) or not self.cwh_bank_mode
                or not in_demo(today()) or not in_demo(self.cwh_company_history_date)
                or self.cwh_company_history_date > today() or not self.cwh_company_history_reference):
            raise UserError("Historical company settlement requires an owner-confirmed December 2026 cutoff.")
        account = self.env["account.account"].with_company(self.company_id).search([
            ("company_ids", "in", self.company_id.ids), ("code", "=", "209998"),
            ("account_type", "=", "liability_current"), ("reconcile", "=", True)])
        if len(account) != 1 or account.with_context(lang="en_US").name != "Historical Payment Clearing" or account in (self.fund_id.account_id | self.fund_id.employee_payable_id | self.fund_id.cash_transit_id):
            raise UserError("Verify the dedicated Historical Payment Clearing account 209998.")
        return account

    def _prepare_company_history(self, cutoff, reference):
        """Administrative cutover, invoked only after explicit owner confirmation."""
        treasury(self)
        cutoff = fields.Date.to_date(cutoff)
        if not in_demo(today()) or not in_demo(cutoff) or cutoff > today() or not (reference or "").strip():
            raise UserError("Enter the actual owner-confirmed December cutoff and reference.")
        for batch in self:
            batch.check_access("write")
            lock(batch, "somot_petty_batch")
            lock(batch.fund_id, "somot_petty_fund")
            if (not cwh(batch.company_id) or not batch.cwh_bank_mode or batch.kind != "expenses"
                    or batch.state not in ("draft", "returned") or batch.cwh_company_history
                    or batch.cwh_claim_ids or batch.cwh_payout_ids
                    or batch.expense_ids.filtered(lambda e:e.petty_move_id or e.account_move_id or e.approval_state)):
                raise UserError("Use untouched, editable CWH expense batches without existing payments.")
            if not batch.expense_ids and not batch.cwh_po_ids:
                raise UserError("Do not settle an empty batch.")
            if any(not in_demo(e.date) or e.date > cutoff or e.cwh_source != "fund" or e.petty_decision == "refuse" for e in batch.expense_ids):
                raise UserError("Review expense dates, refusals and funding sources before cutover.")
            for po in batch.cwh_po_ids:
                if (po.cwh_payment_source != "fund" or not in_demo(po.cwh_paid_date)
                        or po.cwh_paid_date > cutoff or po.invoice_ids.filtered(lambda m:m.cwh_purchase_settlement_id or m.cwh_claim_ids or m.state == "posted")):
                    raise UserError("Review purchase funding, dates and existing settlements before cutover.")
            batch.with_context(company_history_token=_HISTORY).write({
                "cwh_company_history":True, "cwh_company_history_date":cutoff,
                "cwh_company_history_reference":reference.strip()})
            batch._company_history_account()
            # No receipt is an explicit disclosure, never a fabricated supplier document.
            missing = batch.expense_ids.filtered(lambda e:not e.attachment_ids and not e.petty_receipt_ids)
            if missing:
                missing.write({"petty_no_receipt":True})
            batch.message_post(body="Owner-confirmed historical company settlement prepared at %s. %s Expense evidence absent on %s line(s); explicitly marked No Receipt. Existing cash is preserved; no bank transfer or employee reimbursement will be created." % (cutoff, reference, len(missing)))
        return True

    @api.depends("cwh_company_history")
    def _amount(self):
        super()._amount()
        for batch in self.filtered("cwh_company_history"):
            batch.amount = 0
            batch.cwh_employee_due = 0

    def _expense_move_lines(self, expense, analytic):
        if not self.cwh_company_history:
            return super()._expense_move_lines(expense, analytic)
        account = self._company_history_account()
        if expense.cwh_source != "fund" or expense.date > self.cwh_company_history_date:
            raise UserError("Review the historical expense funding and cutoff date.")
        return [Command.create({"name":expense.name,"product_id":expense.product_id.id,
                    "account_id":expense.account_id.id,"debit":expense.total_amount,"analytic_distribution":analytic}),
                Command.create({"name":self.name+" / Company paid before cutover",
                    "account_id":account.id,"partner_id":self.company_id.partner_id.id,"credit":expense.total_amount})]

    def _employee_allocations(self):
        return defaultdict(float) if self.cwh_company_history else super()._employee_allocations()

    def action_approve(self):
        historical = self.filtered("cwh_company_history")
        for batch in historical:
            batch._company_history_account()
        result = super().action_approve()
        for batch in historical:
            if (batch.state != "closed" or batch.cwh_payout_ids or batch.cwh_claim_ids
                    or batch.expense_ids.filtered(lambda e:e.petty_decision != "accept" or not e.petty_move_id)
                    or any(b.payment_state != "paid" for b in batch.cwh_po_ids.invoice_ids.filtered(lambda b:b.state != "cancel" and b.move_type == "in_invoice"))):
                raise UserError("Historical settlement is incomplete; do not close this batch.")
            internal(batch).write({"state":"retained", "retained_by":self.env.user.id})
            batch.message_post(body="Historical batch completed against 209998, based on the owner's company-paid confirmation. No further payout is due. Existing fund cash is unchanged; expense recognition and supplier settlement were recorded once.")
        return result


class Expense(models.Model):
    _inherit = "hr.expense"

    def _petty_cash_amount(self):
        self.ensure_one()
        return 0 if self.petty_batch_id.cwh_company_history else super()._petty_cash_amount()


class Fund(models.Model):
    _inherit = "somot.petty.fund"

    @api.depends("batch_ids.cwh_company_history")
    def _balances(self):
        return super()._balances()

import math
from odoo import api, fields, models, Command
from odoo.exceptions import UserError, AccessError
from odoo.addons.somot_demo_payment.payment import today

TOKEN = object()


def cwh(company):
    return bool(company and not company.parent_id and company.name.strip() == "So Mot - Central Warehouse")


def entry(env, journal, day, label, rows):
    move = env["account.move"].with_company(journal.company_id).create({
        "company_id": journal.company_id.id, "move_type": "entry", "journal_id": journal.id,
        "date": day, "ref": label,
        "line_ids": [Command.create(dict(account_id=account.id, partner_id=partner.id,
                       name=label, debit=max(amount, 0), credit=max(-amount, 0)))
                     for account, partner, amount in rows],
    })
    move.action_post()
    if move.state != "posted" or move.date != day:
        raise UserError("Check the journal and accounting lock date.")
    return move


class Purchase(models.Model):
    _inherit = "purchase.order"

    cwh_enabled = fields.Boolean(compute="_compute_cwh_enabled")
    cwh_employee_paid = fields.Boolean(string="Paid by Fund Custodian", copy=False, tracking=True)
    cwh_employee_id = fields.Many2one("res.partner", string="Paid By", copy=False,
                                      tracking=True, ondelete="restrict")
    cwh_paid_date = fields.Date(string="Payment Date", copy=False, tracking=True)

    cwh_payment_source = fields.Selection([
        ("fund", "Company cash fund"), ("mixed", "Company fund + personal advance"),
        ("employee", "Personal advance only")], default="fund", required=True,
        copy=False, tracking=True, string="Paid From")
    cwh_personal_amount = fields.Monetary(string="Personal Advance", copy=False, tracking=True)
    cwh_company_amount = fields.Monetary(compute="_compute_funding", string="Company Fund Amount")
    cwh_personal_total = fields.Monetary(compute="_compute_funding", string="Personal Advance Amount")

    @api.depends("amount_total", "cwh_employee_paid", "cwh_payment_source", "cwh_personal_amount")
    def _compute_funding(self):
        for po in self:
            personal = (po.amount_total if po.cwh_payment_source == "employee" else
                        po.cwh_personal_amount if po.cwh_payment_source == "mixed" else 0)
            po.cwh_personal_total = personal if po.cwh_employee_paid else 0
            po.cwh_company_amount = po.amount_total-personal if po.cwh_employee_paid else 0

    def _cwh_payment_parts(self, amount):
        self.ensure_one()
        personal = amount if self.cwh_payment_source == "employee" else (
            self.cwh_personal_amount if self.cwh_payment_source == "mixed" else 0)
        if (not math.isfinite(personal) or not math.isfinite(amount) or personal < 0
                or self.currency_id.compare_amounts(personal, amount) > 0
                or abs(personal-self.currency_id.round(personal)) > 1e-8):
            raise UserError("Personal advance must be currency-rounded and between zero and the bill total.")
        if self.cwh_payment_source == "mixed" and (personal <= 0 or self.currency_id.compare_amounts(personal, amount) >= 0):
            raise UserError("For mixed funding, enter a positive personal advance smaller than the total.")
        return self.currency_id.round(amount-personal), personal

    @api.depends("company_id")
    def _compute_cwh_enabled(self):
        for po in self:
            po.cwh_enabled = cwh(po.company_id)

    @api.onchange("cwh_employee_paid")
    def _clear_payer(self):
        if not self.cwh_employee_paid:
            self.cwh_employee_id = self.cwh_paid_date = False
            self.cwh_payment_source = "fund"
            self.cwh_personal_amount = 0

    @api.constrains("company_id", "partner_id", "cwh_employee_paid", "cwh_employee_id", "cwh_paid_date", "cwh_payment_source", "cwh_personal_amount", "amount_total")
    def _check_payer(self):
        for po in self:
            person = po.cwh_employee_id
            if not po.cwh_employee_paid:
                if person or po.cwh_paid_date or po.cwh_personal_amount or po.cwh_payment_source != "fund":
                    raise UserError("Clear the payer, payment date and personal amount when disabling custodian payment.")
                continue
            po._cwh_payment_parts(po.amount_total)
            if po.cwh_payment_source != "mixed" and po.cwh_personal_amount:
                raise UserError("Enter a personal amount only for mixed funding.")
            if (not cwh(po.company_id) or not person or person.is_company or not person.active
                    or (person.company_id and person.company_id != po.company_id)
                    or person == po.partner_id or po.partner_id.commercial_partner_id.sudo().ref_company_ids
                    or not po.cwh_paid_date or po.cwh_paid_date > today()):
                raise UserError("Choose an external CWH vendor, an individual payer and the actual payment date.")

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            self._validate_personal_input(vals)
        return super().create(vals_list)

    def _validate_personal_input(self, vals):
        if "cwh_personal_amount" in vals:
            try:
                valid = math.isfinite(float(vals["cwh_personal_amount"]))
            except (ValueError, TypeError):
                valid = False
            if not valid:
                raise UserError("Enter a valid finite personal advance amount.")

    def write(self, vals):
        self._validate_personal_input(vals)
        if (set(vals) & {"cwh_employee_paid", "cwh_employee_id", "cwh_paid_date", "company_id", "partner_id", "cwh_payment_source", "cwh_personal_amount"}
                and (vals.get("cwh_employee_paid") or any(self.mapped("cwh_employee_paid")))):
            self.check_access("write")
            if self.ids:
                self.env.cr.execute("SELECT id FROM purchase_order WHERE id IN %s ORDER BY id FOR UPDATE", [tuple(self.ids)])
                if self.sudo().invoice_ids.cwh_purchase_settlement_id or self.env["somot.cwh.claim"].sudo().search_count([("order_id", "in", self.ids)]):
                    raise UserError("The employee settlement locks this PO's payer and supplier.")
            for po in self:
                if (vals.get("cwh_employee_paid", po.cwh_employee_paid)
                        and any(b.state == "posted" and b.payment_state != "not_paid"
                                for b in po.sudo().invoice_ids)):
                    raise UserError("This order already has a payment. Review it before changing the payer.")
        return super().write(vals)


class Bill(models.Model):
    _inherit = "account.move"

    cwh_payer_id = fields.Many2one("res.partner", compute="_compute_cwh_payer", string="Paid By")
    cwh_purchase_date = fields.Date(compute="_compute_cwh_payer", string="Payment Date")
    cwh_claim_ids = fields.One2many("somot.cwh.claim", "bill_id", readonly=True)
    cwh_purchase_settlement_id = fields.Many2one("account.move", readonly=True, copy=False, ondelete="restrict", string="Custodian Settlement")

    @api.model_create_multi
    def create(self, vals_list):
        if any(v.get("cwh_purchase_settlement_id") for v in vals_list) or self.env.context.get("default_cwh_purchase_settlement_id"):
            raise AccessError("Use the batch approval to record a settlement.")
        return super().create(vals_list)

    def write(self, vals):
        if "cwh_purchase_settlement_id" in vals and self.env.context.get("cwh_claim_token") is not TOKEN:
            raise AccessError("Use the batch approval to record a settlement.")
        return super().write(vals)


    def _employee_orders(self):
        if self.move_type != "in_invoice" or not cwh(self.company_id):
            return self.env["purchase.order"]
        return self.sudo().invoice_line_ids.purchase_line_id.order_id.filtered("cwh_employee_paid")

    @api.depends("move_type", "company_id", "invoice_line_ids.purchase_line_id.order_id.cwh_employee_paid",
                 "invoice_line_ids.purchase_line_id.order_id.cwh_employee_id",
                 "invoice_line_ids.purchase_line_id.order_id.cwh_paid_date")
    def _compute_cwh_payer(self):
        for bill in self:
            po = bill._employee_orders()[:1]
            bill.cwh_payer_id = po.cwh_employee_id
            bill.cwh_purchase_date = po.cwh_paid_date

    def _demo_eligible(self):
        return super()._demo_eligible() and not self._employee_orders()

    def action_somot_bill_ho_payment(self):
        if any(b._employee_orders() for b in self):
            raise UserError("Submit the Petty Cash batch for this custodian-paid order.")
        return super().action_somot_bill_ho_payment()

    def _post(self, soft=True):
        if self.env.context.get("cwh_claim_token") is not TOKEN and any(b._employee_orders() for b in self):
            raise UserError("The treasurer posts custodian-paid bills when approving their Petty Cash batch.")
        return super()._post(soft=soft)

    def action_cwh_claim(self):
        self.ensure_one()
        if self.env.context.get("batch_approval") is not TOKEN:
            raise UserError("Submit the CWH Petty Cash batch. The treasurer confirms the linked bills during approval.")
        self.check_access("write")
        if not self.env.user.has_group("account.group_account_user") or self.company_id not in self.env.companies:
            raise AccessError("CWH accounting access required.")
        self.env.cr.execute("SELECT id FROM account_move WHERE id=%s FOR UPDATE", [self.id])
        self.invalidate_recordset()
        bill = self.with_company(self.company_id)
        po = bill._employee_orders()
        if len(po) != 1:
            raise UserError("Select one employee-paid CWH PO per bill.")
        self.env.cr.execute("SELECT id FROM purchase_order WHERE id=%s FOR UPDATE", [po.id])
        po.invalidate_recordset()
        po._check_payer()
        historical = po.cwh_batch_id.cwh_company_history
        history_account = po.cwh_batch_id._company_history_account() if historical else self.env["account.account"]
        products = bill.invoice_line_ids.filtered(lambda l: l.display_type == "product")
        if (not po.cwh_employee_paid or po.state != "purchase" or po.company_id != bill.company_id
                or po.partner_id.commercial_partner_id != bill.partner_id.commercial_partner_id
                or not products or any(l.sudo().purchase_line_id.order_id != po for l in products)
                or bill.state not in ("draft", "posted") or bill.cwh_claim_ids or bill.cwh_purchase_settlement_id or bill.amount_total <= 0
                or bill.currency_id != bill.company_id.currency_id or bill.currency_id.name != "PHP"
                or not bill.invoice_date or bill.invoice_date > po.cwh_paid_date
                or (not bill._somot_has_bill_evidence() and not historical)):
            raise UserError("Check the PO, invoice date, attached supplier receipt and full unpaid PHP amount. Use one PO per bill.")
        pending = bill.sudo().somot_supplier_payment_line_ids.filtered(lambda l: l.batch_id.state == "draft")
        if pending:
            raise UserError("Remove this bill from these unpaid supplier drafts first: " + ", ".join(pending.batch_id.mapped("name")))
        if self.env["somot.treasury.payment"].sudo().search_count([("bill_id","=",bill.id),("state","=","draft")]):
            raise UserError("Remove this bill from pending supplier payments before continuing.")
        fund = self.env["somot.petty.fund"].sudo().search([("company_id","=",bill.company_id.id),("replenishment_method","=","ho_bank")])
        if len(fund) != 1 or not fund.employee_payable_id:
            raise UserError("Configure one CWH fund with an employee payable account.")
        fund._bank_accounts()
        if bill.state == "draft":
            bill.with_context(cwh_claim_token=TOKEN, validate_analytic=True).action_post()
        lines = bill.line_ids.filtered(lambda l: l.account_id.account_type == "liability_payable")
        if (bill.state != "posted" or bill.payment_state != "not_paid" or bill.date > today()
                or len(lines.account_id) != 1 or len(lines.partner_id) != 1
                or any(l.matched_debit_ids or l.matched_credit_ids for l in lines)
                or bill.currency_id.compare_amounts(-sum(lines.mapped("balance")), bill.amount_total)):
            raise UserError("Only fully unpaid posted bills dated today or earlier are supported.")
        if len(po.invoice_ids.filtered(lambda m:m.state != "cancel" and m.move_type == "in_invoice")) != 1:
            raise UserError("Keep exactly one active bill per custodian-paid PO.")
        person = po.cwh_employee_id
        fund_amount, personal = po._cwh_payment_parts(bill.amount_total)
        rows = [(lines.account_id, lines.partner_id, bill.amount_total)]
        if fund_amount:
            rows.append((history_account if historical else fund.account_id, bill.company_id.partner_id if historical else person, -fund_amount))
        if historical and (personal or po.cwh_paid_date > po.cwh_batch_id.cwh_company_history_date or bill.date > po.cwh_batch_id.cwh_company_history_date):
            raise UserError("Historical company settlement cannot create a personal advance.")
        if personal:
            rows.append((fund.employee_payable_id, person, -personal))
        move = entry(bill.env, fund.journal_id, (po.cwh_batch_id.cwh_company_history_date if historical else max(po.cwh_paid_date, bill.date)),
                     "Custodian payment / %s / %s" % (po.name, bill.name), rows)
        (lines | move.line_ids.filtered(lambda l:l.account_id == lines.account_id)).reconcile()
        if not bill.currency_id.is_zero(bill.amount_residual):
            raise UserError("Supplier payable could not be settled.")
        bill.with_context(cwh_claim_token=TOKEN).write({"cwh_purchase_settlement_id": move.id})
        claim = bill.env["somot.cwh.claim"]
        if personal:
            claim = claim.sudo().with_context({}).create(dict(
                bill_id=bill.id, order_id=po.id, fund_id=fund.id, employee_id=person.id,
                amount=personal, advance_id=move.id, date=po.cwh_paid_date, state="pending"))
        fund._check_cash_history()
        if historical:
            bill.message_post(body="Company confirmed this purchase fully settled before cutover %s, recorded against 209998. No original supplier attachment: %s. Confirmation: %s" % (po.cwh_batch_id.cwh_company_history_date, not bill._somot_has_bill_evidence(), po.cwh_batch_id.cwh_company_history_reference))
        bill.message_post(body="Paid by %s: company fund %.2f; personal advance %.2f. Settlement %s." %
                          (person.name, fund_amount, personal, move.name))
        return claim

    def _check_claim_locked(self):
        if self.filtered("cwh_purchase_settlement_id") or (self.ids and self.env["account.move"].sudo().search_count([
                ("cwh_purchase_settlement_id", "in", self.ids)])):
            raise UserError("This entry is linked to a cash-fund purchase settlement. Review the accounting correction first.")
        if self.ids and self.env["somot.cwh.claim"].sudo().search_count([
            "|","|","|",("bill_id","in",self.ids),("advance_id","in",self.ids),
            ("settlement_id","in",self.ids),("ho_move_id","in",self.ids)]):
            raise UserError("This entry is linked to a CWH employee claim. Review the settlement with accounting.")

    def button_draft(self):
        self._check_claim_locked()
        return super().button_draft()

    def button_cancel(self):
        self._check_claim_locked()
        return super().button_cancel()

    def _reverse_moves(self, default_values_list=None, cancel=False):
        self._check_claim_locked()
        return super()._reverse_moves(default_values_list=default_values_list, cancel=cancel)


class SupplierLine(models.Model):
    _inherit = "somot.supplier.payment.line"

    def _validate_bills(self):
        if any(b._employee_orders() for b in self.bill_id):
            raise UserError("Custodian-paid purchases must be settled through Petty Cash.")
        return super()._validate_bills()


class BankAllocation(models.Model):
    _inherit = "somot.treasury.payment"

    @api.constrains("bill_id", "amount", "bank_line_id")
    def _check_employee_payment(self):
        if any(b._employee_orders() for b in self.bill_id):
            raise UserError("Use the CWH Petty Cash batch instead of paying this supplier again.")


class SettlementMatch(models.Model):
    _inherit = "account.partial.reconcile"

    def unlink(self):
        # Keep the supplier and employee matches intact. HO bank matching remains independent.
        moves = (self.debit_move_id | self.credit_move_id).move_id
        if moves and self.env["account.move"].sudo().search_count([("cwh_purchase_settlement_id", "in", moves.ids)]):
            raise UserError("This match settles a cash-fund purchase. Review the accounting correction first.")
        if moves and self.env["somot.cwh.claim"].sudo().search_count([("advance_id", "in", moves.ids)]):
            raise UserError("This match settles an employee-paid purchase. Review it with accounting.")
        return super().unlink()

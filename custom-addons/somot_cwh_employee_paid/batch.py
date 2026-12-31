from markupsafe import Markup
from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_petty_cash.models import lock, treasury
from odoo.addons.somot_petty_cash.cwh_bank import _PAY
from odoo.addons.somot_demo_payment.payment import today, in_demo
from .purchase import TOKEN, cwh, entry

EDITABLE = ("draft", "returned")


class Purchase(models.Model):
    _inherit = "purchase.order"

    cwh_batch_id = fields.Many2one("somot.petty.batch", readonly=True, copy=False,
                                   index=True, ondelete="restrict", string="Petty Cash Batch")

    @api.model_create_multi
    def create(self, vals_list):
        if any(v.get("cwh_batch_id") for v in vals_list) or self.env.context.get("default_cwh_batch_id"):
            raise AccessError("The CWH batch is assigned automatically.")
        orders = super().create(vals_list)
        orders._sync_employee_batch()
        return orders

    def write(self, vals):
        if "cwh_batch_id" in vals and self.env.context.get("batch_link") is not TOKEN:
            raise AccessError("The CWH batch is assigned automatically.")
        relevant = {"state","cwh_employee_paid","company_id","cwh_employee_id","cwh_paid_date","partner_id","order_line","cwh_payment_source","cwh_personal_amount"}
        if relevant.intersection(vals):
            for po in self.sudo().filtered("cwh_batch_id"):
                lock(po.cwh_batch_id, "somot_petty_batch")
                if po.cwh_batch_id.state not in EDITABLE:
                    raise UserError("Return the submitted Petty Cash batch before changing its PO.")
        result = super().write(vals)
        if relevant.intersection(vals):
            self._sync_employee_batch()
        return result

    def _sync_employee_batch(self):
        for po in self.sudo().filtered(lambda order:order.cwh_employee_paid or order.cwh_batch_id):
            if not cwh(po.company_id) or not po.cwh_employee_paid or po.state != "purchase":
                if po.cwh_batch_id:
                    po.with_context(batch_link=TOKEN).write({"cwh_batch_id":False})
                continue
            if po.cwh_batch_id or self.env["somot.cwh.claim"].sudo().search_count([("order_id","=",po.id)]):
                continue
            fund = self.env["somot.petty.fund"].sudo().search([
                ("company_id","=",po.company_id.id), ("replenishment_method","=","ho_bank")])
            if len(fund) != 1:
                raise UserError("Configure one bank-funded CWH petty cash fund.")
            lock(fund, "somot_petty_fund")
            batches = self.env["somot.petty.batch"].sudo().with_company(po.company_id)
            batch = batches.search([("fund_id","=",fund.id),("kind","=","expenses"),
                                    ("state","in",EDITABLE)], order="id desc", limit=1)
            if batch:
                lock(batch, "somot_petty_batch")
            if not batch or batch.state not in EDITABLE:
                batch = batches.with_context({}, allowed_company_ids=[po.company_id.id]).create({"fund_id":fund.id})
            po.with_context(batch_link=TOKEN).write({"cwh_batch_id":batch.id})


class Batch(models.Model):
    _inherit = "somot.petty.batch"

    cwh_po_ids = fields.One2many("purchase.order","cwh_batch_id", readonly=True, copy=False)
    cwh_review = fields.Json(copy=False, readonly=True)
    cwh_purchase_panel = fields.Html(compute="_purchase_panel", string="Custodian Purchases")
    cwh_purchase_total = fields.Monetary(compute="_purchase_panel")
    cwh_claim_ids = fields.One2many("somot.cwh.claim","batch_id",readonly=True)

    def _purchase_matches(self):
        self.ensure_one()
        if not self._origin.id or not self.company_id or not cwh(self.company_id):
            return [], []
        orders = self.env["purchase.order"].sudo().search([
            ("company_id","=",self.company_id.id), ("cwh_batch_id","!=",False),
            ("cwh_employee_paid","=",True), ("state","=","purchase"),
            ("cwh_batch_id.state","not in",["reversed","merged"])])
        expenses = self.env["hr.expense"].sudo().search([
            ("company_id","=",self.company_id.id), ("petty_batch_id","!=",False),
            ("petty_batch_id.state","not in",["reversed","merged"]), ("petty_decision","!=","refuse")])
        bills = orders.invoice_ids.filtered(lambda b:b.state!="cancel" and b.move_type=="in_invoice")
        images = {}
        for model, ids in (("account.move", bills.ids), ("purchase.order", orders.ids)):
            for a in self.env["ir.attachment"].sudo().search([
                    ("res_model","=",model), ("res_id","in",ids), ("type","=","binary"), ("checksum","!=",False)]):
                images.setdefault((model,a.res_id),set()).add(a.checksum)
        exact, hints = set(), set()
        current = expenses.filtered(lambda e:e.petty_batch_id.id==self._origin.id)
        for po in orders:
            candidates = expenses if po.cwh_batch_id.id==self._origin.id else current
            if not candidates:
                continue
            docs = po.invoice_ids & bills
            fingerprints = set(images.get(("purchase.order",po.id),()))
            for bill in docs:
                fingerprints.update(images.get(("account.move",bill.id),()))
            for e in candidates:
                receipts = set((e.petty_receipt_ids | e.attachment_ids).mapped("checksum")) - {False}
                same = bool(receipts & fingerprints)
                if not same:
                    if (not e.date or e.date!=po.cwh_paid_date
                            or e.currency_id!=po.currency_id or not e.total_amount
                            or e.cwh_payer_id and e.cwh_payer_id!=po.cwh_employee_id
                            or e.vendor_id and e.vendor_id.commercial_partner_id!=po.partner_id.commercial_partner_id
                            or not any(not po.currency_id.compare_amounts(e.total_amount,n)
                                       for n in (docs.mapped("amount_total") or [po.amount_total]))):
                        continue
                (exact if same else hints).add("%s (%s) / %s # %s (%s) - %s %.2f" % (
                    po.name,po.cwh_batch_id.name,e.name,e.id,e.petty_batch_id.name,e.date,e.total_amount))
        if not self.env.su and not self.env.user.has_group("somot_petty_cash.group_treasurer"):
            return (["Receipt shared with a purchase"] if exact else [],["Check with Treasury"] if hints else [])
        return sorted(exact),sorted(hints)

    def _receipt_duplicates(self):
        return super()._receipt_duplicates() + self._purchase_matches()[0]

    @api.depends("expense_ids.petty_receipt_ids","expense_ids.attachment_ids","expense_ids.total_amount",
                 "expense_ids.date","expense_ids.petty_decision","cwh_po_ids.invoice_ids","cwh_po_ids.cwh_paid_date")
    def _receipt_duplicate_warning(self):
        for b in self:
            duplicates = super(Batch,b)._receipt_duplicates()
            images, hints = b._purchase_matches()
            messages = []
            if duplicates or images:
                messages.extend(["Shared receipt - Treasury review required"]+duplicates+images)
            if hints:
                messages.extend(["Possible PO match - compare before paying (advisory only)"]+hints)
            b.receipt_duplicate_warning = chr(10).join(messages) or False

    def _has_purchase_requests(self):
        return bool(self.sudo().cwh_po_ids)

    def _purchase_rows(self, validate=False):
        self.ensure_one()
        if self.cwh_review and self.state not in EDITABLE and not validate:
            return self.cwh_review
        rows = []
        for po in self.sudo().cwh_po_ids.sorted("id"):
            bills = po.invoice_ids.filtered(lambda b:b.state != "cancel" and b.move_type=="in_invoice")
            amount = sum(bills.mapped("amount_total")) if bills else po.amount_total
            problems = []
            if not po.cwh_employee_paid or po.state != "purchase" or po.company_id != self.company_id or not cwh(po.company_id) or not self.cwh_bank_mode:
                problems.append("check PO and CWH fund")
            if po.currency_id != self.currency_id:
                problems.append("PHP required")
            if any(p.state not in ("done","cancel") for p in po.picking_ids) or (po.picking_ids and not any(p.state=="done" for p in po.picking_ids)):
                problems.append("receive the goods")
            if len(bills) != 1:
                problems.append("create exactly one linked Vendor Bill")
            if po.invoice_ids.filtered(lambda b:b.state != "cancel" and b.move_type=="in_refund"):
                problems.append("review vendor credit notes separately")
            try:
                fund_amount, personal = po._cwh_payment_parts(amount)
            except UserError as exc:
                fund_amount, personal = 0, 0
                problems.append(str(exc))
            docs = []
            for bill in bills.sorted("id"):
                products = bill.invoice_line_ids.filtered(lambda l:l.display_type=="product")
                if (not products or any(l.purchase_line_id.order_id != po for l in products)
                        or bill.company_id != self.company_id or bill.currency_id != self.currency_id
                        or bill.partner_id.commercial_partner_id != po.partner_id.commercial_partner_id
                        or bill.amount_total <= 0 or bill.payment_state != "not_paid"
                        or not bill.invoice_date or bill.invoice_date > po.cwh_paid_date):
                    problems.append("check linked lines, vendor, payment status and dates")
                if not bill._somot_has_bill_evidence() and not self.cwh_company_history:
                    problems.append("attach the supplier document on the Bill")
                docs.append([bill.id, bill.amount_total, str(bill.write_date), bill.state,
                             str(bill.invoice_date), bill.partner_id.id, str(bill.date),
                             sorted(bill.env["ir.attachment"].search([("res_model","=","account.move"),
                                 ("res_id","=",bill.id),("type","=","binary")]).mapped("checksum") or [],key=str)])
            if validate and problems:
                raise UserError("%s — %s" % (po.name, "; ".join(problems)))
            rows.append(dict(order=po.id, name=po.name, payer=po.cwh_employee_id.id,
                person=po.cwh_employee_id.name, vendor=po.partner_id.name, date=str(po.cwh_paid_date),
                amount=amount, fund=fund_amount, personal=personal, source=po.cwh_payment_source, ordered=po.amount_total, bills=docs, problems=problems))
        return rows

    @api.depends("state","cwh_review","cwh_po_ids","cwh_po_ids.amount_total","cwh_po_ids.invoice_ids.amount_total","cwh_po_ids.cwh_payment_source","cwh_po_ids.cwh_personal_amount","cwh_po_ids.cwh_employee_id","cwh_po_ids.cwh_paid_date")
    def _purchase_panel(self):
        for batch in self:
            rows = batch._purchase_rows()
            batch.cwh_purchase_total = sum(r["amount"] for r in rows)
            if not rows:
                batch.cwh_purchase_panel = False
                continue
            html = Markup('<div class="sm-po-scroll"><table class="sm-po-table"><thead><tr><th>PO</th><th>Supplier</th><th>Paid by</th><th>Date</th><th>Bill total</th><th>Company fund</th><th>Personal advance</th><th>Review</th></tr></thead><tbody>')
            for row in rows:
                issues = list(dict.fromkeys(row["problems"]))
                if batch.currency_id.compare_amounts(row["amount"],row["ordered"]):
                    issues.append("Bill differs from PO. Verify the amount.")
                status = (Markup('<span class="sm-po-check" title="%s">Needs review</span>')
                          % "; ".join(issues) if issues else Markup('<span class="sm-po-ok">Linked</span>'))
                html += Markup(
                    '<tr><td>%s</td><td><span title="%s">%s</span></td>'
                    '<td><span title="%s">%s</span></td><td>%s</td>'
                    '<td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>'
                ) % (row["name"], row["vendor"], row["vendor"], row["person"], row["person"],
                     row["date"], format(row["amount"], ",.2f"), format(row.get("fund",0), ",.2f"), format(row.get("personal",row["amount"]), ",.2f"), status)
            html += Markup('</tbody></table></div>')
            batch.cwh_purchase_panel = html

    def action_purchase_bills(self):
        self.ensure_one()
        self.check_access("read")
        bills = self.sudo().cwh_po_ids.invoice_ids.filtered(lambda m:m.state!="cancel")
        return dict(type="ir.actions.act_window", name="Custodian Purchase Bills", res_model="account.move",
                    views=[(False,"list"),(False,"form")],domain=[("id","in",bills.ids)],
                    context={"create":False,"default_move_type":"in_invoice"})

    @api.depends("cwh_review","cwh_po_ids","cwh_po_ids.amount_total","cwh_po_ids.invoice_ids.amount_total","cwh_po_ids.cwh_payment_source","cwh_po_ids.cwh_personal_amount","state")
    def _amount(self):
        super()._amount()
        for batch in self.filtered(lambda b:b._has_purchase_requests()):
            total = sum(r["amount"] for r in batch._purchase_rows())
            batch.spent_total += total
            batch.amount += sum(r.get("fund",0) for r in batch._purchase_rows())
            batch.cwh_employee_due += sum(r.get("personal",r["amount"]) for r in batch._purchase_rows())

    @api.depends("fund_id", "fund_id.pending", "fund_id.book_balance", "state",
                 "expense_ids.total_amount", "expense_ids.cwh_cash_amount", "expense_ids.petty_move_id")
    def _cash_on_hand(self):
        super()._cash_on_hand()
        for batch in self.filtered("cwh_bank_mode"):
            batch.fund_cash_available -= batch.fund_id._pending_purchase_cash()

    def _employee_allocations(self):
        amounts = super()._employee_allocations()
        for row in self._purchase_rows():
            personal = row.get("personal",row["amount"])
            if personal:
                amounts[row["payer"]] += personal
        return amounts

    def _employee_credit_lines(self,partner):
        lines = super()._employee_credit_lines(partner)
        advances = self.cwh_claim_ids.filtered(lambda c:c.employee_id==partner).advance_id
        return lines | advances.line_ids.filtered(lambda l:l.account_id==self.fund_id.employee_payable_id and not l.reconciled)

    @api.model_create_multi
    def create(self, vals_list):
        if any(v.get(k) or self.env.context.get("default_"+k) for v in vals_list
               for k in ("cwh_review","cwh_po_ids","cwh_claim_ids")):
            raise AccessError("Purchase allocations are maintained by the PO workflow.")
        return super().create(vals_list)

    def write(self, vals):
        if {"cwh_review","cwh_po_ids","cwh_claim_ids"}.intersection(vals) and self.env.context.get("batch_link") is not TOKEN:
            raise AccessError("Purchase allocations are maintained by the PO workflow.")
        if {"kind","fund_id"}.intersection(vals) and any(b._has_purchase_requests() for b in self):
            raise UserError("Cannot change the fund for a linked PO.")
        return super().write(vals)

    def _return_purchase_requests(self,target):
        if self._has_purchase_requests():
            self.with_context(batch_link=TOKEN).write({"cwh_review":False})
            if target != self:
                self.sudo().cwh_po_ids.with_context(batch_link=TOKEN).write({"cwh_batch_id":target.id})

    def action_submit(self):
        for batch in self:
            batch.check_access("write")
            lock(batch, "somot_petty_batch")
            if batch._has_purchase_requests():
                if batch.state not in EDITABLE:
                    raise UserError("Only an editable batch can be submitted.")
                rows = batch._purchase_rows(validate=True)
                lock(batch.fund_id, "somot_petty_fund")
                batch.fund_id.invalidate_recordset(["book_balance","pending","available"])
                if batch.currency_id.compare_amounts(batch.fund_id.available,0) < 0:
                    raise UserError("Company-fund spending exceeds cash available across open batches. Record actual funding or explicitly identify the personal advance; excess is never assumed personal.")
                batch.with_context(batch_link=TOKEN).write({"cwh_review":rows})
        return super().action_submit()

    def action_approve(self):
        treasury(self)
        for batch in self:
            batch.check_access("write")
            lock(batch, "somot_petty_batch")
            if not (batch.receipt_duplicate_note or "").strip() and batch._purchase_matches()[0]:
                raise UserError("Shared PO and Petty Cash receipt. Review the matching lines and record the decision before approving.")
            if not batch._has_purchase_requests():
                continue
            if batch.state != "submitted" or not batch.cwh_review or (batch.submitted_by==self.env.user and not self.env.su):
                raise UserError("An independent treasurer must approve the submitted CWH batch.")
            orders = batch.sudo().cwh_po_ids
            lock(orders, "purchase_order")
            lock(orders.invoice_ids, "account_move")
            if batch._purchase_rows(validate=True) != batch.cwh_review:
                raise UserError("The linked purchase changed after submission. Return for correction and resubmit.")
            lock(batch.fund_id, "somot_petty_fund")
            batch.fund_id.invalidate_recordset(["book_balance","pending","available"])
            if batch.currency_id.compare_amounts(batch.fund_id.available,0) < 0:
                raise UserError("Insufficient company-fund cash after reservations in open batches. Review funding before approval.")
            # The single batch approval accepts remaining pending expenses, preserving refusals.
            batch.action_accept_all_pending()
            for row in batch.cwh_review:
                for doc in row["bills"]:
                    bill = self.env["account.move"].browse(doc[0])
                    claim = bill.with_context(batch_approval=TOKEN).action_cwh_claim()
                    if (batch.currency_id.compare_amounts(bill.amount_total,doc[1]) or not bill.cwh_purchase_settlement_id
                            or (claim and (claim.fund_id != batch.fund_id or batch.currency_id.compare_amounts(claim.amount,row["personal"])))
                            or (not claim and row["personal"])):
                        raise UserError("The posted bill or funding changed. Review and resubmit.")
                    if claim:
                        claim.write({"batch_id":batch.id})
        return super().action_approve()

    def _approval_cash_required(self):
        required = super()._approval_cash_required()
        posted = self.sudo().cwh_po_ids.invoice_ids.cwh_purchase_settlement_id.line_ids.filtered(
            lambda line:line.account_id == self.fund_id.account_id and line.parent_state == "posted")
        # These supplier cash settlements were posted earlier in this same approval.
        return max(0, required + sum(posted.mapped("balance")))

    def _validate_payout_budget(self):
        super()._validate_payout_budget()
        for person in self.cwh_claim_ids.employee_id:
            payments=self.cwh_payout_ids.filtered(lambda p:p.purpose=="employee" and p.partner_id==person)
            if len(payments)!=1:
                raise UserError("Keep one combined reimbursement per employee for PO batches.")


class Claim(models.Model):
    _inherit = "somot.cwh.claim"
    batch_id = fields.Many2one("somot.petty.batch", readonly=True, ondelete="restrict", copy=False)

    def _check_set(self):
        if self.batch_id:
            raise UserError("Record this reimbursement from its Petty Cash batch.")
        return super()._check_set()


class Payout(models.Model):
    _inherit = "somot.petty.payout"
    cwh_history_allowed = fields.Boolean(compute="_history_available")
    historical = fields.Boolean(readonly=True, copy=False)

    @api.depends("batch_id.state","purpose","state","company_id")
    def _history_available(self):
        for p in self:
            p.cwh_history_allowed = bool(cwh(p.company_id) and in_demo(today()) and p.purpose=="employee"
                                         and p.state=="draft" and p.batch_id.state=="approved")

    @api.model_create_multi
    def create(self, vals_list):
        if any(v.get("historical") for v in vals_list) or self.env.context.get("default_historical"):
            raise AccessError("Use the historical reimbursement action.")
        return super().create(vals_list)

    def write(self, vals):
        if "historical" in vals and self.env.context.get("cwh_payment_token") is not _PAY:
            raise AccessError("Historical status is controlled by the payment workflow.")
        return super().write(vals)

    def _claims(self):
        return self.batch_id.cwh_claim_ids.filtered(lambda c:c.employee_id==self.partner_id) if self.purpose=="employee" else self.env["somot.cwh.claim"]

    def _check_advance(self):
        claims=self._claims()
        if claims:
            if any(c.state!="pending" or c.bill_id.amount_residual or not self.date or
                   self.date < c.advance_id.date for c in claims):
                raise UserError("Check the employee advance date and pending balance.")
            credits=self.batch_id._employee_credit_lines(self.partner_id)
            if self.currency_id.compare_amounts(-sum(credits.mapped("amount_residual")),self.amount):
                raise UserError("Employee payable does not match the proposed reimbursement.")
        return claims

    def _finish_claims(self,method):
        claims=self._claims()
        if claims:
            if self.batch_id._employee_credit_lines(self.partner_id):
                raise UserError("The employee advance was not fully settled.")
            claims.sudo().write(dict(state=method, paid_date=self.date, reference=self.reference,
                                     settlement_id=self.source_move_id.id, ho_move_id=self.ho_move_id.id))

    def _record_groups(self):
        treasury(self)
        for p in self:
            p._check_advance()
        result=super()._record_groups()
        for p in self:
            p._finish_claims("bank")
        return result

    def action_batch_history_paid(self):
        self.ensure_one()
        treasury(self)
        self.check_access("write")
        b=self.batch_id
        b.check_access("write")
        lock(b,"somot_petty_batch")
        lock(self,"somot_petty_payout")
        b._validate_payout_budget()
        if (not self.cwh_history_allowed or not in_demo(self.date) or self.date>today()
                or not (self.reference or "").strip()):
            raise UserError("Enter the actual December 2026 reimbursement date and receipt reference.")
        claims=self._check_advance()
        expenses=b.expense_ids.filtered(lambda e:e.petty_decision=="accept" and e.cwh_payer_id==self.partner_id and e.cwh_employee_amount)
        if any(not c.demo for c in claims) or any(not in_demo(e.date) or e.date>self.date for e in expenses):
            raise UserError("Only December advances made on or before the repayment date are eligible.")
        credits=b._employee_credit_lines(self.partner_id)
        if not credits or self.currency_id.compare_amounts(-sum(credits.mapped("amount_residual")),self.amount):
            raise UserError("Record one full reimbursement for the employee.")
        offset=self.env["account.account"].with_company(b.company_id).search([
            ("company_ids","in",b.company_id.ids),("code","=","209998"),("account_type","=","liability_current"),
            ("reconcile","=",True)])
        if len(offset)!=1 or offset.with_context(lang="en_US").name!="Historical Payment Clearing":
            raise UserError("Check the CWH clearing account.")
        account=b.fund_id.employee_payable_id
        move=entry(self.env,b.fund_id.journal_id,self.date,b.name+" / Historical / "+self.reference,
                   [(account,self.partner_id,self.amount),(offset,self.partner_id,-self.amount)])
        (credits|move.line_ids.filtered(lambda l:l.account_id==account)).with_company(b.company_id).reconcile()
        self.with_context(cwh_payment_token=_PAY).write(dict(state="paid",source_move_id=move.id,historical=True))
        self._finish_claims("history")
        b.message_post(body="Historical reimbursement via 209998 / %s / %s" % (move.name,self.reference))
        b._complete_cwh()
        return True


class Fund(models.Model):
    _inherit = "somot.petty.fund"

    def _pending_purchase_cash(self):
        self.ensure_one()
        orders = self.sudo().batch_ids.filtered(lambda b:b.state in ("draft","returned","submitted")).cwh_po_ids
        pending = 0
        for po in orders.filtered(lambda p:p.state == "purchase" and p.cwh_employee_paid and not p.cwh_batch_id.cwh_company_history):
            bills = po.invoice_ids.filtered(lambda m:m.state != "cancel" and m.move_type == "in_invoice")
            if bills.cwh_purchase_settlement_id or bills.cwh_claim_ids:
                continue
            amount = sum(bills.mapped("amount_total")) if bills else po.amount_total
            try:
                cash, _personal = po._cwh_payment_parts(amount)
            except UserError:
                cash = amount
            pending += cash
        return pending

    @api.depends("batch_ids.state", "batch_ids.cwh_po_ids.state",
                 "batch_ids.cwh_po_ids.cwh_employee_paid", "batch_ids.cwh_po_ids.amount_total",
                 "batch_ids.cwh_po_ids.cwh_payment_source", "batch_ids.cwh_po_ids.cwh_personal_amount",
                 "batch_ids.cwh_po_ids.invoice_ids.amount_total", "batch_ids.cwh_po_ids.invoice_ids.state",
                 "batch_ids.cwh_po_ids.invoice_ids.cwh_claim_ids",
                 "batch_ids.cwh_po_ids.invoice_ids.cwh_purchase_settlement_id")
    def _balances(self):
        super()._balances()
        for fund in self.filtered(lambda f:f.replenishment_method == "ho_bank"):
            fund.pending += fund._pending_purchase_cash()
            fund.available = fund.currency_id.round(fund.book_balance-fund.pending)

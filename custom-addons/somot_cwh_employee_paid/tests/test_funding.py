import base64
from odoo import Command, fields
from odoo.exceptions import AccessError, UserError
from odoo.tests import tagged, new_test_user
from odoo.addons.account.tests.common import AccountTestInvoicingCommon


@tagged("post_install", "-at_install")
class TestCustodianFunding(AccountTestInvoicingCommon):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        existing = cls.env["res.company"].sudo().search([("name", "=", "So Mot - Central Warehouse")])
        for company in existing:
            company.name = "Funding test archived company %s" % company.id
        cls.data = cls.setup_other_company(name="So Mot - Central Warehouse", currency_id=cls.env.ref("base.PHP").id)
        cls.company = cls.data["company"]
        cls.env = cls.env(su=True, context=dict(cls.env.context, allowed_company_ids=[cls.company.id]))
        cls.cash = cls.env["account.account"].create({"name":"Test fund cash","code":"109991","account_type":"asset_cash","company_ids":[Command.set(cls.company.ids)]})
        cls.employee_payable = cls.env["account.account"].create({"name":"Test personal advances","code":"209991","account_type":"liability_current","reconcile":True,"company_ids":[Command.set(cls.company.ids)]})
        cls.history_clearing = cls.env["account.account"].create({"name":"Historical Payment Clearing","code":"209998","account_type":"liability_current","reconcile":True,"company_ids":[Command.set(cls.company.ids)]})
        cls.transit = cls.env["account.account"].create({"name":"Test cash in transit","code":"109992","account_type":"asset_current","reconcile":True,"company_ids":[Command.set(cls.company.ids)]})
        cls.equity = cls.env["account.account"].create({"name":"Test opening","code":"309991","account_type":"equity","company_ids":[Command.set(cls.company.ids)]})
        cls.expense = cls.data["default_account_expense"]
        cls.expense.somot_pnl_category = "other_expense"
        cls.vendor = cls.env["res.partner"].create({"name":"Funding test vendor","supplier_rank":1})
        cls.payer = cls.env["res.partner"].create({"name":"Custodian One","is_company":False,"company_id":cls.company.id})
        cls.other_payer = cls.env["res.partner"].create({"name":"Another Purchaser","is_company":False,"company_id":cls.company.id})
        cls.holder = cls.env["hr.employee"].create({"name":"Test holder","company_id":cls.company.id,"work_contact_id":cls.payer.id})
        cls.fund = cls.env["somot.petty.fund"].create({"treasurer_id":False,"name":"Test revolving fund","company_id":cls.company.id,"employee_id":cls.holder.id,"limit":30000,"account_id":cls.cash.id,"journal_id":cls.data["default_journal_misc"].id,"replenishment_method":"ho_bank","employee_payable_id":cls.employee_payable.id,"cash_transit_id":cls.transit.id,"opening_balance":30000,"opening_date":fields.Date.today(),"opening_note":"Test opening","opening_counterpart_id":cls.equity.id})
        cls.fund.action_record_existing_opening()
        cls.product = cls.env["product.product"].create({"name":"Funding test service","type":"service","purchase_method":"purchase","supplier_taxes_id":[Command.clear()],"taxes_id":[Command.clear()],"property_account_expense_id":cls.expense.id})
        groups="base.group_user,account.group_account_manager,purchase.group_purchase_manager,somot_petty_cash.group_treasurer"
        cls.submitter = new_test_user(cls.env,"funding_submitter",groups=groups,company_id=cls.company.id,company_ids=[Command.set(cls.company.ids)])
        cls.approver = new_test_user(cls.env,"funding_approver",groups=groups,company_id=cls.company.id,company_ids=[Command.set(cls.company.ids)])

    def make_purchase(self, amount, source="fund", personal=0, payer=None):
        po = self.env["purchase.order"].create({"company_id":self.company.id,"partner_id":self.vendor.id,"currency_id":self.company.currency_id.id,"cwh_employee_paid":True,"cwh_employee_id":(payer or self.payer).id,"cwh_paid_date":fields.Date.today(),"cwh_payment_source":source,"cwh_personal_amount":personal,"order_line":[Command.create({"product_id":self.product.id,"name":self.product.name,"product_qty":1,"product_uom_id":self.product.uom_id.id,"price_unit":amount,"tax_ids":[Command.clear()],"date_planned":fields.Datetime.now()})]})
        po.button_confirm()
        po.action_create_invoice()
        bill=po.invoice_ids
        bill.write({"invoice_date":fields.Date.today(),"date":fields.Date.today()})
        self.env["ir.attachment"].create({"name":"test supplier document.txt","datas":base64.b64encode(b"Test-only evidence"),"res_model":"account.move","res_id":bill.id})
        return po, bill, po.cwh_batch_id

    def approve(self, batch):
        batch.with_user(self.submitter).action_submit()
        batch.with_user(self.approver).action_approve()

    def test_company_fund_only_has_no_employee_claim(self):
        po,bill,batch=self.make_purchase(12000)
        self.assertEqual(po.cwh_payment_source,"fund")
        self.assertEqual(batch.cwh_employee_due,0)
        self.assertEqual(self.fund.available,18000)
        self.assertEqual(batch.fund_cash_available,18000)
        self.approve(batch)
        self.assertEqual(bill.payment_state,"paid")
        self.assertFalse(batch.cwh_claim_ids)
        self.assertEqual(self.fund.book_balance,18000)
        self.assertEqual(batch.amount,12000)
        self.assertEqual([(p.purpose,p.amount) for p in batch.cwh_payout_ids],[("fund",12000)])
        with self.assertRaises(UserError):
            bill.button_draft()
        with self.assertRaises(UserError):
            po.write({"cwh_payment_source":"employee"})
        with self.assertRaises(UserError):
            batch.with_user(self.approver).action_approve()

    def test_34000_splits_30000_fund_and_4000_personal(self):
        po,bill,batch=self.make_purchase(34000,"mixed",4000)
        self.assertEqual(batch.amount,30000)
        self.assertEqual(batch.cwh_employee_due,4000)
        self.approve(batch)
        self.assertEqual(bill.payment_state,"paid")
        self.assertEqual(self.fund.book_balance,0)
        self.assertEqual(batch.cwh_claim_ids.amount,4000)
        self.assertEqual(sum(batch.cwh_claim_ids.advance_id.line_ids.filtered(lambda l:l.account_id==self.employee_payable).mapped("credit")),4000)
        self.assertEqual(sorted((p.purpose,p.amount) for p in batch.cwh_payout_ids),[("employee",4000),("fund",30000)])
        self.assertIn("Company fund",str(batch.cwh_purchase_panel))

    def test_overdraft_is_not_automatically_personal(self):
        po,bill,batch=self.make_purchase(34000)
        self.assertEqual(batch.cwh_employee_due,0)
        with self.assertRaises(UserError):
            batch.with_user(self.submitter).action_submit()
        self.assertEqual(bill.state,"draft")
        self.assertFalse(batch.cwh_claim_ids)

    def test_other_person_and_full_personal_advance(self):
        po,bill,batch=self.make_purchase(2000,"employee",payer=self.other_payer)
        self.approve(batch)
        self.assertEqual(batch.cwh_claim_ids.employee_id,self.other_payer)
        self.assertEqual(batch.cwh_claim_ids.amount,2000)
        self.assertEqual(self.fund.book_balance,30000)
        self.assertEqual([(p.purpose,p.amount) for p in batch.cwh_payout_ids],[("employee",2000)])

    def test_split_validation_and_submitted_source_lock(self):
        po,bill,batch=self.make_purchase(5000,"mixed",1000)
        with self.assertRaises(UserError), self.cr.savepoint():
            po.write({"cwh_personal_amount":6000})
        with self.assertRaises(UserError), self.cr.savepoint():
            po.write({"cwh_personal_amount":float("nan")})
        batch.with_user(self.submitter).action_submit()
        with self.assertRaises(UserError):
            po.write({"cwh_personal_amount":2000})
        with self.assertRaises(UserError):
            batch.with_user(self.submitter).action_approve()

    def test_settlement_link_cannot_be_forged(self):
        po,bill,batch=self.make_purchase(1000)
        with self.assertRaises(AccessError):
            bill.write({"cwh_purchase_settlement_id":self.fund.opening_move_id.id})

    def test_manual_expense_and_purchase_deduct_cash_once(self):
        po,bill,batch=self.make_purchase(12000)
        category=self.env["product.product"].create({"name":"Funding test petty expense","type":"service","can_be_expensed":True,"petty_expense_category":True,"property_account_expense_id":self.expense.id,"taxes_id":[Command.clear()],"supplier_taxes_id":[Command.clear()]})
        category.product_tmpl_id.write({"petty_expense_category":True})
        expense=self.env["hr.expense"].create({"name":"Company-funded petty expense","product_id":category.id,"petty_batch_id":batch.id,"date":fields.Date.today(),"price_unit":1000,"quantity":1,"total_amount":1000,"total_amount_currency":1000,"currency_id":self.company.currency_id.id,"tax_ids":[Command.clear()],"petty_no_receipt":True})
        self.assertEqual(expense.total_amount,1000)
        self.assertTrue(expense.product_id.petty_expense_category)
        self.assertEqual(expense.cwh_source,"fund")
        self.assertEqual(self.fund.available,17000)
        self.approve(batch)
        self.assertEqual(self.fund.book_balance,17000)
        self.assertEqual(batch.amount,13000)
        self.assertFalse(batch.cwh_claim_ids)
        self.assertEqual(batch.cwh_payout_ids.amount,13000)

    def test_reservations_across_open_batches(self):
        po,bill,batch=self.make_purchase(20000)
        other=self.env["somot.petty.batch"].create({"fund_id":self.fund.id})
        po2,bill2,batch2=self.make_purchase(15000)
        self.assertEqual(batch2,other)
        self.assertEqual(self.fund.available,-5000)
        with self.assertRaises(UserError):
            batch.with_user(self.submitter).action_submit()
        po2.write({"cwh_payment_source":"mixed","cwh_personal_amount":5000})
        self.assertEqual(self.fund.available,0)
        self.approve(batch)
        self.assertEqual(self.fund.book_balance,10000)
        self.approve(batch2)
        self.assertEqual(self.fund.book_balance,0)
        self.assertEqual(batch2.cwh_claim_ids.amount,5000)

    def test_historical_company_settlement_preserves_30000_cash(self):
        po,bill,batch=self.make_purchase(34000)
        batch._prepare_company_history(fields.Date.today(),"Owner confirmed fully paid; fresh cash is 30,000")
        self.assertEqual(self.fund.available,30000)
        self.assertEqual(batch.amount,0)
        self.approve(batch)
        self.assertEqual(batch.state,"retained")
        self.assertEqual(bill.payment_state,"paid")
        self.assertFalse(batch.cwh_claim_ids)
        self.assertFalse(batch.cwh_payout_ids)
        self.assertEqual(self.fund.book_balance,30000)
        self.assertEqual(self.fund.available,30000)
        self.assertEqual(sum(bill.cwh_purchase_settlement_id.line_ids.filtered(lambda l:l.account_id==self.history_clearing).mapped("credit")),34000)
        fresh=self.env["somot.petty.batch"].create({"fund_id":self.fund.id})
        self.assertFalse(fresh.cwh_company_history)
        self.assertFalse(fresh.expense_ids or fresh.cwh_po_ids)
        self.assertEqual(fresh.fund_cash_available,30000)
        with self.assertRaises(UserError):
            batch.with_user(self.approver).action_approve()

    def test_historical_manual_expense_without_receipt_is_disclosed(self):
        po,bill,batch=self.make_purchase(12000)
        category=self.env["product.product"].create({"name":"Historical test expense","type":"service","can_be_expensed":True,"petty_expense_category":True,"property_account_expense_id":self.expense.id,"taxes_id":[Command.clear()]})
        expense=self.env["hr.expense"].create({"name":"Historical company-paid expense","product_id":category.id,"petty_batch_id":batch.id,"date":fields.Date.today(),"price_unit":1000,"quantity":1,"total_amount":1000,"total_amount_currency":1000,"currency_id":self.company.currency_id.id,"tax_ids":[Command.clear()]})
        batch._prepare_company_history(fields.Date.today(),"Owner confirms all old costs paid")
        self.assertTrue(expense.petty_no_receipt)
        self.approve(batch)
        self.assertEqual(batch.state,"retained")
        self.assertEqual(expense.petty_move_id.state,"posted")
        self.assertEqual(self.fund.book_balance,30000)
        self.assertEqual(self.fund.pending,0)
        self.assertFalse(batch.cwh_payout_ids)

    def test_historical_fields_and_personal_source_are_guarded(self):
        po,bill,batch=self.make_purchase(1000,"employee")
        with self.assertRaises(AccessError):
            batch.write({"cwh_company_history":True})
        with self.assertRaises(UserError):
            batch._prepare_company_history(fields.Date.today(),"Owner confirmation")
        with self.assertRaises(UserError):
            batch._prepare_company_history("2027-01-01","Owner confirmation")
        with self.assertRaises(AccessError):
            batch.with_user(self.submitter).create({"fund_id":self.fund.id,"cwh_company_history":True})

    def test_historical_missing_supplier_document_still_requires_exception(self):
        po,bill,batch=self.make_purchase(2000)
        self.env["ir.attachment"].search([("res_model","=","account.move"),("res_id","=",bill.id)]).unlink()
        batch._prepare_company_history(fields.Date.today(),"Owner confirmed company paid; original document missing")
        batch.with_user(self.submitter).action_submit()
        with self.assertRaises(UserError), self.cr.savepoint():
            batch.with_user(self.approver).action_approve()
        self.assertEqual(bill.state,"draft")
        bill.sudo().write({"somot_evidence_exception":True,"somot_evidence_reason":"Owner-confirmed historical settlement; original supplier document absent"})
        batch.with_user(self.approver).sudo().action_approve()
        self.assertEqual(bill.payment_state,"paid")
        self.assertEqual(bill.somot_evidence_approved_by,self.approver)
        self.assertEqual(self.fund.book_balance,30000)
        self.assertFalse(batch.cwh_claim_ids or batch.cwh_payout_ids)

import base64
from unittest.mock import patch
from odoo.tests import TransactionCase, tagged
from odoo.exceptions import UserError, AccessError


@tagged('post_install', '-at_install')
class TestBillOCR(TransactionCase):
    def setUp(self):
        super().setUp()
        self.partner = self.env['res.partner'].create({'name': 'UAT OCR TEST Supplier', 'supplier_rank': 1})
        self.bank = self.env['res.partner.bank'].create({'partner_id': self.partner.id, 'acc_number': '111222333444'})
        self.bill = self.env['account.move'].create({'move_type': 'in_invoice', 'partner_id': self.partner.id})
        self.content = b'controlled test document'
        self.wizard = self.env['somot.bill.ocr.wizard'].with_context(default_bill_id=self.bill.id).create({
            'bill_id': self.bill.id, 'document': base64.b64encode(self.content), 'filename': 'test.png'})
        text = ('Vendor: UAT OCR TEST Supplier\nInvoice No: OCR-TEST-100\nInvoice Date: November 20, 2026\n'
                'Due Date: November 30, 2026\nBank Account No: 111222333444\nTotal Amount Due: PHP 7000.00')
        with patch.object(type(self.wizard), '_read', return_value=(text, 99)):
            self.wizard.action_read()

    def test_apply_preserves_draft_and_original(self):
        self.wizard.action_apply()
        self.assertEqual(self.bill.state, 'draft')
        self.assertEqual(self.bill.ref, 'OCR-TEST-100')
        self.assertEqual(str(self.bill.invoice_date), '2026-11-20')
        self.assertEqual(str(self.bill.invoice_date_due), '2026-11-30')
        self.assertEqual(self.bill.partner_bank_id, self.bank)
        self.assertFalse(self.bill.invoice_line_ids)
        attachment = self.env['ir.attachment'].search([('res_model', '=', 'account.move'), ('res_id', '=', self.bill.id)])
        self.assertEqual(attachment.raw, self.content)

    def test_replaced_document_requires_new_ocr(self):
        self.wizard.document = base64.b64encode(b'different file')
        with self.assertRaises(UserError):
            self.wizard.action_apply()
        self.assertFalse(self.bill.ref)

    def test_foreign_vendor_bank_is_rejected(self):
        partner = self.env['res.partner'].create({'name': 'Other Supplier'})
        bank = self.env['res.partner.bank'].create({'partner_id': partner.id, 'acc_number': '999888777666'})
        self.wizard.partner_bank_id = bank
        with self.assertRaises(UserError):
            self.wizard.action_apply()
        self.assertFalse(self.bill.ref)

    def test_duplicate_reference_blocks_apply(self):
        self.env['account.move'].create({'move_type': 'in_invoice', 'partner_id': self.partner.id, 'ref': 'OCR-TEST-100'})
        with self.assertRaises(UserError):
            self.wizard.action_apply()
        self.assertFalse(self.bill.ref)

    def test_public_user_cannot_use_wizard(self):
        with self.assertRaises(AccessError):
            self.env['somot.bill.ocr.wizard'].with_user(self.env.ref('base.public_user')).create({
                'bill_id': self.bill.id, 'document': base64.b64encode(self.content)})

    def test_wrong_company_context_cannot_apply(self):
        other = self.env['res.company'].create({'name': 'UAT OCR Other Company'})
        with self.assertRaises(UserError):
            self.wizard.with_context(allowed_company_ids=[other.id]).action_apply()

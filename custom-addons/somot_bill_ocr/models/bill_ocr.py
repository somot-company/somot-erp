import base64
import hashlib
import io
import json
import re
import tempfile
from pathlib import Path

from odoo import api, fields, models, _
from odoo.exceptions import UserError
from odoo.addons.somot_payment_proof.lib.rapid_client import read_image_rapid
from ..lib.parser import parse_bill_text, normalize


class Bill(models.Model):
    _inherit = 'account.move'

    def action_somot_read_bill(self):
        self.ensure_one()
        self.check_access('write')
        if self.state != 'draft' or self.move_type != 'in_invoice':
            raise UserError(_('OCR can fill only a draft vendor bill.'))
        return {'type': 'ir.actions.act_window', 'name': _('Read Vendor Bill'),
                'res_model': 'somot.bill.ocr.wizard', 'view_mode': 'form', 'target': 'new',
                'context': {'default_bill_id': self.id}}


class BillOCR(models.TransientModel):
    _name = 'somot.bill.ocr.wizard'
    _description = 'Review OCR vendor bill headers'
    _check_company_auto = True

    bill_id = fields.Many2one('account.move', required=True, readonly=True, check_company=True)
    company_id = fields.Many2one(related='bill_id.company_id')
    document = fields.Binary(string='Invoice Image / PDF', attachment=False, required=True)
    filename = fields.Char()
    state = fields.Selection([('upload', 'Upload'), ('review', 'Review')], default='upload', readonly=True)
    partner_id = fields.Many2one('res.partner', string='Vendor', check_company=True)
    vendor_text = fields.Char(string='Vendor Text', readonly=True)
    bill_reference = fields.Char(string='Bill Reference')
    bill_date = fields.Date(string='Bill Date')
    accounting_date = fields.Date(string='Accounting Date', required=True, default=fields.Date.context_today)
    payment_reference = fields.Char(string='Payment Reference')
    partner_bank_id = fields.Many2one('res.partner.bank', string='Recipient Bank', check_company=True)
    due_date = fields.Date(string='Due Date')
    payment_term_id = fields.Many2one('account.payment.term', string='Payment Terms', check_company=True)
    currency_id = fields.Many2one('res.currency', string='Currency', required=True)
    utility_account = fields.Char(string='Utility / Customer Account', readonly=True)
    bank_text = fields.Char(string='Bank Account Read', readonly=True)
    detected_total = fields.Monetary(string='Document Total (review only)', currency_field='currency_id', readonly=True)
    raw_text = fields.Text(string='Extracted Text', readonly=True)
    evidence = fields.Text(readonly=True)
    warnings = fields.Text(string='Items to Verify', readonly=True)
    document_digest = fields.Char(readonly=True)

    @api.model
    def default_get(self, names):
        vals = super().default_get(names)
        bill = self.env['account.move'].browse(vals.get('bill_id') or self.env.context.get('default_bill_id')).exists()
        if bill:
            bill.check_access('read')
            vals.update(partner_id=bill.partner_id.id, currency_id=bill.currency_id.id,
                        accounting_date=bill.date or fields.Date.context_today(self),
                        bill_reference=bill.ref, bill_date=bill.invoice_date,
                        payment_reference=bill.payment_reference, partner_bank_id=bill.partner_bank_id.id,
                        due_date=bill.invoice_date_due, payment_term_id=bill.invoice_payment_term_id.id)
        return vals

    def _guard(self):
        self.ensure_one()
        self.bill_id.check_access('write')
        if self.bill_id.company_id not in self.env.companies or self.bill_id.state != 'draft' or self.bill_id.move_type != 'in_invoice':
            raise UserError(_('Select an accessible draft vendor bill in the current companies.'))

    def _content(self):
        self.ensure_one()
        try:
            content = base64.b64decode(self.document or b'', validate=True)
        except Exception as exc:
            raise UserError(_('The uploaded document is not valid.')) from exc
        if not content or len(content) > 15 * 1024 * 1024:
            raise UserError(_('Upload a document up to 15 MB.'))
        return content

    def _read(self, content):
        if content.startswith(b'%PDF'):
            from pypdf import PdfReader
            try:
                pdf = PdfReader(io.BytesIO(content))
                if pdf.is_encrypted or len(pdf.pages) > 5:
                    raise UserError(_('Use an unencrypted PDF with at most five pages.'))
                text = '\n'.join(page.extract_text() or '' for page in pdf.pages)
            except UserError:
                raise
            except Exception as exc:
                raise UserError(_('This PDF could not be read. Try a clear PNG or JPEG image.')) from exc
            if len(text.strip()) < 30:
                raise UserError(_('This PDF appears to be scanned. For this pilot, upload its page as a PNG or JPEG image.'))
            return text[:100000], None
        try:
            with tempfile.TemporaryDirectory(prefix='somot-bill-ocr-') as folder:
                path = Path(folder) / 'invoice.img'
                path.write_bytes(content)
                result = read_image_rapid(path)
            return result.get('raw_text') or '\n'.join(x['text'] for x in result.get('ocr_regions', [])), result.get('ocr_mean_confidence')
        except Exception as exc:
            raise UserError(_('OCR could not read this image. Check that the OCR worker is running and upload a clear PNG, JPEG or WEBP.')) from exc

    def _vendor_match(self, text, hint):
        vendors = self.env['res.partner'].search([('supplier_rank', '>', 0), ('company_id', 'in', [False, self.company_id.id])], limit=1000)
        hint_norm, text_norm = normalize(hint), normalize(text)
        matches = vendors.filtered(lambda p: len(normalize(p.name)) >= 5 and
                                   (normalize(p.name) == hint_norm or normalize(p.name) in text_norm))
        return matches if len(matches) == 1 else self.env['res.partner']

    def action_read(self):
        self._guard()
        content = self._content()
        text, confidence = self._read(content)
        data = parse_bill_text(text)
        notes = list(data['warnings'])
        if confidence is not None and confidence < 85:
            notes.append(_('OCR confidence is low. Compare every field with the original.'))
        partner = self._vendor_match(text, data.get('vendor_name')) or self.bill_id.partner_id
        vals = {'state': 'review', 'raw_text': text, 'evidence': json.dumps(data['evidence'], indent=2, ensure_ascii=False),
                'document_digest': hashlib.sha256(content).hexdigest(), 'vendor_text': (data.get('vendor_name') or text.splitlines()[0][:120]) if text.strip() else '',
                'partner_id': partner.id, 'utility_account': data.get('utility_account'),
                'bank_text': data.get('bank_account'), 'detected_total': data.get('total', 0)}
        for source, target in [('bill_reference', 'bill_reference'), ('bill_date', 'bill_date'), ('due_date', 'due_date'), ('payment_reference', 'payment_reference')]:
            if data.get(source):
                vals[target] = data[source]
        if not partner:
            notes.append(_('No unique existing vendor matched. Select the vendor manually; OCR does not create one.'))
        if data.get('currency'):
            currency = self.env['res.currency'].search([('name', '=', data['currency'])], limit=1)
            if currency:
                vals['currency_id'] = currency.id
            else:
                notes.append(_('The detected currency is not active; select it manually.'))
        else:
            notes.append(_('Currency was not uniquely read; the existing bill currency is shown as a default.'))
        if partner:
            banks = partner.commercial_partner_id.bank_ids
            account = normalize(data.get('bank_account'))
            matches = banks.filtered(lambda b: account and normalize(b.acc_number) == account and b.company_id in (self.env['res.company'], self.company_id))
            vals['partner_bank_id'] = matches.id if len(matches) == 1 else (self.bill_id.partner_bank_id.id if not account and self.bill_id.partner_bank_id.partner_id.commercial_partner_id == partner.commercial_partner_id else False)
            if account and len(matches) != 1:
                notes.append(_('Bank account read, but no unique existing vendor bank account matches. Verify manually; no bank account was created.'))
            vals['payment_term_id'] = False if data.get('due_date') else partner.with_company(self.company_id).property_supplier_payment_term_id.id
        if not data.get('payment_reference'):
            notes.append(_('No separate remittance reference found. Native Odoo can use Bill Reference; this is not a bank-transfer proof reference.'))
        notes.append(_('Accounting Date is your posting choice, not an OCR fact. Auto-Complete remains the native optional purchase-document selector on the bill.'))
        notes.append(_('This pilot fills header fields only. Review invoice lines, tax, branch and allocation before posting.'))
        vals['warnings'] = '\n'.join('• ' + str(note) for note in notes)
        self.write(vals)
        return self._reopen()

    @api.onchange('partner_id')
    def _onchange_vendor(self):
        if self.partner_bank_id and self.partner_bank_id.partner_id.commercial_partner_id != self.partner_id.commercial_partner_id:
            self.partner_bank_id = False

    @api.onchange('due_date')
    def _onchange_due_date(self):
        if self.due_date:
            self.payment_term_id = False

    def _reopen(self):
        return {'type': 'ir.actions.act_window', 'name': _('Review Vendor Bill OCR'), 'res_model': self._name,
                'res_id': self.id, 'view_mode': 'form', 'target': 'new'}

    def action_apply(self):
        self._guard()
        if self.state != 'review' or not self.partner_id:
            raise UserError(_('Read the document and select a vendor before applying.'))
        content = self._content()
        if hashlib.sha256(content).hexdigest() != self.document_digest:
            raise UserError(_('The uploaded document changed. Run OCR again before applying.'))
        if self.partner_bank_id and self.partner_bank_id.partner_id.commercial_partner_id != self.partner_id.commercial_partner_id:
            raise UserError(_('The recipient bank account must belong to the selected vendor.'))
        if self.bill_reference:
            duplicate = self.env['account.move'].search_count([('id', '!=', self.bill_id.id), ('company_id', '=', self.company_id.id),
                        ('commercial_partner_id', '=', self.partner_id.commercial_partner_id.id), ('move_type', '=', 'in_invoice'),
                        ('state', '!=', 'cancel'), ('ref', '=', self.bill_reference)])
            if duplicate:
                raise UserError(_('A bill with this vendor and Bill Reference already exists. Review it to avoid a duplicate.'))
        vals = {'partner_id': self.partner_id.id, 'ref': self.bill_reference, 'date': self.accounting_date,
                'currency_id': self.currency_id.id, 'partner_bank_id': self.partner_bank_id.id}
        if self.bill_date:
            vals['invoice_date'] = self.bill_date
        if self.payment_reference:
            vals['payment_reference'] = self.payment_reference
        if self.payment_term_id:
            vals['invoice_payment_term_id'] = self.payment_term_id.id
        elif self.due_date:
            vals.update(invoice_payment_term_id=False, invoice_date_due=self.due_date)
        self.bill_id.write(vals)
        self.env['ir.attachment'].create({'name': Path(self.filename or 'invoice-image').name,
                                        'datas': self.document, 'res_model': 'account.move', 'res_id': self.bill_id.id})
        self.bill_id.message_post(body=_('OCR header reviewed and applied. Original document attached; invoice lines, taxes and allocation still require review.'))
        return {'type': 'ir.actions.act_window', 'res_model': 'account.move', 'res_id': self.bill_id.id,
                'view_mode': 'form', 'target': 'current'}

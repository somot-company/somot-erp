import re
from odoo import models
from odoo.exceptions import UserError
from ..tpbank_pdf import parse_tpbank_pdf

class TPBankImport(models.TransientModel):
    _inherit = 'account.statement.import'

    def _parse_file(self, data_file):
        if not data_file.startswith(b'%PDF-'):
            return super()._parse_file(data_file)
        self.ensure_one()
        journal = self.env['account.journal'].browse(self.env.context.get('journal_id')).exists()
        if not journal or journal.type != 'bank' or journal.code != 'TPB':
            return super()._parse_file(data_file)
        journal.check_access('read')
        if journal.company_id not in self.env.companies or (journal.currency_id or journal.company_id.currency_id).name != 'VND':
            raise UserError('Import TPBank PDFs from the authorized TPBank VND journal.')
        try:
            parsed = parse_tpbank_pdf(data_file)
        except Exception as exc:
            raise UserError('TPBank PDF could not be validated: '+str(exc)) from exc
        currency = journal.currency_id or journal.company_id.currency_id
        if currency != journal.company_id.currency_id:
            rate = self.env['res.currency.rate'].search([
                ('currency_id','=',currency.id), ('company_id','in',[False,journal.company_id.root_id.id]),
                ('name','<=',parsed['start']), ('rate','>',0)], limit=1)
            if not rate:
                raise UserError('A reviewed VND/PHP exchange rate dated on or before '+str(parsed['start'])+' is required. Configure the currency rate before importing; no transactions imported.')
        configured = re.sub(r'[^0-9A-Za-z]', '', journal.bank_account_id.acc_number or '')
        if configured and configured != parsed['account']:
            raise UserError('The source TPBank account does not match this journal. No transactions imported.')
        transactions = []
        for row in parsed['transactions']:
            unique_id = 'TPBANK:'+parsed['account']+':'+row['ref']
            transaction = {'date': row['date'], 'payment_ref': row['payment_ref'], 'amount': row['amount'], 'unique_import_id': unique_id,
                           'narration': 'TPBank reference: '+row['ref']+' | Source account: '+parsed['account']+' | Local timestamp: '+row['timestamp']}
            candidate = dict(transaction)
            journal._statement_line_import_update_unique_import_id(candidate, None)
            existing = self.env['account.bank.statement.line'].search([('journal_id','=',journal.id),('unique_import_id','=',candidate['unique_import_id'])],limit=1)
            if existing and (existing.amount != row['amount'] or existing.date != row['date'] or existing.payment_ref != row['payment_ref'] or row['timestamp'] not in str(existing.narration or '')):
                raise UserError('TPBank reference '+row['ref']+' already exists with different details. Review the earlier import.')
            transactions.append(transaction)
        # An explicitly selected journal is used without creating a bank account or
        # assuming the personal account holder is the legal company owner.
        return ('VND', None, [{'name':'TPBank '+str(parsed['start'])+' / '+str(parsed['end']), 'date':parsed['end'],
                              'balance_start':parsed['opening'], 'balance_end_real':parsed['closing'], 'transactions':transactions}])

import hashlib
import math
import re
from decimal import Decimal
from odoo import models, fields
from odoo.exceptions import UserError

class Parser(models.TransientModel):
    _inherit='account.statement.import.sheet.parser'

    def _get_xlsx_row_values(self,mapping,xlsx,rows,label_line):
        result=super()._get_xlsx_row_values(mapping,xlsx,rows,label_line)
        if mapping.somot_bank_format:
            result=[['' if value=='None' else value for value in row] for row in result]
            if mapping.somot_bank_format=='bdo':
                accounts={str(row[0]).strip() for row in result if row and row[0]}
                if len(accounts)>1:raise UserError('This BDO export contains multiple account numbers. Import one bank account per journal/file.')
                journal=self.env['account.journal'].browse(self.env.context.get('journal_id'))
                source=next(iter(accounts),'');configured=journal.bank_account_id.acc_number or ''
                if source and configured and re.sub(r'[^0-9A-Za-z]','',source)!=re.sub(r'[^0-9A-Za-z]','',configured):raise UserError('The BDO file account does not match this journal bank account. Check the selected journal.')
        return result

    def _get_xls_row_values(self,mapping,xls,rows,label_line):
        if mapping.somot_bank_format=='pnb':
            sheet=xls[1]
            for row in range(min(label_line,sheet.nrows)):
                values=sheet.row_values(row)
                for index,value in enumerate(values):
                    if str(value).strip().casefold()=='currency:':
                        found=[str(v).strip() for v in values[index+1:] if str(v).strip()]
                        if found and found[0]!='PHP':raise UserError('The PNB report currency is not PHP. Choose the correct currency mapping.')
        return super()._get_xls_row_values(mapping,xls,rows,label_line)

    def _parse_one_line(self,mapping,currency_code,values,columns):
        if mapping.somot_bank_format:
            values=list(values)
            def raw(field):return self._get_values_from_column(values,columns,field)
            if raw('currency_column') and str(raw('currency_column')).strip()!=currency_code:raise UserError('The statement currency differs from the selected PHP bank journal. No rows were imported.')
            if mapping.somot_bank_format=='bdo':
                indicator=str(raw('debit_credit_column') or '').strip().casefold()
                if indicator not in ('credit','debit'):raise UserError('BDO Credit/debit indicator must be Credit or Debit.')
                values[columns['debit_credit_column'][0]]='Debit' if indicator=='debit' else 'Credit'
                amount=self._parse_decimal(raw('amount_column') or '',mapping)
                if not math.isfinite(amount) or amount<=0:raise UserError('BDO transaction amount must be positive; direction is taken from Credit/debit indicator.')
            else:
                incoming=self._parse_decimal(raw('amount_debit_column') or '',mapping)
                outgoing=self._parse_decimal(raw('amount_credit_column') or '',mapping)
                if not all(math.isfinite(x) and x>=0 for x in [incoming,outgoing]) or (incoming and outgoing) or not(incoming or outgoing):raise UserError('Each bank transaction needs exactly one positive deposit or withdrawal amount. Review the source row.')
        return super()._parse_one_line(mapping,currency_code,values,columns)

    def _parse_rows(self,mapping,currency_code,data,columns):
        rows=super()._parse_rows(mapping,currency_code,data,columns)
        if mapping.somot_bank_format:
            for index,line in enumerate(rows,1):
                source=str(line.get('transaction_id') or '').strip()
                # Missing source reference: exact-file retries are safe. Overlapping
                # DIFFERENT exports still need review for these unreferenced rows.
                if not source:
                    source='file:'+self.env.context.get('somot_bank_file_sha','')+':'+str(index)
                    line['notes']=(line.get('notes') or '')+'\nBank reference missing. Review overlapping statement imports.'
                line['transaction_id']=mapping.somot_bank_format.upper()+':'+source
        return rows

    def _convert_line_to_transactions(self,line):
        transactions=super()._convert_line_to_transactions(line)
        if self.env.context.get('somot_bank_file_sha') and line.get('transaction_id'):
            for index,transaction in enumerate(transactions):
                suffix=(':'+str(index)) if len(transactions)>1 else ''
                transaction['unique_import_id']=line['transaction_id']+':'+line['timestamp'].isoformat()+suffix
        return transactions

    def parse(self,data_file,mapping,filename):
        if not mapping.somot_bank_format:return super().parse(data_file,mapping,filename)
        journal=self.env['account.journal'].browse(self.env.context.get('journal_id'))
        if (journal.currency_id or journal.company_id.currency_id).name!='PHP':raise UserError('These bank statement mappings support PHP journals only.')
        if journal.default_sheet_mapping_id and journal.default_sheet_mapping_id!=mapping:raise UserError('This mapping does not match the journal default. Choose the correct bank journal or its configured mapping.')
        parser=self.with_context(somot_bank_file_sha=hashlib.sha256(data_file).hexdigest())
        result=super(Parser,parser).parse(data_file,mapping,filename)
        seen=set()
        for statement in result[2]:
            for transaction in statement['transactions']:
                candidate=dict(transaction)
                journal._statement_line_import_update_unique_import_id(candidate,result[1])
                uid=candidate.get('unique_import_id')
                if uid in seen:raise UserError('The source file contains repeated transaction references on the same timestamp. Review duplicates before importing.')
                seen.add(uid)
                amount=Decimal(str(transaction['amount']))
                if not amount.is_finite() or abs(amount-Decimal(str(journal.company_id.currency_id.round(float(amount)))))>Decimal('0.00000001'):raise UserError('Transaction amount must use valid PHP currency precision.')
                existing=self.env['account.bank.statement.line'].search([('unique_import_id','=',uid),('journal_id','=',journal.id)],limit=1)
                if not existing and ':file:' in transaction.get('unique_import_id',''):
                    possible=self.env['account.bank.statement.line'].search([('journal_id','=',journal.id),('date','=',fields.Date.to_date(transaction['date'])),('amount','=',float(amount)),('payment_ref','=',transaction['payment_ref'])],limit=1)
                    if possible:raise UserError('A transaction without a bank reference resembles an existing entry. Review overlapping exports before importing; it was not silently skipped or duplicated.')
                if existing and abs(Decimal(str(existing.amount))-Decimal(str(transaction['amount'])))>Decimal('0.005'):raise UserError('A transaction reference was already imported with a different amount. Review/correct the existing statement instead of importing a second version.')
        return result

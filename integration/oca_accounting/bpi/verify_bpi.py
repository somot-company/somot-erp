from pathlib import Path
import base64
from decimal import Decimal
assert env.cr.dbname=='somot_accounting_test_20261106'
mapping=env.ref('somot_bank_import.bpi_bizlink_xls_mapping')
company=env['res.company'].browse(2)
journal=env['account.journal'].with_company(company).create({'name':'BPI import verification only','code':'BPIT','type':'bank','company_id':company.id})
raw=Path('/mnt/c/Users/IT SO MOT/Downloads/TRANSACTION HISTORY REPORTKEYSTONEVENTUHOA06112026095445.xls').read_bytes()
parser=env['account.statement.import.sheet.parser'].with_company(company).with_context(journal_id=journal.id)
assert parser._get_sheet_type(raw)=='xls'
assert parser._get_sheet_type(b'not a workbook')!='xls'
currency,account,statements=parser.parse(raw,mapping,'BPI_sample.xls')
transactions=statements[0]['transactions']
assert currency=='PHP' and len(transactions)==9
assert sum(Decimal(t['amount']) for t in transactions)==Decimal('52533.83')
assert all(Decimal(t['amount'])>0 for t in transactions)
assert all(str(t['date'].date())=='2026-11-05' for t in transactions)
assert 'balance_start' not in statements[0] and 'balance_end_real' not in statements[0]
columns={k:parser._get_column_indexes(['Date','Check Number','','SBA Reference No.','Branch','Transaction Code','Transaction Description','Debit','Credit','Running Balance'],k,mapping) for k in parser._get_column_names()}
for debit,credit,expected in [('1,234.56','',-1234.56),('','2,345.67',2345.67)]:
 line=parser._parse_one_line(mapping,'PHP',['11/05/2026','','','','0708','TEST','Sign test',debit,credit,''],columns)
 assert round(line['amount'],2)==expected
wizard=env['account.statement.import'].with_company(company).with_context(journal_id=journal.id,account_statement_import_sheet_file_test=True).create({'statement_filename':'BPI_sample.xls','statement_file':base64.b64encode(raw),'sheet_mapping_id':mapping.id})
action=wizard.import_file_button()
lines=env['account.bank.statement.line'].search([('journal_id','=',journal.id)])
assert len(lines)==9 and round(sum(lines.mapped('amount')),2)==52533.83
assert not any(lines.mapped('is_reconciled'))
print('PASS BPI XLS: 9 transactions, PHP +52533.83, dates 2026-11-05, debit negative and credit positive')
print('PASS import wizard: no reconciliation performed; balances not inferred; actual IDs absent')
env.cr.rollback()
print('TEST DATA ROLLED BACK')

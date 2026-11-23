from pathlib import Path
import base64,io,zipfile
from odoo import Command,fields
from odoo.exceptions import UserError
assert env.cr.dbname=='somot_revenue_test_20261106'
root=env.ref('base.main_company')
source=Path('/mnt/c/Users/IT SO MOT/Downloads')
files={'summary':source/'Consolidated_Report_2026-08-27_2026-08-27.xlsx',
       'kiot':source/'ReceiptList_KV06112026-171551-292.xlsx',
       'ayala':source/'Transaction-report-0fca7e83-38fc-40f5-9b73-b4d979a7a2bb.xls'}
def upload(kind,sample=True,raw=None):
    raw=raw or files[kind].read_bytes()
    w=env['somot.revenue.import.wizard'].create({'kind':kind,'company_id':root.id,'is_sample':sample,
        'filename':files[kind].name,'file_data':base64.b64encode(raw),'bank_transfer_only':True})
    action=w.action_import()
    return env['somot.revenue.import'].browse(action['res_id'])
def rejects(fn,label):
    try:
        with env.cr.savepoint():fn()
    except UserError:
        print('PASS rejected:',label);return
    raise AssertionError('Expected rejection: '+label)
starting_moves=env['account.move'].search_count([])
summary=upload('summary');kiot=upload('kiot');ayala=upload('ayala')
assert len(summary.day_ids)==5 and len(summary.day_ids.expectation_ids)==30
assert len(kiot.receipt_ids)==27 and round(sum(kiot.receipt_ids.mapped('amount')),2)==13862.65
assert len(ayala.receipt_ids)==7 and round(sum(ayala.receipt_ids.mapped('amount')),2)==3688.90
assert kiot.receipt_ids.filtered(lambda r:r.source_id=='HD201445').branch_id.name=='Unimart'
assert kiot.receipt_ids.filtered(lambda r:r.source_id=='HD201445').created.hour==9
assert ayala.receipt_ids[0].invoice_ref.startswith('000000')
assert env['account.move'].search_count([])==starting_moves
print('PASS actual files: 5 summaries / 30 channels; Kiot 27 and Ayala 7; branch aliases, PHP cents, UTC/Manila and leading zeros; no accounting on import')
assert upload('kiot')==kiot and upload('ayala')==ayala
k2=upload('kiot',raw=files['kiot'].read_bytes()+b'\n')
a2=upload('ayala',raw=files['ayala'].read_bytes()+b'\n')
assert not k2.receipt_ids and not a2.receipt_ids
print('PASS exact reimport and overlapping files skip identical IDs, including Ayala timestamps')
# Unknown branch fails before creating any batch.
raw=files['kiot'].read_bytes();buf=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(raw)) as zin,zipfile.ZipFile(buf,'w') as zout:
    for name in zin.namelist():
        blob=zin.read(name)
        if name=='xl/worksheets/sheet.xml':blob=blob.replace(b'Unimart Capitol Commons',b'UNKNOWN BRANCH')
        zout.writestr(name,blob)
rejects(lambda:upload('kiot',raw=buf.getvalue()),'unknown branch')
rejects(lambda:summary.day_ids[0].action_approve(),'summary/detail date mismatch')
rejects(lambda:summary.day_ids[0].action_accounting(),'sample accounting blocked')
# Activate real-mode data only in this isolated database.
real_kiot=upload('kiot',False);real_ayala=upload('ayala',False)
receipt=real_kiot.receipt_ids.filtered(lambda r:r.source_id=='HD201445')
assert len(receipt)==1
branch=receipt.branch_id
receipts=real_kiot.receipt_ids.filtered(lambda r:r.branch_id==branch)
total=sum(receipts.mapped('amount'))
batch=env['somot.revenue.import'].create({'name':'Synthetic same-day control','kind':'summary','company_id':root.id,
    'filename':'control','file_data':base64.b64encode(b'control'),'file_hash':'synthetic-control','is_sample':False})
day=env['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':branch.id,'analytic_id':receipt.analytic_id.id,
    'date':receipt.date,'dine_gross':total+100,'dine_net':total+100,'source_json':'[]'})
transfer=env['somot.revenue.expectation'].create({'day_id':day.id,'channel':'bank_transfer','expected_amount':total})
cash=env['somot.revenue.expectation'].create({'day_id':day.id,'channel':'cash','expected_amount':100})
receipts.write({'day_id':day.id})
assert abs(day.transfer_gap)<.005
day.action_approve()
bank=env['account.journal'].search([('name','=','BPI'),('company_id','=',root.id)],limit=1)
def bankline(amount):return env['account.bank.statement.line'].create({'journal_id':bank.id,'date':receipt.date,'payment_ref':'Revenue-control validation only','amount':amount})
def control(bank_line,source_values,amount):return env['somot.revenue.match'].create({'name':'Validation only','company_id':root.id,
    'bank_line_ids':[Command.set(bank_line.ids)],'line_ids':[Command.create(source_values|{'amount':amount})]})
b=bankline(receipt.amount)
m=control(b,{'receipt_id':receipt.id},receipt.amount);m.action_confirm()
assert not b.is_reconciled
assert m.action_open_oca()['domain']==[('id','in',b.ids)]
rejects(lambda:control(b,{'receipt_id':receipt.id},receipt.amount).action_confirm(),'bank transaction already used')
rejects(lambda:control(bankline(receipt.amount),{'receipt_id':receipt.id},receipt.amount).action_confirm(),'receipt cannot settle twice')
for amount in [60,40]:control(bankline(amount),{'expectation_id':cash.id},amount).action_confirm()
rejects(lambda:control(bankline(1),{'expectation_id':cash.id},1).action_confirm(),'cash allocation exceeds remaining total')
rejects(lambda:control(bankline(1),{'expectation_id':transfer.id},1).action_confirm(),'bank transfers require individual receipts')
print('PASS same-day controls, manual one-by-one matches, multi-deposit cash allocation, duplicate/over-allocation blockers and OCA handoff; no automatic bank reconciliation')
# Accounting requires a manually classified balanced breakdown and creates DRAFT only.
journal=env['account.journal'].search([('company_id','=',root.id),('type','=','general')],limit=1)
income=env['account.account'].search([('company_ids','in',root.ids),('account_type','=','income')],limit=1)
w=env['somot.revenue.accounting.wizard'].create({'day_id':day.id,'journal_id':journal.id,'review_note':'Validation only: accounting classification reviewed','reviewed':True,
    'line_ids':[Command.create({'name':'Manually classified synthetic control','account_id':income.id,'credit':day.total_expected})]})
action=w.action_create();move=env['account.move'].browse(action['res_id'])
assert move.state=='draft' and move==day.account_move_id
assert round(sum(move.line_ids.mapped('balance')),2)==0
assert sum(move.line_ids.filtered(lambda l:l.account_id==income).mapped('credit'))==day.total_expected
rejects(lambda:w.action_create(),'duplicate revenue journal')
print('PASS reviewed accounting draft: clearing debits + manual counterparts, balanced once; details never create extra revenue')

from odoo.tests import Form
move.action_post()
transfer_config=env['somot.revenue.channel'].search([('company_id','=',root.id),('code','=','bank_transfer')])
clearing=move.line_ids.filtered(lambda l:l.account_id==transfer_config.clearing_account_id)
with Form(b,view='account_reconcile_oca.bank_statement_line_form_reconcile_view') as form:
    form.add_account_move_line_id=clearing
    assert form.can_reconcile
b.reconcile_bank_line()
assert b.is_reconciled
assert abs(clearing.amount_residual-(total-receipt.amount))<.005
cash_config=env['somot.revenue.channel'].search([('company_id','=',root.id),('code','=','cash')])
cash_clearing=move.line_ids.filtered(lambda l:l.account_id==cash_config.clearing_account_id)
for cash_control in env['somot.revenue.match.line'].search([('expectation_id','=',cash.id)]).match_id:
    bank_cash=cash_control.bank_line_ids
    with Form(bank_cash,view='account_reconcile_oca.bank_statement_line_form_reconcile_view') as form:
        form.add_account_move_line_id=cash_clearing
        assert form.can_reconcile
    bank_cash.reconcile_bank_line()
    assert bank_cash.is_reconciled
assert abs(cash_clearing.amount_residual)<.005
print('PASS full accounting handoff: posted reviewed draft; OCA reconciles transfer detail partially and two cash deposits fully; no second revenue')

# Server view validation under accountant permissions.
for model in ['somot.revenue.day','somot.revenue.receipt','somot.revenue.match','somot.revenue.import.wizard']:
    env[model].with_user(env.ref('base.user_admin')).get_views([(False,'form'),(False,'list')])
print('PASS accountant view rendering schema and access')
env.cr.rollback()
print('ALL TEST RECORDS ROLLED BACK')

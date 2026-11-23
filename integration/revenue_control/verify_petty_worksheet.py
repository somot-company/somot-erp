
import base64,uuid,json
from odoo import Command
from odoo.exceptions import UserError,AccessError
uid=uuid.uuid4().hex[:10]
E=env(context=dict(env.context,allowed_company_ids=env['res.company'].search([]).ids))
root=E['res.company'].browse(21);pio=E['res.company'].browse(22)
acc=E['account.account'].with_company(root).create({'name':'TEST Petty '+uid,'code':'119'+uid[:5],'account_type':'asset_cash','reconcile':True,'company_ids':[Command.set(root.ids)]})
j=E['account.journal'].with_company(root).create({'name':'TEST Petty '+uid,'code':uid[:5],'type':'general','company_id':root.id})
emp=E['hr.employee'].create({'name':'TEST Custodian '+uid,'company_id':pio.id})
fund=E['somot.petty.fund'].create({'name':'TEST FUND '+uid,'company_id':pio.id,'employee_id':emp.id,'account_id':acc.id,'journal_id':j.id,'limit':3000})
def source(date):
 b=E['somot.revenue.import'].create({'name':'TEST CASH '+uid+date,'kind':'summary','company_id':root.id,'filename':'test','file_data':base64.b64encode(b'test'),'file_hash':uid+date,'is_sample':False})
 d=E['somot.revenue.day'].create({'batch_id':b.id,'branch_id':pio.id,'analytic_id':pio.somot_pnl_analytic_id.id,'date':date})
 s=E['somot.revenue.expectation'].create({'day_id':d.id,'channel':'cash','gross_amount':10000,'expected_amount':10000})
 s.write({'reviewed':True});s.action_confirm_amount();return s
s0=source('2026-12-01');s1=source('2026-12-03')
opening=E['somot.petty.batch'].create({'fund_id':fund.id,'kind':'opening','opening_amount':3000,'source_id':s0.id,'transfer_date':s0.date})
opening.action_submit();opening.action_approve();assert s0.petty_reserved==3000
opening.action_retain();fund._balances();assert fund.book_balance==3000 and fund.available==3000
assert s0.expected_amount==10000 and s0.bank_deposit_expected==7000
products=[]
for code,category in [('510040','cogs_beverages'),('633000','other_expense')]:
 a=E['account.account'].with_company(root).search([('company_ids','in',root.ids),('code','=',code)],limit=1)
 if not a:
  a=E['account.account'].with_company(root).create({'name':'TEST '+category,'code':code,'account_type':'expense_direct_cost','company_ids':[Command.set(root.ids)],'somot_pnl_category':category})
 else:a.somot_pnl_category=category
 p=E['product.product'].create({'name':'TEST PETTY '+category,'type':'service','can_be_expensed':True,'petty_expense_category':True,'supplier_taxes_id':[Command.clear()]})
 p.product_tmpl_id.with_company(pio).property_account_expense_id=a
 products.append(p)
b=E['somot.petty.batch'].create({'fund_id':fund.id,'source_id':s1.id,'transfer_date':s1.date})
for p,amount in zip(products,[1000,500]):
 e=E['hr.expense'].with_company(pio).create({'petty_batch_id':b.id,'name':'Petty test '+p.name,'date':'2026-12-02','product_id':p.id,'currency_id':pio.currency_id.id,'total_amount_currency':amount,'tax_ids':[Command.clear()]})
 E['ir.attachment'].create({'name':'receipt-'+str(e.id)+'.txt','res_model':'hr.expense','res_id':e.id,'datas':base64.b64encode(('receipt '+str(e.id)).encode())})
b.action_submit();fund._balances();assert fund.available==1500 and fund.pending==1500,(fund.available,fund.pending)
b.note='Clarify receipt description';b.action_return_for_correction();fund._balances();assert fund.available==1500
b.expense_ids[0].write({'name':'Corrected petty description'});b.action_submit()
b.expense_ids.write({'petty_decision':'accept'})
b.action_approve();fund._balances();assert fund.book_balance==1500 and fund.pending==0
assert sum(b.expense_ids.petty_move_id.line_ids.filtered(lambda l:l.debit).mapped('debit'))==1500
assert s1.bank_deposit_expected==8500 and s1.petty_reserved==1500
b.action_retain();fund._balances();assert fund.book_balance==3000
assert s1.petty_retained==1500 and s1.petty_reserved==0 and s1.remaining_amount==8500
assert s1.expected_amount==10000 and s1.final_amount==10000
for fn in [b.action_retain,lambda:b.write({'state':'draft'}),lambda:b.expense_ids[0].action_post(),lambda:s1.write({'final_amount':8500})]:
 try:
  with env.cr.savepoint():fn()
 except (UserError,AccessError):pass
 else:raise AssertionError('Workflow bypass accepted')
# Full bank settlement must use 8500, not the original cash total.
bank=E['account.bank.statement.line'].with_company(E['res.company'].browse(1)).create({'journal_id':13,'date':s1.date,'payment_ref':'PETTY TEST '+uid,'amount':8500})
m=E['somot.revenue.match'].create({'company_id':1,'bank_line_ids':[Command.set(bank.ids)],'line_ids':[Command.create({'expectation_id':s1.id,'amount':8500})]})
m.action_confirm();bank.reconcile_bank_line()
assert bank.is_reconciled and s1.remaining_amount==0 and s1.settlement_status=='received',(bank.is_reconciled,s1.remaining_amount,s1.settlement_status)
assert abs(s1.accounting_received_amount-8500)<.005
report=E['somot.pnl.report'].create({'company_ids':[Command.set(pio.ids)],'date_from':'2026-12-01','date_to':'2026-12-03'})
report.action_generate();cost=report.line_ids.filtered(lambda l:l.origin=='ledger' and l.category in ('cogs_beverages','other_expense'))
assert sum(cost.mapped('amount'))==-1500,sum(cost.mapped('amount'))
print('PASS initial funding, native expense receipts, batch approval, one-time P&L, cash retention, exact 8500 bank reconciliation, fund limit and workflow bypass guards')

# Refused expenses stay visible until cash is recovered.
s2=source('2026-12-05')
b2=E['somot.petty.batch'].create({'fund_id':fund.id,'source_id':s2.id,'transfer_date':s2.date})
e=E['hr.expense'].with_company(pio).create({'petty_batch_id':b2.id,'name':'Refused receipt','date':'2026-12-04','product_id':products[0].id,'currency_id':pio.currency_id.id,'total_amount_currency':200,'tax_ids':[Command.clear()]})
E['ir.attachment'].create({'name':'refused-receipt.txt','res_model':'hr.expense','res_id':e.id,'datas':base64.b64encode(uid.encode())})
b2.action_submit();e.write({'petty_decision':'refuse','petty_review_note':'Not eligible'})
b2.action_approve();fund._balances();assert fund.available==2800 and fund.pending==200
try:
 with env.cr.savepoint():e.attachment_ids.unlink()
except UserError:pass
else:raise AssertionError('Evidence can be deleted')
e.action_petty_recover();fund._balances();assert fund.available==3000
b.correction_note='TEST wrong retention date'
b.action_reverse_retention();fund._balances();assert fund.book_balance==1500
assert s1.petty_retained==0 and s1.remaining_amount==1500 and s1.expected_amount==10000
assert bank.is_reconciled and s1.accounting_received_amount==8500
print('PASS refused expense recovery, evidence lock and transfer reversal after bank reconciliation')

# Real role check: a branch custodian can submit and acknowledge money, not approve.
U=E['res.users'];gfield='group_ids' if 'group_ids' in U._fields else 'groups_id'
staff=U.create({'name':'TEST Custodian User '+uid,'login':'petty_staff_'+uid,'company_id':pio.id,'company_ids':[Command.set(pio.ids)],gfield:[Command.set(E.ref('base.group_user').ids)]})
treasurer=U.create({'name':'TEST Treasurer '+uid,'login':'petty_treasurer_'+uid,'company_id':root.id,'company_ids':[Command.set((root|pio).ids)],gfield:[Command.set(E.ref('somot_petty_cash.group_treasurer').ids)]})
emp.user_id=staff
S=env(user=staff,context=dict(env.context,allowed_company_ids=pio.ids))
T=env(user=treasurer,context=dict(env.context,allowed_company_ids=(root|pio).ids))
s3=source('2026-12-07')
b3=S['somot.petty.batch'].create({'fund_id':fund.id})
e3=S['hr.expense'].with_company(pio).create({'petty_batch_id':b3.id,'name':'Branch receipt','date':'2026-12-06','product_id':products[0].id,'currency_id':pio.currency_id.id,'total_amount_currency':100,'tax_ids':[Command.clear()]})
S['ir.attachment'].create({'name':'branch-receipt.txt','res_model':'hr.expense','res_id':e3.id,'datas':base64.b64encode((uid+'branch').encode())})
b3.action_submit()
try:
 with env.cr.savepoint():b3.action_approve()
except AccessError:pass
else:raise AssertionError('Custodian can approve')
tb=T['somot.petty.batch'].browse(b3.id);tb.expense_ids.write({'petty_decision':'accept'});tb.write({'source_id':s3.id,'transfer_date':s3.date});tb.action_approve()
b3.invalidate_recordset();b3.action_retain()
assert b3.state=='retained'
print('PASS real custodian / treasurer rights, own-fund access and custodian cash acknowledgement')
ordinary=U.create({'name':'TEST Accountant '+uid,'login':'petty_account_'+uid,'company_id':root.id,'company_ids':[Command.set((root|pio).ids)],gfield:[Command.set(E.ref('account.group_account_user').ids)]})
O=env(user=ordinary,context=dict(env.context,allowed_company_ids=(root|pio).ids))
os=O['somot.revenue.expectation'].browse(s3.id)
assert os.petty_retained==100 and os.bank_deposit_expected==9900
try:
 with env.cr.savepoint():os.write({'final_amount':100})
except UserError:pass
else:raise AssertionError('Hidden petty batches bypass source protection')


# The gross cash accounting entry remains 10000; retained funds clear only 3000.
cash_account=E['somot.revenue.channel'].search([('company_id','=',root.id),('code','=','cash')],limit=1).clearing_account_id
income=E['account.account'].search([('company_ids','in',root.ids),('account_type','=','income')],limit=1)
rev=E['account.move'].with_company(pio).create({'company_id':pio.id,'journal_id':j.id,'move_type':'entry','date':s0.date,'line_ids':[Command.create({'account_id':cash_account.id,'debit':10000}),Command.create({'account_id':income.id,'credit':10000})]})
s0.day_id.account_move_id=rev
rev.action_post()
assert round(sum(rev.line_ids.filtered(lambda l:l.account_id==cash_account).mapped('amount_residual')),2)==7000
bank0=E['account.bank.statement.line'].with_company(E['res.company'].browse(1)).create({'journal_id':13,'date':s0.date,'payment_ref':'PETTY OPENING TEST '+uid,'amount':7000})
m0=E['somot.revenue.match'].create({'company_id':1,'bank_line_ids':[Command.set(bank0.ids)],'line_ids':[Command.create({'expectation_id':s0.id,'amount':7000})]})
m0.action_confirm();bank0.reconcile_bank_line()
assert all(rev.line_ids.filtered(lambda l:l.account_id==cash_account).mapped('reconciled'))
# A cash reservation cannot exceed the available source or the fund cap.
over=E['somot.petty.batch'].create({'fund_id':fund.id,'kind':'opening','opening_amount':3001,'source_id':s2.id,'transfer_date':s2.date})
over.action_submit()
try:
 with env.cr.savepoint():over.action_approve()
except UserError:pass
else:raise AssertionError('Fund over-cap allocation accepted')
for V in [S,T]:V['somot.petty.batch'].get_view(view_id=E.ref('somot_petty_cash.batch_form').id,view_type='form')
print('PASS gross cash clearing after later revenue posting, fund cap and role-specific form validation')


# Spreadsheet-like row creation and attachment linking, without opening an expense form.
grid=E['somot.petty.batch'].create({'fund_id':fund.id})
receipt=E['ir.attachment'].create({'name':'inline-receipt.txt','res_model':'hr.expense','datas':base64.b64encode(b'inline receipt')})
grid.write({'expense_ids':[Command.create({'name':'Inline ice','date':'2026-12-08','product_id':products[0].id,'currency_id':pio.currency_id.id,'total_amount_currency':75,'tax_ids':[Command.clear()],'petty_receipt_ids':[Command.set(receipt.ids)]})]})
line=grid.expense_ids
assert line.attachment_ids==receipt and receipt.res_id==line.id
line.write({'total_amount_currency':125})
assert grid.spent_total==125 and grid.state=='draft'
assert grid.action_save_draft()['params']['title']=='Draft saved'
line.write({'petty_receipt_ids':[Command.clear()]})
assert not line.attachment_ids and not receipt.exists()
import sass
sass.compile(filename='/home/jimmy/projects/somot-erp/custom-addons/somot_petty_cash/static/src/petty_entry.scss')
print('PASS inline row create/edit/save, receipt linking/removal, draft-only save and scoped SCSS')

act=S['somot.petty.batch'].action_open_worksheet()
ws=S['somot.petty.batch'].browse(act['res_id'])
assert ws.state in ('draft','returned') and ws.kind=='expenses'
assert act['views'][0][0]==E.ref('somot_petty_cash.worksheet_form').id
assert S['somot.petty.batch'].action_open_worksheet()['res_id']==ws.id
for V in [S,T]:
 arch=V['somot.petty.batch'].get_view(view_id=E.ref('somot_petty_cash.worksheet_form').id,view_type='form')['arch']
 assert 'editable="bottom"' in arch and '<notebook' not in arch
assert E.ref('somot_petty_cash.menu_app_worksheet').sequence==0
print('PASS main-menu worksheet opens/reuses current draft directly, native inline form and both user-role views')
env.cr.rollback()

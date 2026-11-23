
import base64,uuid,json
from odoo import fields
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

fund.limit=4000
counter=E['account.account'].with_company(root).create({'name':'TEST Opening balance clearing','code':'399'+uid[:5],'account_type':'equity','company_ids':[Command.set(root.ids)]})
fund.write({'opening_balance':4000,'opening_date':fields.Date.context_today(fund),'opening_note':'Existing cash long before software; migration only','opening_counterpart_id':counter.id})
fund.action_record_existing_opening()
assert fund.book_balance==4000 and fund.opening_move_id.state=='posted'
assert s0.petty_reserved==0 and s0.petty_retained==0 and s0.bank_deposit_expected==10000
try:
 with env.cr.savepoint():fund.action_record_existing_opening()
except UserError:pass
else:raise AssertionError('Opening entered twice')
a=E['account.account'].with_company(root).search([('company_ids','in',root.ids),('code','=','510040')],limit=1)
if not a:a=E['account.account'].with_company(root).create({'name':'TEST Beverages','code':'510040','account_type':'expense_direct_cost','company_ids':[Command.set(root.ids)],'somot_pnl_category':'cogs_beverages'})
else:a.somot_pnl_category='cogs_beverages'
p=E['product.product'].create({'name':'TEST Opening Ice','type':'service','can_be_expensed':True,'petty_expense_category':True,'supplier_taxes_id':[Command.clear()]})
p.product_tmpl_id.with_company(pio).property_account_expense_id=a
batch=E['somot.petty.batch'].create({'fund_id':fund.id})
e=E['hr.expense'].with_company(pio).create({'petty_batch_id':batch.id,'name':'Ice after cutover','date':fund.opening_date,'product_id':p.id,'currency_id':pio.currency_id.id,'total_amount_currency':200,'tax_ids':[Command.clear()]})
E['ir.attachment'].create({'name':'opening-test.txt','res_model':'hr.expense','res_id':e.id,'datas':base64.b64encode(uid.encode())})
batch.action_submit()
assert batch.state=='submitted' and not batch.source_id and not batch.transfer_date
assert fund.available==3800
assert not fund.opening_move_id.line_ids.filtered(lambda l:l.account_id.account_type in ('income','expense','expense_direct_cost'))
print('PASS existing 4000 opening cash, no cash-sales withholding, 200 expense submitted without a sales date, duplicate-opening guard and no P&L impact')

original=e.id;receipt_ids=e.attachment_ids.ids
batch.note='Please correct the expense description'
batch.action_return_for_correction()
assert batch.state=='draft' and e.id==original
assert batch.return_instructions and batch.task_label=='Correct and Resubmit'
e.write({'name':'Corrected ice description'})
batch.action_submit()
target=E['somot.petty.batch'].create({'fund_id':fund.id})
e2=E['hr.expense'].with_company(pio).create({'petty_batch_id':target.id,'name':'New draft item','date':fund.opening_date,'product_id':p.id,'currency_id':pio.currency_id.id,'total_amount_currency':150,'tax_ids':[Command.clear()]})
fund.invalidate_recordset(['book_balance','pending','available']);before=fund.available
batch.action_return_for_correction()
assert batch.state=='merged' and batch.returned_into_id==target
assert e.petty_batch_id==target and e.id==original and e.attachment_ids.ids==receipt_ids
assert target.state=='draft' and target.spent_total==350
assert batch in e.petty_return_origin_ids
fund.invalidate_recordset(['book_balance','pending','available']);assert fund.available==before==3650
assert batch.task_open==False and target.task_label=='Correct and Resubmit'
e.write({'name':'Editable after merge','total_amount_currency':210})
assert target.spent_total==360
print('PASS return to editable draft; merge into existing draft; original expense/receipt IDs, history, fund balance and task routing preserved')
env.cr.rollback()

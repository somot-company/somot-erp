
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

# Exercise the exact web onchange path with a saved row represented by NewId(origin).
values={'fund_id':fund.id,'expense_ids':[Command.update(e.id,{'name':'Edited inline expense'})]}
preview=E['somot.petty.batch'].new(values,origin=batch)
assert preview.expense_ids[0]._origin.id==e.id
warning=preview.receipt_duplicate_warning
spec={'fund_id':{'fields':{'display_name':{}}},'expense_ids':{'fields':{'name':{},'date':{},'petty_receipt_ids':{'fields':{'name':{},'mimetype':{}}},'attachment_ids':{'fields':{'name':{}}}}},'receipt_duplicate_warning':{}}
result=batch.onchange(values,['expense_ids'],spec)
assert isinstance(result,dict)
# Same image on another persisted expense remains visible as a warning.
other_batch=E['somot.petty.batch'].create({'fund_id':fund.id})
other=E['hr.expense'].with_company(pio).create({'petty_batch_id':other_batch.id,'name':'Other item shared receipt','date':fund.opening_date,'product_id':p.id,'currency_id':pio.currency_id.id,'total_amount_currency':50,'tax_ids':[Command.clear()]})
E['ir.attachment'].create({'name':'shared.txt','res_model':'hr.expense','res_id':other.id,'datas':base64.b64encode(uid.encode())})
preview=E['somot.petty.batch'].new(values,origin=batch)
preview.invalidate_recordset(['receipt_duplicate_warning'])
assert preview.receipt_duplicate_warning
assert 'Other item shared receipt' in preview.receipt_duplicate_warning
print('PASS saved-row NewId warning, actual web onchange RPC path and shared-receipt detection')
env.cr.rollback()

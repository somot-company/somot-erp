import json
from pathlib import Path
from odoo import Command
E=env(context=dict(env.context,allowed_company_ids=env['res.company'].search([]).ids))
root=E['res.company'].browse(21);pio=E['res.company'].browse(22)
A=E['account.account'].with_company(root)
acc=A.search([('company_ids','in',root.ids),('code','=','110160')],limit=1)
if not acc:acc=A.create({'name':'Petty Cash - Pioneer','code':'110160','account_type':'asset_cash','reconcile':True,'company_ids':[Command.set(root.ids)]})
assert acc.account_type=='asset_cash'
j=E['account.journal'].search([('company_id','=',root.id),('code','=','PCSH')],limit=1)
if not j:j=E['account.journal'].with_company(root).create({'name':'Petty Cash Operations','code':'PCSH','type':'general','company_id':root.id})
emp=E['hr.employee'].search([('name','=','Pioneer Petty Cash Custodian - Pilot'),('company_id','=',pio.id)],limit=1)
if not emp:emp=E['hr.employee'].create({'name':'Pioneer Petty Cash Custodian - Pilot','company_id':pio.id})
fund=E['somot.petty.fund'].search([('name','=','Pioneer - Petty Cash (Pilot)')],limit=1)
if not fund:fund=E['somot.petty.fund'].create({'name':'Pioneer - Petty Cash (Pilot)','company_id':pio.id,'employee_id':emp.id,'account_id':acc.id,'journal_id':j.id,'limit':3000})
spec=[('Processed Products','510010','cogs_processed'),('Ice / Beverages','510040','cogs_beverages'),('Vegetables','510030','cogs_vegetables'),('Groceries','510050','cogs_groceries'),('Condiments','510060','cogs_condiments'),('Take-out Materials','510070','cogs_packaging'),('Cleaning & Hygiene Supplies','633000','other_expense'),('Office & Printing Supplies','633000','other_expense'),('Kitchen Tools','633000','other_expense'),('Minor Repairs & Maintenance','622000','other_expense'),('Local Transport','627000','other_expense')]
units=E['res.company'].search([('id','child_of',[1,20,21]),('active','=',True)])
products=[]
for name,code,category in spec:
 p=E['product.template'].search([('name','=',name),('petty_expense_category','=',True)],limit=1)
 if not p:p=E['product.template'].create({'name':name,'type':'service','can_be_expensed':True,'petty_expense_category':True,'sale_ok':False,'purchase_ok':False,'categ_id':E.ref('product.product_category_expenses').id,'supplier_taxes_id':[Command.clear()],'taxes_id':[Command.clear()]})
 for unit in units:
  account=E['account.account'].with_company(unit).search([('company_ids','in',unit.root_id.ids),('code','=',code)],limit=1)
  assert account,(unit.name,code)
  if account.somot_pnl_category not in (False,category):raise ValueError('Account classification conflict '+code)
  account.somot_pnl_category=category
  p.with_company(unit).property_account_expense_id=account
 products.append(p.id)
# No opening transfer, expense, cash reservation or bank transaction is created here.
assert not fund.batch_ids
assert fund.book_balance==0
print('PILOT CONFIG',json.dumps({'fund':fund.id,'limit':fund.limit,'balance':fund.book_balance,'custodian_placeholder':emp.id,'expense_categories':products}))

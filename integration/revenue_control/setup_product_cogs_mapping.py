import json
from pathlib import Path
from odoo import Command
from odoo.exceptions import UserError
B=Path('/home/jimmy/projects/somot-erp/backups/product_cogs_mapping_20261109')
plan=json.loads((B/'mapping_plan.json').read_text())
E=env(context=dict(env.context,allowed_company_ids=env['res.company'].search([]).ids))
roots=E['res.company'].browse([1,20,21]);units=E['res.company'].search([('id','child_of',roots.ids),('active','=',True)])
C=E['product.category'];parent=C.search([('name','=','SO MOT COGS Groups')],limit=1)
spec=[('cogs_processed','510010','Processed Products'),('cogs_bread','510020','Bread'),('cogs_vegetables','510030','Vegetables'),('cogs_beverages','510040','Beverages'),('cogs_groceries','510050','Groceries'),('cogs_condiments','510060','Condiments'),('cogs_packaging','510070','Take-out Materials'),('cogs_other','510080','Other COGS')]
targets={};accounts={}
for key,code,name in spec:
 cat=C.search([('parent_id','=',parent.id),('somot_pnl_cost_category','=',key)],limit=1)
 assert cat,(key,'missing category')
 targets[key]=cat
 for root in roots:
  A=E['account.account'].with_company(root)
  acc=A.search([('company_ids','in',root.ids),('code','=',code)],limit=1)
  if acc:
   if acc.account_type!='expense_direct_cost' or acc.somot_pnl_category not in (False,key):raise UserError('Conflicting account '+code)
   acc.somot_pnl_category=key
  else:acc=A.create({'name':'COGS - '+name,'code':code,'account_type':'expense_direct_cost','company_ids':[Command.set(root.ids)],'somot_pnl_category':key})
  accounts[root.id,key]=acc
 for unit in units:
  cat.with_company(unit).property_account_expense_categ_id=accounts[unit.root_id.id,key]
# Raw proteins remain separate in the product catalog, reported in the approved Other COGS bucket.
raw=C.search([('parent_id','=',targets['cogs_other'].id),('name','=','Raw Meat, Poultry & Seafood')],limit=1)
if not raw:raw=C.create({'name':'Raw Meat, Poultry & Seafood','parent_id':targets['cogs_other'].id,'somot_pnl_cost_category':'cogs_other'})
for unit in units:raw.with_company(unit).property_account_expense_categ_id=accounts[unit.root_id.id,'cogs_other']
targets['cogs_other']=raw
op=C.search([('name','=','SO MOT Operating Supplies'),('parent_id','=',False)],limit=1)
if not op:op=C.create({'name':'SO MOT Operating Supplies'})
for key,name in [('cleaning','Cleaning & Hygiene Supplies'),('office','Office & Printing Supplies')]:
 cat=C.search([('parent_id','=',op.id),('name','=',name)],limit=1)
 if not cat:cat=C.create({'name':name,'parent_id':op.id})
 targets[key]=cat
 for unit in units:
  acc=E['account.account'].with_company(unit).search([('company_ids','in',unit.root_id.ids),('code','=','633000')],limit=1)
  assert acc,'Supplies expense account missing'
  acc.somot_pnl_category='other_expense'
  cat.with_company(unit).property_account_expense_categ_id=acc
# Preserve cost method, periodic valuation and stock accounting properties from each original category.
for entry in plan:
 p=E['product.template'].browse(entry['id']);target=targets[entry['target']]
 if p.categ_id!=target:
  assert p.categ_id.complete_name==entry['category'],(p.id,'category changed since audit')
  for unit in units:
   old=p.categ_id.with_company(unit);new=target.with_company(unit)
   for f in ['property_cost_method','property_valuation','property_stock_valuation_account_id','property_price_difference_account_id','account_stock_variation_id']:
    assert old[f]==new[f],(p.id,unit.name,f,'stock properties differ')
  p.categ_id=target
 for unit in units:
  expected=accounts[unit.root_id.id,entry['target']] if entry['target'].startswith('cogs_') else target.with_company(unit).property_account_expense_categ_id
  assert p.product_variant_id.with_company(unit).product_tmpl_id.get_product_accounts()['expense']==expected,(p.id,unit.name,'expense mismatch')
print('MAPPED',len(plan),'products; created/reused',len(accounts),'COGS accounts; units',len(units))

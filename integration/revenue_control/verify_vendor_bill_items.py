from odoo import Command
import json
from pathlib import Path
E=env(context=dict(env.context,allowed_company_ids=env['res.company'].search([]).ids))
units=E['res.company'].search([('id','child_of',[1,20,21]),('active','=',True)])
spec=[('BILL-RENT','Rent - Premises','620100','rental'),('BILL-ELEC','Electricity','625000','utilities'),('BILL-WATER','Water','625000','utilities'),('BILL-NET','Internet','625000','utilities'),('BILL-LPG','LPG / Cooking Gas','625000','utilities')]
products=[]
for code,name,account_code,pnl in spec:
 P=E['product.template'].search([('default_code','=',code)])
 assert len(P)<=1,(code,'Duplicate item code')
 if P:assert P.type=='service' and P.name==name,(code,'Existing item conflict')
 else:
  P=E['product.template'].create({'name':name,'default_code':code,'type':'service','purchase_ok':True,'sale_ok':False,'can_be_expensed':False,'petty_expense_category':False,'categ_id':E.ref('product.product_category_services').id,'supplier_taxes_id':[Command.clear()],'taxes_id':[Command.clear()],'description_purchase':'Vendor bill expense item. Select the benefiting branch/company and actual billing period. Review applicable purchase taxes/withholding against the supplier document; a blank tax field is not tax approval. Deposits and multi-period prepayments require separate accounting review.'})
 for unit in units:
  A=E['account.account'].with_company(unit).search([('company_ids','in',unit.root_id.ids),('code','=',account_code)],limit=1)
  assert A and A.somot_pnl_category==pnl,(unit.name,account_code,'P&L mapping missing')
  P.with_company(unit).property_account_expense_id=A
  assert P.with_company(unit).get_product_accounts()['expense']==A
 products.append(P)
print('CONFIGURED',[(p.default_code,p.name) for p in products],'units',len(units))

from odoo import Command
vendor=E['res.partner'].create({'name':'TEST PERIODIC BILL SUPPLIER','supplier_rank':1})
for unit in units:
 journal=E['account.journal'].with_company(unit).search([('company_id','=',unit.root_id.id),('type','=','purchase')],limit=1)
 bill=E['account.move'].with_company(unit).create({'move_type':'in_invoice','company_id':unit.id,'journal_id':journal.id,'partner_id':vendor.id,'invoice_date':'2026-12-28','date':'2026-12-28','ref':'PERIODIC TEST ONLY','invoice_line_ids':[Command.create({'product_id':p.product_variant_id.id,'name':p.name,'quantity':1,'price_unit':1000 if p.default_code=='BILL-RENT' else 100,'tax_ids':[Command.clear()]}) for p in products]})
 for line in bill.invoice_line_ids:
  assert line.account_id.somot_pnl_category==('rental' if line.product_id.default_code=='BILL-RENT' else 'utilities')
 bill.action_post()
report=E['somot.pnl.report'].create({'company_ids':[Command.set([1,20,21])],'date_from':'2026-12-28','date_to':'2026-12-28'})
report.action_generate()
assert sum(report.line_ids.filtered(lambda l:l.category=='rental').mapped('amount'))==-8000
assert sum(report.line_ids.filtered(lambda l:l.category=='utilities').mapped('amount'))==-3200
assert all(not p.can_be_expensed and not p.petty_expense_category for p in products)
print('PASS native bill auto accounts, posted Rental/Utilities P&L across 8 units, no petty-cash category overlap')
env.cr.rollback()

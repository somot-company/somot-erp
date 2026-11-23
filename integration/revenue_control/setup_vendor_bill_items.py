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

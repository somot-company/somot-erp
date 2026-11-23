
vendor=E['res.partner'].create({'name':'COGS MAPPING TEST ONLY','supplier_rank':1})
report=E['somot.pnl.report'].create({'company_ids':[Command.set(roots.ids)],'date_from':'2026-12-19','date_to':'2026-12-19'})
count=0
for unit in units:
 journal=E['account.journal'].with_company(unit).search([('company_id','=',unit.root_id.id),('type','=','purchase')],limit=1)
 assert journal
 lines=[]
 for pid,amount in [(543,30),(724,20),(573,10),(679,5)]:
  p=E['product.template'].browse(pid).product_variant_id
  lines.append(Command.create({'product_id':p.id,'name':p.name,'quantity':1,'price_unit':amount,'tax_ids':[Command.clear()]}))
 bill=E['account.move'].with_company(unit).create({'move_type':'in_invoice','company_id':unit.id,'partner_id':vendor.id,'journal_id':journal.id,'invoice_date':'2026-12-19','date':'2026-12-19','invoice_line_ids':lines})
 expected={543:'cogs_packaging',724:'cogs_other',573:'cogs_condiments',679:'other_expense'}
 for line in bill.invoice_line_ids:
  assert line.account_id.somot_pnl_category==expected[line.product_id.product_tmpl_id.id],(unit.name,line.product_id.name,line.account_id.code)
  assert report._category(line)==expected[line.product_id.product_tmpl_id.id]
 bill.action_post();count+=1
report.action_generate()
assert len(report.line_ids.filtered(lambda l:l.origin=='ledger'))==32,len(report.line_ids)
print('PASS native vendor bills automatically select mapped accounts; posted bills classify in consolidated P&L across',count,'units')
env.cr.rollback()

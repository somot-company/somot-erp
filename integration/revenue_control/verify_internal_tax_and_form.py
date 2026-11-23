from odoo import Command
C=env['res.company'];ho=C.browse(1);cwh=C.search([('name','=','So Mot — Central Warehouse')]);rest=C.search([('name','=','So Mot — Restaurants')]);ust=C.search([('name','=','UST')])
e=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=(ho|cwh|rest|ust).ids))
route=e['somot.treasury.route'].search([('source_company_id','=',rest.id)])
sale=e['account.tax'].search([('company_id','=',cwh.id),('type_tax_use','=','sale'),('amount','=',12)],limit=1)
purchase=e['account.tax'].search([('company_id','=',rest.id),('type_tax_use','=','purchase'),('amount','=',12)],limit=1)
assert sale and purchase
product=e['product.product'].with_company(cwh).create({'name':'12 PERCENT DEFAULT INTERNAL MAPPING TEST','type':'service','taxes_id':[Command.set(sale.ids)],'supplier_taxes_id':[Command.set(purchase.ids)]})
journal=e['account.journal'].search([('company_id','=',cwh.id),('type','=','sale')],limit=1)
i=e['account.move'].with_company(cwh).create({'move_type':'out_invoice','company_id':cwh.id,'partner_id':ust.partner_id.id,'journal_id':journal.id,'invoice_date':'2026-11-07','invoice_line_ids':[Command.create({'product_id':product.id,'quantity':1,'price_unit':1600})]})
assert i.amount_total==1600 and i.amount_tax==0,(i.amount_total,i.amount_tax)
i.action_post()
b=e['account.move'].search([('auto_invoice_id','=',i.id)],limit=1)
assert b.state=='draft' and b.amount_total==1600 and b.amount_tax==0,(b.amount_total,b.amount_tax)
assert b.fiscal_position_id==route.internal_fiscal_position_id
assert cwh.partner_id.with_company(ust).property_account_position_id==route.internal_fiscal_position_id
form=e['somot.treasury.offset'].new({'invoice_id':i.id,'treasury_company_id':ust.id})
form._onchange_invoice()
assert form.bill_id==b and form.treasury_company_id==ho and form.amount==1600
assert 'draft' in form.funds_note.lower()
assert e['somot.treasury.offset']._fields['buyer_company_id'].string=='Buying Unit'
assert e['somot.treasury.offset']._fields['seller_company_id'].string=='Selling Unit'
print('PASS 12% product defaults → correct configured internal fiscal position; invoice/bill both 1600, no internal VAT added.')
print('PASS form fills linked draft bill and HO automatically, correct unit labels and explicit draft-bill guidance.')
env.cr.rollback()

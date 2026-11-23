import base64,uuid
from odoo import Command
from odoo.exceptions import UserError,AccessError,ValidationError
C=env['res.company'];ho=C.browse(1);rest=C.search([('name','=','So Mot — Restaurants')]);cwh=C.search([('name','=','So Mot — Central Warehouse')]);ust=C.search([('name','=','UST')]);pio=C.search([('name','=','Pioneer Center')])
e=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=(ho|rest|cwh|ust|pio).ids))
bank=e['account.journal'].search([('company_id','=',ho.id),('name','=','BPI')],limit=1)
product=e['product.product'].create({'name':'INTERNAL OFFSET TEST SERVICE','type':'service','taxes_id':[Command.clear()],'supplier_taxes_id':[Command.clear()]})
br=e['somot.treasury.route']._for_payment(ho,rest);sr=e['somot.treasury.route']._for_payment(ho,cwh)
def rejects(fn,label):
 try:
  with env.cr.savepoint():fn()
 except (UserError,AccessError,ValidationError):print('PASS rejects:',label);return
 raise AssertionError('Expected rejection: '+label)
def pair(amount,buyer=ust):
 j=e['account.journal'].search([('company_id','=',cwh.id),('type','=','sale')],limit=1)
 invoice=e['account.move'].with_company(cwh).create({'move_type':'out_invoice','company_id':cwh.id,'journal_id':j.id,'partner_id':buyer.partner_id.id,'invoice_date':'2026-11-07','date':'2026-11-07','invoice_line_ids':[Command.create({'product_id':product.id,'name':product.name,'quantity':1,'price_unit':amount,'tax_ids':[Command.clear()]})]})
 invoice.action_post()
 bill=e['account.move'].search([('auto_invoice_id','=',invoice.id)],limit=1)
 assert bill.state=='draft' and bill.company_id==buyer
 bill.action_post();return invoice,bill
def offset(invoice,bill,amount):return e['somot.treasury.offset'].create({'invoice_id':invoice.id,'bill_id':bill.id,'treasury_company_id':ho.id,'date':'2026-11-07','amount':amount,'note':'Verification of real internal settlement'})
def supplier_payment(unit,amount):
 vendor=e['res.partner'].create({'name':'OFFSET TEST EXTERNAL VENDOR','supplier_rank':1})
 journal=e['account.journal'].search([('company_id','=',unit.root_id.id),('type','=','purchase')],limit=1)
 expense=e['account.account'].with_company(unit).search([('company_ids','in',unit.root_id.ids),('account_type','=','expense')],limit=1)
 bill=e['account.move'].with_company(unit).create({'move_type':'in_invoice','company_id':unit.id,'partner_id':vendor.id,'journal_id':journal.id,'invoice_date':'2026-11-07','date':'2026-11-07','invoice_line_ids':[Command.create({'name':'TEST EXPENSE','account_id':expense.id,'quantity':1,'price_unit':amount,'tax_ids':[Command.clear()]})]});bill.action_post()
 payment=e['account.bank.statement.line'].with_company(ho).create({'journal_id':bank.id,'date':'2026-11-07','amount':-amount,'payment_ref':'OFFSET TEST SUPPLIER PAYMENT'})
 e['somot.treasury.pay.wizard'].create({'bank_line_id':payment.id,'bill_id':bill.id,'amount':amount}).action_allocate();payment.reconcile_bank_line();return payment
# Seed funds through the actual deployed HO revenue collection workflow.
batch=e['somot.revenue.import'].create({'name':'Offset test funding','kind':'summary','company_id':rest.id,'filename':'test','file_data':base64.b64encode(b'test'),'file_hash':uuid.uuid4().hex,'is_sample':False})
day=e['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':ust.id,'analytic_id':e['account.analytic.account'].search([('code','=','UST')],limit=1).id,'date':'2026-11-07'})
source=e['somot.revenue.expectation'].create({'day_id':day.id,'channel':'cash','expected_amount':1000});source.action_review();source.action_confirm_amount()
fund=e['account.bank.statement.line'].with_company(ho).create({'journal_id':bank.id,'date':'2026-11-07','amount':1000,'payment_ref':'OFFSET TEST FUNDING'})
e['somot.revenue.bank.allocate'].create({'bank_line_id':fund.id,'source_type':'summary','expectation_id':source.id,'amount':1000}).action_allocate();fund.reconcile_bank_line()
invoice,bill=pair(300);doc=offset(invoice,bill,100)
assert doc.available_funds==1000
count=e['account.bank.statement.line'].search_count([])
move_count=e['account.move'].search_count([])
doc.action_post();invoice.invalidate_recordset();bill.invalidate_recordset()
assert invoice.amount_residual==bill.amount_residual==200
assert doc.state=='posted' and len(doc.ho_move_id|doc.buyer_move_id|doc.seller_move_id)==3
assert e['account.bank.statement.line'].search_count([])==count and e['account.move'].search_count([])==move_count+3
assert not (doc.ho_move_id|doc.buyer_move_id|doc.seller_move_id).line_ids.filtered(lambda l:l.account_id.account_type.startswith(('income','expense')))
assert doc._net_funds(br,ust)==(900,900) and doc._net_funds(sr,cwh)==(100,100)
doc.action_post();assert e['account.move'].search_count([])==move_count+3
rejects(lambda:doc.write({'amount':101}),'changing posted settlement amount')
rejects(lambda:fund.unreconcile_bank_line(),'resetting bank funds already used in an internal settlement')
print('PASS three-ledger settlement: invoice/bill partially paid, HO funds transferred UST→CWH, no bank movement or duplicate income/expense, idempotent.')
doc.write({'reversal_reason':'Test reversal','reversal_date':'2026-11-07'});doc.action_reverse_settlement()
invoice.invalidate_recordset();bill.invalidate_recordset();assert invoice.amount_residual==bill.amount_residual==300
assert doc.state=='reversed' and len(doc.reversal_move_ids)==3
assert doc._net_funds(br,ust)==(1000,1000) and doc._net_funds(sr,cwh)==(0,0)
print('PASS reversal reopens both documents and restores HO funds on all three ledgers.')
full=offset(invoice,bill,300);full.action_post();invoice.invalidate_recordset();bill.invalidate_recordset()
assert invoice.payment_state==bill.payment_state=='paid' and invoice.amount_residual==bill.amount_residual==0
assert full._net_funds(br,ust)==(700,700)
print('PASS full settlement marks both intercompany documents paid.')
# Funds already spent by the seller cannot be silently taken back.
pay=supplier_payment(cwh,250)
full.write({'reversal_reason':'Test spent funds','reversal_date':'2026-11-07'})
rejects(lambda:full.action_reverse_settlement(),'seller already spent transferred funds')
pay.unreconcile_bank_line();full.action_reverse_settlement()
assert full._net_funds(br,ust)==(1000,1000)
# HO supplier advances reduce spendable buyer funds.
pay_buyer=supplier_payment(ust,900)
i2,b2=pair(200);insufficient=offset(i2,b2,101)
assert insufficient.available_funds==100
rejects(lambda:insufficient.action_post(),'exceeds net funds after HO paid supplier on behalf')
wrong=offset(invoice,b2,10);rejects(lambda:wrong.action_post(),'unrelated invoice/bill pair')
i3,b3=pair(10,pio);rejects(lambda:offset(i3,b3,10).action_post(),'unfunded buying branch')
# A posting failure on the third ledger must leave no half-settlement.
atomic=offset(i2,b2,10);before=e['account.move'].search_count([])
def fail_last_journal():
 sr.source_journal_id.active=False
 atomic.action_post()
rejects(fail_last_journal,'seller journal unavailable after HO and buyer entries were prepared')
atomic.invalidate_recordset();assert atomic.state=='draft' and not atomic.ho_move_id
assert e['account.move'].search_count([])==before
print('PASS transaction rollback leaves no half-settlement when the third ledger cannot post.')
missing=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=(ho|rest).ids))
rejects(lambda:missing['somot.treasury.offset'].browse(insufficient.id).action_post(),'seller company not selected')
print('PASS exact OCA linkage, available-funds cap, supplier advances, branch isolation and all-company access checks.')
one=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=cwh.ids))
assert one['account.move'].browse(i2.id).somot_internal_settlement_available
print('PASS ordinary CWH invoice view remains readable when only CWH is selected.')
env.cr.rollback()
print('All verification invoices, bills, settlements and bank receipts rolled back.')

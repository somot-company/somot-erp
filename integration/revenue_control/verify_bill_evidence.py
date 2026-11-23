import base64,uuid
from odoo import Command
from odoo.exceptions import UserError,AccessError,ValidationError
C=env['res.company'];ho=C.browse(1);rest=C.search([('name','=','So Mot — Restaurants')]);cwh=C.search([('name','=','So Mot — Central Warehouse')]);ust=C.search([('name','=','UST')])
e=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=(ho|rest|cwh|ust).ids))
bank=e['account.journal'].search([('company_id','=',ho.id),('name','=','BPI')],limit=1)
product=e['product.product'].create({'name':'HO PAYMENT TEST SERVICE','type':'service','taxes_id':[Command.clear()],'supplier_taxes_id':[Command.clear()]})
vendor=e['res.partner'].create({'name':'HO PAYMENT TEST VENDOR','supplier_rank':1})
def bill(company,amount,partner=None):
 j=e['account.journal'].search([('company_id','=',company.root_id.id),('type','=','purchase')],limit=1)
 expense=e['account.account'].with_company(company).search([('company_ids','in',company.root_id.ids),('account_type','=','expense')],limit=1)
 b=e['account.move'].with_company(company).create({'move_type':'in_invoice','company_id':company.id,'partner_id':(partner or vendor).id,'journal_id':j.id,'invoice_date':'2026-11-07','date':'2026-11-07','invoice_line_ids':[Command.create({'name':'TEST ONLY','product_id':product.id,'account_id':expense.id,'quantity':1,'price_unit':amount,'tax_ids':[Command.clear()]})]})
 e['ir.attachment'].create({'name':'test-support.txt','res_model':'account.move','res_id':b.id,'datas':base64.b64encode(b'Test bill supporting document')})
 b.action_post();return b
def payment(amount):return e['account.bank.statement.line'].with_company(ho).create({'journal_id':bank.id,'date':'2026-11-07','amount':-amount,'payment_ref':'HO SUPPLIER PAYMENT TEST ONLY'})
def link(b,p,amount):return e['somot.treasury.pay.wizard'].create({'bank_line_id':p.id,'bill_id':b.id,'amount':amount}).action_allocate()
def rejects(fn,label):
 try:
  with env.cr.savepoint():fn()
 except (UserError,AccessError,ValidationError):print('PASS rejects:',label);return
 raise AssertionError('Expected rejection: '+label)
b=bill(cwh,150);p=payment(80);link(b,p,80)
assert b.amount_residual==150 and p.somot_ho_payment_ready
p.reconcile_bank_line();b.invalidate_recordset();p.invalidate_recordset()
assert p.is_reconciled and b.amount_residual==70
allocation=p.somot_ho_payment_ids;assert allocation.state=='posted'
move=allocation.source_move_ids;assert len(move)==1 and move.state=='posted' and move.company_id==cwh
route=e['somot.treasury.route']._for_payment(ho,cwh)
assert p.move_id.line_ids.filtered(lambda l:l.account_id==route.advanced_funds_account_id).balance==80
assert p.move_id.line_ids.filtered(lambda l:l.account_id==route.advanced_funds_account_id).partner_id==cwh.partner_id
assert move.line_ids.filtered(lambda l:l.account_id==route.due_to_ho_account_id).balance==-80
assert not move.line_ids.filtered(lambda l:l.account_id.account_type.startswith('expense'))
p.reconcile_bank_line();assert len(allocation.source_move_ids)==1
rejects(lambda:allocation.write({'amount':81}),'editing posted allocation')
print('PASS partial CWH supplier payment: bank -80; HO due from CWH +80; CWH vendor payable -80 and due to HO +80; no duplicate expense.')
p2=payment(70);link(b,p2,70);p2.reconcile_bank_line();b.invalidate_recordset();assert b.amount_residual==0 and b.payment_state=='paid'
print('PASS bill paid in full over two actual HO bank payments.')
p.unreconcile_bank_line();b.invalidate_recordset();p.invalidate_recordset()
assert b.amount_residual==80 and not p.is_reconciled and allocation.state=='draft'
assert all(allocation.source_move_ids.mapped('somot_ho_payment_reversed'))
p.reconcile_bank_line();b.invalidate_recordset();assert b.amount_residual==0 and len(allocation.source_move_ids)==2
assert len(allocation.source_move_ids.filtered(lambda m:not m.somot_ho_payment_reversed))==1
print('PASS reset restores vendor bill balance; re-reconcile creates one active paired entry.')
b1=bill(ust,120);b2=bill(cwh,80);p3=payment(200);link(b1,p3,120)
rejects(lambda:p3.reconcile_bank_line(),'incomplete bank allocation')
link(b2,p3,80);p3.reconcile_bank_line();b1.invalidate_recordset();b2.invalidate_recordset()
assert b1.amount_residual==b2.amount_residual==0 and len(p3.somot_ho_payment_move_ids)==2
assert set(p3.somot_ho_payment_move_ids.company_id.ids)==set((ust|cwh).ids)
print('PASS one outgoing bank transaction pays vendor bills from two operating units.')
b3=bill(ust,50);p4=payment(50);link(b3,p4,50)
rejects(lambda:link(b3,payment(1),1),'pending bill balance already reserved')
rejects(lambda:link(bill(cwh,50),payment(20),21),'bank payment over-allocation')
p4.somot_ho_payment_ids.action_remove();assert not p4.somot_ho_payment_ids
link(b3,p4,50);assert len(p4.somot_ho_payment_ids)==1
print('PASS pending reservations, archive/remove and re-link without duplicate allocation.')
internal=bill(ust,10,cwh.partner_id)
rejects(lambda:link(internal,payment(10),10),'internal CWH bill requires offset workflow')
rejects(lambda:link(bill(ho,10),payment(10),10),'HO own bill uses native reconciliation')
noho=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=cwh.ids))
rejects(lambda:noho['somot.treasury.route']._for_payment(ho,cwh),'missing selected HO company')
bank.reconcile_mode='keep';bank.suspense_account_id.reconcile=True
p4.reconcile_bank_line();b3.invalidate_recordset();assert b3.amount_residual==0
p4.unreconcile_bank_line();b3.invalidate_recordset();assert b3.amount_residual==50
print('PASS OCA keep-entry mode and supplier balance restored on reset.')

def draft_document(partner=None):
 journal=e['account.journal'].search([('company_id','=',rest.id),('type','=','purchase')],limit=1)
 account=e['account.account'].with_company(ust).search([('company_ids','in',rest.ids),('account_type','=','expense')],limit=1)
 return e['account.move'].with_company(ust).create({'move_type':'in_invoice','company_id':ust.id,'journal_id':journal.id,'partner_id':(partner or vendor).id,'invoice_date':'2026-11-07','date':'2026-11-07','invoice_line_ids':[Command.create({'name':'Evidence test','product_id':product.id,'account_id':account.id,'quantity':1,'price_unit':75,'tax_ids':[Command.clear()]})]})
draft=draft_document();assert draft.state=='draft'
rejects(lambda:draft.action_post(),'posting without evidence')
proof=e['ir.attachment'].create({'name':'bill.txt','res_model':'account.move','res_id':draft.id,'datas':base64.b64encode(b'Bill evidence')})
draft.action_post();assert draft.state=='posted'
rejects(lambda:proof.unlink(),'delete last posted evidence')
assert proof.exists()
exception=draft_document();exception.somot_evidence_exception=True
rejects(lambda:exception.action_post(),'exception without reason')
exception.somot_evidence_reason='Supplier replacement document requested; reviewed temporary exception.'
exception.action_post();assert exception.somot_evidence_approved_by==e.user and exception.somot_evidence_approved_at
U=e['res.users'];gf='group_ids' if 'group_ids' in U._fields else 'groups_id'
user=U.create({'name':'Evidence Test Accountant','login':'evidence_'+uuid.uuid4().hex,'company_id':rest.id,'company_ids':[Command.set((ho|rest|cwh|ust).ids)],gf:[Command.set(e.ref('account.group_account_user').ids)]})
rejects(lambda:draft_document().with_user(user).write({'somot_evidence_exception':True,'somot_evidence_reason':'Unauthorized'}),'exception privilege bypass')
# Legitimate posted source invoice can support its paired internal bill.
sale_journal=e['account.journal'].search([('company_id','=',cwh.id),('type','=','sale')],limit=1)
income=e['account.account'].with_company(cwh).search([('company_ids','in',cwh.ids),('account_type','=','income')],limit=1)
source=e['account.move'].with_company(cwh).create({'move_type':'out_invoice','company_id':cwh.id,'journal_id':sale_journal.id,'partner_id':ust.partner_id.id,'invoice_date':'2026-11-07','date':'2026-11-07','invoice_line_ids':[Command.create({'name':'Internal source document','product_id':product.id,'account_id':income.id,'quantity':1,'price_unit':75,'tax_ids':[Command.clear()]})]})
source.action_post()
internal_doc=draft_document(cwh.partner_id);internal_doc.auto_invoice_id=source
assert internal_doc._somot_has_bill_evidence()
internal_doc.action_post();assert internal_doc.state=='posted'
print('PASS draft without file, posting gate, attached bill posting, last-file protection, authorized exception audit and linked internal invoice evidence')

env.cr.rollback()
print('All test vendor bills, payments and ledger entries rolled back.')

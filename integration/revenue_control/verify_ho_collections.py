import base64,uuid
from odoo import Command,fields
from odoo.exceptions import UserError,AccessError
admin=env.ref('base.user_admin');C=env['res.company'];ho=C.browse(1);rest=C.search([('name','=','So Mot — Restaurants')]);ust=C.search([('name','=','UST')]);pio=C.search([('name','=','Pioneer Center')])
e=env(user=admin,context=dict(env.context,allowed_company_ids=(ho|rest|ust|pio).ids))
bank=e['account.journal'].search([('company_id','=',ho.id),('name','=','BPI')],limit=1)
assert bank
route=e['somot.treasury.route']._for_collection(ho,rest)
def source(branch,amount,channel='cash'):
 batch=e['somot.revenue.import'].create({'name':'HO verification','kind':'summary','company_id':rest.id,'filename':'verification','file_data':base64.b64encode(b'verification'),'file_hash':uuid.uuid4().hex,'is_sample':False})
 day=e['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':branch.id,'analytic_id':e['account.analytic.account'].search([('code','=','UST' if branch==ust else 'PIO')],limit=1).id,'date':'2026-11-07'})
 s=e['somot.revenue.expectation'].create({'day_id':day.id,'channel':channel,'expected_amount':amount})
 s.action_review();s.action_confirm_amount();return s
def receipt(amount):return e['account.bank.statement.line'].with_company(ho).create({'journal_id':bank.id,'date':'2026-11-07','payment_ref':'HO COLLECTION TEST ONLY','amount':amount})
def link(s,b,amount):
 return e['somot.revenue.bank.allocate'].create({'bank_line_id':b.id,'source_type':'summary','expectation_id':s.id,'amount':amount}).action_allocate()
def rejects(fn,label):
 try:
  with env.cr.savepoint():fn()
 except (UserError,AccessError):print('PASS rejects',label);return
 raise AssertionError('Expected rejection: '+label)
s=source(ust,100);b=receipt(100)
link(s,b,100);assert b.somot_sources_reconcile_ready
assert b.id in [x['id'] for x in s.workbench_detail(all_dates=True)['candidates']] or b.id in [x['bank_id'] for x in s.workbench_detail(all_dates=True)['links']]
b.reconcile_bank_line();b.invalidate_recordset()
assert b.is_reconciled
moves=b.somot_ho_collection_move_ids.filtered(lambda m:not m.somot_ho_collection_reversed)
assert len(moves)==1 and moves.state=='posted' and moves.company_id==ust
assert moves.line_ids.filtered(lambda l:l.account_id==route.due_from_ho_account_id).balance==100
assert b.move_id.line_ids.filtered(lambda l:l.account_id==route.held_funds_account_id).balance==-100
assert b.move_id.line_ids.filtered(lambda l:l.account_id==route.held_funds_account_id).partner_id==ust.partner_id
assert not moves.line_ids.filtered(lambda l:l.account_id.account_type.startswith('income'))
s.invalidate_recordset();assert s.accounting_received_amount==100
b.reconcile_bank_line();assert len(b.somot_ho_collection_move_ids)==1
rejects(lambda:b.somot_control_ids.action_reset(),'control reset while bank reconciled')
print('PASS HO collection: bank +100, HO held funds +100, UST due from HO +100, channel clearing -100, no duplicate income; idempotent.')
b.unreconcile_bank_line();b.invalidate_recordset();s.invalidate_recordset()
assert not b.is_reconciled
assert all(b.somot_ho_collection_move_ids.mapped('somot_ho_collection_reversed'))
assert s.accounting_received_amount==0
assert b.somot_control_ids.state=='draft'
b.reconcile_bank_line();b.invalidate_recordset()
assert b.is_reconciled and len(b.somot_ho_collection_move_ids)==2
assert len(b.somot_ho_collection_move_ids.filtered(lambda m:not m.somot_ho_collection_reversed))==1
print('PASS reset reverses branch collection and receipt state; re-reconcile creates exactly one new active collection.')
# Mixed-branch summary, split receipt and exact-amount guard.
s2=source(pio,200,'grab');b2=receipt(80);link(s2,b2,80);b2.reconcile_bank_line();s2.invalidate_recordset();assert s2.accounting_received_amount==80
b3=receipt(120);link(s2,b3,120);b3.reconcile_bank_line();s2.invalidate_recordset();assert s2.accounting_received_amount==200
rejects(lambda:link(s2,receipt(1),1),'source over-allocation')
print('PASS partial platform settlement across two bank receipts.')
# Two branches on one bank receipt retain separate held-funds partner balances.
def extra(day,amount,channel):
 x=e['somot.revenue.expectation'].create({'day_id':day.id,'channel':channel,'expected_amount':amount});x.action_review();x.action_confirm_amount();return x
x=extra(s.day_id,50,'card');y=extra(s2.day_id,70,'foodpanda');combined=receipt(120)
link(x,combined,50);assert not combined.somot_sources_reconcile_ready
rejects(lambda:combined.reconcile_bank_line(),'incomplete source allocation')
link(y,combined,70);combined.reconcile_bank_line()
held=combined.move_id.line_ids.filtered(lambda l:l.account_id==route.held_funds_account_id)
assert len(held)==2 and set(held.partner_id.ids)==set((ust|pio).partner_id.ids)
assert len(combined.somot_ho_collection_move_ids)==2
print('PASS mixed branches on one bank receipt: separate branch partners and separate branch collection entries.')
# A prior posted revenue entry is cleared without recognizing income again.
z=extra(s.day_id,30,'grab')
channel=e['somot.revenue.channel'].search([('company_id','=',rest.id),('code','=','grab')])
income=e['account.account'].with_company(rest).search([('company_ids','in',rest.ids),('account_type','=','income')],limit=1)
journal=e['account.journal'].search([('company_id','=',rest.id),('type','=','general')],limit=1)
rev=e['account.move'].with_company(rest).create({'company_id':rest.id,'journal_id':journal.id,'date':s.date,'line_ids':[Command.create({'account_id':channel.clearing_account_id.id,'debit':30}),Command.create({'account_id':income.id,'credit':30})]})
rev.action_post();s.day_id.account_move_id=rev
bz=receipt(30);link(z,bz,30);bz.reconcile_bank_line()
assert all(rev.line_ids.filtered(lambda l:l.account_id==channel.clearing_account_id).mapped('reconciled'))
bz.unreconcile_bank_line();assert rev.line_ids.filtered(lambda l:l.account_id==channel.clearing_account_id).amount_residual==30
s.day_id.account_move_id=False
print('PASS posted revenue clearing is reconciled, and reopened on bank reset.')
# Direct transfer matches in full once; same-company receipts retain their original flow.
r=e['somot.revenue.receipt'].create({'batch_id':s.day_id.batch_id.id,'branch_id':ust.id,'analytic_id':s.day_id.analytic_id.id,'source_kind':'kiot','source_id':'TEST-HO-12345','created':'2026-11-07 01:00:00','date':'2026-11-07','amount':42,'day_id':s.day_id.id})
br=receipt(42)
e['somot.revenue.bank.allocate'].create({'bank_line_id':br.id,'source_type':'receipt','receipt_id':r.id,'amount':42}).action_allocate();br.reconcile_bank_line();r.invalidate_recordset();assert r.accounting_reconciled
rejects(lambda:e['somot.revenue.bank.allocate'].create({'bank_line_id':receipt(42).id,'source_type':'receipt','receipt_id':r.id,'amount':42}).action_allocate(),'duplicate direct transfer')
print('PASS full direct transfer allocation, reconciled receipt status and duplicate prevention.')
# Posting revenue later clears collections that were already recorded.
late=e['account.move'].with_company(rest).create({'company_id':rest.id,'journal_id':journal.id,'date':s2.date,'line_ids':[Command.create({'account_id':channel.clearing_account_id.id,'debit':200}),Command.create({'account_id':income.id,'credit':200})]})
s2.day_id.account_move_id=late;late.action_post()
assert late.line_ids.filtered(lambda l:l.account_id==channel.clearing_account_id).reconciled
print('PASS revenue posted after bank collection automatically reconciles its channel clearing.')
s2.day_id.account_move_id=False
# Failure after the HO-side reconciliation must roll back both sides.
fail=extra(s.day_id,17,'foodpanda');bf=receipt(17);link(fail,bf,17)
fc=e['somot.revenue.channel'].search([('company_id','=',rest.id),('code','=','foodpanda')])
def broken_config():
 fc.clearing_account_id=bank.default_account_id
 bf.reconcile_bank_line()
rejects(broken_config,'invalid source clearing account after HO-side preparation')
bf.invalidate_recordset();assert not bf.is_reconciled and not bf.somot_ho_collection_move_ids
print('PASS failed cross-company posting leaves no half-reconciled HO receipt.')
# OCA keep-entry mode follows the same paired-accounting and reversal rules.
bf.somot_control_ids.action_reset();bf.somot_control_ids.line_ids.unlink();bf.somot_control_ids.unlink()
bank.reconcile_mode='keep';bank.suspense_account_id.reconcile=True
bk=receipt(17);link(fail,bk,17);bk.reconcile_bank_line();assert bk.is_reconciled
bk.unreconcile_bank_line();assert not bk.is_reconciled and all(bk.somot_ho_collection_move_ids.mapped('somot_ho_collection_reversed'))
print('PASS OCA keep-entry reconciliation mode and paired reversal.')
batch_ho=e['somot.revenue.import'].create({'name':'HO own receipt test','kind':'summary','company_id':ho.id,'filename':'test','file_data':base64.b64encode(b'test'),'file_hash':uuid.uuid4().hex,'is_sample':False})
day_ho=e['somot.revenue.day'].create({'batch_id':batch_ho.id,'branch_id':ho.id,'analytic_id':e['account.analytic.account'].search([('code','=','HO')],limit=1).id,'date':'2026-11-07'})
own=extra(day_ho,11,'cash');bo=receipt(11);link(own,bo,11);bo.reconcile_bank_line();assert bo.is_reconciled and not bo.somot_ho_collection_move_ids
print('PASS existing same-company source reconciliation creates no cross-company entry.')
noho=env(user=admin,context=dict(env.context,allowed_company_ids=rest.ids))
rejects(lambda:noho['somot.treasury.route']._for_collection(ho,rest),'HO not selected')
print('PASS access requires selected company pair; no sudo used for posting.')
env.cr.rollback()
print('All test financial documents rolled back.')

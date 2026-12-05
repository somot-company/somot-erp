from odoo.exceptions import AccessError, UserError
env=env(user=env.ref('base.user_admin').id)
env=env(context=dict(env.context,allowed_company_ids=env.user.company_ids.ids))
Move=env['account.move']
journal=env['account.journal'].search([('type','=','general'),('restrict_mode_hash_table','=',False)],limit=1)
assert journal
accounts=env['account.account'].search([('company_ids','in',journal.company_id.ids),('account_type','in',['expense','income'])],limit=2)
assert len(accounts)==2
moves=Move.with_company(journal.company_id).create([{'journal_id':journal.id,'move_type':'entry','date':'2026-12-03','line_ids':[(0,0,{'account_id':accounts[0].id,'debit':1,'credit':0}),(0,0,{'account_id':accounts[1].id,'debit':0,'credit':1})]} for _ in range(2)])
moves.action_post()
assert all(x.state=='posted' for x in moves)
action=moves.action_somot_bulk_reset_draft()
assert all(x.state=='draft' for x in moves)
assert action['tag']=='reload'
moves.action_somot_bulk_reset_draft()
assert env.ref('somot_bank_import.action_bulk_reset_journal_draft').binding_view_types=='list'
try:
 moves.with_user(env.ref('base.public_user')).action_somot_bulk_reset_draft()
except AccessError:pass
else:raise AssertionError('Public user accepted')
try:
 Move.new({'move_type':'in_invoice'}).action_somot_bulk_reset_draft()
except UserError:pass
else:raise AssertionError('Invoice accepted')
print('BULK_DRAFT_OK two posted entries, draft no-op, access and invoice guards')
env.cr.rollback()

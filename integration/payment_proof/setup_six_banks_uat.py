"""User-authorized UAT journal split; never relocates transactions or creates openings.

Uses receiving-account master data already entered by accounting. No personal
account numbers are embedded in this source. Run with Odoo shell on UAT only.
"""
assert env.cr.dbname=='somot_uat_20261120'
Bank=env['somot.payment.proof.bank'];Journal=env['account.journal']
company=env['res.company'].browse(1)
destinations=Bank.search([('company_id','=',21),('active','=',True),('account_number','!=',False)])
assert len(destinations)==6
originals=Journal.search([('company_id','=',1),('type','=','bank')])
move_count=env['account.move'].search_count([])
line_count=env['account.bank.statement.line'].search_count([])
old_line_journals={l.id:l.journal_id.id for l in env['account.bank.statement.line'].search([('journal_id','in',originals.ids)])}
old_balances={j.id:j.current_statement_balance for j in originals}
primary=Journal.browse(17);assert primary.code=='GCASH'
for destination in destinations:
 journal=destination.journal_id
 number=destination.account_number
 account=env['res.partner.bank'].search([('acc_number','=',number),('partner_id','=',company.partner_id.id)],limit=1)
 if not account:
  account=env['res.partner.bank'].create({'acc_number':number,'acc_holder_name':destination.account_holder,'partner_id':company.partner_id.id,'company_id':company.id})
 if journal==primary and journal.bank_account_id!=account:
  existing=Journal.search([('company_id','=',company.id),('type','=','bank'),('bank_account_id','=',account.id)],limit=1)
  if existing:journal=existing
  else:
   code=100008
   while env['account.account'].search_count([('code','=',str(code)),('company_ids','in',company.ids)]):code+=1
   liquidity=env['account.account'].create({'name':destination.name,'code':str(code),'account_type':'asset_cash','company_ids':[(6,0,company.ids)],'reconcile':True})
   shortcode='G'+number[-4:]
   assert not Journal.search_count([('company_id','=',company.id),('code','=',shortcode)])
   journal=Journal.create({'name':destination.name,'code':shortcode,'type':'bank','company_id':company.id,
    'currency_id':company.currency_id.id,'default_account_id':liquidity.id,'bank_account_id':account.id,
    'suspense_account_id':primary.suspense_account_id.id,'default_sheet_mapping_id':primary.default_sheet_mapping_id.id})
  destination.write({'journal_id':journal.id})
 journal.write({'name':destination.name})
 assert journal.bank_account_id==account
primary.somot_legacy_account_review=bool(env['account.bank.statement.line'].search_count([('journal_id','=',primary.id)]))
assert len(destinations.journal_id)==6
assert len(destinations.journal_id.default_account_id)==6
assert env['account.move'].search_count([])==move_count
assert env['account.bank.statement.line'].search_count([])==line_count
for ident,journal in old_line_journals.items():assert env['account.bank.statement.line'].browse(ident).journal_id.id==journal
for ident,balance in old_balances.items():assert Journal.browse(ident).current_statement_balance==balance
print('SIX_JOURNALS',[(b.id,b.journal_id.id,b.journal_id.code,b.account_number[-4:]) for b in destinations])
print('PASS old transaction journals and statement balances unchanged; no moves or statement lines created')
env.cr.commit()

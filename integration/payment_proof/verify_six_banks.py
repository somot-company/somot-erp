"""UAT-only proof-to-transfer ranking checks; rollback all test records."""
from datetime import timedelta
from io import BytesIO
from PIL import Image
from odoo import fields
assert env.cr.dbname=='somot_uat_20261120'
class Rollback(Exception):pass
try:
 with env.cr.savepoint():
  branch=env['res.company'].search([('name','=','Unimart')],limit=1)
  other=env['res.company'].search([('name','=','Pioneer Center')],limit=1)
  channel=env['discuss.channel'].search([('somot_proof_branch_id','=',branch.id)],limit=1)
  buf=BytesIO();Image.new('RGB',(8,8),(11,22,33)).save(buf,format='PNG')
  att=env['ir.attachment'].create({'name':'step4.png','raw':buf.getvalue(),'res_model':'discuss.channel','res_id':channel.id})
  channel.message_post(body='Step4 rollback fixture',message_type='comment',attachment_ids=att.ids)
  proof=env['somot.payment.proof'].search([('attachment_id','=',att.id)])
  ref='9911223344556677';amount=6543.21;date=fields.Date.today()
  proof._internal_write({'reference':ref,'amount':amount,'payment_date':date,'state':'review'});proof._auto_record()
  assert proof.state=='confirmed'
  Bank=env['somot.payment.proof.bank']
  destinations=Bank.search([('company_id','=',21),('account_number','!=',False),('active','=',True)])
  assert len(destinations)==6 and len(destinations.journal_id)==6 and len(destinations.journal_id.default_account_id)==6
  assert len(destinations.filtered(lambda d:'gcash' in d.journal_id.name.lower()))==3
  counts=(env['account.move'].search_count([]),env['account.bank.statement.line'].search_count([]))
  for destination in destinations:
   proof._internal_write({'receiving_bank_id':False,'recipient_account':destination.account_number,'bank_mentions':'GCash, BPI, BDO, PNB'})
   proof._identify_receiving_account();proof._auto_record()
   assert proof.receiving_bank_id==destination and proof.journal_id==destination.journal_id
   journal=destination.journal_id
   assert journal.default_sheet_mapping_id and journal.bank_account_id.acc_number==destination.account_number
   # Explicit import selection keeps the wallet number/holder visible and uses its mapping.
   wizard=env['account.statement.import'].with_context(journal_id=journal.id).create({'somot_journal_id':journal.id})
   wizard._onchange_somot_import_journal()
   assert wizard.sheet_mapping_id==journal.default_sheet_mapping_id
   assert wizard.somot_import_account_number==destination.account_number
   assert wizard.somot_import_account_holder==destination.account_holder
   matched=wizard._match_journal(destination.account_number,journal.currency_id or journal.company_id.currency_id)
   assert matched==journal,matched
   proof._internal_write({'receiving_bank_id':False,'recipient_account':'****'+destination.account_number[-4:]})
   proof._identify_receiving_account();assert proof.receiving_bank_id==destination
   assert (env['account.move'].search_count([]),env['account.bank.statement.line'].search_count([]))==counts
  # Real reference matching is restricted to the OCR-identified destination wallet.
  wallets=destinations.filtered(lambda d:'gcash' in d.journal_id.name.lower())
  chosen=wallets[-1]
  proof._internal_write({'receiving_bank_id':chosen.id})
  b1=env['account.bank.statement.line'].create({'journal_id':chosen.journal_id.id,'date':date,'amount':amount,'payment_ref':'TRANSFER '+ref})
  b2=env['account.bank.statement.line'].create({'journal_id':(wallets-chosen)[0].journal_id.id,'date':date,'amount':amount,'payment_ref':'TRANSFER '+ref})
  assert proof in b1._proof_lookup()[0] and proof not in b2._proof_lookup()[0]
  data=env['account.journal'].with_context(allowed_company_ids=[1]).somot_cash_overview()
  selected=[row for row in data['rows'] if row['id'] in destinations.journal_id.ids]
  assert len(selected)==6 and len({row['account_label'] for row in selected})==6
  for row in selected:
   assert row['ledger_balance'] is not None
   if row['id'] in [62,63]:
    assert row['balance'] is None and row['balance_gap'] is None
  assert next(row for row in selected if row['id']==17)['legacy_review']
  print('PASS six isolated journals/ledgers; full and masked OCR destinations; import account identity/mapping; wallet-restricted proof matching; dashboard six identities and unknown openings')
  raise Rollback()
except Rollback:print('Six-bank fixtures rolled back')

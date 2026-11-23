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
  journal=env['account.journal'].search([('company_id','=',1),('type','=','bank'),('currency_id','in',[False,proof.currency_id.id])],limit=1)
  bank=env['account.bank.statement.line'].create({'journal_id':journal.id,'date':date,'amount':amount,'payment_ref':'TRANSFER REF '+ref})
  env.cr.execute('UPDATE somot_payment_proof SET create_date=%s WHERE id=%s',[fields.Datetime.now()-timedelta(days=8),proof.id]);proof.invalidate_recordset()
  assert not proof._cron_purge_reconciled_images()
  assert proof.attachment_id==att
  # Simulate the stored native reconciliation flag only within rollback fixtures.
  env.flush_all();env.cr.execute('UPDATE account_bank_statement_line SET is_reconciled=true WHERE id=%s',[bank.id]);bank.invalidate_recordset()
  proof._internal_write({'amount':amount+1})
  assert not proof._cron_purge_reconciled_images();assert att.exists()
  proof._internal_write({'amount':amount})
  env.cr.execute('UPDATE somot_payment_proof SET create_date=%s WHERE id=%s',[fields.Datetime.now(),proof.id]);proof.invalidate_recordset()
  assert not proof._cron_purge_reconciled_images();assert att.exists()
  env.cr.execute('UPDATE somot_payment_proof SET create_date=%s WHERE id=%s',[fields.Datetime.now()-timedelta(days=8),proof.id]);proof.invalidate_recordset()
  extra=env['mail.message'].create({'model':'res.company','res_id':branch.id,'body':'Shared image fixture','attachment_ids':[(4,att.id)]})
  assert not proof._cron_purge_reconciled_images();assert att.exists()
  extra.write({'attachment_ids':[(3,att.id)]})
  assert proof._cron_purge_reconciled_images()==1
  assert not proof.attachment_id and not att.exists()
  assert proof.image_purged_at and proof.image_purged_bank_line_id==bank
  assert proof.reference==ref and proof.amount==amount and proof.state=='confirmed'
  assert proof.message_id.exists() and not proof.message_id.attachment_ids
  assert not proof._cron_purge_reconciled_images()
  print('PASS pending bank protected; reconciled old image removed; metadata/message preserved; idempotent')
  raise Rollback()
except Rollback:print('Retention fixtures rolled back')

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
  journal=env['account.journal'].search([('company_id','=',1),('type','=','bank')],limit=1)
  bank=env['account.bank.statement.line'].create({'journal_id':journal.id,'date':date,'amount':amount,'payment_ref':'TRANSFER '+ref})
  result=bank.somot_payment_proof_image(proof.id)
  assert result['url']=='/web/image/somot.payment.proof/%s/image_preview'%proof.id
  proof._internal_write({'attachment_id':False})
  assert bank.somot_payment_proof_image(proof.id)['url'] is False
  unrelated=env['res.company'].create({'name':'Image ACL rollback fixture','currency_id':proof.currency_id.id})
  proof._internal_write({'attachment_id':att.id,'branch_id':unrelated.id})
  from odoo.exceptions import AccessError
  try:bank.somot_payment_proof_image(proof.id)
  except AccessError:pass
  else:raise AssertionError('Cross-company image permitted')
  print('PASS image-only URL, missing image and cross-company access guard')
  raise Rollback()
except Rollback:print('Preview fixtures rolled back')

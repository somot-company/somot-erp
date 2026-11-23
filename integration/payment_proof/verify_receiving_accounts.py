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
  destination=env['somot.payment.proof.bank'].search([('company_id','=',proof.company_id.id),('journal_id','=',15),('account_number','!=',False)],limit=1)
  assert destination
  def check(account,mentions,want):
   proof._internal_write({'receiving_bank_id':False,'recipient_account':account,'bank_mentions':mentions})
   proof._identify_receiving_account()
   assert proof.receiving_bank_id.id==want,(account,mentions,proof.receiving_bank_id.id)
  check(destination.account_number,'BPI, BDO',destination.id)
  check('****'+destination.account_number[-4:],'BPI, BDO',destination.id)
  check('****'+destination.account_number[-3:],'BDO',False)
  check('****'+destination.account_number[-4:],'BPI',False)
  check('123456789999','BPI, BDO',False)
  duplicate=destination.copy({'name':'UAT duplicate destination'})
  check(destination.account_number,'BDO',False)
  print('PASS exact and masked destination; sender-only/shortsuffix/wrongaccount/ambiguity rejected')
  raise Rollback()
except Rollback:print('Receiving account fixtures rolled back')

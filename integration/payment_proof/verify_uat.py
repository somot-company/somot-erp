"""UAT-only payment proof regression. All test business records roll back."""
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
from odoo import Command, fields
from odoo.exceptions import AccessError, UserError
assert env.cr.dbname=='somot_uat_20261120'
class Rollback(Exception):pass
try:
 with env.cr.savepoint():
  branch=env['res.company'].search([('name','=','Pioneer Center')],limit=1)
  other=env['res.company'].search([('name','=','UST')],limit=1)
  def user(name,company):
   return env['res.users'].create({'name':name,'login':name,'company_id':company.id,'company_ids':[Command.set(company.ids)],'group_ids':[Command.set([env.ref('base.group_user').id])]})
  encoder=user('proof-test-only',branch);outsider=user('proof-other-only',other);colleague=user('proof-colleague-only',branch)
  channel=env['discuss.channel'].create({'name':'UAT proof rollback','channel_type':'group','somot_proof_branch_id':branch.id,'channel_partner_ids':[Command.link(u.partner_id.id) for u in encoder|colleague|env.user]})
  img=Image.new('RGB',(1400,600),'white');draw=ImageDraw.Draw(img);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',36)
  for i,t in enumerate(['BPI','Reference Number: 001234567890','Amount: PHP 5,600.00','To: SO MOT RESTAURANTS','Date: 2026-11-18']):draw.text((40,25+i*90),t,font=font,fill='black')
  buf=BytesIO();img.save(buf,format='PNG');content=buf.getvalue()
  def upload(content):
   att=env['ir.attachment'].with_user(encoder).create({'name':'proof.png','raw':content,'res_model':'discuss.channel','res_id':channel.id})
   msg=channel.with_user(encoder).message_post(body='UAT test',message_type='comment',attachment_ids=att.ids)
   return env['somot.payment.proof'].search([('attachment_id','=',att.id)]),att,msg
  before=env['account.move'].search_count([])
  proof,attachment,message=upload(content)
  assert proof.state=='queued' and not proof.card_message_id
  assert env['mail.message'].search_count([('model','=','discuss.channel'),('res_id','=',channel.id)])==1,'Unexpected queued message'
  assert proof.currency_id.name=='PHP'
  upload_date=fields.Datetime.context_timestamp(proof.with_context(tz='Asia/Manila'),message.date).date()
  assert proof.payment_date==upload_date
  assert not env['somot.payment.proof'].with_user(outsider).search([('id','=',proof.id)])
  try:proof.with_user(encoder).write({'state':'confirmed'});raise AssertionError('Forged state accepted')
  except AccessError:pass
  pending=env['somot.payment.proof'].search([('state','=','queued'),('id','!=',proof.id)]);pending._internal_write({'state':'review'})
  env['somot.payment.proof']._cron_process();proof.invalidate_recordset()
  assert proof.state=='confirmed' and proof.auto_recorded and not proof.confirmed_by,(proof.state,proof.warning)
  assert proof.reference=='001234567890' and proof.amount==5600 and proof.payment_date==upload_date
  assert proof.date_text=='2026-11-18' and not proof.receiving_bank_id
  card_id=proof.card_message_id.id
  assert card_id and 'sm-proof-card' in proof.card_message_id.body and 'proof_edit=1' in proof.card_message_id.body
  assert 'Confirm / Edit' not in proof.card_message_id.body
  assert env['mail.message'].search_count([('model','=','discuss.channel'),('res_id','=',channel.id)])==2
  for wrong in [outsider,colleague]:
   try:proof.with_user(wrong).action_quick_edit();raise AssertionError('Other employee edited proof')
   except AccessError:pass
  action=proof.with_user(encoder).action_quick_edit();wiz=env['somot.payment.proof.edit'].with_user(encoder).browse(action['res_id'])
  assert action['views'] and all(len(v)==2 for v in action['views'])
  env[action['res_model']].with_user(encoder).get_views(views=action['views'])
  wiz.write({'reference':'001234567891','bank_label':'GCash'});wiz.action_save();proof.invalidate_recordset()
  assert proof.normalized_ref=='001234567891' and proof.bank_label=='GCash' and proof.card_message_id.id==card_id
  assert '001234567891' in proof.card_message_id.body
  assert env['mail.message'].search_count([('model','=','discuss.channel'),('res_id','=',channel.id)])==2,'Edit created chat spam'
  duplicate,copy_attachment,_=upload(content)
  assert duplicate.state=='duplicate' and duplicate.card_message_id
  duplicate.with_user(encoder).action_delete_proof();assert not duplicate.exists() and not copy_attachment.exists()
  # Different image with same reference must not become an additional saved proof.
  img.putpixel((0,0),(0,0,1));b=BytesIO();img.save(b,format='PNG')
  alias,_,_=upload(b.getvalue())
  alias._internal_write({'reference':proof.reference,'state':'review'})
  alias._auto_record();assert alias.state=='review' and 'already saved' in alias.warning
  alias.action_delete_proof()
  # Reference-first proof is discoverable even without a receiving bank selection.
  journal=env['account.journal'].search([('company_id','=',1),('type','=','bank')],limit=1)
  assert env['account.move'].search_count([])==before
  bank=env['account.bank.statement.line'].create({'journal_id':journal.id,'date':upload_date,'payment_ref':'TRANSFER 001234567891','amount':5600})
  proof_action=bank.action_somot_payment_proof(proof.id)
  assert proof_action['views']
  env[proof_action['res_model']].get_views(views=proof_action['views'])
  data=bank.somot_workspace_data();assert any(x['id']==proof.id and x['exact'] for x in data['payment_proofs'])
  bank.amount=5500;data=bank.somot_workspace_data();assert any(x['id']==proof.id and x['ref_match'] and not x['amount_match'] for x in data['payment_proofs'])
  # Missing ref is editable, not silently recorded.
  proof._internal_write({'state':'review','reference':False});proof._auto_record();assert proof.state=='review'
  action=proof.with_user(encoder).action_quick_edit();wiz=env['somot.payment.proof.edit'].with_user(encoder).browse(action['res_id'])
  wiz.reference='001234567892';wiz.action_save();assert proof.state=='confirmed' and proof.auto_recorded
  linked=env['somot.revenue.receipt'].search([],limit=1)
  if linked:
   proof._internal_write({'receipt_id':linked.id})
   try:proof.with_user(encoder).action_quick_edit();raise AssertionError('Linked proof editable')
   except UserError:pass
   try:proof.action_delete_proof();raise AssertionError('Linked proof deletable')
   except UserError:pass
   proof._internal_write({'receipt_id':False})
  proof.message_id.write({'model':'somot.payment.proof','res_id':proof.id});attachment.write({'res_model':'somot.payment.proof','res_id':proof.id})
  proof.with_user(encoder).action_delete_proof();assert not proof.exists() and not attachment.exists()
  replacement,_,_=upload(content);assert replacement.state=='queued'
  print('PASS auto-save PHP/upload date, one card, owner quick-edit/card update, missing/duplicate ref guards, reference-first bank hints, amount mismatch, cross-branch/source ACL, delete/reupload; all writes rolled back')
  raise Rollback()
except Rollback:print('Business test data rolled back')

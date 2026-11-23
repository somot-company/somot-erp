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
  template=env['somot.revenue.receipt'].search([('company_id','=',branch.root_id.id),('is_sample','=',False)],limit=1)
  assert template
  def values(branch,code,date=date):
   mapping=env['somot.revenue.branch.map'].search([('company_id','=',branch.root_id.id),('branch_id','=',branch.id)],limit=1)
   return {'batch_id':template.batch_id.id,'branch_id':branch.id,'analytic_id':mapping.analytic_id.id,'source_kind':template.source_kind,'source_id':code,'created':fields.Datetime.now(),'date':date,'amount':amount}
  target=env['somot.revenue.receipt'].create(values(branch,'STEP4-TARGET-A'))
  env['somot.revenue.receipt'].create(values(other,ref))
  env['somot.revenue.receipt'].create([values(other,'STEP4-SCAN-%s'%i,date+timedelta(days=1)) for i in range(205)])
  journal=env['account.journal'].search([('company_id','=',1),('type','=','bank'),('currency_id','in',[False,proof.currency_id.id])],limit=1)
  bank=env['account.bank.statement.line'].create({'journal_id':journal.id,'date':date,'amount':amount,'payment_ref':'TRANSFER REF '+ref})
  moves=env['account.move'].search_count([]);allocations=env['somot.revenue.match.line'].search_count([])
  data=bank.somot_workspace_data({'mode':'sources','kind':'transfer'})
  assert data['rows'][0]['id']==target.id and data['rows'][0]['proof_match'],data['rows'][:1]
  assert data['rows'][0]['branch_id']==branch.id and not proof.receipt_id
  assert data['bank_reference']==ref and data['rows'][0]['proof_display_ref']==ref
  assert data['limited'] and data['receipt_search_limited'] and not data['exact_keys']
  assert not any(r.get('proof_high_confidence') for r in data['rows'])
  print('PASS correct proof branch outranks wrong-branch ref after205newer receipts')
  target2=env['somot.revenue.receipt'].create(values(branch,'STEP4-TARGET-B'))
  proof._internal_write({'transaction_date':date,'transaction_time':'12:00'})
  target.write({'created':str(date)+' 04:02:00'})
  target2.write({'created':str(date)+' 05:00:00'})
  data=bank.somot_workspace_data({'mode':'sources','kind':'transfer','branch':str(branch.id)})
  assert {r['id'] for r in data['rows'] if r.get('proof_match')}=={target.id,target2.id}
  assert data['rows'][0]['id']==target.id
  assert data['rows'][0]['proof_time_delta_minutes']==2.0
  assert data['rows'][0]['pos_time']=='12:02:00'
  assert sum(bool(r.get('proof_high_confidence')) for r in data['rows'])==1
  target2.write({'created':str(date)+' 04:02:00'})
  tied=bank.somot_workspace_data({'mode':'sources','kind':'transfer','branch':str(branch.id)})
  assert not any(r.get('proof_high_confidence') for r in tied['rows'])
  target2.write({'created':str(date)+' 05:00:00'})
  assert not data['exact_keys'] and 'Multiple' in data['proof_transfer_hint']['message']
  print('PASS two matching transfers remain ambiguous; no auto-selection/link')
  data=bank.somot_workspace_data({'mode':'sources','kind':'transfer','branch':str(other.id)})
  assert all(r['branch_id']==other.id for r in data['rows']) and data['proof_transfer_hint']['filtered_out']
  data=bank.somot_workspace_data({'mode':'sources','kind':'transfer','query':'STEP4-TARGET-B'})
  assert len(data['rows'])==1 and data['rows'][0]['id']==target2.id
  data=bank.somot_workspace_data({'mode':'sources','kind':'cash'})
  assert all(r['type']!='receipt' for r in data['rows'])
  print('PASS branch,query and source-type filters respected')
  proof._internal_write({'amount':amount+1})
  data=bank.somot_workspace_data({'mode':'sources','kind':'transfer'})
  assert data['proof_transfer_hint']['amount_mismatch'] and not data['exact_keys']
  assert not any(r.get('proof_match') for r in data['rows'])
  proof._internal_write({'amount':amount})
  bank.payment_ref='TRANSFER '+ref+'99';assert not bank._proof_lookup()[0],'Partial numeric reference falsely matched'
  bank.payment_ref='TRANSFER '+'-'.join([ref[:4],ref[4:8],ref[8:]])
  assert proof in bank._proof_lookup()[0]
  proof._internal_write({'currency_id':env['res.currency'].search([('name','=','USD')],limit=1).id})
  assert not bank._proof_lookup()[0]
  assert env['account.move'].search_count([])==moves and env['somot.revenue.match.line'].search_count([])==allocations
  assert not proof.receipt_id and not bank.somot_allocation_ids
  print('PASS amount/currency/ref-boundary guards; no allocations,source links or journal creation')
  raise Rollback()
except Rollback:print('Step4 fixtures rolled back')

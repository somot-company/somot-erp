
import json,base64,uuid
from odoo.exceptions import UserError
E=env(context=dict(env.context,allowed_company_ids=env['res.company'].search([]).ids))
s=E['somot.revenue.firebase.source'].search([('branch_id.name','=','Ayala Mall'),('date','=','2026-11-01'),('channel','=','dinein')],limit=1)
assert s and not s.management_confirmed
s._management_mapping();assert not s.issue_text,s.issue_text
s.action_confirm_management();d=s.day_id
assert s.management_confirmed and d.ayala_split_pending and not d.accounting_ready
assert round(s.management_ids.expected_receipts,2)==16241.21
assert not s.tax_pending and round(s.sales_expense,2)==2685.79
# Complete-file split, receipt changes and deletion must update both totals.
b=E['somot.revenue.import'].create({'name':'TEST AYALA','kind':'ayala','company_id':s.company_id.id,'filename':'test.csv','file_data':base64.b64encode(b'test'),'file_hash':uuid.uuid4().hex,'is_sample':False})
existing=sum(d.receipt_ids.mapped('amount'));assert existing==0,existing
d.ayala_transfer_details_loaded=True
d._sync_ayala_payment_split()
def amounts():return {x.channel:round(x.expected_amount,2) for x in d.expectation_ids if x.channel in ('cash','bank_transfer','card')}
assert amounts()=={'cash':16241.21,'bank_transfer':0},amounts()
def receipt(amount,ident):return E['somot.revenue.receipt'].create({'batch_id':b.id,'branch_id':s.branch_id.id,'analytic_id':s.analytic_id.id,'source_kind':'ayala','source_id':ident,'created':'2026-11-01 02:00:00','date':d.date,'amount':amount,'day_id':d.id})
a=receipt(4000,'TEST1');z=receipt(1000,'TEST2');assert amounts()=={'cash':11241.21,'bank_transfer':5000},amounts()
a.write({'amount':4500});assert amounts()['cash']==10741.21
z.unlink();assert amounts()['cash']==11741.21
try:
 with env.cr.savepoint():receipt(20000,'EXCESS')
except UserError:pass
else:raise AssertionError('Excess transfer accepted')
assert amounts()['cash']==11741.21
cash=d.expectation_ids.filtered(lambda x:x.channel=='cash');cash.write({'reviewed':True})
try:
 with env.cr.savepoint():a.write({'amount':4600})
except UserError:pass
else:raise AssertionError('Reviewed cash changed silently')
assert round(s.management_ids.expected_receipts,2)==16241.21
assert not d.expectation_ids.filtered(lambda x:x.channel=='card')
print('PASS Ayala revenue without payment split, tax expense, cash residual, detail create/edit/delete, excess rejection, reviewed guard, no card, stable revenue')

# Exercise actual wizard workflow (parser rows supplied as an export fixture).
from unittest.mock import patch
cash.write({'reviewed':False})
a.unlink()
d.ayala_transfer_details_loaded=False
d.expectation_ids.filtered(lambda e:e.channel in ('cash','bank_transfer')).unlink()
header=['Created','Invoice','Type','Payment ID','Transaction ID','Paid/Void','Tip','GC Excess','Payment Type','Source','Employee']
rows=[header,['01/11/2026 10:00','INV-TEST','Payment','PAY-TEST','TX-TEST',6000,0,0,'GCash','POS','TEST']]
w=E['somot.revenue.import.wizard'].create({'kind':'ayala','company_id':s.company_id.id,'revenue_day_id':d.id,'transfer_only':True,'is_sample':False,'filename':'ayala-test.xls','file_data':base64.b64encode(uuid.uuid4().hex.encode())})
with patch('odoo.addons.somot_revenue_control.parsers.read_rows',return_value=rows):
 w.action_import()
assert d.ayala_transfer_details_loaded and not d.ayala_split_pending
assert amounts()=={'cash':10241.21,'bank_transfer':6000},amounts()
with patch('odoo.addons.somot_revenue_control.parsers.read_rows',return_value=rows):w.action_import()
assert len(d.receipt_ids)==1 and amounts()['cash']==10241.21
print('PASS complete-file wizard links details, computes split, prevents duplicate import')

env.cr.rollback()

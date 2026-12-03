"""UAT read-only product sales checks; uses native ledger plus in-memory refund fixtures."""
import unittest
if 'env' not in globals():raise unittest.SkipTest('Requires Odoo shell')
from types import SimpleNamespace
assert env.cr.dbname=='somot_uat_20261120'
D=env['somot.cwh.dashboard']
company,branches,Sales,base,start,end,ctx=D._scope('2026-11-01','2026-11-30')
report=D._business_report(company,ctx,start,end)
top=D._product_sales(report)
assert top['netRevenue']==6400.0
assert top['productCount']==3
assert sum(row['amount'] for row in top['categories'])==top['netRevenue']
assert all(len(group['rows'])<=10 for group in top['quantityGroups'])
product=report.line_ids.mapped('move_line_id.product_id')[:1]
class Lines(list):
    def filtered(self,fn):return Lines(row for row in self if fn(row))
def line(line_id,refund,balance,quantity):
    return SimpleNamespace(id=line_id,move_id=SimpleNamespace(state='posted',move_type='out_refund' if refund else 'out_invoice'),product_id=product,
        company_currency_id=company.currency_id,company_id=company,date=start,balance=balance,quantity=quantity,product_uom_id=product.uom_id,
        partner_id=SimpleNamespace(commercial_partner_id=SimpleNamespace(id=123)))
invoice=line(1001,False,-200,4);credit=line(1002,True,100,2)
fixture=SimpleNamespace(currency_id=company.currency_id,line_ids=Lines([
    SimpleNamespace(category='sales',move_line_id=invoice,amount=120),
    SimpleNamespace(category='sales',move_line_id=invoice,amount=80),
    SimpleNamespace(category='deductions',move_line_id=credit,amount=-100)]))
result=D._product_sales(fixture)
assert result['netRevenue']==100
assert result['quantityGroups'][0]['rows'][0]['quantity']==2
assert D._product_sales(fixture,999)['netRevenue']==0
assert result['categories'][0]['amount']==100
env.cr.rollback()
print('PASS product sales: posted invoice parity, refund signs, duplicate contribution quantity, unit separation and branch filter')

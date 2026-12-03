"""Read-only business snapshot checks; transient records/test users rolled back."""
import unittest
if 'env' not in globals():raise unittest.SkipTest('Requires Odoo shell')
import json
from datetime import date
from types import SimpleNamespace
from odoo import Command
from odoo.exceptions import AccessError
assert env.cr.dbname=='somot_uat_20261120'
D=env['somot.cwh.dashboard']
company,branches,Sales,base,start,end,ctx=D._scope('2026-11-01','2026-11-30')
ledger_count=env['account.move'].search_count([])
stock_count=env['stock.move'].search_count([])
b=D.business_overview(str(start),str(end))
assert b['available'] and len(b['metrics'])==5
values={row['key']:row['amount'] for row in b['metrics']}
report=D._business_report(company,ctx,start,end)
source=json.loads(report.totals_json)['matrix']
assert values['net_sales']==source['net_sales']['total']
assert values['total_opex']==-source['total_opex']['total']
assert round(sum(row['amount'] for row in b['expenses']),2)==round(values['total_opex'],2)
assert round(sum(row['in_amount'] for row in b['trend']),2)==round(values['net_sales'],2)
assert round(sum(row['amount'] for row in b['customers']),2)==round(values['net_sales'],2)
if not b['cogsClosed']:
 assert values['total_cogs'] is None and values['gross_profit'] is None and values['ebit'] is None
assert b['comparisonFrom']=='2026-10-01' and b['comparisonTo']=='2026-10-31'
selected=branches[:1]
filtered=D.business_overview(str(start),str(end),selected.id)
assert [m['amount'] for m in filtered['metrics']]==[m['amount'] for m in b['metrics']]
assert all(row['id']==selected.partner_id.commercial_partner_id.id for row in filtered['customers'])
for kind in ['net_sales','total_cogs','gross_profit','total_opex','ebit','receipts','payments','receivables','payables','pnl']:
 action=D.open_business(str(start),str(end),kind=kind)
 assert action['views'] and action['context']['allowed_company_ids'][0]==company.id
fake={k:{'total':v} for k,v in {'net_sales':1000,'total_cogs':-300,'gross_profit':700,'total_opex':-100,'ebit':600,'inventory_beginning':100,'inventory_ending':0}.items()}
fake_report=SimpleNamespace(totals_json=json.dumps({'matrix':fake}),date_from=start,date_to=end)
_,closed_values,closed=D._business_values(fake_report)
assert closed and closed_values['total_cogs']==300 and closed_values['ebit']==600
fake['inventory_beginning']['total']=None;fake_report.totals_json=json.dumps({'matrix':fake})
_,missing,closed=D._business_values(fake_report)
assert not closed and all(missing[k] is None for k in ['total_cogs','gross_profit','ebit'])
user=env['res.users'].sudo().with_context(no_reset_password=True).create({'name':'CWH finance ACL regression','login':'__cwh_business_acl_regression','company_id':company.id,'company_ids':[Command.set(company.ids)],'group_ids':[Command.set([env.ref('base.group_user').id,env.ref('sales_team.group_sale_salesman').id])]})
E=env(user=user.id,context=dict(env.context,allowed_company_ids=company.ids))
assert E['somot.cwh.dashboard'].business_overview(str(start),str(end))['available'] is False
try:E['somot.cwh.dashboard'].open_business(str(start),str(end))
except AccessError:pass
else:raise AssertionError('Sales-only user received accounting details')
assert env['account.move'].search_count([])==ledger_count
assert env['stock.move'].search_count([])==stock_count
env.cr.rollback()
print('PASS CWH business: Company P&L parity, missing-cost gate, period comparison, customer filter, native actions, ACL and no ledger/stock mutation')

company,branches,Sales,base,start,end,ctx=D._scope('2026-11-01','2026-11-30')
biz=D.business_overview('2026-11-01','2026-11-30')
assert biz['fullyInvoiced']+biz['notFullyInvoiced']==biz['totalOrderCount']
assert biz['fullyInvoiced']==Sales.search_count(D._dated_domain(base,start,end)+[('state','=','sale'),('invoice_status','=','invoiced')])
assert biz['totalOrderCount']==Sales.search_count(D._dated_domain(base,start,end)+[('state','=','sale')])
for customer in biz['customers']:
    assert customer['fullyInvoiced']+customer['notFullyInvoiced']==customer['orderCount']
    assert customer['orderCount']==Sales.search_count(D._dated_domain(base,start,end)+[('state','=','sale'),('partner_id.commercial_partner_id','=',customer['id'])])
env.cr.rollback()
print('PASS distribution: confirmed-order counts match native sale orders')

import unittest
if 'env' not in globals():
    raise unittest.SkipTest('Requires explicit Odoo UAT shell; not an isolated unit test.')
# Odoo shell on local UAT. No mutations are committed.
from datetime import date
from odoo import Command
assert env.cr.dbname == 'somot_uat_20261120'
start,end=date(2026,11,1),date(2026,11,25)
E=env(user=2,context=dict(env.context,allowed_company_ids=[20]))
cwh=E['res.company'].browse(20)
def summary():return cwh._somot_cwh_sales_values(start,end)
data=E['somot.cwh.dashboard'].overview(str(start),str(end))
assert len(data['orders'])==3
assert next(m for m in data['metrics'] if m['key']=='orders')['value']=='3'
assert summary()['net_sales']==6400
assert summary()['received_display']=='—'
action=E['res.company'].somot_overview_open([20],date_from=str(start),date_to=str(end))
assert action['res_model']=='account.move'
assert E['account.move'].search_count(action['domain'])==2
# Undelivered shortage disputes cannot create extra sales or erase an already posted partial invoice.
order=env['sale.order'].sudo().browse(26).auto_purchase_order_id
order.write(order._private_values({'somot_receipt_case_state':'disputed'}))
assert summary()['net_sales']==6400
# Draft credit notes do not reduce revenue; posted credit notes do, by their invoice date.
invoice=E['account.move'].browse(209).with_context(mail_notify_force_send=False,tracking_disable=True)
credit=invoice._reverse_moves(default_values_list=[{'date':date(2026,11,23),'invoice_date':date(2026,11,23)}])
assert credit.state=='draft'
assert summary()['net_sales']==6400
credit.action_post()
values=summary()
assert values['gross_sales']==6400 and values['total_deduction']==2400 and values['net_sales']==4000
assert cwh._somot_cwh_sales_values(start,date(2026,11,22))['net_sales']==6400
# A salesperson with only CWH company access still sees their own branch-customer orders.
user=env['res.users'].sudo().with_context(no_reset_password=True).create({
 'name':'CWH scope regression','login':'__cwh_scope_regression',
 'company_id':20,'company_ids':[Command.set([20])],
 'group_ids':[Command.set([env.ref('base.group_user').id,env.ref('sales_team.group_sale_salesman').id])]})
env['sale.order'].sudo().browse(26).user_id=user
restricted=env(user=user.id,context=dict(env.context,allowed_company_ids=[20]))
visible=restricted['somot.cwh.dashboard'].overview(str(start),str(end))
assert any(o['id']==26 for o in visible['orders'])
assert all(o['id'] in restricted['sale.order'].search([]).ids for o in visible['orders'])
env.cr.rollback()
print('PASS CWH-only scope, posted revenue vs order value, dispute preservation, draft/posted credit/date cutoffs, invoice drilldown, restricted salesperson; rolled back')

import unittest
if 'env' not in globals():
    raise unittest.SkipTest('Requires Odoo shell; transaction is rolled back.')
from odoo import Command
from odoo.exceptions import AccessError
assert env.cr.dbname in ('somot_uat_20261120','somot_staging','somot_production')
admin=env['res.users'].browse(2)
cwh=admin.company_ids.filtered(lambda c:c._somot_is_cwh())[:1]
branch=admin.company_ids.filtered(lambda c:c.parent_id)[:1]
assert cwh and branch
for selected in ([branch.id],[cwh.id],admin.company_ids.ids):
    E=env(user=admin.id,context=dict(env.context,allowed_company_ids=selected))
    data=E['somot.cwh.dashboard'].overview()
    assert data['company']==cwh.name
    action=E['somot.cwh.dashboard'].open_records(kind='orders')
    assert action['context']['allowed_company_ids'][0]==cwh.id
    assert action['domain'][0]==('company_id','=',cwh.id)
    print('AUTHORIZED_SCOPE_OK',selected,flush=True)
user=env['res.users'].sudo().with_context(no_reset_password=True).create({
    'name':'CWH scope denied regression','login':'__cwh_scope_denied_regression',
    'company_id':branch.id,'company_ids':[Command.set(branch.ids)],
    'group_ids':[Command.set([env.ref('base.group_user').id,env.ref('sales_team.group_sale_salesman').id])]})
E=env(user=user.id,context=dict(env.context,allowed_company_ids=branch.ids))
try:
    E['somot.cwh.dashboard'].overview()
except AccessError:
    print('UNAUTHORIZED_CWH_DENIED',flush=True)
else:
    raise AssertionError('Branch-only user gained CWH access')
env.cr.rollback()
print('CWH_SCOPE_REGRESSION_PASS_ROLLED_BACK',flush=True)

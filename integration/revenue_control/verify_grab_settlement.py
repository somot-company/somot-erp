
import json
from odoo.exceptions import UserError
E=env(context=dict(env.context,allowed_company_ids=env['res.company'].search([]).ids))
s=E['somot.revenue.firebase.source'].search([('branch_id.name','=','Pioneer Center'),('date','=','2026-11-01'),('channel','=','grabfood')])
assert len(s)==1
print('SOURCE',s.id,s.state,'confirmed',s.management_confirmed,'accounting',s.day_id.account_move_id.id)
assert not s.management_confirmed and not s.day_id.account_move_id
original=s.source_json
s.write({'settlement_adjustment':628.10,'settlement_adjustment_note':'User verified Grab actual bank settlement PHP 50,038.03. PHP 628.10 cancellation is an additional deduction, not a reimbursement. Confirmed 2026-11-09.'})
d=s._management_mapping();assert not d['issues'],d['issues']
s.action_confirm_management()
m=s.management_ids.filtered(lambda x:x.state=='confirmed')
assert len(m)==1 and round(m.expected_receipts,2)==50038.03
assert round(m.contribution,2)==50038.03
assert s.source_json==original and s.settlement_adjusted_by
s.action_confirm_management();assert len(s.management_ids)==1
try:
 with env.cr.savepoint():s.write({'settlement_adjustment':0})
except UserError:pass
else:raise AssertionError('Confirmed source adjustment is editable')
print('PASS actual source confirmation, P&L balance, raw audit unchanged, idempotence, confirmed-edit guard')
print('RESULT',json.dumps({'gross':m.gross,'net_settlement':m.expected_receipts,'sales_expense':m.sales_expense,'contribution':m.contribution}))
env.cr.rollback()

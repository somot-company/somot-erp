"""Run in an Odoo shell against UAT; read-only operations/dashboard invariants."""
import unittest
if 'env' not in globals():
    raise unittest.SkipTest('Requires Odoo shell')
Dashboard = env['somot.cwh.dashboard'].with_context(tz='Asia/Manila')
data = Dashboard.overview('2026-11-01', '2026-11-30')
flow = {item['key']: item['count'] for item in data['flow']}
assert sum(day['count'] for day in data['days']) == int(next(m['value'] for m in data['metrics'] if m['key'] == 'orders'))
assert flow['delivery'] == int(next(m['value'] for m in data['metrics'] if m['key'] == 'delivery'))
assert flow['uninvoiced'] == int(next(m['value'] for m in data['metrics'] if m['key'] == 'uninvoiced'))
for branch in data['topBranches']:
    assert 0 <= branch['delivered'] <= branch['count']
for kind in ('quotations', 'delivery', 'delivered', 'uninvoiced', 'invoiced'):
    action = Dashboard.open_records('2026-11-01', '2026-11-30', kind=kind)
    native = env['sale.order'].with_context(action['context']).search(action['domain'])
    assert len(native) == flow[kind], (kind, len(native), flow[kind])
for item in data['attention']:
    action = Dashboard.open_records('2026-11-01', '2026-11-30', kind='order', record_id=item['id'])
    assert action['res_id'] == item['id']
assert len(data['attention']) <= 5
print('PASS CWH operations: day totals, status counts, native drilldowns and branch completion')

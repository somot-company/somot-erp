"""P&L presentation regression; all generated transient reports rolled back."""
import json,ast,tarfile
from pathlib import Path
from lxml import etree
from odoo import Command
r=Path('/home/jimmy/projects/somot-erp')
assert env.cr.dbname=='somot_uat_20261120'
# Rendering-only edit must leave the calculation/payload path identical.
archive=r/'backups/source_sync_20261123/source.tar.gz'
with tarfile.open(archive) as tar:old=tar.extractfile('custom-addons/somot_revenue_control/wizard/consolidated_pnl.py').read().decode()
new=(r/'custom-addons/somot_revenue_control/wizard/consolidated_pnl.py').read_text()
def calculation(text):
 tree=ast.parse(text);fn=next(n for n in ast.walk(tree) if isinstance(n,ast.FunctionDef) and n.name=='action_generate')
 result=[]
 for node in fn.body:
  if isinstance(node,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='labels' for t in node.targets):break
  result.append(ast.dump(node,include_attributes=False))
 return result
assert calculation(old)==calculation(new),'Financial generation path changed'
class Rollback(Exception):pass
try:
 with env.cr.savepoint():
  scope=[1,20,21,22,23,24,25,26]
  Model=env['somot.pnl.report'].with_context(allowed_company_ids=scope)
  report=Model.create({'date_from':'2026-11-01','date_to':'2026-11-23','company_ids':[Command.set([1,20,21])],'consolidate':True})
  before=env['account.move'].search_count([]),env['account.move.line'].search_count([])
  assert 'sm-pnl-kpis' in report.summary_html and '—' in report.summary_html
  report.action_generate();payload=json.loads(report.totals_json)
  assert report.generated_at and report.scope_status in ('ready','review')
  assert report.review_count==len(payload['issues'])
  assert 'sm-pnl-report-table' in report.report_html
  assert len(etree.HTML(report.summary_html).xpath('//article'))==4
  for key in ['net_sales','gross_profit','total_opex','ebit']:assert key in payload['matrix']
  assert (env['account.move'].search_count([]),env['account.move.line'].search_count([]))==before
  report.write({'date_to':'2026-11-22'})
  assert not report.generated_at and not report.report_html and not report.line_ids
  assert '—' in report.summary_html and report.review_count==0
  view=Model.get_view(env.ref('somot_revenue_control.consolidated_pnl_form').id,'form')
  tree=etree.fromstring(view['arch'])
  assert tree.xpath('//field[@name="company_ids"][@widget="sm_pnl_scope"]')
  assert not tree.xpath('//field[@widget="statusbar"]')
  print('PASS unchanged calculation AST; generated group report/KPIs; unknown totals retained; filters invalidate report; no GL changes; compact view')
  raise Rollback()
except Rollback:print('P&L fixtures rolled back')

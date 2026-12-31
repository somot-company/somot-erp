import calendar
import json
from collections import defaultdict
from datetime import date
from markupsafe import escape
from odoo import api,fields,models,Command
from odoo.exceptions import UserError,AccessError
from odoo.tools.misc import format_amount
from ..models.pnl_config import PNL_CATEGORIES,COGS,OPEX

P_AND_L=['income','income_other','expense','expense_direct_cost','expense_depreciation']
_CHANNEL_ORDER=('dinein','grabfood','foodpanda','online')
_INVERT_DISPLAY_CODES=frozenset({'inventory_beginning','inventory_purchases'})
_POSITIVE_MAGNITUDE_CODES=frozenset({
 'inventory_beginning','inventory_purchases','inventory_ending',
 'supplies_beginning','supplies_purchases','supplies_ending','supplies_consumed',
})
_GROUP_DRILLDOWN_CATEGORIES={
 'net_sales':['sales','deductions'],
 'total_cogs':list(COGS),
 'total_opex':list(OPEX),
 'gross_profit':['sales','deductions']+list(COGS),
 'ebit':['sales','deductions']+list(COGS)+list(OPEX),
 'other_and_tax':['other_income','interest','income_tax'],
 'pre_tax':['sales','deductions']+list(COGS)+list(OPEX)+['other_income','interest'],
 'supplies_consumed':['operating_supplies'],
}
_PNL_CATEGORY_CODES=frozenset(code for code,_name in PNL_CATEGORIES)

class ConsolidatedPnl(models.TransientModel):
 _name='somot.pnl.report'
 _description='So Mot management and consolidated P&L'
 date_from=fields.Date(required=True,default=lambda s:fields.Date.context_today(s).replace(day=1))
 date_to=fields.Date(required=True,default=fields.Date.context_today)
 company_ids=fields.Many2many('res.company','somot_pnl_report_company_rel',required=True,default=lambda s:s.env.companies,string='Units / Companies')
 allowed_company_ids=fields.Many2many('res.company','somot_pnl_report_allowed_rel',compute='_compute_allowed')
 currency_id=fields.Many2one('res.currency',readonly=True)
 consolidate=fields.Boolean(default=True,string='Eliminate matched internal trade')
 report_html=fields.Html(readonly=True)
 totals_json=fields.Text(readonly=True)
 notice=fields.Text(readonly=True)
 generated_at=fields.Datetime(readonly=True)
 scope_status=fields.Selection([('draft','Not Generated'),('ready','Generated'),('review','Provisional — Review Required')],default='draft',readonly=True)
 line_ids=fields.One2many('somot.pnl.report.line','report_id',readonly=True)

 summary_html=fields.Html(compute='_compute_summary',readonly=True)
 review_count=fields.Integer(compute='_compute_summary')

 @api.depends('totals_json','currency_id','generated_at')
 def _compute_summary(self):
  for report in self:
   try:payload=json.loads(report.totals_json or '{}')
   except (ValueError,TypeError):payload={}
   matrix=payload.get('matrix',{})
   report.review_count=len(payload.get('issues',[]))
   cards=[]
   for key,label in [('net_sales','Net Sales'),('gross_profit','Gross Profit'),('total_opex','Operating Expenses'),('ebit','Operating Result')]:
    value=matrix.get(key,{}).get('total') if report.generated_at else None
    text=format_amount(report.env,value,report.currency_id) if value is not None and report.currency_id else '—'
    tone=' sm-pnl-negative' if key=='ebit' and value is not None and value<0 else ''
    cards.append('<article class="sm-pnl-kpi%s"><span>%s</span><strong>%s</strong></article>'%(tone,escape(label),escape(text)))
   report.summary_html='<div class="sm-pnl-kpis">'+''.join(cards)+'</div>'

 @api.depends_context('allowed_company_ids')
 def _compute_allowed(self):
  for report in self:report.allowed_company_ids=self.env['res.company'].search([('id','child_of',self.env.companies.ids)])

 @api.onchange('date_from','date_to','company_ids','consolidate')
 def _onchange_filters(self):
  self.report_html=False;self.totals_json=False;self.generated_at=False;self.scope_status='draft'
  self.notice='Generate the P&L for the current dates and company scope.'

 def write(self,vals):
  if set(vals)&{'date_from','date_to','company_ids','consolidate'}:
   self.line_ids.unlink()
   vals=dict(vals,report_html=False,totals_json=False,generated_at=False,scope_status='draft',notice='Filters changed. Generate the P&L again.')
  return super().write(vals)

 def _access_and_scope(self):
  self.ensure_one()
  if self.id:
   self.check_access('write')
  else:
   self.env[self._name].check_access('write')
  if not self.env.su and not self.env.user.has_group('account.group_account_user'):raise AccessError('Full accounting access is required.')
  available=self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
  selected=self.company_ids._origin if not self.id else self.company_ids
  if not selected or selected-available:raise UserError('Choose only companies currently selected in the company switcher.')
  if self.date_from>self.date_to:raise UserError('End date must be on or after start date.')
  scopes=self.env['res.company'].search([('id','child_of',selected.ids)])
  if not self.env.su and scopes-self.env.user.company_ids:raise AccessError('The selected group includes branches not assigned to your user. Request branch accounting access before generating the group report.')
  if len(scopes.currency_id)!=1:raise UserError('Select operating units with the same reporting currency.')
  return scopes

 def _category(self,line,internal_goods=False):
  account=line.account_id
  if account.somot_pnl_category:return account.somot_pnl_category
  if account.account_type in ('income','income_other'):return 'sales' if account.account_type=='income' else 'other_income'
  if line.product_id.categ_id.somot_pnl_cost_category:return line.product_id.categ_id.somot_pnl_cost_category
  if account.account_type=='expense_direct_cost':return 'cogs_other'
  if internal_goods and line.product_id and line.product_id.type!='service':return 'cogs_other'
  return 'depreciation' if account.account_type=='expense_depreciation' else 'other_expense'

 def _dashboard_draft_costs(self, scope):
  """Draft vendor costs for preview, using the report's cost categories."""
  self.ensure_one()
  totals=defaultdict(float)
  by_purchase_line=defaultdict(float)
  bills=self.env['account.move'].search([
   ('company_id','in',scope.ids),('currency_id','=',self.currency_id.id),
   ('state','=','draft'),('move_type','in',('in_invoice','in_refund')),
   ('date','>=',self.date_from),('date','<=',self.date_to),
  ])
  internal_partners=scope.partner_id.commercial_partner_id
  for bill in bills:
   internal=bool(bill.auto_invoice_id or bill.auto_generated or bill.commercial_partner_id in internal_partners)
   if self.consolidate and internal:
    continue
   sign=-1 if bill.move_type=='in_refund' else 1
   lines=bill.invoice_line_ids.filtered(lambda line:line.display_type=='product')
   if not lines:
    totals['other_expense']+=sign*bill.amount_untaxed
   for line in lines:
    category=self._category(line,internal)
    if category not in COGS and category not in OPEX:
     category='other_expense'
    amount=self.currency_id.round(sign*line.price_subtotal)
    totals[category]+=amount
    if line.purchase_line_id:
     by_purchase_line[line.purchase_line_id.id]+=amount
  return totals,by_purchase_line

 def _shares(self,line,scope,analytic_units,day_by_move,issues):
  day=day_by_move.get(line.move_id.id)
  if day:return [(day.branch_id,100)] if day.branch_id in scope else []
  # Branch documents and selling invoices retain their owning operating unit.
  # This also avoids reading a foreign-company source invoice in a branch-only view.
  if line.move_id.move_type!='entry' and (line.company_id.parent_id or line.move_id.move_type in ('out_invoice','out_refund')):
   return [(line.company_id,100)] if line.company_id in scope else []
  weights=defaultdict(float)
  for key,pct in (line.analytic_distribution or {}).items():
   ids=[int(x) for x in key.split(',') if x.isdigit()]
   units={analytic_units[x] for x in ids if x in analytic_units}
   if len(units)>1 or not isinstance(pct,(float,int)) or pct<0:
    issues.add('Invalid unit analytic distribution on journal item %s; amount retained at the owning unit.'%line.id);return [(line.company_id,100)] if line.company_id in scope else []
   if units:weights[next(iter(units))]+=pct
  total=sum(weights.values())
  if total>100.0001:
   issues.add('Unit analytic allocation exceeds 100%% on journal item %s; amount retained at the owning unit.'%line.id);return [(line.company_id,100)] if line.company_id in scope else []
  if total<99.9999:weights[line.company_id]+=100-total
  return [(unit,pct) for unit,pct in weights.items() if unit in scope]

 def _inventory_pnl_context(self, scope, issues, notes):
  return {}

 def _supplies_breakdown(self, scope, details, issues, notes):
  return {}

 def _operational_cogs_context(self, scope, issues, notes):
  return {}

 @api.model
 def _compute_snapshot(self, date_from, date_to, company_ids, consolidate=True, skip_inventory=False):
  report = self.new({
   'date_from': date_from,
   'date_to': date_to,
   'company_ids': [Command.set(list(company_ids))],
   'consolidate': consolidate,
  })
  return report._compute_pnl_data(skip_inventory=skip_inventory)

 def _compute_pnl_data(self, skip_inventory=False):
  self.ensure_one();scope=self._access_and_scope()
  expanded=self.env.companies|self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
  if not self.env.su and expanded-self.env.user.company_ids:raise AccessError('Some descendant branches are not assigned to your user. Select only authorized units.')
  if expanded.currency_id!=scope.currency_id:raise UserError('All selected ledgers must use the reporting currency. Deselect foreign-currency companies before generating this report.')
  self=self.with_context(allowed_company_ids=expanded.ids)
  currency=scope.currency_id
  if not self.id or self.currency_id!=currency:
   self.currency_id=currency
  details=[];issues=set();notes=set();sums=defaultdict(lambda:defaultdict(float))
  # Unit metadata can identify an allocation outside the chosen scope without reading its ledger.
  units=self.env['res.company'].search([('id','in',self.env.user.company_ids.ids)])
  analytic_units={c.somot_pnl_analytic_id.id:c for c in units if c.somot_pnl_analytic_id}
  management=self.env['somot.revenue.management'].search([('state','=','confirmed'),('branch_id','in',scope.ids),('date','>=',self.date_from),('date','<=',self.date_to),('day_id.is_sample','=',False)])
  management=management.filtered(lambda m:m.company_id.root_id.somot_pnl_source=='management')
  def add(unit,category,amount,origin,label,ml=None,source=None,pair=None):
   amount=currency.round(amount)
   if currency.is_zero(amount):return
   key=unit.id if unit else 0;sums[category][key]+=amount
   details.append({'unit_id':unit.id if unit else False,'category':category,'amount':amount,'origin':origin,'label':label,
    'move_line_id':ml.id if ml else False,'management_id':source.id if source else False,'pair_invoice_id':pair.id if pair else False})
  for source in management:
   add(source.branch_id,'sales',source.gross,'management',source.name,source=source)
   add(source.branch_id,'deductions',-source.commission,'management',source.name,source=source)
   add(source.branch_id,'marketing',-source.marketing,'management',source.name,source=source)
   add(source.branch_id,'sales_expense',-source.sales_expense,'management',source.name,source=source)
   if not currency.is_zero(source.net_sales-(source.gross-source.commission)):
    issues.add('Confirmed source net sales do not agree with gross less deductions: %s.'%source.name)
   if source.source_state in ('changed','missing'):issues.add('A confirmed sales source has changed or disappeared: %s.'%source.name)
  pending=self.env['somot.revenue.firebase.source'].search_count([('company_id','in',scope.root_id.filtered(lambda c:c.somot_pnl_source=='management').ids),('branch_id','in',scope.ids),('date','>=',self.date_from),('date','<=',self.date_to),('management_ids','not any',[('state','=','confirmed')])])
  if pending:issues.add('%s Firebase source(s) have no confirmed management contribution in this period.'%pending)
  # Only accessible ledgers are queried; branch attribution never bypasses company rules.
  all_lines=self.env['account.move.line'].search([('company_id','child_of',self.env.companies.ids),('parent_state','=','posted'),('date','>=',self.date_from),('date','<=',self.date_to),('account_id.account_type','in',P_AND_L)],order='id')
  days=self.env['somot.revenue.day'].search([('account_move_id','in',all_lines.move_id.ids)]) if all_lines else self.env['somot.revenue.day']
  day_by_move={d.account_move_id.id:d for d in days}
  managed_moves={d.account_move_id.id for d in days if d.company_id.root_id.somot_pnl_source=='management' and (d.firebase_source_ids or d.management_ids)}
  lines_by_move=defaultdict(list)
  reported={};shares_by_line={};unclassified_goods=set()
  for line in all_lines:
   lines_by_move[line.move_id.id].append(line)
   if line.move_id.id in managed_moves:continue
   source=line.move_id.auto_invoice_id
   internal=bool(source or line.move_id.auto_generated or line.move_id.commercial_partner_id.ref_company_ids)
   internal_goods=internal and line.move_id.move_type in ('in_invoice','in_refund') and line.company_id.root_id.somot_pnl_internal_cost_timing=='bill'
   category=self._category(line,internal_goods)
   if internal_goods and line.product_id and line.product_id.type!='service' and not line.account_id.somot_pnl_category and not line.product_id.categ_id.somot_pnl_cost_category:unclassified_goods.add(line.product_id.id)
   allocations=self._shares(line,scope,analytic_units,day_by_move,issues)
   shares_by_line[line.id]=allocations;reported[line.id]=category
   raw=-line.balance;allocated=0
   for index,(unit,pct) in enumerate(allocations):
    amount=currency.round(raw*pct/100)
    if index==len(allocations)-1 and abs(sum(p for u,p in allocations)-100)<.0001:amount=raw-allocated
    allocated+=amount;add(unit,category,amount,'ledger',line.move_id.name+' / '+(line.name or ''),ml=line)
  # Eliminate only posted, same-period, expense-on-bill pairs with matching P&L amounts.
  handled=set();matched_pairs=0
  if self.consolidate:
   invoices=all_lines.move_id.filtered(lambda m:m.move_type in ('out_invoice','out_refund') and m.company_id in scope)
   peer_invoices=[]
   for invoice in invoices:
    peers=(invoice.commercial_partner_id.ref_company_ids & scope).filtered(lambda c:c.active and c.root_id!=invoice.company_id.root_id)
    if peers:peer_invoices.append(invoice)
   missing_inv_ids=[inv.id for inv in peer_invoices if inv.auto_invoice_id.move_type not in ('in_invoice','in_refund')]
   pair_by_auto={}
   if missing_inv_ids:
    found_pairs=self.env['account.move'].search([('auto_invoice_id','in',missing_inv_ids),('move_type','in',['in_invoice','in_refund'])],order='id')
    for p in found_pairs:
     pair_by_auto.setdefault(p.auto_invoice_id.id,p)
   pair_ids=list({
    (inv.auto_invoice_id.id if inv.auto_invoice_id.move_type in ('in_invoice','in_refund') else pair_by_auto[inv.id].id)
    for inv in peer_invoices
    if inv.auto_invoice_id.move_type in ('in_invoice','in_refund') or inv.id in pair_by_auto
   })
   if pair_ids:
    self.env['account.move'].browse(pair_ids).fetch(['company_id','state','date'])
   draft_elim_count=0;draft_elim_total=0.0
   for invoice in peer_invoices:
    pair=invoice.auto_invoice_id if invoice.auto_invoice_id.move_type in ('in_invoice','in_refund') else pair_by_auto.get(invoice.id)
    if not pair or pair.company_id not in scope:
     issues.add('Internal invoice %s has no included counterpart bill in scope.'%invoice.name);continue
    if pair.state=='draft':
     if not self.date_from<=pair.date<=self.date_to:
      issues.add('Internal invoice %s and draft bill %s fall in different periods.'%(invoice.name,pair.name or pair.id));continue
     sell=[l for l in lines_by_move.get(invoice.id,()) if l.account_id.account_type in ('income','income_other')]
     if sell and not any(l.id not in reported or sum(p for u,p in shares_by_line.get(l.id,[]))<99.9999 for l in sell):
      for line in sell:
       add(False,reported[line.id],line.balance,'elimination','Eliminate internal trade (draft branch bill) / '+invoice.name,ml=line,pair=invoice)
       draft_elim_total+=abs(line.balance)
      draft_elim_count+=1;matched_pairs+=1;handled.add(pair.id);continue
     issues.add('Internal invoice %s has a draft counterpart bill that could not be eliminated.'%invoice.name);continue
    if pair.state!='posted':
     issues.add('Internal invoice %s has no included posted counterpart bill.'%invoice.name);continue
    handled.add(pair.id)
    if not self.date_from<=pair.date<=self.date_to:
     issues.add('Internal invoice/bill dates fall in different reporting periods: %s.'%invoice.name);continue
    sell=[l for l in lines_by_move.get(invoice.id,()) if l.account_id.account_type in ('income','income_other')]
    buy=[l for l in lines_by_move.get(pair.id,()) if l.account_id.account_type in ('expense','expense_direct_cost','expense_depreciation')]
    if pair.company_id.root_id.somot_pnl_internal_cost_timing!='bill' or not sell or not buy or not currency.is_zero(sum(l.balance for l in sell)+sum(l.balance for l in buy)):
     issues.add('Internal pair %s needs inventory/cost/tax review; automatic elimination was not applied.'%invoice.name);continue
    eligible=sell+buy
    if any(l.id not in reported or sum(p for u,p in shares_by_line.get(l.id,[]))<99.9999 for l in eligible):
     issues.add('Internal pair %s is not fully represented in this report scope.'%invoice.name);continue
    for line in eligible:add(False,reported[line.id],line.balance,'elimination','Eliminate internal trade / '+invoice.name,ml=line,pair=invoice)
    matched_pairs+=1
   for bill in all_lines.move_id.filtered(lambda m:m.move_type in ('in_invoice','in_refund') and m.id not in handled and m.company_id in scope):
    peer=(bill.commercial_partner_id.ref_company_ids & scope).filtered(lambda c:c.active and c.root_id!=bill.company_id.root_id)
    if peer:issues.add('Included internal bill %s has no same-period included selling invoice.'%bill.name)
  if self.consolidate and draft_elim_count:
   notes.add('%s internal CWH invoice(s) (%s) eliminated while counterpart branch bills are still Draft. Post branch bills to finalize branch COGS.'%(draft_elim_count,format_amount(self.env,draft_elim_total,currency)))
  if unclassified_goods:notes.add('%s internal goods product(s) use Other COGS until their product category is mapped to a specific COGS group.'%len(unclassified_goods))
  # B1: Check core OPEX completeness (Labor, Rental, Utilities) when sales exist
  tot_sales_check = sum(sums['sales'].values()) + sum(sums['deductions'].values())
  if tot_sales_check > 100.0:
   missing_opex = []
   for op_code, op_label in (('labor', 'Labor'), ('rental', 'Rental'), ('utilities', 'Utilities')):
    if op_code in _PNL_CATEGORY_CODES:
     if abs(sum(sums[op_code].values())) < 0.01 and op_label not in missing_opex:
      missing_opex.append(op_label)
   if missing_opex:
    issues.add('Incomplete OPEX: missing %s for this period — Operating Profit and Net Margin are provisional.' % ', '.join(missing_opex))
  if not self.consolidate or len(scope.root_id)==1:notes.add('Unit view: internal sales and purchases are retained; no consolidation elimination applied.')
  if managed_moves:notes.add('Posted Revenue Day classification entries are excluded where Firebase management sources are authoritative; no duplicate sales/fees are added.')
  notes.add('Confirmed management sales plus other posted P&L entries. Draft bills and unconfirmed sales are excluded. Treasury collections, payments and offsets are balance-sheet entries and do not create profit.')
  notes.add('Temporary cost basis: internal goods are expensed on posted bills. Inventory/cost pairs that do not fit this basis require review.')
  notes.add('HO analytic allocations require the HO ledger to remain selected; choose the branch in Units / Companies while keeping HO selected for a branch view including shared costs.')
  notes.add('A zero cost means no classified posted amount in this scope; it does not certify that inventory, payroll or expense closing is complete.')
  notes.add('This is a management P&L. It does not post or change accounting entries. Review generic expense classifications and unlinked duplicate POS bookings separately.')
  def row(code):return {str(unit.id):currency.round(sums[code].get(unit.id,0)) for unit in scope}|{'elimination':currency.round(sums[code].get(0,0)),'total':currency.round(sum(sums[code].values()))}
  if skip_inventory:
   inventory={};operational={};supplies={}
  else:
   inventory=self._inventory_pnl_context(scope,issues,notes)
   operational=self._operational_cogs_context(scope,issues,notes)
   if operational:
    inventory=operational['inventory']
    details=[d for d in details if d['category'] not in COGS]
    details.extend(operational['details'])
  matrix={code:row(code) for code,name in PNL_CATEGORIES}
  if not skip_inventory:
   supplies=self._supplies_breakdown(scope,details,issues,notes)
   matrix.update(supplies)
   if supplies:
    for key,amount in supplies['supplies_consumed'].items():
     if amount is not None and not currency.is_zero(amount+matrix['operating_supplies'][key]):
      issues.add('Operating Supplies consumption differs from posted expense. Review the inventory adjustments and allocations.')
  if operational:
   for code,values in operational['matrix'].items():
    matrix[code]={str(u.id):values.get(u.id,0) for u in scope}|{'elimination':0,'total':sum(values.values()) if all(v is not None for v in values.values()) else None}
   if operational.get('consolidation_pending'):
    for code in COGS:matrix[code]['total']=None;matrix[code]['elimination']=None
  for code,values in inventory.items():
   matrix[code]={str(u.id):values.get(u.id,0) for u in scope}|{'elimination':0,'total':sum(values.values()) if all(v is not None for v in values.values()) else None}
  def total(name,codes):
   matrix[name]={key:(currency.round(sum(matrix[c][key] for c in codes)) if all(matrix[c][key] is not None for c in codes) else None) for key in [str(u.id) for u in scope]+['elimination','total']}
  if inventory:
   matrix['inventory_purchases']={key:(sum(matrix[c][key] for c in COGS)-matrix['inventory_beginning'][key]-matrix['inventory_ending'][key]) if matrix['inventory_beginning'][key] is not None and matrix['inventory_ending'][key] is not None and all(matrix[c][key] is not None for c in COGS) else None for key in matrix['inventory_beginning']}
  total('net_sales',['sales','deductions']);total('total_cogs',COGS);total('gross_profit',['net_sales','total_cogs']);total('total_opex',OPEX)
  total('ebit',['gross_profit','total_opex']);total('pre_tax',['ebit','other_income','interest']);total('net_result',['pre_tax','income_tax'])
  ratios={'cogs_ratio':('total_cogs',-1),'gross_margin':('gross_profit',1),'opex_ratio':('total_opex',-1),'operating_margin':('ebit',1)}
  for name,(numerator,sign) in ratios.items():
   matrix[name]={key:(matrix[numerator][key]*sign/matrix['net_sales'][key] if key!='elimination' and matrix[numerator][key] is not None and matrix['net_sales'][key] is not None and not currency.is_zero(matrix['net_sales'][key]) else None) for key in matrix['net_sales']}
  sorted_issues=sorted(issues);sorted_notes=sorted(notes)
  payload={'matrix':matrix,'units':{str(c.id):c.name for c in scope},'matched_internal_pairs':matched_pairs,'issues':sorted_issues,'notes':sorted_notes}
  return {
   'scope':scope,'currency':currency,'matrix':matrix,'details':details,'payload':payload,
   'issues':sorted_issues,'notes':sorted_notes,'matched_pairs':matched_pairs,
   'inventory':inventory,'operational':operational,'supplies':supplies,'ratios':ratios,
   'report':self,
  }

 def action_generate(self):
  self.ensure_one()
  # A period report is regenerated, never appended, so repeated clicks do not duplicate results.
  if self.line_ids:self.line_ids.unlink()
  data=self._compute_pnl_data()
  scope=data['scope'];currency=data['currency'];matrix=data['matrix'];details=data['details']
  issues=data['issues'];notes=data['notes'];payload=data['payload']
  inventory=data['inventory'];operational=data['operational'];supplies=data['supplies'];ratios=data['ratios']
  labels=dict(PNL_CATEGORIES);labels.update({'net_sales':'Net Sales','total_cogs':'Total COGS','gross_profit':'Gross Profit','total_opex':'Total Operating Expenses','ebit':'Operating Income (EBIT)','pre_tax':'Pre-tax Income','net_result':'Net Result' if not issues else 'Provisional Net Result'})
  labels.update({'cogs_ratio':'COGS / Net Sales','gross_margin':'Gross Margin','opex_ratio':'OPEX / Net Sales','operating_margin':'Operating Margin'})
  if inventory:labels['total_cogs']='Provisional COGS' if issues else 'Closed COGS'
  if operational:labels['total_cogs']='Estimated COGS';labels['net_result']='Estimated Net Result — Review Required'
  labels.update({'inventory_beginning':'Beginning Inventory (cost)','inventory_purchases':'Purchases / Other COGS Movements','inventory_ending':'Less: Ending Inventory'})
  if operational:labels['inventory_purchases']='Received Value (estimated cost)'
  ordered=['sales','deductions','net_sales']+(['inventory_beginning','inventory_purchases','inventory_ending'] if inventory else [])+COGS+['total_cogs','cogs_ratio','gross_profit','gross_margin']+OPEX+['total_opex','opex_ratio','ebit','operating_margin','other_income','interest','pre_tax','income_tax','net_result']
  if supplies:
   labels.update({'supplies_beginning':'Beginning Inventory','supplies_purchases':'Purchases / Other Movements',
                  'supplies_ending':'Less: Ending Inventory','supplies_consumed':'Operating Supplies Consumed',
                  'operating_supplies':'Operating Supplies — Posted P&L Impact'})
   ordered.remove('operating_supplies')
   index=ordered.index('total_opex')
   ordered[index:index]=list(supplies)+['operating_supplies']
  head='<th>Category</th>'+''.join('<th class="text-end">%s</th>'%escape(c.name+' — Shared' if c==c.root_id and c.child_ids else c.name) for c in scope)+'<th class="text-end">Eliminations</th><th class="text-end">Selected Total</th>'
  body=[]
  def display(value,code):
   if code in ratios:return 'n.a.' if value is None else '{:.1%}'.format(value)
   if code=='supplies_consumed' and value is None:return 'Provisional'
   if value is None:return 'Insufficient data' if operational else 'Not closed'
   # Inventory details use cost magnitudes. Keep signed ledger values in the matrix.
   if code in ('inventory_beginning','inventory_purchases') and value:value=-value
   return format_amount(self.env,value,currency)
  for code in ordered:
   highlight=code in ('net_sales','total_cogs','gross_profit','total_opex','ebit','pre_tax','net_result','supplies_consumed')
   cells=''.join('<td class="text-end text-nowrap">%s</td>'%escape(display(matrix[code][str(c.id)],code)) for c in scope)
   cells+='<td class="text-end text-nowrap">%s</td><td class="text-end text-nowrap">%s</td>'%(escape(display(matrix[code]['elimination'],code)),escape(display(matrix[code]['total'],code)))
   if code==('inventory_beginning' if inventory else 'cogs_processed'):body.append('<tr class="sm-pnl-section"><th colspan="%s">Cost of Goods Sold</th></tr>'%(len(scope)+3))
   if code=='labor':body.append('<tr class="sm-pnl-section"><th colspan="%s">Operating Expenses</th></tr>'%(len(scope)+3))
   if code=='supplies_beginning':body.append('<tr class="sm-pnl-section"><th colspan="%s">Operating Supplies</th></tr>'%(len(scope)+3))
   label=labels[code].replace('COGS — ','')
   body.append('<tr%s><td>%s</td>%s</tr>'%(' class="sm-pnl-subtotal sm-pnl-final"' if code=='net_result' else (' class="sm-pnl-subtotal"' if highlight else ''),escape(label),cells))
  report_html='<div class="table-responsive sm-pnl-table-wrap"><table class="table table-sm table-hover sm-pnl-report-table"><thead><tr>'+head+'</tr></thead><tbody>'+''.join(body)+'</tbody></table></div>'
  self.write({
   'currency_id':currency.id,
   'line_ids':[Command.create(d) for d in details],
   'totals_json':json.dumps(payload),
   'notice':'\n'.join(['REVIEW: '+i for i in issues]+notes),
   'scope_status':'review' if issues else 'ready',
   'generated_at':fields.Datetime.now(),
   'report_html':report_html,
  })
  return {'type':'ir.actions.act_window','res_model':self._name,'res_id':self.id,'view_mode':'form','target':'current','context':{'allowed_company_ids':self.env.companies.ids}}

 def action_review_sales(self):
  self.ensure_one();scope=self._access_and_scope()
  expanded=self.env.companies|self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
  if not self.env.su and expanded-self.env.user.company_ids:raise AccessError('Select only authorized units.')
  return {'type':'ir.actions.act_window','name':'Sales Sources to Review','res_model':'somot.revenue.firebase.source','view_mode':'list,form',
   'domain':[('company_id','in',scope.root_id.filtered(lambda c:c.somot_pnl_source=='management').ids),('branch_id','in',scope.ids),('date','>=',self.date_from),('date','<=',self.date_to),'|',('management_ids','not any',[('state','=','confirmed')]),('state','in',['changed','missing'])],
   'context':{'create':False,'allowed_company_ids':expanded.ids}}

 def action_open_details(self):
  self.ensure_one();self.check_access('read')
  if not self.generated_at:raise UserError('Generate the P&L for the current filters first.')
  expanded=self.env.companies|self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
  if not self.env.su and expanded-self.env.user.company_ids:raise AccessError('Select only authorized units.')
  return {'type':'ir.actions.act_window','name':'P&L Source Detail','res_model':'somot.pnl.report.line','view_mode':'list,pivot,form','search_view_id':self.env.ref('somot_revenue_control.pnl_source_search').id,'domain':[('report_id','=',self.id)],'context':{'create':False,'allowed_company_ids':expanded.ids}}

 @api.model
 def _pnl_currency_payload(self, currency):
  return {
   'symbol': currency.symbol,
   'position': currency.position,
   'digits': currency.decimal_places or 2,
   'name': currency.name,
  }

 @api.model
 def _pnl_display_value(self, code, value):
  if value is None:
   return None
  if code in _INVERT_DISPLAY_CODES and value:
   return -value
  return value

 @api.model
 def get_pnl_matrix_options(self):
  self.env[self._name].check_access('write')
  if not self.env.su and not self.env.user.has_group('account.group_account_user'):
   raise AccessError('Full accounting access is required.')
  available = self.env['res.company'].search([('id', 'child_of', self.env.companies.ids)])
  if not self.env.su:
   available = available & self.env.user.company_ids
  companies = [{
   'id': c.id,
   'name': c.name,
   'parent_id': c.parent_id.id or False,
   'is_root': not bool(c.parent_id),
  } for c in available]
  default_companies = self.env.companies & available
  if not self.env.su:
   default_companies = default_companies.filtered(
    lambda c: not (self.env['res.company'].search([('id', 'child_of', c.id)]) - self.env.user.company_ids)
   )
  if not default_companies:
   default_companies = available
  today = fields.Date.context_today(self)
  currency = (default_companies[:1] or self.env.company).currency_id
  return {
   'companies': companies,
   'default_company_ids': default_companies.ids,
   'years': [today.year, today.year - 1],
   'default_year': today.year,
   'default_date_from': str(today.replace(day=1)),
   'default_date_to': str(today),
   'currency': self._pnl_currency_payload(currency),
  }

 @api.model
 def get_pnl_matrix_data(self, params=None):
  params = params or {}
  mode = params.get('mode') or 'months'
  if mode not in ('months', 'units'):
   raise UserError('Invalid P&L matrix mode.')
  today = fields.Date.context_today(self)
  year = int(params.get('year') or today.year)
  if year < 2000 or year > 2100:
   raise UserError('Invalid reporting year.')
  date_from = fields.Date.to_date(params.get('date_from')) if params.get('date_from') else today.replace(day=1)
  date_to = fields.Date.to_date(params.get('date_to')) if params.get('date_to') else today
  consolidate = bool(params.get('consolidate', True))
  raw_company_ids = params.get('company_ids')
  company_ids = [int(x) for x in raw_company_ids] if raw_company_ids else list(self.env.companies.ids)

  probe_from = date(year, 1, 1) if mode == 'months' else date_from
  probe_to = date(year, 12, 31) if mode == 'months' else date_to
  probe = self.new({
   'date_from': probe_from,
   'date_to': probe_to,
   'company_ids': [Command.set(company_ids)],
   'consolidate': consolidate,
  })
  scope = probe._access_and_scope()
  expanded = self.env.companies | self.env['res.company'].search([('id', 'child_of', self.env.companies.ids)])
  if not self.env.su and expanded - self.env.user.company_ids:
   raise AccessError('Some descendant branches are not assigned to your user. Select only authorized units.')
  if expanded.currency_id != scope.currency_id:
   raise UserError('All selected ledgers must use the reporting currency. Deselect foreign-currency companies before generating this report.')
  currency = scope.currency_id
  env_scoped = self.env(context=dict(self.env.context, allowed_company_ids=expanded.ids))

  columns = []
  col_data_map = {}
  total_data = None

  if mode == 'months':
   for m in range(1, 13):
    m_start = date(year, m, 1)
    m_end = date(year, m, calendar.monthrange(year, m)[1])
    col_key = f'{year}-{m:02d}'
    quarter = f'Q{(m - 1) // 3 + 1} {year}'
    if m_start > today:
     col_data_map[col_key] = None
     columns.append({
      'key': col_key,
      'label': calendar.month_abbr[m],
      'full_label': f'{calendar.month_name[m]} {year}',
      'quarter': quarter,
      'state': 'future',
      'date_from': str(m_start),
      'date_to': str(m_end),
      'issue_count': 0,
     })
    else:
     eff_end = min(m_end, today)
     m_rec = self.new({
      'date_from': m_start,
      'date_to': eff_end,
      'company_ids': [Command.set(company_ids)],
      'consolidate': consolidate,
     })
     m_data = m_rec._compute_pnl_data()
     col_data_map[col_key] = m_data
     issue_count = len(m_data['issues'])
     col_state = 'provisional' if (issue_count or m_end >= today) else 'closed'
     columns.append({
      'key': col_key,
      'label': calendar.month_abbr[m],
      'full_label': f'{calendar.month_name[m]} {year}',
      'quarter': quarter,
      'state': col_state,
      'date_from': str(m_start),
      'date_to': str(eff_end),
      'issue_count': issue_count,
     })
   ytd_start = date(year, 1, 1)
   if ytd_start <= today:
    ytd_end = min(date(year, 12, 31), today)
    ytd_rec = self.new({
     'date_from': ytd_start,
     'date_to': ytd_end,
     'company_ids': [Command.set(company_ids)],
     'consolidate': consolidate,
    })
    total_data = ytd_rec._compute_pnl_data()
    eff_date_from, eff_date_to = ytd_start, ytd_end
   else:
    eff_date_from, eff_date_to = date(year, 1, 1), date(year, 12, 31)
   closed_cols = [c for c in columns if c['state'] == 'closed']
   closed_through = closed_cols[-1]['full_label'] if closed_cols else None
  else:
   u_rec = self.new({
    'date_from': date_from,
    'date_to': date_to,
    'company_ids': [Command.set(company_ids)],
    'consolidate': consolidate,
   })
   total_data = u_rec._compute_pnl_data()
   scope = total_data['scope']
   eff_date_from, eff_date_to = date_from, date_to
   u_issue_count = len(total_data['issues'])
   u_state = 'provisional' if u_issue_count else 'closed'
   for unit in scope:
    unit_label = unit.name + ' — Shared' if unit == unit.root_id and unit.child_ids else unit.name
    columns.append({
     'key': str(unit.id),
     'label': unit_label,
     'full_label': unit_label,
     'quarter': 'Business Units',
     'state': u_state,
     'date_from': str(date_from),
     'date_to': str(date_to),
     'unit_id': unit.id,
     'is_elimination': False,
     'issue_count': u_issue_count,
    })
   if consolidate and len(scope) > 1:
    columns.append({
     'key': 'elimination',
     'label': 'Eliminations',
     'full_label': 'Internal Eliminations',
     'quarter': 'Consolidation',
     'state': 'closed',
     'date_from': str(date_from),
     'date_to': str(date_to),
     'unit_id': False,
     'is_elimination': True,
     'issue_count': 0,
    })
   closed_through = str(date_to) if not total_data['issues'] else None

  quarters = []
  for col in columns:
   if quarters and quarters[-1]['label'] == col['quarter']:
    quarters[-1]['span'] += 1
    quarters[-1]['keys'].append(col['key'])
   else:
    quarters.append({'label': col['quarter'], 'span': 1, 'keys': [col['key']]})

  col_keys = [c['key'] for c in columns]
  active_col_keys = [c['key'] for c in columns if c['state'] != 'future']
  all_datasets = [d for d in list(col_data_map.values()) + [total_data] if d is not None]
  has_inventory = any(bool(d['inventory']) for d in all_datasets)
  has_operational = any(bool(d['operational']) for d in all_datasets)
  has_supplies = any(bool(d['supplies']) for d in all_datasets)
  issues = total_data['issues'] if total_data else []
  notes = total_data['notes'] if total_data else []
  matched_pairs = total_data['matched_pairs'] if total_data else 0
  scope_status = ('review' if issues else 'ready') if total_data else 'draft'

  def get_raw_val(code, col_key):
   if code == 'other_and_tax':
    parts = [get_raw_val(c, col_key) for c in ('other_income', 'interest', 'income_tax')]
    return None if any(v is None for v in parts) else currency.round(sum(parts))
   if mode == 'months':
    ds = col_data_map.get(col_key)
    if not ds:
     return None
    return self._pnl_display_value(code, (ds['matrix'].get(code) or {}).get('total'))
   if not total_data:
    return None
   return self._pnl_display_value(code, (total_data['matrix'].get(code) or {}).get(col_key))

  def get_raw_total(code):
   if code == 'other_and_tax':
    parts = [get_raw_total(c) for c in ('other_income', 'interest', 'income_tax')]
    return None if any(v is None for v in parts) else currency.round(sum(parts))
   if not total_data:
    return None
   return self._pnl_display_value(code, (total_data['matrix'].get(code) or {}).get('total'))

  ns_vals = {k: get_raw_val('net_sales', k) for k in col_keys}
  ns_total = get_raw_total('net_sales')

  # Batch-resolve management channels and ledger accounts in 2 queries total (zero N+1, zero sudo).
  all_mgmt_ids = set()
  all_ml_ids = set()
  for ds in all_datasets:
   for d in ds['details']:
    if d.get('management_id'):
     all_mgmt_ids.add(d['management_id'])
    elif d.get('move_line_id'):
     all_ml_ids.add(d['move_line_id'])

  mgmt_channel_map = {}
  channel_labels = dict(env_scoped['somot.revenue.management']._fields['channel'].selection)
  if all_mgmt_ids:
   for rec in env_scoped['somot.revenue.management'].browse(list(all_mgmt_ids)).read(['channel']):
    if rec.get('channel'):
     mgmt_channel_map[rec['id']] = rec['channel']

  ml_account_map = {}
  account_meta = {}
  if all_ml_ids:
   ml_rows = env_scoped['account.move.line'].browse(list(all_ml_ids)).read(['account_id'])
   acc_ids = {r['account_id'][0] for r in ml_rows if r.get('account_id')}
   if acc_ids:
    for acc in env_scoped['account.account'].browse(list(acc_ids)).read(['code', 'name']):
     account_meta[acc['id']] = (acc.get('code') or '', acc.get('name') or '')
   for r in ml_rows:
    if r.get('account_id'):
     aid = r['account_id'][0]
     if aid in account_meta:
      ml_account_map[r['id']] = aid

  # Index detail contributions by (category, child_type, child_id) -> per-column and total sums.
  child_col_sums = defaultdict(lambda: defaultdict(float))
  child_tot_sums = defaultdict(float)

  def _detail_child_key(d):
   mid = d.get('management_id')
   if mid and mid in mgmt_channel_map:
    return ('channel', mgmt_channel_map[mid])
   mlid = d.get('move_line_id')
   if mlid and mlid in ml_account_map:
    return ('account', ml_account_map[mlid])
   return None

  if mode == 'months':
   for col_key, ds in col_data_map.items():
    if not ds:
     continue
    for d in ds['details']:
     ck = _detail_child_key(d)
     if ck:
      child_col_sums[(d['category'], ck[0], ck[1])][col_key] += d['amount']
   if total_data:
    for d in total_data['details']:
     ck = _detail_child_key(d)
     if ck:
      child_tot_sums[(d['category'], ck[0], ck[1])] += d['amount']
  elif total_data:
   col_key_set = set(col_keys)
   for d in total_data['details']:
    ck = _detail_child_key(d)
    if not ck:
     continue
    target_col = str(d['unit_id']) if d.get('unit_id') else 'elimination'
    full_key = (d['category'], ck[0], ck[1])
    if target_col in col_key_set:
     child_col_sums[full_key][target_col] += d['amount']
    child_tot_sums[full_key] += d['amount']

  children_by_cat = defaultdict(set)
  for (cat, ctype, cid) in set(child_col_sums.keys()) | set(child_tot_sums.keys()):
   children_by_cat[cat].add((ctype, cid))

  def compute_pct_of_sales(vals, tot_val, is_percent):
   if is_percent:
    return {k: None for k in col_keys}, None
   pct_map = {}
   for k in col_keys:
    v = vals.get(k)
    ns = ns_vals.get(k)
    if k == 'elimination' or v is None or ns is None or currency.is_zero(ns):
     pct_map[k] = None
    else:
     pct_map[k] = round((v / ns) * 100.0, 2)
   if tot_val is None or ns_total is None or currency.is_zero(ns_total):
    tot_pct = None
   else:
    tot_pct = round((tot_val / ns_total) * 100.0, 2)
   return pct_map, tot_pct

  def compute_mom_pct(code, vals, positive_is_good):
   if mode != 'months':
    return {k: None for k in col_keys}
   mom = {}
   invert_delta = (not positive_is_good) and (code not in _POSITIVE_MAGNITUDE_CODES)
   for idx, k in enumerate(col_keys):
    if idx == 0:
     mom[k] = None
     continue
    curr = vals.get(k)
    prev = vals.get(col_keys[idx - 1])
    if curr is None or prev is None or currency.is_zero(prev):
     mom[k] = None
    else:
     delta = -(curr - prev) if invert_delta else (curr - prev)
     mom[k] = round((delta / abs(prev)) * 100.0, 2)
   return mom

  def compute_status(code, vals, tot_val):
   if not total_data:
    return 'Not closed', 'neutral'
   if tot_val is None:
    if has_operational:
     return 'Insufficient data', 'warning'
    if code == 'supplies_consumed':
     return 'Provisional', 'warning'
    return 'Not closed', 'warning'
   if any(vals.get(k) is None for k in active_col_keys):
    return 'Partial', 'warning'
   if issues:
    return 'Provisional', 'warning'
   return 'Closed', 'success'

  def make_row(
   row_id, code, label, row_type, vals, tot_val,
   icon=None, positive_is_good=True, is_percent=False,
   subtitle='', drillable=False, child_type=None, child_id=None, children=None,
  ):
   pct_map, tot_pct = compute_pct_of_sales(vals, tot_val, is_percent)
   mom_map = compute_mom_pct(code, vals, positive_is_good)
   badge, tone = compute_status(code, vals, tot_val)
   return {
    'id': row_id,
    'code': code,
    'label': label,
    'subtitle': subtitle,
    'row_type': row_type,
    'icon': icon,
    'positive_is_good': positive_is_good,
    'is_percent': is_percent,
    'values': vals,
    'pct_of_sales': pct_map,
    'mom_pct': mom_map,
    'total': tot_val,
    'total_pct_of_sales': tot_pct,
    'status_badge': badge,
    'status_tone': tone,
    'drillable': drillable,
    'child_type': child_type,
    'child_id': child_id,
    'children': children if children is not None else [],
   }

  def build_category_children(cat, parent_vals, parent_tot, positive_is_good):
   entries = list(children_by_cat.get(cat, ()))
   if not entries:
    return []
   def _sort_key(item):
    ctype, cid = item
    if ctype == 'channel':
     order = _CHANNEL_ORDER.index(cid) if cid in _CHANNEL_ORDER else 99
     return (0, order, str(cid))
    acc_code, acc_name = account_meta.get(cid, ('', ''))
    return (1, acc_code, acc_name)
   entries.sort(key=_sort_key)
   result = []
   for ctype, cid in entries:
    full_key = (cat, ctype, cid)
    col_map = child_col_sums.get(full_key, {})
    c_vals = {}
    has_nonzero = False
    for c in columns:
     k = c['key']
     if c['state'] == 'future' or parent_vals.get(k) is None:
      c_vals[k] = None
     else:
      v = currency.round(col_map.get(k, 0.0))
      if not currency.is_zero(v):
       has_nonzero = True
      c_vals[k] = v
    if parent_tot is None:
     c_tot = None
    else:
     c_tot = currency.round(child_tot_sums.get(full_key, 0.0))
     if not currency.is_zero(c_tot):
      has_nonzero = True
    if not has_nonzero:
     continue
    if ctype == 'channel':
     c_label = channel_labels.get(cid, str(cid))
     c_sub = 'Confirmed sales channel'
     c_row_id = f'{cat}_ch_{cid}'
    else:
     acc_code, acc_name = account_meta.get(cid, ('', f'Account {cid}'))
     c_label = f'{acc_code} {acc_name}'.strip()
     c_sub = 'Ledger account'
     c_row_id = f'{cat}_acc_{cid}'
    result.append(make_row(
     row_id=c_row_id,
     code=cat,
     label=c_label,
     row_type='item',
     vals=c_vals,
     tot_val=c_tot,
     icon=None,
     positive_is_good=positive_is_good,
     subtitle=c_sub,
     drillable=True,
     child_type=ctype,
     child_id=cid,
     children=[],
    ))
   return result

  cat_labels = dict(PNL_CATEGORIES)

  def build_cat_row(cat, positive_is_good=False, label_override=None, drillable=True):
   vals = {k: get_raw_val(cat, k) for k in col_keys}
   tot = get_raw_total(cat)
   kids = build_category_children(cat, vals, tot, positive_is_good) if drillable else []
   label = label_override or cat_labels[cat].replace('COGS — ', '')
   subtitle = f'{len(kids)} breakdown{"s" if len(kids) != 1 else ""}' if kids else ''
   return make_row(
    row_id=cat,
    code=cat,
    label=label,
    row_type='item',
    vals=vals,
    tot_val=tot,
    positive_is_good=positive_is_good,
    subtitle=subtitle,
    drillable=drillable,
    children=kids,
   )

  # 1. Net Sales group
  sales_children = [
   build_cat_row('sales', positive_is_good=True),
   build_cat_row('deductions', positive_is_good=False),
  ]
  grp_net_sales = make_row(
   row_id='grp_net_sales',
   code='net_sales',
   label='Net Sales',
   row_type='group',
   vals=ns_vals,
   tot_val=ns_total,
   icon='sales',
   positive_is_good=True,
   subtitle=f'{len(sales_children)} lines',
   drillable=True,
   children=sales_children,
  )

  # 2. Cost of Goods Sold group
  cogs_children = []
  if has_inventory:
   inv_rows = [
    ('inventory_beginning', 'Beginning Inventory (cost)', False),
    ('inventory_purchases', 'Received Value (estimated cost)' if has_operational else 'Purchases / Other COGS Movements', False),
    ('inventory_ending', 'Less: Ending Inventory', True),
   ]
   for inv_code, inv_label, inv_pos_good in inv_rows:
    cogs_children.append(make_row(
     row_id=inv_code,
     code=inv_code,
     label=inv_label,
     row_type='item',
     vals={k: get_raw_val(inv_code, k) for k in col_keys},
     tot_val=get_raw_total(inv_code),
     positive_is_good=inv_pos_good,
     subtitle='Inventory valuation',
     drillable=False,
    ))
  for cogs_code in COGS:
   cogs_children.append(build_cat_row(cogs_code, positive_is_good=False))
  cogs_vals = {k: get_raw_val('total_cogs', k) for k in col_keys}
  cogs_tot = get_raw_total('total_cogs')
  cogs_pct = round(abs(cogs_tot) / ns_total, 4) if (cogs_tot is not None and ns_total is not None and not currency.is_zero(ns_total)) else None
  cogs_label = 'Estimated COGS' if has_operational else (('Provisional COGS' if issues else 'Closed COGS') if has_inventory else 'Cost of Goods Sold')
  grp_cogs = make_row(
   row_id='grp_cogs',
   code='total_cogs',
   label=cogs_label,
   row_type='group',
   vals=cogs_vals,
   tot_val=cogs_tot,
   icon='cogs',
   positive_is_good=False,
   subtitle=f'{cogs_pct:.1%} of net sales' if cogs_pct is not None else f'{len(cogs_children)} lines',
   drillable=True,
   children=cogs_children,
  )

  # 3. Gross Margin subtotal
  gp_vals = {k: get_raw_val('gross_profit', k) for k in col_keys}
  gp_tot = get_raw_total('gross_profit')
  gp_pct = (gp_tot / ns_total) if (gp_tot is not None and ns_total is not None and not currency.is_zero(ns_total)) else None
  row_gross_profit = make_row(
   row_id='gross_profit',
   code='gross_profit',
   label='GROSS MARGIN',
   row_type='subtotal',
   vals=gp_vals,
   tot_val=gp_tot,
   positive_is_good=True,
   subtitle=f'{gp_pct:.1%} of net sales' if gp_pct is not None else 'n.a.',
   drillable=False,
  )

  # 4. Operating Expenses group
  opex_children = []
  for opex_code in OPEX:
   if opex_code == 'operating_supplies' and has_supplies:
    continue
   opex_children.append(build_cat_row(opex_code, positive_is_good=False))
  if has_supplies:
   sup_children = []
   for sup_code, sup_label, sup_pos in [
    ('supplies_beginning', 'Beginning Inventory', False),
    ('supplies_purchases', 'Purchases / Other Movements', False),
    ('supplies_ending', 'Less: Ending Inventory', True),
    ('supplies_consumed', 'Operating Supplies Consumed', False),
   ]:
    sup_children.append(make_row(
     row_id=sup_code,
     code=sup_code,
     label=sup_label,
     row_type='subtotal' if sup_code == 'supplies_consumed' else 'item',
     vals={k: get_raw_val(sup_code, k) for k in col_keys},
     tot_val=get_raw_total(sup_code),
     positive_is_good=sup_pos,
     subtitle='Operating supplies',
     drillable=False,
    ))
   sup_children.append(build_cat_row(
    'operating_supplies',
    positive_is_good=False,
    label_override='Operating Supplies — Posted P&L Impact',
   ))
   opex_children.append(make_row(
    row_id='grp_supplies',
    code='supplies_consumed',
    label='Operating Supplies',
    row_type='group',
    vals={k: get_raw_val('operating_supplies', k) for k in col_keys},
    tot_val=get_raw_total('operating_supplies'),
    icon='supplies',
    positive_is_good=False,
    subtitle=f'{len(sup_children)} lines',
    drillable=True,
    children=sup_children,
   ))
  opex_vals = {k: get_raw_val('total_opex', k) for k in col_keys}
  opex_tot = get_raw_total('total_opex')
  opex_pct = round(abs(opex_tot) / ns_total, 4) if (opex_tot is not None and ns_total is not None and not currency.is_zero(ns_total)) else None
  grp_opex = make_row(
   row_id='grp_opex',
   code='total_opex',
   label='Operating Expenses',
   row_type='group',
   vals=opex_vals,
   tot_val=opex_tot,
   icon='opex',
   positive_is_good=False,
   subtitle=f'{opex_pct:.1%} of net sales' if opex_pct is not None else f'{len(opex_children)} lines',
   drillable=True,
   children=opex_children,
  )

  # 5. Operating Income (EBIT) subtotal
  ebit_vals = {k: get_raw_val('ebit', k) for k in col_keys}
  ebit_tot = get_raw_total('ebit')
  ebit_pct = (ebit_tot / ns_total) if (ebit_tot is not None and ns_total is not None and not currency.is_zero(ns_total)) else None
  row_ebit = make_row(
   row_id='ebit',
   code='ebit',
   label='OPERATING INCOME (EBIT)',
   row_type='subtotal',
   vals=ebit_vals,
   tot_val=ebit_tot,
   positive_is_good=True,
   subtitle=f'{ebit_pct:.1%} operating margin' if ebit_pct is not None else 'n.a.',
   drillable=False,
  )

  # 6. Other Income, Interest & Tax group
  other_children = [
   build_cat_row('other_income', positive_is_good=True),
   build_cat_row('interest', positive_is_good=False),
   make_row(
    row_id='pre_tax',
    code='pre_tax',
    label='Pre-tax Income',
    row_type='subtotal',
    vals={k: get_raw_val('pre_tax', k) for k in col_keys},
    tot_val=get_raw_total('pre_tax'),
    positive_is_good=True,
    subtitle='',
    drillable=False,
   ),
   build_cat_row('income_tax', positive_is_good=False),
  ]
  other_vals = {k: get_raw_val('other_and_tax', k) for k in col_keys}
  other_tot = get_raw_total('other_and_tax')
  grp_other = make_row(
   row_id='grp_other',
   code='other_and_tax',
   label='Other Income, Interest & Tax',
   row_type='group',
   vals=other_vals,
   tot_val=other_tot,
   icon='other',
   positive_is_good=True,
   subtitle=f'{len(other_children)} lines',
   drillable=True,
   children=other_children,
  )

  # 7. Net Result final subtotal
  net_vals = {k: get_raw_val('net_result', k) for k in col_keys}
  net_tot = get_raw_total('net_result')
  net_pct = (net_tot / ns_total) if (net_tot is not None and ns_total is not None and not currency.is_zero(ns_total)) else None
  if has_operational:
   net_subtitle = 'Estimated — Review Required'
  elif issues:
   net_subtitle = f'{net_pct:.1%} net margin · Provisional' if net_pct is not None else 'Provisional — Review Required'
  else:
   net_subtitle = f'{net_pct:.1%} net margin' if net_pct is not None else 'n.a.'
  row_net_result = make_row(
   row_id='net_result',
   code='net_result',
   label='NET RESULT',
   row_type='subtotal',
   vals=net_vals,
   tot_val=net_tot,
   positive_is_good=True,
   subtitle=net_subtitle,
   drillable=False,
  )

  rows = [
   grp_net_sales,
   grp_cogs,
   row_gross_profit,
   grp_opex,
   row_ebit,
   grp_other,
   row_net_result,
  ]

  row_lookup = {
   'net_sales': grp_net_sales,
   'gross_profit': row_gross_profit,
   'total_cogs': grp_cogs,
   'total_opex': grp_opex,
   'ebit': row_ebit,
   'net_result': row_net_result,
  }
  chart_metrics = []
  for m_key, m_label, m_pos in [
   ('net_sales', 'Net Sales', True),
   ('gross_profit', 'Gross Margin', True),
   ('total_cogs', 'Total COGS', False),
   ('total_opex', 'Operating Expenses', False),
   ('ebit', 'Operating Income (EBIT)', True),
   ('net_result', 'Net Result', True),
  ]:
   r = row_lookup[m_key]
   chart_metrics.append({
    'key': m_key,
    'label': m_label,
    'positive_is_good': m_pos,
    'total': r['total'],
    'margin_pct': r['total_pct_of_sales'],
    'bars': [{
     'key': c['key'],
     'label': c['label'],
     'value': r['values'].get(c['key']),
     'state': c['state'],
    } for c in columns],
   })

  kpis = {}
  for k_key, k_label, k_pos in [
   ('net_sales', 'Net Sales', True),
   ('gross_profit', 'Gross Profit', True),
   ('total_opex', 'Operating Expenses', False),
   ('ebit', 'Operating Income (EBIT)', True),
   ('net_result', 'Net Result', True),
  ]:
   r = row_lookup[k_key]
   kpis[k_key] = {
    'key': k_key,
    'label': k_label,
    'value': r['total'],
    'pct_of_sales': r['total_pct_of_sales'],
    'positive_is_good': k_pos,
    'status_badge': r['status_badge'],
    'status_tone': r['status_tone'],
   }

  unit_summary = []
  if total_data:
   t_matrix = total_data['matrix']
   for u in total_data['scope']:
    uk = str(u.id)
    u_label = u.name + ' — Shared' if u == u.root_id and u.child_ids else u.name
    unit_summary.append({
     'id': u.id,
     'name': u.name,
     'label': u_label,
     'net_sales': (t_matrix.get('net_sales') or {}).get(uk),
     'total_cogs': (t_matrix.get('total_cogs') or {}).get(uk),
     'gross_profit': (t_matrix.get('gross_profit') or {}).get(uk),
     'total_opex': (t_matrix.get('total_opex') or {}).get(uk),
     'ebit': (t_matrix.get('ebit') or {}).get(uk),
     'net_result': (t_matrix.get('net_result') or {}).get(uk),
     'gross_margin': (t_matrix.get('gross_margin') or {}).get(uk),
     'operating_margin': (t_matrix.get('operating_margin') or {}).get(uk),
    })

  return {
   'mode': mode,
   'year': year,
   'date_from': str(eff_date_from),
   'date_to': str(eff_date_to),
   'consolidate': consolidate,
   'company_ids': company_ids,
   'currency': self._pnl_currency_payload(currency),
   'columns': columns,
   'quarters': quarters,
   'rows': rows,
   'chart_metrics': chart_metrics,
   'scope_status': scope_status,
   'issues': issues,
   'notes': notes,
   'matched_internal_pairs': matched_pairs,
   'closed_through': closed_through,
   'unit_summary': unit_summary,
   'kpis': kpis,
  }

 @api.model
 def action_pnl_cell_drilldown(self, params=None):
  params = params or {}
  action_type = params.get('action_type') or 'source_detail'
  today = fields.Date.context_today(self)
  date_from = fields.Date.to_date(params.get('date_from')) if params.get('date_from') else today.replace(day=1)
  date_to = fields.Date.to_date(params.get('date_to')) if params.get('date_to') else today
  raw_company_ids = params.get('company_ids')
  company_ids = [int(x) for x in raw_company_ids] if raw_company_ids else list(self.env.companies.ids)
  consolidate = bool(params.get('consolidate', True))

  probe = self.new({
   'date_from': date_from,
   'date_to': date_to,
   'company_ids': [Command.set(company_ids)],
   'consolidate': consolidate,
  })
  probe._access_and_scope()
  expanded = self.env.companies | self.env['res.company'].search([('id', 'child_of', self.env.companies.ids)])
  if not self.env.su and expanded - self.env.user.company_ids:
   raise AccessError('Select only authorized units.')

  if action_type == 'review_sales':
   act = probe.action_review_sales()
   act.setdefault('views', [[False, 'list'], [False, 'form']])
   act.setdefault('target', 'current')
   return act

  if action_type == 'classic_form':
   action = self.env.ref('somot_revenue_control.action_company_pnl').read()[0]
   action['context'] = {
    'default_date_from': str(date_from),
    'default_date_to': str(date_to),
    'default_company_ids': [Command.set(company_ids)],
    'default_consolidate': consolidate,
    'allowed_company_ids': self.env.companies.ids,
   }
   return action

  rec = self.create({
   'date_from': date_from,
   'date_to': date_to,
   'company_ids': [Command.set(company_ids)],
   'consolidate': consolidate,
  })
  rec.action_generate()

  domain = [('report_id', '=', rec.id)]
  row_code = params.get('row_code')
  if row_code:
   if row_code in _PNL_CATEGORY_CODES:
    domain.append(('category', '=', row_code))
   elif row_code in _GROUP_DRILLDOWN_CATEGORIES:
    domain.append(('category', 'in', _GROUP_DRILLDOWN_CATEGORIES[row_code]))

  col_key = params.get('col_key')
  unit_id = params.get('unit_id')
  if col_key == 'elimination':
   domain.append(('origin', '=', 'elimination'))
  elif unit_id:
   domain.append(('unit_id', '=', int(unit_id)))

  child_type = params.get('child_type')
  child_id = params.get('child_id')
  if child_type == 'account' and child_id:
   domain.append(('move_line_id.account_id', '=', int(child_id)))
  elif child_type == 'channel' and child_id:
   domain.append(('management_id.channel', '=', str(child_id)))

  return {
   'type': 'ir.actions.act_window',
   'name': 'P&L Source Detail',
   'res_model': 'somot.pnl.report.line',
   'view_mode': 'list,pivot,form',
   'views': [[False, 'list'], [False, 'pivot'], [False, 'form']],
   'search_view_id': [self.env.ref('somot_revenue_control.pnl_source_search').id, 'search'],
   'domain': domain,
   'context': {'create': False, 'allowed_company_ids': expanded.ids},
   'target': 'current',
  }

class ConsolidatedPnlLine(models.TransientModel):
 _name='somot.pnl.report.line'
 _description='Management P&L source contribution'
 report_id=fields.Many2one('somot.pnl.report',required=True,ondelete='cascade')
 unit_id=fields.Many2one('res.company',string='Unit')
 category=fields.Selection(PNL_CATEGORIES,required=True)
 amount=fields.Monetary(required=True)
 currency_id=fields.Many2one(related='report_id.currency_id')
 origin=fields.Selection([('management','Confirmed Revenue'),('ledger','Posted Ledger'),('elimination','Internal Elimination')],required=True)
 label=fields.Char()
 move_line_id=fields.Many2one('account.move.line',ondelete='set null')
 management_id=fields.Many2one('somot.revenue.management',ondelete='set null')
 pair_invoice_id=fields.Many2one('account.move',ondelete='set null')

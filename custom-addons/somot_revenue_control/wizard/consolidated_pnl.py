import json
from collections import defaultdict
from markupsafe import escape
from odoo import api,fields,models,Command
from odoo.exceptions import UserError,AccessError
from odoo.tools.misc import format_amount
from ..models.pnl_config import PNL_CATEGORIES,COGS,OPEX

P_AND_L=['income','income_other','expense','expense_direct_cost','expense_depreciation']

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
  self.ensure_one();self.check_access('write')
  if not self.env.su and not self.env.user.has_group('account.group_account_user'):raise AccessError('Full accounting access is required.')
  available=self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
  if not self.company_ids or self.company_ids-available:raise UserError('Choose only companies currently selected in the company switcher.')
  if self.date_from>self.date_to:raise UserError('End date must be on or after start date.')
  scopes=self.env['res.company'].search([('id','child_of',self.company_ids.ids)])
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

 def action_generate(self):
  self.ensure_one();scope=self._access_and_scope()
  expanded=self.env.companies|self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
  if not self.env.su and expanded-self.env.user.company_ids:raise AccessError('Some descendant branches are not assigned to your user. Select only authorized units.')
  if expanded.currency_id!=scope.currency_id:raise UserError('All selected ledgers must use the reporting currency. Deselect foreign-currency companies before generating this report.')
  self=self.with_context(allowed_company_ids=expanded.ids)
  self.currency_id=scope.currency_id
  # A period report is regenerated, never appended, so repeated clicks do not duplicate results.
  self.line_ids.unlink();details=[];issues=set();notes=set();sums=defaultdict(lambda:defaultdict(float))
  # Unit metadata can identify an allocation outside the chosen scope without reading its ledger.
  units=self.env['res.company'].search([('id','in',self.env.user.company_ids.ids)])
  analytic_units={c.somot_pnl_analytic_id.id:c for c in units if c.somot_pnl_analytic_id}
  days=self.env['somot.revenue.day'].search([('account_move_id','!=',False)])
  day_by_move={d.account_move_id.id:d for d in days}
  managed_moves={d.account_move_id.id for d in days if d.company_id.root_id.somot_pnl_source=='management' and (d.firebase_source_ids or d.management_ids)}
  management=self.env['somot.revenue.management'].search([('state','=','confirmed'),('branch_id','in',scope.ids),('date','>=',self.date_from),('date','<=',self.date_to),('day_id.is_sample','=',False)])
  management=management.filtered(lambda m:m.company_id.root_id.somot_pnl_source=='management')
  def add(unit,category,amount,origin,label,ml=None,source=None,pair=None):
   amount=self.currency_id.round(amount)
   if self.currency_id.is_zero(amount):return
   key=unit.id if unit else 0;sums[category][key]+=amount
   details.append({'unit_id':unit.id if unit else False,'category':category,'amount':amount,'origin':origin,'label':label,
    'move_line_id':ml.id if ml else False,'management_id':source.id if source else False,'pair_invoice_id':pair.id if pair else False})
  for source in management:
   add(source.branch_id,'sales',source.gross,'management',source.name,source=source)
   add(source.branch_id,'deductions',-source.commission,'management',source.name,source=source)
   add(source.branch_id,'marketing',-source.marketing,'management',source.name,source=source)
   add(source.branch_id,'sales_expense',-source.sales_expense,'management',source.name,source=source)
   if not self.currency_id.is_zero(source.net_sales-(source.gross-source.commission)):
    issues.add('Confirmed source net sales do not agree with gross less deductions: %s.'%source.name)
   if source.source_state in ('changed','missing'):issues.add('A confirmed sales source has changed or disappeared: %s.'%source.name)
  pending=self.env['somot.revenue.firebase.source'].search_count([('company_id','in',scope.root_id.filtered(lambda c:c.somot_pnl_source=='management').ids),('branch_id','in',scope.ids),('date','>=',self.date_from),('date','<=',self.date_to),('management_ids','not any',[('state','=','confirmed')])])
  if pending:issues.add('%s Firebase source(s) have no confirmed management contribution in this period.'%pending)
  # Only accessible ledgers are queried; branch attribution never bypasses company rules.
  all_lines=self.env['account.move.line'].search([('company_id','child_of',self.env.companies.ids),('parent_state','=','posted'),('date','>=',self.date_from),('date','<=',self.date_to),('account_id.account_type','in',P_AND_L)],order='id')
  reported={};shares_by_line={};unclassified_goods=set()
  for line in all_lines:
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
    amount=self.currency_id.round(raw*pct/100)
    if index==len(allocations)-1 and abs(sum(p for u,p in allocations)-100)<.0001:amount=raw-allocated
    allocated+=amount;add(unit,category,amount,'ledger',line.move_id.name+' / '+(line.name or ''),ml=line)
  # Eliminate only posted, same-period, expense-on-bill pairs with matching P&L amounts.
  handled=set();matched_pairs=0
  if self.consolidate:
   invoices=all_lines.move_id.filtered(lambda m:m.move_type in ('out_invoice','out_refund') and m.company_id in scope)
   for invoice in invoices:
    peers=(invoice.commercial_partner_id.ref_company_ids & scope).filtered(lambda c:c.active and c.root_id!=invoice.company_id.root_id)
    if not peers:continue
    pair=invoice.auto_invoice_id if invoice.auto_invoice_id.move_type in ('in_invoice','in_refund') else self.env['account.move'].search([('auto_invoice_id','=',invoice.id),('move_type','in',['in_invoice','in_refund'])],limit=1)
    if not pair or pair.company_id not in scope or pair.state!='posted':
     issues.add('Internal invoice %s has no included posted counterpart bill.'%invoice.name);continue
    handled.add(pair.id)
    if not self.date_from<=pair.date<=self.date_to:
     issues.add('Internal invoice/bill dates fall in different reporting periods: %s.'%invoice.name);continue
    sell=invoice.line_ids.filtered(lambda l:l.account_id.account_type in ('income','income_other'))
    buy=pair.line_ids.filtered(lambda l:l.account_id.account_type in ('expense','expense_direct_cost','expense_depreciation'))
    if pair.company_id.root_id.somot_pnl_internal_cost_timing!='bill' or not sell or not buy or not self.currency_id.is_zero(sum(sell.mapped('balance'))+sum(buy.mapped('balance'))):
     issues.add('Internal pair %s needs inventory/cost/tax review; automatic elimination was not applied.'%invoice.name);continue
    eligible=sell|buy
    if any(l.id not in reported or sum(p for u,p in shares_by_line.get(l.id,[]))<99.9999 for l in eligible):
     issues.add('Internal pair %s is not fully represented in this report scope.'%invoice.name);continue
    for line in eligible:add(False,reported[line.id],line.balance,'elimination','Eliminate internal trade / '+invoice.name,ml=line,pair=invoice)
    matched_pairs+=1
   for bill in all_lines.move_id.filtered(lambda m:m.move_type in ('in_invoice','in_refund') and m.id not in handled and m.company_id in scope):
    peer=(bill.commercial_partner_id.ref_company_ids & scope).filtered(lambda c:c.active and c.root_id!=bill.company_id.root_id)
    if peer:issues.add('Included internal bill %s has no same-period included selling invoice.'%bill.name)
  if unclassified_goods:notes.add('%s internal goods product(s) use Other COGS until their product category is mapped to a specific COGS group.'%len(unclassified_goods))
  if not self.consolidate or len(scope.root_id)==1:notes.add('Unit view: internal sales and purchases are retained; no consolidation elimination applied.')
  if managed_moves:notes.add('Posted Revenue Day classification entries are excluded where Firebase management sources are authoritative; no duplicate sales/fees are added.')
  notes.add('Confirmed management sales plus other posted P&L entries. Draft bills and unconfirmed sales are excluded. Treasury collections, payments and offsets are balance-sheet entries and do not create profit.')
  notes.add('Temporary cost basis: internal goods are expensed on posted bills. Inventory/cost pairs that do not fit this basis require review.')
  notes.add('HO analytic allocations require the HO ledger to remain selected; choose the branch in Units / Companies while keeping HO selected for a branch view including shared costs.')
  notes.add('A zero cost means no classified posted amount in this scope; it does not certify that inventory, payroll or expense closing is complete.')
  notes.add('This is a management P&L. It does not post or change accounting entries. Review generic expense classifications and unlinked duplicate POS bookings separately.')
  def row(code):return {str(unit.id):self.currency_id.round(sums[code].get(unit.id,0)) for unit in scope}|{'elimination':self.currency_id.round(sums[code].get(0,0)),'total':self.currency_id.round(sum(sums[code].values()))}
  inventory=self._inventory_pnl_context(scope,issues,notes)
  operational=self._operational_cogs_context(scope,issues,notes)
  if operational:
   inventory=operational['inventory']
   details=[d for d in details if d['category'] not in COGS]
   details.extend(operational['details'])
  matrix={code:row(code) for code,name in PNL_CATEGORIES}
  supplies=self._supplies_breakdown(scope,details,issues,notes)
  matrix.update(supplies)
  if supplies:
   for key,amount in supplies['supplies_consumed'].items():
    if amount is not None and not self.currency_id.is_zero(amount+matrix['operating_supplies'][key]):
     issues.add('Operating Supplies consumption differs from posted expense. Review the inventory adjustments and allocations.')
  if operational:
   for code,values in operational['matrix'].items():
    matrix[code]={str(u.id):values.get(u.id,0) for u in scope}|{'elimination':0,'total':sum(values.values()) if all(v is not None for v in values.values()) else None}
   if operational.get('consolidation_pending'):
    for code in COGS:matrix[code]['total']=None;matrix[code]['elimination']=None
  for code,values in inventory.items():
   matrix[code]={str(u.id):values.get(u.id,0) for u in scope}|{'elimination':0,'total':sum(values.values()) if all(v is not None for v in values.values()) else None}
  def total(name,codes):
   matrix[name]={key:(self.currency_id.round(sum(matrix[c][key] for c in codes)) if all(matrix[c][key] is not None for c in codes) else None) for key in [str(u.id) for u in scope]+['elimination','total']}
  if inventory:
   matrix['inventory_purchases']={key:(sum(matrix[c][key] for c in COGS)-matrix['inventory_beginning'][key]-matrix['inventory_ending'][key]) if matrix['inventory_beginning'][key] is not None and matrix['inventory_ending'][key] is not None and all(matrix[c][key] is not None for c in COGS) else None for key in matrix['inventory_beginning']}
  total('net_sales',['sales','deductions']);total('total_cogs',COGS);total('gross_profit',['net_sales','total_cogs']);total('total_opex',OPEX)
  total('ebit',['gross_profit','total_opex']);total('pre_tax',['ebit','other_income','interest']);total('net_result',['pre_tax','income_tax'])
  ratios={'cogs_ratio':('total_cogs',-1),'gross_margin':('gross_profit',1),'opex_ratio':('total_opex',-1),'operating_margin':('ebit',1)}
  for name,(numerator,sign) in ratios.items():
   matrix[name]={key:(matrix[numerator][key]*sign/matrix['net_sales'][key] if key!='elimination' and matrix[numerator][key] is not None and matrix['net_sales'][key] is not None and not self.currency_id.is_zero(matrix['net_sales'][key]) else None) for key in matrix['net_sales']}
  self.line_ids=[Command.create(d) for d in details]
  payload={'matrix':matrix,'units':{str(c.id):c.name for c in scope},'matched_internal_pairs':matched_pairs,'issues':sorted(issues),'notes':sorted(notes)}
  self.totals_json=json.dumps(payload);self.notice='\n'.join(['REVIEW: '+i for i in sorted(issues)]+sorted(notes))
  self.scope_status='review' if issues else 'ready';self.generated_at=fields.Datetime.now()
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
   return format_amount(self.env,value,self.currency_id)
  for code in ordered:
   highlight=code in ('net_sales','total_cogs','gross_profit','total_opex','ebit','pre_tax','net_result','supplies_consumed')
   cells=''.join('<td class="text-end text-nowrap">%s</td>'%escape(display(matrix[code][str(c.id)],code)) for c in scope)
   cells+='<td class="text-end text-nowrap">%s</td><td class="text-end text-nowrap">%s</td>'%(escape(display(matrix[code]['elimination'],code)),escape(display(matrix[code]['total'],code)))
   if code==('inventory_beginning' if inventory else 'cogs_processed'):body.append('<tr class="sm-pnl-section"><th colspan="%s">Cost of Goods Sold</th></tr>'%(len(scope)+3))
   if code=='labor':body.append('<tr class="sm-pnl-section"><th colspan="%s">Operating Expenses</th></tr>'%(len(scope)+3))
   if code=='supplies_beginning':body.append('<tr class="sm-pnl-section"><th colspan="%s">Operating Supplies</th></tr>'%(len(scope)+3))
   label=labels[code].replace('COGS — ','')
   body.append('<tr%s><td>%s</td>%s</tr>'%(' class="sm-pnl-subtotal sm-pnl-final"' if code=='net_result' else (' class="sm-pnl-subtotal"' if highlight else ''),escape(label),cells))
  self.report_html='<div class="table-responsive sm-pnl-table-wrap"><table class="table table-sm table-hover sm-pnl-report-table"><thead><tr>'+head+'</tr></thead><tbody>'+''.join(body)+'</tbody></table></div>'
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

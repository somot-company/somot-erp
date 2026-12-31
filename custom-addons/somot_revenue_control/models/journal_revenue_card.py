import calendar
import json
from itertools import chain
from datetime import datetime, time, timedelta
from dateutil.relativedelta import relativedelta
import pytz
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.tools.misc import format_amount
from .pnl_config import COGS, OPEX, PNL_CATEGORIES

class RevenueOverviewCompany(models.Model):
    _inherit='res.company'

    somot_revenue_card=fields.Boolean(compute='_compute_somot_revenue_overview',search='_search_somot_revenue_card',groups='account.group_account_user')
    somot_revenue_summary=fields.Json(compute='_compute_somot_revenue_overview',groups='account.group_account_user')

    @api.model
    def _somot_overview_units(self):
        # Routing metadata identifies HO; financial records are never sudoed.
        self.env.companies  # Validate the caller's selected-company context.
        heads=self.env['somot.treasury.route'].sudo().search([]).treasury_company_id
        current=self.env.company
        authorized=self.env.user.company_ids
        roots=(self.env.companies-heads or authorized-heads) if current in heads else current
        Company=self.with_context(self._somot_overview_data_context()) if current in heads else self
        units=Company.search([('id','child_of',roots.ids),('id','not in',heads.ids)]) if roots else self.browse()
        return units.filtered(lambda c:c in authorized or c.root_id in authorized)

    @api.model
    def _somot_overview_data_context(self):
        heads=self.env['somot.treasury.route'].sudo().search([]).treasury_company_id
        if self.env.company in heads:
            return dict(self.env.context,allowed_company_ids=[self.env.company.id]+[c.id for c in self.env.user.company_ids if c!=self.env.company])
        return dict(self.env.context)

    @api.model
    def _somot_revenue_overview_context(self, roots=None):
        """Company context for the dedicated Revenue Overview workspace.

        Never sudos financial records and strictly restricts allowed_company_ids
        to self.env.user.company_ids. Mirrors CWH dashboard's company resolution
        so opening Revenue Overview while CWH or HO is active in the sidebar
        still displays the user's authorized restaurant branches.
        """
        authorized=self.env.user.company_ids
        selected=self.env.companies
        if roots is None:
            heads=self.env['somot.treasury.route'].sudo().search([]).treasury_company_id
            selected_non_cwh=(selected-heads).filtered(lambda c:not c._somot_is_cwh())
            roots=selected_non_cwh or (authorized-heads).filtered(lambda c:not c._somot_is_cwh())
        extra_ids=[c.id for c in (roots | authorized.filtered(lambda c:c in roots or c.root_id in roots)) if c in authorized]
        allowed_ids=list(dict.fromkeys(extra_ids+[c.id for c in selected if c in authorized]))
        if not allowed_ids:
            return dict(self.env.context)
        return dict(self.env.context,allowed_company_ids=allowed_ids)

    @api.model
    def _somot_revenue_overview_units(self):
        # Routing metadata identifies HO; financial records are never sudoed.
        self.env.companies  # Validate the caller's selected-company context.
        heads=self.env['somot.treasury.route'].sudo().search([]).treasury_company_id
        authorized=self.env.user.company_ids
        selected_non_cwh=(self.env.companies-heads).filtered(lambda c:not c._somot_is_cwh())
        roots=selected_non_cwh or (authorized-heads).filtered(lambda c:not c._somot_is_cwh())
        if not roots:
            return self.browse()
        Company=self.with_context(self._somot_revenue_overview_context(roots=roots))
        units=Company.search([('id','child_of',roots.ids),('id','not in',heads.ids)])
        return units.filtered(lambda c:not c._somot_is_cwh() and (c in authorized or c.root_id in authorized))

    def _somot_require_overview_unit(self):
        self.ensure_one()
        if not self.env.user.has_group('account.group_account_user'):
            raise AccessError(_('This revenue unit is outside the current company scope.'))
        allowed=self._somot_overview_units() | self._somot_revenue_overview_units()
        if self not in allowed:
            raise AccessError(_('This revenue unit is outside the current company scope.'))

    @api.model
    def _search_somot_revenue_card(self, operator, value):
        if operator not in ('=','!=','in','not in'):return NotImplemented
        positive=bool(value) if operator in ('=','!=') else True in value
        if operator in ('!=','not in'):positive=not positive
        return [('id','in' if positive else 'not in',self._somot_overview_units().ids)]

    @api.depends_context('uid','allowed_company_ids','company','tz')
    def _compute_somot_revenue_overview(self):
        units=self._somot_overview_units() if self.env.user.has_group('account.group_account_user') else self.browse()
        for company in self:
            company.somot_revenue_card=company in units
            company.somot_revenue_summary=company._somot_revenue_summary_values() if company in units else {}

    @api.model
    def _somot_overview_dates(self, date_from=None, date_to=None):
        today=fields.Date.context_today(self)
        start=fields.Date.to_date(date_from) if date_from else today.replace(day=1)
        end=fields.Date.to_date(date_to) if date_to else today
        if start>end:
            raise ValidationError(_('The start date must be on or before the end date.'))
        return start,end

    @api.model
    def _somot_previous_period(self, start, end):
        """Previous whole month(s) for whole months, otherwise the same number of days before."""
        whole_months=start.day==1 and end.day==calendar.monthrange(end.year,end.month)[1]
        months=(end.year-start.year)*12+end.month-start.month+1
        prev_start=start-relativedelta(months=months) if whole_months else start-timedelta(days=(end-start).days+1)
        return prev_start,start-timedelta(days=1)

    def _somot_is_cwh(self):
        self.ensure_one()
        return 'central warehouse' in self.name.lower() or self.name.strip().lower()=='cwh'

    def _somot_cwh_branch_companies(self):
        self.ensure_one()
        ctx=self._somot_overview_data_context()
        Company=self.env['res.company'].with_context(ctx)
        branches=Company.search([('parent_id','!=',False)])
        partners=set(branches.partner_id.commercial_partner_id.ids)
        # A CWH-only user can see its own customer orders/invoices without receiving
        # financial access to those customers' companies. Sudo is metadata-only,
        # bounded by counterpart partners already visible through native rules.
        if 'sale.order' in self.env:
            Sales=self.env['sale.order'].with_context(ctx)
            if Sales.has_access('read'):
                partners.update(Sales.search([('company_id','=',self.id)]).partner_id.commercial_partner_id.ids)
        Move=self.env['account.move'].with_context(ctx)
        if Move.has_access('read'):
            partners.update(Move.search([('company_id','=',self.id),('move_type','in',['out_invoice','out_refund'])]).partner_id.commercial_partner_id.ids)
        return Company.sudo().search([('parent_id','!=',False),('partner_id.commercial_partner_id','in',list(partners))])

    def _somot_cwh_sales_domain(self, start, end):
        branches=self._somot_cwh_branch_companies()
        zone=pytz.timezone(self.env.context.get('tz') or self.env.user.tz or 'UTC')
        lower=zone.localize(datetime.combine(start,time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        upper=zone.localize(datetime.combine(end+timedelta(days=1),time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        return [('company_id','=',self.id),('state','=','sale'),
                ('partner_id.commercial_partner_id','in',branches.partner_id.commercial_partner_id.ids),
                ('date_order','>=',fields.Datetime.to_string(lower)),('date_order','<',fields.Datetime.to_string(upper))]

    def _somot_cwh_invoice_domain(self, start, end):
        branches=self._somot_cwh_branch_companies()
        return [('company_id','=',self.id),('state','=','posted'),
                ('move_type','in',['out_invoice','out_refund']),
                ('partner_id.commercial_partner_id','in',branches.partner_id.commercial_partner_id.ids),
                ('invoice_date','>=',start),('invoice_date','<=',end)]

    def _somot_cwh_sales_values(self, start, end):
        self._somot_require_overview_unit()
        ctx=self._somot_overview_data_context()
        Move=self.env['account.move'].with_context(ctx)
        values=dict(period=str(start)+' - '+str(end),count=0,pending_count=0,needs_attention=0,
                    gross_sales=0,net_sales=0,total_deduction=0,marketing=0,sales_expense=0,
                    expected=0,received=0,posted_net_sales=0,days=[],unavailable_metrics=['received'],
                    basis='Posted customer invoices less posted credit notes, by invoice date. Order commitments and disputed undelivered quantities are not posted sales. Invoicing and cash receipts are separate; bank receipts are not linked in this CWH overview.')
        if not Move.has_access('read'):
            values['access_required']=True
        else:
            invoices=Move.search(self._somot_cwh_invoice_domain(start,end))
            days={}
            for invoice in invoices:
                date=invoice.invoice_date
                untaxed=invoice.currency_id._convert(invoice.amount_untaxed,self.currency_id,self,date)
                total=invoice.currency_id._convert(invoice.amount_total,self.currency_id,self,date)
                refund=invoice.move_type=='out_refund'
                day=days.setdefault(str(date),dict(date=str(date),gross_sales=0,net_sales=0))
                if refund:
                    values['total_deduction']+=untaxed
                else:
                    values['gross_sales']+=untaxed
                    day['gross_sales']+=untaxed
                day['net_sales']+= -untaxed if refund else untaxed
                values['expected']+= -total if refund else total
            values.update(count=len(invoices),days=list(days.values()))
            values['net_sales']=values['gross_sales']-values['total_deduction']
            values['posted_net_sales']=values['net_sales']
        for key in ('total_deduction','gross_sales','net_sales','marketing','sales_expense','expected','posted_net_sales','received'):
            values[key+'_display']=format_amount(self.env,values[key],self.currency_id) if not values.get('access_required') and key not in values['unavailable_metrics'] else '—'
        return values

    def _somot_pending_dashboard_sources(self, start, end):
        """Preview sales once per branch until management has confirmed the source."""
        return self.env['somot.revenue.firebase.source'].search([
            ('company_id', 'in', self.root_id.filtered(lambda c: c.somot_pnl_source == 'management').ids),
            ('branch_id', 'in', self.ids),
            ('date', '>=', start), ('date', '<=', end),
            ('management_ids', 'not any', [('state', '=', 'confirmed')]),
            '|', ('day_id', '=', False), ('day_id.is_sample', '=', False),
        ])

    def _somot_revenue_summary_values(self, exact_unit=False, date_from=None, date_to=None, include_daily=False, include_drafts=False):
        self._somot_require_overview_unit()
        start,today=self._somot_overview_dates(date_from,date_to)
        if self._somot_is_cwh():
            return self._somot_cwh_sales_values(start,today)
        ctx=self._somot_revenue_overview_context(roots=self.root_id) if self not in self._somot_overview_units() else self._somot_overview_data_context()
        domain=[('company_id','=',self.root_id.id),('date','>=',start),('date','<=',today)]
        if self.parent_id:domain.append(('branch_id','=',self.id))
        elif exact_unit:domain.append(('branch_id','in',[False,self.id]))
        records=self.env['somot.revenue.management'].with_context(ctx).search(domain+[('state','=','confirmed'),('day_id.is_sample','=',False)])
        sources = self.env['somot.revenue.firebase.source'].with_context(ctx)
        if include_drafts:
            sources = self.with_context(ctx)._somot_pending_dashboard_sources(start, today)
            pending = len(sources)
        else:
            pending = sources.search_count(domain+[('management_ids','not any',[('state','=','confirmed')])])
        posted=records.filtered(lambda r:r.day_id.account_move_id.state=='posted')
        expectations=self.env['somot.revenue.expectation'].with_context(ctx)
        for record in records:
            channels={item['channel'] for item in json.loads(record.classification_json).get('settlements',[])}
            expectations |= record.day_id.expectation_ids.filtered(lambda e:e.channel in channels)
        summary={'period':str(start)+' — '+str(today),'count':len(records),'pending_count':pending,
                 'gross_sales':sum(records.mapped('gross')),'net_sales':sum(records.mapped('net_sales')),
                 'marketing':sum(records.mapped('marketing')),'sales_expense':sum(records.mapped('sales_expense')),
                 'expected':sum(records.mapped('expected_receipts')),'posted_net_sales':sum(posted.mapped('net_sales')),
                 'received':sum(expectations.mapped('accounting_received_amount')),
                 'needs_attention':len(records.filtered(lambda r:r.source_state in ('changed','missing')))}
        if sources:
            summary['count'] += len(sources)
            summary['gross_sales'] += sum(sources.mapped('gross'))
            summary['net_sales'] += sum(self.currency_id.round(s.gross - s.commission) for s in sources)
            summary['marketing'] += sum(sources.mapped('marketing'))
            summary['sales_expense'] += sum(sources.mapped('sales_expense'))
            summary['expected'] += sum(sources.mapped('payout'))
            summary['basis'] = f'Live · {pending} pending sales sources. Received amounts reflect reconciled receipts.'
        if include_daily:
            days={}
            channels_map={}
            deductions_map={}
            for record in chain(records, sources):
                confirmed = record._name == 'somot.revenue.management'
                net_sales = record.net_sales if confirmed else self.currency_id.round(record.gross - record.commission)
                expected = record.expected_receipts if confirmed else record.payout
                classification = record.classification_json if confirmed else record.mapping_json
                key=str(record.date)
                day=days.setdefault(key,{'date':key,'gross_sales':0,'net_sales':0})
                day['gross_sales']+=record.gross
                day['net_sales']+=net_sales
                ch=record.channel or 'other'
                ch_row=channels_map.setdefault(ch,{'channel':ch,'gross_sales':0.0,'commission':0.0,'net_sales':0.0,'marketing':0.0,'sales_expense':0.0,'expected':0.0,'count':0})
                ch_row['gross_sales']+=record.gross
                ch_row['commission']+=record.commission
                ch_row['net_sales']+=net_sales
                ch_row['marketing']+=record.marketing
                ch_row['sales_expense']+=record.sales_expense
                ch_row['expected']+=expected
                ch_row['count']+=1
                try:
                    cls_data=json.loads(classification or '{}')
                except (ValueError,TypeError):
                    cls_data={}
                comps=cls_data.get('components') or []
                if comps:
                    for comp in comps:
                        amt=float(comp.get('amount') or 0)
                        if not amt:continue
                        grp=comp.get('group') or 'sales_expense'
                        sf=comp.get('source_field') or 'other'
                        dkey=(grp,sf)
                        drow=deductions_map.setdefault(dkey,{'group':grp,'source_field':sf,'amount':0.0,'channels':set()})
                        drow['amount']+=amt
                        drow['channels'].add(ch)
                else:
                    for grp,sf,amt in (('sales_deduction','commission',record.commission),('marketing','marketing',record.marketing),('sales_expense','sales_expense',record.sales_expense)):
                        if not amt:continue
                        dkey=(grp,sf)
                        drow=deductions_map.setdefault(dkey,{'group':grp,'source_field':sf,'amount':0.0,'channels':set()})
                        drow['amount']+=amt
                        drow['channels'].add(ch)
            summary['days']=list(days.values())
            summary['channels']=[dict(v,total_deduction=v['gross_sales']-v['expected']) for v in channels_map.values()]
            summary['deduction_components']=[dict(group=v['group'],source_field=v['source_field'],amount=self.currency_id.round(v['amount']),channels=sorted(v['channels'])) for v in deductions_map.values()]
        summary['total_deduction']=summary['gross_sales']-summary['expected']
        for key in ('total_deduction','gross_sales','net_sales','marketing','sales_expense','expected','posted_net_sales','received'):
            summary[key+'_display']=format_amount(self.env,summary[key],self.currency_id)
        return summary

    @api.model
    def somot_overview_workspace(self, date_from=None, date_to=None, include_drafts=False):
        if not self.env.user.has_group('account.group_account_user'):
            raise AccessError(_('Accounting access is required.'))
        start,end=self._somot_overview_dates(date_from,date_to)
        units=self._somot_revenue_overview_units()
        rev_ctx=self._somot_revenue_overview_context()
        prev_start,prev_end=self._somot_previous_period(start,end)
        rows=[]
        for unit in units.sorted(lambda c:c.name):
            values=unit.with_context(rev_ctx)._somot_revenue_summary_values(exact_unit=True,date_from=start,date_to=end,include_daily=True,include_drafts=include_drafts)
            # Same basis as `expected`, so the settlements card compares like with like.
            values['prior_expected']=None if unit._somot_is_cwh() else unit.with_context(rev_ctx)._somot_revenue_summary_values(exact_unit=True,date_from=prev_start,date_to=prev_end,include_drafts=include_drafts)['expected']
            rows.append(dict(values,id=unit.id,name=unit.name,parent_path=unit.parent_path,is_restaurant_group=(not unit.parent_id and 'restaurant' in unit.name.lower()),currency_id=unit.currency_id.id,currency_name=unit.currency_id.name,is_cwh=False))
        return {'rows':rows,'period':str(start)+' - '+str(end),'dateFrom':str(start),'dateTo':str(end),'uiDemoAllowed':self.env.cr.dbname=='somot_uat_20261120'}

    def _somot_overview_pnl_context(self, unit_id=None):
        units=self._somot_revenue_overview_units()
        if unit_id:
            chosen=units.filtered(lambda c:c.id==int(unit_id))
            if not chosen:
                raise AccessError(_('This revenue unit is outside the current company scope.'))
            scope_units=units.filtered(lambda c:c.id==chosen.id or str(chosen.id) in (c.parent_path or '').split('/'))
        else:
            scope_units=units
        if not scope_units:
            return None,None,None
        currencies=scope_units.currency_id
        if self.env.company.currency_id in currencies:
            currency=self.env.company.currency_id
        else:
            currency=max(currencies,key=lambda cur:len(scope_units.filtered(lambda u:u.currency_id==cur)))
        scope_units=scope_units.filtered(lambda c:c.currency_id==currency)
        authorized=self.env.user.company_ids
        same_cur=authorized.filtered(lambda c:c.currency_id==currency)
        valid_allowed=self.env['res.company']
        for comp in same_cur:
            desc=self.env['res.company'].search([('id','child_of',comp.id)])
            if desc<=same_cur:
                valid_allowed|=comp
        target_units=scope_units & valid_allowed
        if not target_units:
            return None,None,None
        ctx=self._somot_revenue_overview_context(roots=target_units)
        allowed_ids=list(dict.fromkeys(target_units.ids+valid_allowed.ids))
        return target_units,currency,dict(ctx,allowed_company_ids=allowed_ids)

    @api.model
    def somot_overview_pnl(self, date_from=None, date_to=None, unit_id=None, include_drafts=False):
        if not self.env.user.has_group('account.group_account_user'):
            return dict(available=False,uiDemoAllowed=self.env.cr.dbname=='somot_uat_20261120',reason='Accounting access is required.')
        start,end=self._somot_overview_dates(date_from,date_to)
        target_units,currency,report_ctx=self._somot_overview_pnl_context(unit_id=unit_id)
        if not target_units:
            return dict(available=False,uiDemoAllowed=self.env.cr.dbname=='somot_uat_20261120',reason='Select operating units with the same reporting currency.')
        days=(end-start).days+1
        prev_start,prev_end=self._somot_previous_period(start,end)
        Report=self.env['somot.pnl.report'].with_context(report_ctx)
        consolidate=len(target_units.root_id)>1
        def extract(rep, trend=None):
            payload=json.loads(rep.totals_json or '{}')
            matrix=payload.get('matrix',{})
            if include_drafts:
                draft_costs,_=rep._dashboard_draft_costs(target_units)
                sources = target_units.with_context(report_ctx)._somot_pending_dashboard_sources(rep.date_from, rep.date_to)
                net_sales = matrix.setdefault('net_sales', {})
                pending_net = 0.0
                for source in sources:
                    amount = currency.round(source.gross - source.commission)
                    pending_net += amount
                    if trend is not None:
                        day = trend[str(source.date)]
                        day['in_amount'] += amount
                        day['has_data'] = True
                    # Commission is already deducted from sales. Only the remaining fees go to OpEx.
                    draft_costs['marketing'] += source.marketing
                    draft_costs['sales_expense'] += source.sales_expense
                net_sales['total'] = currency.round((net_sales.get('total') or 0) + pending_net)
                for category,amount in draft_costs.items():
                    row=matrix.setdefault(category,{})
                    row['total']=(row.get('total') or 0)-amount
                for key,categories in (('total_cogs',COGS),('total_opex',OPEX)):
                    row=matrix.setdefault(key,{})
                    row['total']=(row.get('total') or 0)-sum(draft_costs.get(code,0) for code in categories)
                matrix.setdefault('ebit',{})['total']=(matrix.get('net_sales',{}).get('total') or 0)+matrix['total_cogs']['total']+matrix['total_opex']['total']
            net=matrix.get('net_sales',{}).get('total')
            raw_cogs=matrix.get('total_cogs',{}).get('total')
            raw_opex=matrix.get('total_opex',{}).get('total')
            cogs=-raw_cogs if raw_cogs is not None else None
            opex=-raw_opex if raw_opex is not None else None
            ebit=matrix.get('ebit',{}).get('total')
            total_exp=(cogs+opex) if (cogs is not None and opex is not None) else (opex if opex is not None else None)
            return payload,matrix,dict(net_sales=net,total_cogs=cogs,total_opex=opex,ebit=ebit,total_expenses=total_exp)
        try:
            with self.env.cr.savepoint():
                report=Report.create({'date_from':start,'date_to':end,'company_ids':[(6,0,target_units.ids)],'consolidate':consolidate})
                report.action_generate()
                trend={str(start+timedelta(days=i)):dict(date=str(start+timedelta(days=i)),in_amount=0.0,out_amount=0.0,has_data=False) for i in range(days)}
                payload,matrix,cur=extract(report, trend)
                prev_report=Report.create({'date_from':prev_start,'date_to':prev_end,'company_ids':[(6,0,target_units.ids)],'consolidate':consolidate})
                prev_report.action_generate()
                _,_,prior=extract(prev_report)
                for line in report.line_ids.filtered(lambda l:l.category in ('sales','deductions')):
                    when=line.move_line_id.date or line.management_id.date
                    if when and str(when) in trend:
                        trend[str(when)]['in_amount']+=line.amount
                        trend[str(when)]['has_data']=True
        except (AccessError,UserError) as exc:
            return dict(available=False,uiDemoAllowed=self.env.cr.dbname=='somot_uat_20261120',reason=str(exc))
        fmt=lambda val:format_amount(self.env,val,currency) if val is not None else '—'
        def pct_change(now_val,old_val):
            return round((now_val-old_val)/abs(old_val)*100,1) if now_val is not None and old_val not in (None,0) else None
        cogs_amt=max(0.0,cur['total_cogs'] or 0.0)
        labor_amt=max(0.0,-(matrix.get('labor',{}).get('total') or 0.0))
        rental_amt=max(0.0,-(matrix.get('rental',{}).get('total') or 0.0))
        mkt_sales_amt=max(0.0,-((matrix.get('marketing',{}).get('total') or 0.0)+(matrix.get('sales_expense',{}).get('total') or 0.0)))
        util_amt=max(0.0,-(matrix.get('utilities',{}).get('total') or 0.0))
        other_base=sum(max(0.0,-(matrix.get(code,{}).get('total') or 0.0)) for code in ('management_fee','depreciation','operating_supplies','other_expense'))
        if mkt_sales_amt>0:
            raw_groups=[
                ('total_cogs','Cost of Goods Sold',cogs_amt,'#009b0f'),
                ('labor','Labor Costs',labor_amt,'#0ea5e9'),
                ('rental','Rental',rental_amt,'#f59e0b'),
                ('marketing_sales','Marketing & Sales',mkt_sales_amt,'#6366f1'),
                ('other','Other Operating',util_amt+other_base,'#f43f5e'),
            ]
        else:
            raw_groups=[
                ('total_cogs','Cost of Goods Sold',cogs_amt,'#009b0f'),
                ('labor','Labor Costs',labor_amt,'#0ea5e9'),
                ('rental','Rental',rental_amt,'#f59e0b'),
                ('utilities','Utilities',util_amt,'#6366f1'),
                ('other','Other Operating',mkt_sales_amt+other_base,'#f43f5e'),
            ]
        groups=[dict(key=k,label=lbl,amount=currency.round(amt),value=fmt(amt),color=col) for k,lbl,amt,col in raw_groups]
        categories=dict(PNL_CATEGORIES)
        cogs_breakdown=[
            dict(key=code,label=categories[code].replace('COGS — ',''),amount=-matrix[code]['total'],value=fmt(-matrix[code]['total']))
            for code in COGS if matrix.get(code,{}).get('total')
        ]
        cogs_sum=sum(abs(row['amount']) for row in cogs_breakdown)
        for row in cogs_breakdown:
            row['share']=round(abs(row['amount'])/cogs_sum*100,1) if cogs_sum else 0
        cogs_breakdown.sort(key=lambda row:abs(row['amount']),reverse=True)
        opex_val=cur['total_opex']
        expenses=[
            dict(key=code,label=categories[code],amount=-matrix[code]['total'],value=fmt(-matrix[code]['total']))
            for code in OPEX if matrix.get(code,{}).get('total')
        ]
        for row in expenses:
            row['share']=round(abs(row['amount'])/abs(opex_val)*100,1) if opex_val else 0
        expenses.sort(key=lambda row:abs(row['amount']),reverse=True)
        issues=payload.get('issues',[])
        provisional=bool(include_drafts or issues or cur['ebit'] is None)
        net_val=cur['net_sales']
        ebit_val=cur['ebit']
        exp_val=cur['total_expenses']
        margin=round(ebit_val/net_val*100,1) if (ebit_val is not None and net_val) else None
        ratio=round(exp_val/net_val*100,1) if (exp_val is not None and net_val) else None
        note='Live · includes pending sales and draft bills' if include_drafts else 'Provisional · inventory closing pending' if ebit_val is None else ('Provisional · review required' if provisional else 'Company P&L · selected period')
        return dict(
            available=True,
            uiDemoAllowed=self.env.cr.dbname=='somot_uat_20261120',
            currency=currency.name,
            netSales=net_val,
            netSalesDisplay=fmt(net_val),
            netSalesChange=pct_change(net_val,prior['net_sales']),
            ebit=ebit_val,
            ebitDisplay=fmt(ebit_val),
            ebitNegative=bool(ebit_val is not None and ebit_val<0),
            ebitChange=pct_change(ebit_val,prior['ebit']),
            ebitMargin=margin,
            totalCogs=cur['total_cogs'],
            cogsTotalDisplay=fmt(cur['total_cogs']),
            totalOpex=cur['total_opex'],
            opexTotalDisplay=fmt(cur['total_opex']),
            cogsBreakdown=cogs_breakdown,
            expenses=expenses,
            totalExpenses=exp_val,
            totalExpensesDisplay=fmt(exp_val),
            totalExpensesChange=pct_change(exp_val,prior['total_expenses']),
            expenseRatio=ratio,
            provisional=provisional,
            note=note,
            groups=groups,
            trend=list(trend.values()),
            hasActivity=bool((net_val or 0)!=0 or (exp_val or 0)!=0 or ebit_val is not None),
        )

    @api.model
    def somot_overview_open_pnl(self, date_from=None, date_to=None, unit_id=None):
        if not self.env.user.has_group('account.group_account_user'):
            raise AccessError(_('Accounting access is required.'))
        start,end=self._somot_overview_dates(date_from,date_to)
        target_units,currency,report_ctx=self._somot_overview_pnl_context(unit_id=unit_id)
        if not target_units:
            raise UserError(_('Select operating units with the same reporting currency.'))
        report=self.env['somot.pnl.report'].with_context(report_ctx).create({
            'date_from':start,'date_to':end,'company_ids':[(6,0,target_units.ids)],'consolidate':len(target_units.root_id)>1,
        })
        return report.action_generate()

    @api.model
    def somot_overview_open(self, unit_ids, report=False, date_from=None, date_to=None):
        start,end=self._somot_overview_dates(date_from,date_to)
        units=self.browse(unit_ids).exists()
        allowed=self._somot_overview_units() | self._somot_revenue_overview_units()
        if not units or units-allowed:
            raise AccessError(_('This revenue unit is outside the current company scope.'))
        for unit in units:unit._somot_require_overview_unit()
        if len(units)==1 and units._somot_is_cwh():
            return {'type':'ir.actions.act_window','name':'CWH Posted Sales Invoices / Credit Notes','res_model':'account.move','view_mode':'list,form','views':[(False,'list'),(False,'form')],'domain':units._somot_cwh_invoice_domain(start,end),'context':dict(self._somot_overview_data_context(),default_move_type='out_invoice'),'target':'current'}
        action=(units[0].action_somot_revenue_report() if report else units[0].action_somot_daily_revenue())
        action['context']=self._somot_revenue_overview_context(roots=units.root_id)
        action['domain']=[d for d in action['domain'] if not isinstance(d,(tuple,list)) or d[0] not in ('company_id','branch_id','date')]
        action['domain'] += [('date','>=',str(start)),('date','<=',str(end))]
        scope=['|']*(len(units)-1)
        for unit in units:
            scope+=['&',('company_id','=',unit.root_id.id),('branch_id','in',[unit.id] if unit.parent_id else [False,unit.id])]
        action['domain']+=scope
        return action

    def action_somot_daily_revenue(self):
        self._somot_require_overview_unit()
        action=self.env.ref('somot_revenue_control.action_days').read()[0]
        today=fields.Date.context_today(self)
        action['domain']=[('company_id','=',self.root_id.id),('date','>=',str(today.replace(day=1))),('date','<=',str(today)),('is_sample','=',False)]
        if self.parent_id:action['domain'].append(('branch_id','=',self.id))
        action['context']=self._somot_overview_data_context()
        return action

    def action_somot_revenue_report(self):
        self._somot_require_overview_unit()
        action=self.env.ref('somot_revenue_control.action_management_revenue').read()[0]
        today=fields.Date.context_today(self)
        action['domain']=[('company_id','=',self.root_id.id),('state','=','confirmed'),('date','>=',str(today.replace(day=1))),('date','<=',str(today))]
        if self.parent_id:action['domain'].append(('branch_id','=',self.id))
        action['context']=self._somot_overview_data_context()
        return action

class JournalRevenueCard(models.Model):
    _inherit='account.journal'
    somot_revenue_card=fields.Boolean(compute='_compute_somot_revenue_card')
    somot_revenue_summary=fields.Json(compute='_compute_somot_revenue_card')

    @api.depends('type','company_id')
    @api.depends_context('uid','allowed_company_ids','company','tz')
    def _compute_somot_revenue_card(self):
        units=self.env['res.company']._somot_overview_units() if self.env.user.has_group('account.group_account_user') else self.env['res.company']
        primary={c.id:self.search([('type','=','sale'),('company_id','=',c.id)],order='sequence,id',limit=1).id for c in self.company_id & units}
        for journal in self:
            journal.somot_revenue_card=journal.type=='sale' and primary.get(journal.company_id.id)==journal.id
            journal.somot_revenue_summary=journal.company_id._somot_revenue_summary_values() if journal.somot_revenue_card else {}

    def action_somot_daily_revenue(self):
        self.ensure_one();self.check_access('read')
        return self.company_id.action_somot_daily_revenue()

    def action_somot_revenue_report(self):
        self.ensure_one();self.check_access('read')
        return self.company_id.action_somot_revenue_report()

    @api.model
    def action_somot_revenue_overview(self):
        self.check_access('read')
        if not self.env.user.has_group('account.group_account_user'):raise AccessError(_('Accounting access is required.'))
        return {'type':'ir.actions.client','name':'So Mot Revenue — Overview','tag':'somot_revenue_control.overview','target':'current'}

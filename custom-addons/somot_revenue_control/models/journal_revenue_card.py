import json
from datetime import datetime, time, timedelta
import pytz
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, ValidationError
from odoo.tools.misc import format_amount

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

    def _somot_require_overview_unit(self):
        self.ensure_one()
        if not self.env.user.has_group('account.group_account_user') or self not in self._somot_overview_units():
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

    def _somot_revenue_summary_values(self, exact_unit=False, date_from=None, date_to=None, include_daily=False):
        self._somot_require_overview_unit()
        start,today=self._somot_overview_dates(date_from,date_to)
        if self._somot_is_cwh():
            return self._somot_cwh_sales_values(start,today)
        ctx=self._somot_overview_data_context()
        domain=[('company_id','=',self.root_id.id),('date','>=',start),('date','<=',today)]
        if self.parent_id:domain.append(('branch_id','=',self.id))
        elif exact_unit:domain.append(('branch_id','in',[False,self.id]))
        records=self.env['somot.revenue.management'].with_context(ctx).search(domain+[('state','=','confirmed'),('day_id.is_sample','=',False)])
        pending=self.env['somot.revenue.firebase.source'].with_context(ctx).search_count(domain+[('management_ids','not any',[('state','=','confirmed')])])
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
        if include_daily:
            days={}
            for record in records:
                key=str(record.date)
                day=days.setdefault(key,{'date':key,'gross_sales':0,'net_sales':0})
                day['gross_sales']+=record.gross
                day['net_sales']+=record.net_sales
            summary['days']=list(days.values())
        summary['total_deduction']=summary['gross_sales']-summary['expected']
        for key in ('total_deduction','gross_sales','net_sales','marketing','sales_expense','expected','posted_net_sales','received'):
            summary[key+'_display']=format_amount(self.env,summary[key],self.currency_id)
        return summary

    @api.model
    def somot_overview_workspace(self, date_from=None, date_to=None):
        if not self.env.user.has_group('account.group_account_user'):
            raise AccessError(_('Accounting access is required.'))
        start,end=self._somot_overview_dates(date_from,date_to)
        units=self._somot_overview_units()
        rows=[]
        for unit in units.sorted(lambda c:c.name):
            values=unit._somot_revenue_summary_values(exact_unit=True,date_from=start,date_to=end,include_daily=True)
            rows.append(dict(values,id=unit.id,name=unit.name,parent_path=unit.parent_path,is_restaurant_group=(not unit.parent_id and 'restaurant' in unit.name.lower()),currency_id=unit.currency_id.id,currency_name=unit.currency_id.name,is_cwh=unit._somot_is_cwh()))
        return {'rows':rows,'period':str(start)+' - '+str(end),'dateFrom':str(start),'dateTo':str(end)}

    @api.model
    def somot_overview_open(self, unit_ids, report=False, date_from=None, date_to=None):
        start,end=self._somot_overview_dates(date_from,date_to)
        units=self.browse(unit_ids).exists()
        if not units or units-self._somot_overview_units():
            raise AccessError(_('This revenue unit is outside the current company scope.'))
        for unit in units:unit._somot_require_overview_unit()
        if len(units)==1 and units._somot_is_cwh():
            return {'type':'ir.actions.act_window','name':'CWH Posted Sales Invoices / Credit Notes','res_model':'account.move','view_mode':'list,form','views':[(False,'list'),(False,'form')],'domain':units._somot_cwh_invoice_domain(start,end),'context':dict(self._somot_overview_data_context(),default_move_type='out_invoice'),'target':'current'}
        action=(units[0].action_somot_revenue_report() if report else units[0].action_somot_daily_revenue())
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

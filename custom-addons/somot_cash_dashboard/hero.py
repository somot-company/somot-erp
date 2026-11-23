"""Dashboard snapshots reuse the existing management P&L, never post entries."""
import json
from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError, ValidationError

class FinanceHero(models.Model):
    _inherit = 'account.journal'

    @api.model
    def somot_finance_hero(self, date_from=None, date_to=None, scope_id=None):
        start = fields.Date.to_date(date_from) if date_from else fields.Date.context_today(self).replace(day=1)
        end = fields.Date.to_date(date_to) if date_to else fields.Date.context_today(self)
        if start > end:
            raise ValidationError('Start date must be before end date.')
        available = self.env['res.company'].search([('id','child_of',self.env.companies.ids)])
        if not self.env.su:
            available &= self.env.user.company_ids
        options = [{'id': c.id, 'name': c.name} for c in available]
        chosen = self.env['res.company'].browse(int(scope_id)).exists() if scope_id else self.env.companies
        if not chosen or chosen-available:
            raise AccessError('Select a business unit available in your current company scope.')
        response = {'available': False, 'units': options, 'scope_name': chosen.name if len(chosen)==1 else str(len(chosen))+' selected companies', 'date_from':str(start),'date_to':str(end)}
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            return dict(response, reason='Full accounting access is required to view the financial overview.')
        # Same accounting, source policy, analytic allocation, inventory and
        # consolidation rules as Company P&L. Only transient report records are made.
        Report = self.env['somot.pnl.report']
        try:
            with self.env.cr.savepoint():
                report = Report.create({'date_from':start,'date_to':end,'company_ids':[(6,0,chosen.ids)],'consolidate':True})
                report.action_generate()
                payload = json.loads(report.totals_json)
                matrix = payload['matrix']; scope = [int(k) for k in payload['units']]
                source_domain = [('branch_id','in',scope),('date','>=',start),('date','<=',end)]
                Source = self.env['somot.revenue.firebase.source']
                pending = Source.search_count(source_domain+[('management_ids','not any',[('state','=','confirmed')])])
                confirmed = self.env['somot.revenue.management'].search_count(source_domain+[('state','=','confirmed'),('day_id.is_sample','=',False)])
                draft_domain = [('company_id','in',scope),('move_type','in',['in_invoice','in_refund']),('state','=','draft'),('date','>=',start),('date','<=',end)]
                drafts = self.env['account.move'].search_count(draft_domain)
                cogs=matrix['total_cogs']['total'];opex=matrix['total_opex']['total'];net=matrix['net_sales']['total'];profit=matrix['ebit']['total']
                costs = -(cogs+opex) if cogs is not None and opex is not None else None
                activity = bool(report.line_ids)
                issues = payload.get('issues',[])
                provisional = bool(issues or drafts or pending)
                currency = report.currency_id
                def fmt(value):
                    return currency.format(value) if value is not None and activity else None
                response.update({'available':True,'report_id':report.id,'scope_ids':scope,'currency':currency.name,'activity':activity,
                    'net_sales':fmt(net),'recognized_costs':fmt(costs),'operating_result':fmt(profit),'negative_result':profit is not None and profit<0,
                    'confirmed_sources':confirmed,'pending_sources':pending,'draft_bills':drafts,'review_count':len(issues),'review_notes':issues,
                    'provisional':provisional,'status':'Review required' if provisional else ('Available for review' if activity else 'No period activity'),
                    'scope_name':chosen.name if len(chosen)==1 else str(len(chosen))+' selected companies'})
                response.update(self._somot_obligation_kpis(scope, start, end, currency))
        except (AccessError, UserError) as exc:
            return dict(response, reason=str(exc))
        return response

    def _somot_obligation_kpis(self, scope, start, end, fallback_currency):
        """Current outstanding balances; no payments, posting or FX assumptions."""
        today=fields.Date.context_today(self)
        units=self.env['res.company'].browse(scope)
        internal_partners=units.partner_id.commercial_partner_id.ids
        domain=[('company_id','in',scope),('move_type','=','in_invoice'),('state','=','posted'),
                ('date','<=',end),('amount_residual','>',0),
                ('partner_id.commercial_partner_id','not in',internal_partners)]
        bills=self.env['account.move'].search(domain)
        overdue=bills.filtered(lambda b:b.invoice_date_due and b.invoice_date_due<today)
        def amounts(records, value, currency):
            totals={}
            for record in records:
                c=currency(record);totals[c]=totals.get(c,0)+value(record)
            return [{'currency':c.name,'amount':c.round(v),'display':c.format(v)} for c,v in sorted(totals.items(),key=lambda pair:pair[0].name)]
        def display(rows):return ' · '.join(row['display'] for row in rows) or fallback_currency.format(0)
        payables=amounts(bills,lambda b:b.amount_residual,lambda b:b.currency_id)
        overdue_amounts=amounts(overdue,lambda b:b.amount_residual,lambda b:b.currency_id)
        management=self.env['somot.revenue.management'].search([('branch_id','in',scope),('date','>=',start),('date','<=',end),('state','=','confirmed'),('day_id.is_sample','=',False)])
        expectations=self.env['somot.revenue.expectation']
        for record in management:
            channels={item['channel'] for item in json.loads(record.classification_json).get('settlements',[])}
            expectations |= record.day_id.expectation_ids.filtered(lambda e:e.channel in channels)
        def outstanding(e):
            target=e.final_amount if e.amount_confirmed else e.expected_amount
            if e.channel=='cash' and 'bank_deposit_expected' in e._fields:target=e.bank_deposit_expected
            return e.currency_id.round(max(0,target-e.accounting_received_amount))
        pending=expectations.filtered(lambda e:outstanding(e)>0)
        collections=amounts(pending,outstanding,lambda e:e.currency_id)
        return {'supplier_payables':display(payables),'supplier_payable_amounts':payables,
                'supplier_payable_count':len(bills),'supplier_payable_domain':domain,
                'supplier_overdue':display(overdue_amounts),'supplier_overdue_count':len(overdue),
                'pending_collections':display(collections),'pending_collection_amounts':collections,
                'pending_collection_count':len(pending),'pending_collection_ids':pending.ids}

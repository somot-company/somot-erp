"""Read-only executive CWH snapshots from the existing Company P&L engine."""
import calendar
import json
from datetime import timedelta
from collections import defaultdict
from dateutil.relativedelta import relativedelta
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, ValidationError
from odoo.tools.misc import format_amount
from odoo.addons.somot_revenue_control.models.pnl_config import COGS, OPEX, PNL_CATEGORIES


class CwhBusiness(models.AbstractModel):
    _inherit = 'somot.cwh.dashboard'

    def _business_report(self, company, ctx, start, end):
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            raise AccessError(_('Accounting access is required for CWH financial results.'))
        # CWH only: branch customers do not become report companies. Other selected
        # ledgers remain in the native context for valid shared-cost allocations.
        selected = self.env['res.company'].with_context(ctx).browse(ctx['allowed_company_ids'])
        selected = selected.filtered(lambda unit:unit.currency_id==company.currency_id)
        report_ctx = dict(ctx,allowed_company_ids=[company.id]+[unit.id for unit in selected if unit!=company])
        report = self.env['somot.pnl.report'].with_context(report_ctx).create({
            'date_from': start, 'date_to': end, 'company_ids': [(6, 0, company.ids)],
            'consolidate': False})
        report.action_generate()
        return report

    def _business_values(self, report):
        payload = json.loads(report.totals_json)
        matrix = payload['matrix']
        values = {key: matrix[key]['total'] for key in
                  ('net_sales', 'total_cogs', 'gross_profit', 'total_opex', 'ebit')}
        monthly = report.date_from.day == 1 and report.date_to.day == calendar.monthrange(report.date_to.year, report.date_to.month)[1]
        # Missing inventory valuation must not turn posted purchases into a final
        # consumption cost, or produce a misleading zero-cost profit.
        closing_complete = monthly and all(matrix.get(key, {}).get('total') is not None
                                            for key in ('inventory_beginning', 'inventory_ending'))
        if not closing_complete:
            values.update(total_cogs=None, gross_profit=None, ebit=None)
        values['total_cogs'] = -values['total_cogs'] if values['total_cogs'] is not None else None
        values['total_opex'] = -values['total_opex'] if values['total_opex'] is not None else None
        return payload, values, closing_complete

    def _operations_snapshot(self, company, Sales, report, start, end, ctx, fmt, opex, draft_costs=None):
        """Operational comparison for the selected period. No accounting entries are created."""
        Move = self.env['stock.move'].with_context(ctx)
        if not Move.has_access('read') or not self.env['purchase.order.line'].with_context(ctx).has_access('read'):
            return None
        company_currency = company.currency_id
        company_domain = [('company_id', '=', company.id)]
        # Locked orders still count unless all of their posted sales invoices were
        # reversed. This also keeps superseded orders out of the order-value card.
        orders = Sales.search(self._dated_domain(company_domain, start, end) + [('state', '=', 'sale')])
        def superseded(order):
            if not order.locked:
                return False
            invoices = order.invoice_ids.filtered(lambda m: m.state == 'posted' and m.move_type == 'out_invoice')
            return bool(invoices) and all(
                invoice.currency_id.compare_amounts(
                    invoice.amount_total,
                    sum(invoice.reversal_move_ids.filtered(
                        lambda m: m.state == 'posted' and m.move_type == 'out_refund'
                    ).mapped('amount_total')),
                ) <= 0 for invoice in invoices
            )
        trend = {str(start + timedelta(days=i)): dict(date=str(start + timedelta(days=i)),
                 in_amount=0, out_amount=0, has_data=False) for i in range((end - start).days + 1)}
        order_value = 0
        for order in orders:
            if superseded(order):
                continue
            day = fields.Datetime.context_timestamp(self, order.date_order).date()
            value = order.currency_id._convert(order.amount_untaxed, company_currency, company, day)
            order_value += value
            trend[str(day)]['in_amount'] += value
            trend[str(day)]['has_data'] = True
        period = self._dated_domain([], start, end)
        po_period = [(f'purchase_line_id.order_id.{field}', op, value) for field, op, value in period]
        receipt_cutoff = period[-1][2]
        moves = Move.search(company_domain + po_period + [
            ('state', '=', 'done'), ('date', '<', receipt_cutoff),
            ('purchase_line_id.order_id.state', '=', 'purchase'),
        ])
        received = defaultdict(float)
        for move in moves:
            line = move.purchase_line_id
            source = move.location_id.usage
            destination = move.location_dest_id.usage
            direction = 1 if source == 'supplier' and destination == 'internal' else (
                -1 if source == 'internal' and destination == 'supplier' and move.to_refund else 0
            )
            if direction:
                received[line] += direction * move.product_uom._compute_quantity(
                    move.quantity, line.product_uom_id, round=False
                )
        received_value = {}
        purchases_by_category = defaultdict(float)
        for line, quantity in received.items():
            if quantity > 0 and line.product_qty > 0:
                value = line.price_subtotal * quantity / line.product_qty
                received_value[line.id] = line.order_id.currency_id._convert(
                    value, company_currency, company, line.order_id.date_order.date()
                )
                category = line.product_id.categ_id
                purchases_by_category[category] += received_value[line.id]
        purchases = sum(received_value.values())
        purchase_groups = [
            dict(key=category.id, label=category.name or 'Other', amount=company_currency.round(amount),
                 value=fmt(amount), share=round(amount / purchases * 100, 1) if purchases else 0)
            for category, amount in sorted(purchases_by_category.items(), key=lambda item: -item[1])
            if not company_currency.is_zero(amount)
        ]
        # Where an expense contribution already contains the same received PO
        # line, count that part once. Other expenses retain the P&L source.
        overlapping = defaultdict(float)
        for contribution in report.line_ids.filtered(lambda line: line.category in OPEX):
            po_line = contribution.move_line_id.purchase_line_id
            if po_line.id in received_value:
                overlapping[po_line.id] -= contribution.amount
        draft_costs = draft_costs or {}
        additional_draft = sum(draft_costs.values())
        draft_overlap = sum(
            min(max(0, value - max(0, overlapping[line_id])), max(0, draft_costs.get(line_id, 0)))
            for line_id, value in received_value.items()
        )
        overlap = sum(
            min(received_value[line_id], max(0, amount)) for line_id, amount in overlapping.items()
        )
        operating_expenses = opex - overlap + additional_draft - draft_overlap
        return dict(
            purchaseGroups=purchase_groups,
            orderValue=fmt(order_value), purchases=fmt(purchases), operatingExpenses=fmt(opex + additional_draft - draft_overlap),
            balance=fmt(order_value - purchases - operating_expenses),
            balanceAmount=order_value - purchases - operating_expenses,
            orderAmount=order_value, purchaseAmount=purchases, totalCost=purchases + operating_expenses,
            trend=list(trend.values()),
            overlap=fmt(overlap) if overlap else None,
        )

    @api.model
    def business_overview(self, date_from=None, date_to=None, branch_id=None, include_drafts=False):
        company, branches, Sales, base, start, end, ctx = self._scope(date_from, date_to, branch_id)
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            return dict(available=False, reason='Accounting access is required to view CWH financial results.')
        report = self._business_report(company, ctx, start, end)
        payload, values, closed = self._business_values(report)
        days = (end-start).days+1
        whole_months = start.day == 1 and end.day == calendar.monthrange(end.year,end.month)[1]
        months = (end.year-start.year)*12+end.month-start.month+1
        previous_start = start-relativedelta(months=months) if whole_months else start-timedelta(days=days)
        previous = self._business_report(company, ctx, previous_start, start-timedelta(days=1))
        _, prior, _ = self._business_values(previous)
        currency = report.currency_id
        fmt = lambda value: format_amount(self.env, value, currency) if value is not None else '—'
        drafts = self.env['account.move'].with_context(ctx).search_count([
            ('company_id', '=', company.id), ('state', '=', 'draft'),
            ('move_type', 'in', ['out_invoice', 'out_refund', 'in_invoice', 'in_refund']),
            ('date', '>=', start), ('date', '<=', end)])
        provisional = bool(payload.get('issues') or drafts or not closed)
        labels = [('net_sales', 'Net Sales', 'revenue', 'banknotes'),
                  ('total_cogs', 'Cost of Goods Sold', 'quotations', 'purchase-order'),
                  ('gross_profit', 'Gross Profit', 'orders', 'bar-chart'),
                  ('total_opex', 'Operating Expenses', 'delivery', 'billing'),
                  ('ebit', 'Operating Profit / Loss', 'uninvoiced', 'banknotes')]
        metrics = []
        for key, label, tone, icon in labels:
            amount = values[key]; old = prior[key]
            comparison = round((amount-old)/abs(old)*100, 1) if amount is not None and old not in (None, 0) else None
            ratio = amount/values['net_sales']*100 if key in ('gross_profit', 'ebit') and amount is not None and values['net_sales'] else None
            note = 'Missing reviewed inventory closing' if amount is None else ('Provisional · review required' if provisional else 'Company P&L · selected period')
            metrics.append(dict(key=key, label=label, tone=tone, icon=icon, value=fmt(amount), amount=amount,
                                change=comparison, margin=round(ratio,1) if ratio is not None else None,
                                note=note, negative=key in ('gross_profit', 'ebit') and amount is not None and amount<0))
        lines = report.line_ids
        sales = defaultdict(lambda:dict(amount=0, invoices=set()))
        trend = {str(start+timedelta(days=i)):dict(date=str(start+timedelta(days=i)),in_amount=0,out_amount=0,has_data=False) for i in range(days)}
        for line in lines.filtered(lambda l:l.category in ('sales','deductions')):
            partner = line.move_line_id.partner_id.commercial_partner_id
            bucket = sales[partner.id or 0]; bucket['amount'] += line.amount
            if line.move_line_id.move_id: bucket['invoices'].add(line.move_line_id.move_id.id)
            when = line.move_line_id.date or line.management_id.date
            if when and str(when) in trend:
                trend[str(when)]['in_amount'] += line.amount
                trend[str(when)]['has_data'] = True
        order_counts = defaultdict(int)
        invoiced_counts = defaultdict(int)
        for order in Sales.search(self._dated_domain(base,start,end)+[('state','=','sale')]):
            order_counts[order.partner_id.commercial_partner_id.id] += 1
            invoiced_counts[order.partner_id.commercial_partner_id.id] += int(order.invoice_status == 'invoiced')
        customers = []
        selected_partner = branches.filtered(lambda c:c.id==int(branch_id)).partner_id.commercial_partner_id.id if branch_id else None
        for pid, bucket in sales.items():
            if selected_partner and pid != selected_partner: continue
            name = self.env['res.partner'].with_context(ctx).browse(pid).display_name if pid else 'Other / unassigned'
            customers.append(dict(id=pid,name=name,amount=currency.round(bucket['amount']),value=fmt(bucket['amount']),
                                  invoices=len(bucket['invoices']),orderCount=order_counts[pid],fullyInvoiced=invoiced_counts[pid],notFullyInvoiced=order_counts[pid]-invoiced_counts[pid],share=round(bucket['amount']/values['net_sales']*100,1) if values['net_sales'] else None))
        customers.sort(key=lambda row:row['amount'],reverse=True)
        maximum = max([abs(row['amount']) for row in customers]+[1])
        for row in customers: row['percent']=abs(row['amount'])/maximum*100
        categories = dict(PNL_CATEGORIES)
        expenses = [dict(key=code,label=categories[code],amount=-payload['matrix'][code]['total'],
                         value=fmt(-payload['matrix'][code]['total'])) for code in OPEX if payload['matrix'][code]['total']]
        maximum = max([abs(row['amount']) for row in expenses]+[1])
        for row in expenses:row.update(percent=abs(row['amount'])/maximum*100,share=round(row['amount']/values['total_opex']*100,1) if values['total_opex'] else None)
        expenses.sort(key=lambda row:abs(row['amount']),reverse=True)
        cogs_breakdown = [dict(key=code,label=categories[code].replace('COGS — ',''),amount=-payload['matrix'][code]['total'],
                               value=fmt(-payload['matrix'][code]['total'])) for code in COGS if code != 'cogs_bread' and payload['matrix'].get(code,{}).get('total')]
        cogs_sum = sum(abs(row['amount']) for row in cogs_breakdown)
        for row in cogs_breakdown:row.update(share=round(abs(row['amount'])/cogs_sum*100,1) if cogs_sum else None)
        cogs_breakdown.sort(key=lambda row:abs(row['amount']),reverse=True)
        reviews = list(payload.get('issues',[]))
        if not closed:reviews.insert(0,'Official COGS and profit require a full reporting month with reviewed opening and ending inventory valuations.')
        if drafts:reviews.append('%s draft invoice/bill documents are excluded from recognized results.' % drafts)
        total_expenses = (values['total_cogs'] + values['total_opex']) if (values['total_cogs'] is not None and values['total_opex'] is not None) else None
        prior_expenses = (prior['total_cogs'] + prior['total_opex']) if (prior['total_cogs'] is not None and prior['total_opex'] is not None) else None
        total_expenses_change = round((total_expenses - prior_expenses) / abs(prior_expenses) * 100, 1) if (total_expenses is not None and prior_expenses not in (None, 0)) else None
        draft_by_line = None
        if include_drafts:
            draft_totals, draft_by_line = report._dashboard_draft_costs(company)
            # Include unlinked bill lines as well as lines tied to purchase orders.
            draft_by_line[None] = sum(draft_totals.values()) - sum(draft_by_line.values())
        operations = self._operations_snapshot(company, Sales, report, start, end, ctx, fmt, values['total_opex'] or 0, draft_by_line)
        return dict(available=True,uiDemoAllowed=self.env.cr.dbname == 'somot_uat_20261120',metrics=metrics,currency=currency.name,company=company.name,operations=operations,
                    totalExpenses=total_expenses,totalExpensesDisplay=fmt(total_expenses),totalExpensesChange=total_expenses_change,cogsBreakdown=cogs_breakdown,
                    totalOrderCount=sum(order_counts.values()),fullyInvoiced=sum(invoiced_counts.values()),notFullyInvoiced=sum(order_counts.values())-sum(invoiced_counts.values()),provisional=provisional,cogsClosed=closed,reviews=reviews,customers=customers,expenses=expenses,
                    comparisonFrom=str(previous_start),comparisonTo=str(start-timedelta(days=1)),
                    topSales=self._product_sales(report,selected_partner,previous),trend=list(trend.values()),treasury=self._business_treasury(company,ctx,start,end,fmt),
                    scopeNote='Company P&L: all CWH activity. Branch filter applies to customer and order detail only.')

    def _product_sales(self, report, partner_id=None, previous=None):
        """Product rankings from the same posted invoice contribution lines as P&L."""
        amounts=defaultdict(float)
        sources={}
        for contribution in report.line_ids.filtered(lambda l:l.category in ('sales','deductions')):
            line=contribution.move_line_id
            if not line or line.move_id.state!='posted' or line.move_id.move_type not in ('out_invoice','out_refund') or not line.product_id:
                continue
            if partner_id and line.partner_id.commercial_partner_id.id!=partner_id:
                continue
            amounts[line.id]+=contribution.amount
            sources[line.id]=line
        prev_categories=defaultdict(float)
        if previous:
            for contribution in previous.line_ids.filtered(lambda l:l.category in ('sales','deductions')):
                line=contribution.move_line_id
                if not line or line.move_id.state!='posted' or line.move_id.move_type not in ('out_invoice','out_refund') or not line.product_id:
                    continue
                if partner_id and line.partner_id.commercial_partner_id.id!=partner_id:
                    continue
                prev_categories[line.product_id.categ_id.id]+=contribution.amount
        products={}
        currency=report.currency_id
        fmt=lambda amount:format_amount(self.env,amount,currency)
        for line_id,amount in amounts.items():
            line=sources[line_id];product=line.product_id
            row=products.setdefault(product.id,dict(id=product.id,name=product.display_name,amount=0,quantity=0,uom=product.uom_id.name,
                unitGroup=product.uom_id.id,unitGroupName=product.uom_id.name,category=product.categ_id.id,categoryName=product.categ_id.display_name))
            full=line.company_currency_id._convert(-line.balance,currency,line.company_id,line.date)
            proportion=amount/full if full else 0
            quantity=(line.product_uom_id or product.uom_id)._compute_quantity(line.quantity,product.uom_id)
            row['quantity']+=quantity*(-1 if line.move_id.move_type=='out_refund' else 1)*proportion
            row['amount']+=amount
        groups={};units={}
        for row in products.values():
            row['amount']=currency.round(row['amount']);row['value']=fmt(row['amount'])
            group=groups.setdefault(row['category'],dict(id=row['category'],name=row['categoryName'],amount=0))
            group['amount']+=row['amount']
            units.setdefault(row['unitGroup'],dict(id=row['unitGroup'],name=row['unitGroupName'],rows=[]))['rows'].append(row)
        def rank(rows,key):
            rows=sorted((dict(row) for row in rows if row[key]>0),key=lambda row:(-row[key],row['name']))[:10]
            maximum=max([row[key] for row in rows]+[1])
            for row in rows:row['percent']=row[key]/maximum*100
            return rows
        quantity_groups=[]
        for unit in units.values():
            rows=rank(unit['rows'],'quantity')
            if rows:quantity_groups.append(dict(id=unit['id'],name=unit['name'],rows=rows))
        quantity_groups.sort(key=lambda unit:(-len(unit['rows']),unit['name']))
        for cat_id, group in groups.items():
            prev_amt=currency.round(max(0.0, prev_categories.get(cat_id, 0.0)))
            group['value']=fmt(group['amount'])
            group['prevAmount']=prev_amt
            group['prevValue']=fmt(prev_amt)
            group['change']=round((group['amount']-prev_amt)/prev_amt*100,1) if prev_amt else None
        return dict(productCount=len(products),netRevenue=sum(row['amount'] for row in products.values()),
                    netRevenueDisplay=fmt(sum(row['amount'] for row in products.values())),
                    quantityGroups=quantity_groups,revenue=rank(products.values(),'amount'),categories=rank(groups.values(),'amount'))

    def _treasury_domains(self, company, start, end):
        bank=[('company_id','=',company.id),('date','>=',start),('date','<=',end),
              ('move_id.state','=','posted'),('is_reconciled','=',True)]
        invoice=[('company_id','=',company.id),('state','=','posted'),('date','<=',end),('amount_residual','>',0)]
        return bank,invoice

    def _business_treasury(self, company, ctx, start, end, fmt):
        bank_domain, invoice_domain = self._treasury_domains(company,start,end)
        statements=self.env['account.bank.statement.line'].with_context(ctx).search(bank_domain)
        received=paid=0
        for line in statements:
            amount=(line.currency_id or company.currency_id)._convert(line.amount,company.currency_id,company,line.date)
            if amount>0:received+=amount
            else:paid-=amount
        receivables=self.env['account.move'].with_context(ctx).search(invoice_domain+[('move_type','in',['out_invoice','out_refund'])])
        payables=self.env['account.move'].with_context(ctx).search(invoice_domain+[('move_type','in',['in_invoice','in_refund'])])
        return [dict(key='receipts',label='Reconciled Bank Receipts',value=fmt(received),note='Recorded CWH bank inflows in selected period'),
                dict(key='payments',label='Reconciled Bank Payments',value=fmt(paid),note='Recorded CWH bank outflows in selected period'),
                dict(key='receivables',label='Customer Receivables',value=fmt(sum(receivables.mapped('amount_residual_signed'))),note='Current unpaid balance · invoices dated through period end'),
                dict(key='payables',label='Supplier Payables',value=fmt(-sum(payables.mapped('amount_residual_signed'))),note='Current unpaid balance · bills dated through period end')]

    @api.model
    def open_business(self,date_from=None,date_to=None,branch_id=None,kind='pnl',record_id=None):
        company,branches,Sales,base,start,end,ctx=self._scope(date_from,date_to,branch_id)
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            raise AccessError(_('Accounting access is required for CWH financial results.'))
        groups={'net_sales':['sales','deductions'],'total_cogs':COGS,'gross_profit':['sales','deductions']+COGS,
                'total_opex':OPEX,'ebit':['sales','deductions']+COGS+OPEX,'customer':['sales','deductions']}
        if kind in ('receipts','payments','receivables','payables'):
            bank,invoice=self._treasury_domains(company,start,end)
            bank_kind=kind in ('receipts','payments')
            domain=bank+[('amount','>' if kind=='receipts' else '<',0)] if bank_kind else invoice+[('move_type','in',['out_invoice','out_refund'] if kind=='receivables' else ['in_invoice','in_refund'])]
            return dict(type='ir.actions.act_window',name='CWH '+kind.title(),res_model='account.bank.statement.line' if bank_kind else 'account.move',view_mode='list,form',views=[(False,'list'),(False,'form')],domain=domain,context=ctx,target='current')
        if kind not in groups and kind not in ('pnl','category'):raise ValidationError(_('Invalid financial dashboard link.'))
        if kind=='category' and record_id not in OPEX and record_id not in COGS:raise ValidationError(_('Invalid expense category.'))
        report=self._business_report(company,ctx,start,end)
        if kind=='pnl':return dict(type='ir.actions.act_window',res_model=report._name,res_id=report.id,view_mode='form',views=[(False,'form')],context=dict(report.env.context),target='current')
        action=report.action_open_details()
        action.setdefault('views',[(False,mode) for mode in action['view_mode'].split(',')])
        action['domain'] += [('category','in',[record_id] if kind=='category' else groups[kind])]
        if kind=='customer':
            pid=int(record_id)
            if branch_id:
                allowed=branches.filtered(lambda c:c.id==int(branch_id)).partner_id.commercial_partner_id.ids
                if pid not in allowed:raise AccessError(_('Customer is outside the selected branch filter.'))
            action['domain'] += [('move_line_id.partner_id.commercial_partner_id','=',pid or False)]
        return action

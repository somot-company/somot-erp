"""Read-only Operating cluster data provider for Financial Overview.

Reuses somot.pnl.report (Company P&L) and native accounting/Firebase records
under the user's active company scope. Never posts or mutates accounting data.

Supports two read-only modes:
- Live (include_drafts=True): Posted P&L + Draft supplier/sales invoices +
  Unconfirmed Firebase sales sources so management sees live operational numbers.
- Posted (include_drafts=False): Strict Posted/Confirmed Company P&L reconciliation.
"""
import calendar
from collections import defaultdict
from datetime import timedelta
import json

from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.addons.somot_revenue_control.models.pnl_config import PNL_CATEGORIES, COGS, OPEX


CHANNEL_LABELS = {
    'dinein': 'Dine-in',
    'takeaway': 'Takeaway',
    'grabfood': 'GrabFood',
    'foodpanda': 'Foodpanda',
    'shopeefood': 'ShopeeFood',
    'online': 'Online Order',
    'ledger': 'Direct / Ledger',
}

COST_GROUPS = [
    ('cogs', 'Raw Materials & COGS', set(COGS)),
    ('labor', 'Labor Costs', {'labor'}),
    ('rental', 'Rent & Premises', {'rental'}),
    ('platform_marketing', 'Platform & Marketing', {'marketing', 'sales_expense'}),
    ('utilities', 'Utilities', {'utilities'}),
    ('supplies', 'Operating Supplies', {'operating_supplies'}),
    ('overhead', 'Management & Depreciation', {'management_fee', 'depreciation'}),
    ('other', 'Other Expenses', {'other_expense'}),
]
COST_CATEGORY_TO_GROUP = {
    cat: (gkey, glabel)
    for gkey, glabel, cats in COST_GROUPS
    for cat in cats
}


def _short_unit_name(company):
    if not company:
        return 'Shared / Unassigned'
    name = (company.name or '').strip()
    low = name.lower()
    if 'warehouse' in low or 'cwh' in low:
        return 'Central Warehouse'
    return name.replace('So Mot — ', '').replace('So Mot - ', '')


def _previous_period(start, end):
    """Same-length preceding period; full calendar month maps to full previous month."""
    last_day = calendar.monthrange(start.year, start.month)[1]
    if start.day == 1 and end.year == start.year and end.month == start.month and end.day == last_day:
        prev_end = start - timedelta(days=1)
        prev_start = prev_end.replace(day=1)
        return prev_start, prev_end
    span_days = (end - start).days + 1
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span_days - 1)
    return prev_start, prev_end


class OperatingOverview(models.Model):
    _inherit = 'account.journal'

    @api.model
    def somot_open_pnl_report(self, date_from=None, date_to=None, scope_id=None):
        start = fields.Date.to_date(date_from) if date_from else fields.Date.context_today(self).replace(day=1)
        end = fields.Date.to_date(date_to) if date_to else fields.Date.context_today(self)
        if start > end:
            raise ValidationError('Start date must be on or before end date.')
        available = self.env['res.company'].search([('id', 'child_of', self.env.companies.ids)])
        if not self.env.su:
            available &= self.env.user.company_ids
        chosen = self.env['res.company'].browse(int(scope_id)).exists() if scope_id else self.env.companies
        if not chosen or chosen - available:
            raise AccessError('Select a business unit available in your current company scope.')
        report = self.env['somot.pnl.report'].create({
            'date_from': start,
            'date_to': end,
            'company_ids': [(6, 0, chosen.ids)],
            'consolidate': True,
        })
        return report.action_generate()

    @api.model
    def somot_operating_overview(self, date_from=None, date_to=None, scope_id=None, include_drafts=True, include_hero=False):
        include_drafts = bool(include_drafts)
        start = fields.Date.to_date(date_from) if date_from else fields.Date.context_today(self).replace(day=1)
        end = fields.Date.to_date(date_to) if date_to else fields.Date.context_today(self)
        if start > end:
            raise ValidationError('Start date must be on or before end date.')
        available = self.env['res.company'].search([('id', 'child_of', self.env.companies.ids)])
        if not self.env.su:
            available &= self.env.user.company_ids
        chosen = self.env['res.company'].browse(int(scope_id)).exists() if scope_id else self.env.companies
        if not chosen or chosen - available:
            raise AccessError('Select a business unit available in your current company scope.')
        prev_start, prev_end = _previous_period(start, end)
        scope_name = chosen.name if len(chosen) == 1 else f'{len(chosen)} selected companies'

        restaurants_comp = available.filtered(lambda c: 'restaurant' in (c.name or '').lower())[:1]
        cwh_comp = available.filtered(lambda c: 'warehouse' in (c.name or '').lower() or 'cwh' in (c.name or '').lower())[:1]
        quick_scopes = {
            'restaurants_id': restaurants_comp.id if restaurants_comp else False,
            'cwh_id': cwh_comp.id if cwh_comp else False,
            'active_scope_id': int(scope_id) if scope_id else False,
        }

        base_resp = {
            'available': False,
            'reason': '',
            'include_drafts': include_drafts,
            'scope': {
                'date_from': str(start),
                'date_to': str(end),
                'prev_date_from': str(prev_start),
                'prev_date_to': str(prev_end),
                'scope_name': scope_name,
                'scope_ids': chosen.ids,
                'currency': chosen[:1].currency_id.name if chosen else 'PHP',
                'units': [{'id': c.id, 'name': c.name} for c in available],
                'quick_scopes': quick_scopes,
            },
            'kpis': {},
            'review_items': [],
            'revenue_sources': {'by_channel': [], 'by_branch': [], 'elimination': None},
            'cost_breakdown': {'by_group': [], 'by_branch': []},
            'branch_matrix': [],
            'branch_matrix_summary': {},
            'transactions': {
                'default_tab': 'sales',
                'default_bill_filter': 'all',
                'sales': [],
                'costs': [],
                'bills': [],
            },
        }
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            base_resp['reason'] = 'Full accounting access is required to view Operating metrics.'
            return base_resp

        Report = self.env['somot.pnl.report']
        Move = self.env['account.move']
        Source = self.env['somot.revenue.firebase.source']
        pnl_labels = dict(PNL_CATEGORIES)
        try:
            with self.env.cr.savepoint():
                snap = Report._compute_snapshot(start, end, chosen.ids, consolidate=True)
                report = snap['report']
                payload = snap['payload']
                matrix = payload.get('matrix', {})
                scope_ids = [int(k) for k in payload.get('units', {})]
                scope_companies = self.env['res.company'].browse(scope_ids).exists()
                is_consolidated = len(scope_companies.root_id) > 1
                currency = snap['currency']
                details = snap['details']
                activity = bool(details)
                issues = payload.get('issues', [])

                def fmt(val):
                    if val is None:
                        return '—'
                    sign = '−' if val < -0.005 else ''
                    text = currency.format(abs(val))
                    if currency.name == 'PHP':
                        return sign + '₱' + text.replace(currency.symbol, '').replace('\ufeff', '').strip()
                    return sign + text.replace('\ufeff', '').strip()

                def pct(val, base):
                    if val is None or not base or abs(base) <= 0.01:
                        return None
                    return round(val / base * 100.0, 1)

                net_sales = float(matrix.get('net_sales', {}).get('total') or 0.0)
                cogs_signed = matrix.get('total_cogs', {}).get('total')
                opex_signed = matrix.get('total_opex', {}).get('total')
                posted_cogs = -(cogs_signed or 0.0) if cogs_signed is not None else 0.0
                posted_opex = -(opex_signed or 0.0) if opex_signed is not None else 0.0
                recognized_costs = (posted_cogs + posted_opex) if (cogs_signed is not None and opex_signed is not None) else 0.0

                # Previous period comparison (same-length preceding period, in-memory without inventory/DB writes)
                prev_net_sales = None
                prev_unit_sales = defaultdict(float)
                prev_sales_dates = set()
                try:
                    prev_snap = Report._compute_snapshot(prev_start, prev_end, chosen.ids, consolidate=True, skip_inventory=True)
                    if prev_snap['details']:
                        prev_mx = prev_snap.get('matrix') or prev_snap.get('payload', {}).get('matrix', {})
                        prev_net_sales = prev_mx.get('net_sales', {}).get('total')
                        for pk, pv in (prev_mx.get('net_sales') or {}).items():
                            if str(pk).isdigit() and pv is not None:
                                prev_unit_sales[int(pk)] += float(pv)
                        prev_mgmt_ids = list({d['management_id'] for d in prev_snap['details'] if d.get('management_id') and d.get('category') == 'sales'})
                        prev_ml_ids = list({d['move_line_id'] for d in prev_snap['details'] if d.get('move_line_id') and d.get('category') == 'sales'})
                        if prev_mgmt_ids:
                            for pm in self.env['somot.revenue.management'].browse(prev_mgmt_ids):
                                if pm.date:
                                    prev_sales_dates.add(str(pm.date))
                        if prev_ml_ids:
                            for pml in self.env['account.move.line'].browse(prev_ml_ids):
                                if pml.date:
                                    prev_sales_dates.add(str(pml.date))
                except (AccessError, UserError):
                    prev_net_sales = None

                # Breakdown from in-memory P&L details (Posted/Confirmed P&L, zero DB writes)
                rev_by_channel = defaultdict(lambda: {'amount': 0.0, 'count': 0})
                rev_by_branch = defaultdict(lambda: {'amount': 0.0, 'count': 0, 'label': '', 'unit_id': False})
                elim_rev_by_branch = defaultdict(lambda: {'amount': 0.0, 'count': 0, 'label': '', 'unit_id': False})
                cost_by_group = defaultdict(lambda: {'amount': 0.0, 'count': 0})
                cost_by_branch = defaultdict(lambda: {'amount': 0.0, 'count': 0, 'label': '', 'unit_id': False})

                sales_rows = []
                cost_rows = []
                unclassified_cost_count = 0

                eliminated_ml_ids = {
                    d['move_line_id']
                    for d in details
                    if d.get('origin') == 'elimination' and d.get('move_line_id')
                }
                eliminated_sales_total = 0.0
                eliminated_costs_total = 0.0

                # Batch-prefetch referenced records for in-memory details
                unit_ids = list({d['unit_id'] for d in details if d.get('unit_id')})
                ml_ids = list({d['move_line_id'] for d in details if d.get('move_line_id')})
                mgmt_ids = list({d['management_id'] for d in details if d.get('management_id')})
                unit_map = {c.id: c for c in self.env['res.company'].browse(unit_ids)} if unit_ids else {}
                ml_recs = self.env['account.move.line'].browse(ml_ids) if ml_ids else self.env['account.move.line']
                if ml_recs:
                    ml_recs.fetch(['move_id', 'date', 'partner_id', 'name', 'account_id'])
                    ml_recs.move_id.fetch(['name'])
                ml_map = {ml.id: ml for ml in ml_recs}
                mgmt_recs = self.env['somot.revenue.management'].browse(mgmt_ids) if mgmt_ids else self.env['somot.revenue.management']
                mgmt_map = {m.id: m for m in mgmt_recs}

                mgmt_sales = {}
                for idx, rline in enumerate(details, 1):
                    cat = rline['category']
                    amt = float(rline.get('amount') or 0.0)
                    uid_raw = rline.get('unit_id')
                    unit = unit_map.get(uid_raw) if uid_raw else None
                    uname = _short_unit_name(unit)
                    uid = unit.id if unit else 0
                    origin = rline.get('origin')
                    ml_id = rline.get('move_line_id')
                    mgmt_id = rline.get('management_id')

                    if cat in ('sales', 'deductions'):
                        if origin == 'elimination':
                            continue
                        if ml_id and ml_id in eliminated_ml_ids:
                            elim_rev_by_branch[uid]['amount'] += amt
                            elim_rev_by_branch[uid]['count'] += 1
                            elim_rev_by_branch[uid]['label'] = uname
                            elim_rev_by_branch[uid]['unit_id'] = uid
                            eliminated_sales_total += amt
                            continue
                        if mgmt_id and mgmt_id in mgmt_map:
                            m = mgmt_map[mgmt_id]
                            ckey = m.channel or 'dinein'
                            clabel = CHANNEL_LABELS.get(ckey, ckey)
                            entry = mgmt_sales.setdefault(m.id, {
                                'id': m.id,
                                'key': f'mgmt-{m.id}',
                                'model': 'somot.revenue.management',
                                'res_id': m.id,
                                'date': str(m.date),
                                'reference': m.name,
                                'channel_key': ckey,
                                'channel_label': clabel,
                                'unit_id': uid,
                                'unit_name': uname,
                                'status': 'Confirmed',
                                'status_tone': 'success',
                                'gross': 0.0,
                                'deduction': 0.0,
                                'promo_fee': float(m.marketing or 0.0) + float(m.sales_expense or 0.0),
                                'amount': 0.0,
                                'origin': 'Confirmed Revenue',
                            })
                            if cat == 'sales':
                                entry['gross'] += amt
                            else:
                                entry['deduction'] += amt
                            entry['amount'] += amt
                        elif ml_id and ml_id in ml_map:
                            ml = ml_map[ml_id]
                            ckey = 'ledger'
                            clabel = CHANNEL_LABELS[ckey]
                            rev_by_channel[ckey]['amount'] += amt
                            rev_by_channel[ckey]['count'] += 1
                            rev_by_branch[uid]['amount'] += amt
                            rev_by_branch[uid]['count'] += 1
                            rev_by_branch[uid]['label'] = uname
                            rev_by_branch[uid]['unit_id'] = uid
                            sales_rows.append({
                                'id': idx,
                                'key': f'ml-{ml.id}',
                                'model': 'account.move',
                                'res_id': ml.move_id.id,
                                'date': str(ml.date),
                                'reference': ml.move_id.name,
                                'partner': ml.partner_id.name or ml.name or 'Posted entry',
                                'channel_key': ckey,
                                'channel_label': clabel,
                                'unit_id': uid,
                                'unit_name': uname,
                                'status': 'Posted',
                                'status_tone': 'success',
                                'gross_num': currency.round(amt),
                                'commission_num': 0.0,
                                'promo_fee_num': 0.0,
                                'amount': currency.round(amt),
                                'amount_display': fmt(amt),
                                'origin': 'Posted Ledger',
                            })
                    elif cat in COST_CATEGORY_TO_GROUP:
                        if origin == 'elimination':
                            continue
                        if ml_id and ml_id in eliminated_ml_ids:
                            eliminated_costs_total += (-amt)
                            continue
                        cost_amt = -amt
                        if abs(cost_amt) <= 0.005:
                            continue
                        gkey, glabel = COST_CATEGORY_TO_GROUP[cat]
                        cost_by_group[gkey]['amount'] += cost_amt
                        cost_by_group[gkey]['count'] += 1
                        cost_by_branch[uid]['amount'] += cost_amt
                        cost_by_branch[uid]['count'] += 1
                        cost_by_branch[uid]['label'] = uname
                        cost_by_branch[uid]['unit_id'] = uid
                        if cat in ('cogs_other', 'other_expense'):
                            unclassified_cost_count += 1
                        if ml_id and ml_id in ml_map:
                            ml = ml_map[ml_id]
                            rec_model = 'account.move'
                            rec_id = ml.move_id.id
                            rec_date = str(ml.date)
                            rec_ref = ml.move_id.name
                            rec_partner = ml.partner_id.name or ml.account_id.name or ''
                            rec_status = 'Posted'
                        elif mgmt_id and mgmt_id in mgmt_map:
                            m = mgmt_map[mgmt_id]
                            rec_model = 'somot.revenue.management'
                            rec_id = m.id
                            rec_date = str(m.date)
                            rec_ref = m.name
                            rec_partner = CHANNEL_LABELS.get(m.channel, m.channel or 'Platform')
                            rec_status = 'Confirmed'
                        else:
                            rec_model = 'somot.pnl.report'
                            rec_id = False
                            rec_date = str(end)
                            rec_ref = rline.get('label') or pnl_labels.get(cat, cat)
                            rec_partner = 'Management P&L'
                            rec_status = 'Recognized'
                        cost_rows.append({
                            'id': idx,
                            'key': f'cost-{idx}',
                            'model': rec_model,
                            'res_id': rec_id,
                            'date': rec_date,
                            'reference': rec_ref,
                            'partner': rec_partner,
                            'group_key': gkey,
                            'group_label': glabel,
                            'category_code': cat,
                            'category_label': pnl_labels.get(cat, cat).replace('COGS — ', ''),
                            'unit_id': uid,
                            'unit_name': uname,
                            'status': rec_status,
                            'status_tone': 'warning' if cat in ('cogs_other', 'other_expense') else 'neutral',
                            'amount': currency.round(cost_amt),
                            'amount_display': fmt(cost_amt),
                            'origin': origin,
                        })

                for entry in mgmt_sales.values():
                    amt = currency.round(entry['amount'])
                    entry['amount'] = amt
                    entry['gross_num'] = currency.round(entry['gross'])
                    entry['commission_num'] = currency.round(abs(entry['deduction']))
                    entry['promo_fee_num'] = currency.round(entry.get('promo_fee', 0.0))
                    entry['amount_display'] = fmt(amt)
                    entry['gross_display'] = fmt(entry['gross'])
                    entry['deduction_display'] = fmt(abs(entry['deduction']))
                    entry['partner'] = entry['channel_label']
                    sales_rows.append(entry)
                    rev_by_channel[entry['channel_key']]['amount'] += amt
                    rev_by_channel[entry['channel_key']]['count'] += 1
                    uid = entry['unit_id']
                    rev_by_branch[uid]['amount'] += amt
                    rev_by_branch[uid]['count'] += 1
                    rev_by_branch[uid]['label'] = entry['unit_name']
                    rev_by_branch[uid]['unit_id'] = uid

                # Actionable pending/draft domains
                source_domain = [('branch_id', 'in', scope_ids), ('date', '>=', start), ('date', '<=', end)]
                pending_sources_domain = source_domain + [('management_ids', 'not any', [('state', '=', 'confirmed')])]
                pending_sources_recs = Source.search(pending_sources_domain)
                pending_sources = len(pending_sources_recs)

                payables_verified = bool(Move.has_access('read'))
                payables_reason = '' if payables_verified else 'Insufficient access to read supplier bills.'
                internal_partners = scope_companies.partner_id.commercial_partner_id.ids

                draft_bills_domain = [
                    ('company_id', 'in', scope_ids),
                    ('move_type', 'in', ['in_invoice', 'in_refund']),
                    ('state', '=', 'draft'),
                    ('date', '>=', start),
                    ('date', '<=', end),
                ]
                draft_bills_recs = Move.search(draft_bills_domain) if payables_verified else Move.browse()
                draft_bills = len(draft_bills_recs)

                # LIVE MODE (include_drafts=True): fold Unconfirmed Firebase sales + Draft bills (read-only!)
                draft_sales_amount = 0.0
                draft_sales_count = 0
                draft_costs_amount = 0.0
                draft_costs_count = 0
                draft_cogs_delta = 0.0
                draft_opex_delta = 0.0
                draft_unit_sales = defaultdict(float)
                draft_unit_costs = defaultdict(float)
                draft_unit_cogs = defaultdict(float)
                draft_unit_labor = defaultdict(float)
                draft_unit_opex = defaultdict(float)

                if include_drafts:
                    # 1. Unconfirmed Firebase sales + their platform/marketing deductions
                    for src in pending_sources_recs:
                        u = src.branch_id
                        uid = u.id if u else 0
                        uname = _short_unit_name(u)
                        ckey = src.channel or 'dinein'
                        clabel = CHANNEL_LABELS.get(ckey, ckey)
                        gross = float(src.gross or 0.0)
                        comm = float(src.commission or 0.0)
                        mkt_fee = currency.round(float(src.marketing or 0.0) + float(src.sales_expense or 0.0))
                        net_s = currency.round(gross - comm)
                        if abs(net_s) > 0.005:
                            net_sales += net_s
                            draft_sales_amount += net_s
                            draft_sales_count += 1
                            draft_unit_sales[uid] += net_s
                            activity = True
                            rev_by_channel[ckey]['amount'] += net_s
                            rev_by_channel[ckey]['count'] += 1
                            rev_by_branch[uid]['amount'] += net_s
                            rev_by_branch[uid]['count'] += 1
                            rev_by_branch[uid]['label'] = uname
                            rev_by_branch[uid]['unit_id'] = uid
                            sales_rows.append({
                                'id': src.id,
                                'key': f'fb-src-{src.id}',
                                'model': 'somot.revenue.firebase.source',
                                'res_id': src.id,
                                'date': str(src.date),
                                'reference': src.name,
                                'partner': clabel,
                                'channel_key': ckey,
                                'channel_label': clabel,
                                'unit_id': uid,
                                'unit_name': uname,
                                'status': 'Pending',
                                'status_tone': 'warning',
                                'gross_num': currency.round(gross),
                                'commission_num': currency.round(abs(comm)),
                                'promo_fee_num': mkt_fee,
                                'gross_display': fmt(gross),
                                'deduction_display': fmt(abs(comm)),
                                'amount': net_s,
                                'amount_display': fmt(net_s),
                                'origin': 'Firebase (Unconfirmed)',
                            })
                        if mkt_fee > 0.005:
                            recognized_costs += mkt_fee
                            draft_costs_amount += mkt_fee
                            draft_opex_delta += mkt_fee
                            draft_costs_count += 1
                            draft_unit_costs[uid] += mkt_fee
                            draft_unit_opex[uid] += mkt_fee
                            activity = True
                            cost_by_group['platform_marketing']['amount'] += mkt_fee
                            cost_by_group['platform_marketing']['count'] += 1
                            cost_by_branch[uid]['amount'] += mkt_fee
                            cost_by_branch[uid]['count'] += 1
                            cost_by_branch[uid]['label'] = uname
                            cost_by_branch[uid]['unit_id'] = uid
                            cost_rows.append({
                                'id': src.id,
                                'key': f'fb-cost-{src.id}',
                                'model': 'somot.revenue.firebase.source',
                                'res_id': src.id,
                                'date': str(src.date),
                                'reference': src.name,
                                'partner': clabel,
                                'group_key': 'platform_marketing',
                                'group_label': 'Platform & Marketing',
                                'category_code': 'sales_expense',
                                'category_label': 'Platform & Sales Fees (Pending)',
                                'unit_id': uid,
                                'unit_name': uname,
                                'status': 'Pending',
                                'status_tone': 'warning',
                                'amount': mkt_fee,
                                'amount_display': fmt(mkt_fee),
                                'origin': 'firebase_pending',
                            })

                    # Include previous-period unconfirmed Firebase sales for apples-to-apples delta
                    prev_pending = Source.search([
                        ('branch_id', 'in', scope_ids),
                        ('date', '>=', prev_start),
                        ('date', '<=', prev_end),
                        ('management_ids', 'not any', [('state', '=', 'confirmed')]),
                    ])
                    if prev_pending:
                        prev_fb_net = 0.0
                        for ps in prev_pending:
                            p_val = float(ps.gross or 0.0) - float(ps.commission or 0.0)
                            prev_fb_net += p_val
                            if ps.date:
                                prev_sales_dates.add(str(ps.date))
                            if ps.branch_id:
                                prev_unit_sales[ps.branch_id.id] += p_val
                        prev_net_sales = (prev_net_sales or 0.0) + prev_fb_net

                    # 2. Draft supplier bills in period (classified cleanly into P&L cost groups)
                    if payables_verified and draft_bills_recs:
                        units_by_analytic = {
                            c.somot_pnl_analytic_id.id: c
                            for c in self.env['res.company'].search([('id', 'in', self.env.user.company_ids.ids)])
                            if c.somot_pnl_analytic_id
                        }
                        for bill in draft_bills_recs:
                            if bill.currency_id != currency:
                                continue
                            is_internal_bill = bool(
                                bill.auto_invoice_id or bill.auto_generated or
                                (bill.commercial_partner_id.id in internal_partners)
                            )
                            if is_consolidated and is_internal_bill:
                                continue
                            sign = -1.0 if bill.move_type == 'in_refund' else 1.0
                            prod_lines = bill.invoice_line_ids.filtered(lambda l: l.display_type == 'product')
                            if not prod_lines and abs(bill.amount_untaxed) > 0.005:
                                amt = currency.round(bill.amount_untaxed * sign)
                                uid = bill.company_id.id
                                uname = _short_unit_name(bill.company_id)
                                gkey, glabel = 'other', 'Other Expenses'
                                recognized_costs += amt
                                draft_costs_amount += amt
                                draft_opex_delta += amt
                                draft_costs_count += 1
                                draft_unit_costs[uid] += amt
                                draft_unit_opex[uid] += amt
                                activity = True
                                cost_by_group[gkey]['amount'] += amt
                                cost_by_group[gkey]['count'] += 1
                                cost_by_branch[uid]['amount'] += amt
                                cost_by_branch[uid]['count'] += 1
                                cost_by_branch[uid]['label'] = uname
                                cost_by_branch[uid]['unit_id'] = uid
                                cost_rows.append({
                                    'id': bill.id,
                                    'key': f'draft-bill-{bill.id}',
                                    'model': 'account.move',
                                    'res_id': bill.id,
                                    'date': str(bill.date),
                                    'reference': bill.name if bill.name != '/' else f'Draft Bill #{bill.id}',
                                    'partner': bill.partner_id.name or 'Vendor',
                                    'group_key': gkey,
                                    'group_label': glabel,
                                    'category_code': 'other_expense',
                                    'category_label': 'Draft Bill',
                                    'unit_id': uid,
                                    'unit_name': uname,
                                    'status': 'Draft',
                                    'status_tone': 'warning',
                                    'amount': amt,
                                    'amount_display': fmt(amt),
                                    'origin': 'draft_bill',
                                })
                                continue
                            for iline in prod_lines:
                                raw_amt = currency.round(float(iline.price_subtotal or 0.0) * sign)
                                if abs(raw_amt) <= 0.005:
                                    continue
                                cat = report._category(iline, is_internal_bill)
                                if cat not in COST_CATEGORY_TO_GROUP:
                                    cat = 'other_expense'
                                gkey, glabel = COST_CATEGORY_TO_GROUP[cat]
                                # Respect analytic branch allocation if present on draft bill line
                                dist = iline.analytic_distribution or {}
                                shares = []
                                for akey, pct_val in dist.items():
                                    for aid_str in str(akey).split(','):
                                        if aid_str.isdigit() and int(aid_str) in units_by_analytic:
                                            comp = units_by_analytic[int(aid_str)]
                                            if comp.id in scope_ids:
                                                shares.append((comp, float(pct_val)))
                                if not shares:
                                    shares = [(bill.company_id, 100.0)]
                                total_pct = sum(p for _, p in shares) or 100.0
                                for comp, pval in shares:
                                    amt = currency.round(raw_amt * pval / total_pct)
                                    if abs(amt) <= 0.005:
                                        continue
                                    uid = comp.id
                                    uname = _short_unit_name(comp)
                                    recognized_costs += amt
                                    draft_costs_amount += amt
                                    if gkey == 'cogs':
                                        draft_cogs_delta += amt
                                        draft_unit_cogs[uid] += amt
                                    elif gkey == 'labor':
                                        draft_opex_delta += amt
                                        draft_unit_labor[uid] += amt
                                    else:
                                        draft_opex_delta += amt
                                        draft_unit_opex[uid] += amt
                                    draft_costs_count += 1
                                    draft_unit_costs[uid] += amt
                                    activity = True
                                    cost_by_group[gkey]['amount'] += amt
                                    cost_by_group[gkey]['count'] += 1
                                    cost_by_branch[uid]['amount'] += amt
                                    cost_by_branch[uid]['count'] += 1
                                    cost_by_branch[uid]['label'] = uname
                                    cost_by_branch[uid]['unit_id'] = uid
                                    cost_rows.append({
                                        'id': iline.id,
                                        'key': f'draft-line-{iline.id}-{uid}',
                                        'model': 'account.move',
                                        'res_id': bill.id,
                                        'date': str(bill.date),
                                        'reference': bill.name if bill.name != '/' else f'Draft Bill #{bill.id}',
                                        'partner': bill.partner_id.name or iline.name or 'Vendor',
                                        'group_key': gkey,
                                        'group_label': glabel,
                                        'category_code': cat,
                                        'category_label': pnl_labels.get(cat, cat).replace('COGS — ', ''),
                                        'unit_id': uid,
                                        'unit_name': uname,
                                        'status': 'Draft',
                                        'status_tone': 'warning',
                                        'amount': amt,
                                        'amount_display': fmt(amt),
                                        'origin': 'draft_bill',
                                    })

                    # 3. Draft sales invoices (e.g. CWH draft supply invoices when viewing CWH standalone)
                    if payables_verified:
                        draft_out_domain = [
                            ('company_id', 'in', scope_ids),
                            ('move_type', 'in', ['out_invoice', 'out_refund']),
                            ('state', '=', 'draft'),
                            ('date', '>=', start),
                            ('date', '<=', end),
                        ]
                        for inv in Move.search(draft_out_domain):
                            if inv.currency_id != currency:
                                continue
                            is_internal_inv = bool(
                                inv.auto_invoice_id or inv.auto_generated or
                                (inv.commercial_partner_id.id in internal_partners)
                            )
                            if is_consolidated and is_internal_inv:
                                continue
                            sign = -1.0 if inv.move_type == 'out_refund' else 1.0
                            amt = currency.round(float(inv.amount_untaxed or 0.0) * sign)
                            if abs(amt) <= 0.005:
                                continue
                            uid = inv.company_id.id
                            uname = _short_unit_name(inv.company_id)
                            net_sales += amt
                            draft_sales_amount += amt
                            draft_sales_count += 1
                            draft_unit_sales[uid] += amt
                            activity = True
                            rev_by_channel['ledger']['amount'] += amt
                            rev_by_channel['ledger']['count'] += 1
                            rev_by_branch[uid]['amount'] += amt
                            rev_by_branch[uid]['count'] += 1
                            rev_by_branch[uid]['label'] = uname
                            rev_by_branch[uid]['unit_id'] = uid
                            sales_rows.append({
                                'id': inv.id,
                                'key': f'draft-inv-{inv.id}',
                                'model': 'account.move',
                                'res_id': inv.id,
                                'date': str(inv.date),
                                'reference': inv.name if inv.name != '/' else f'Draft Invoice #{inv.id}',
                                'partner': inv.partner_id.name or 'Customer',
                                'channel_key': 'ledger',
                                'channel_label': CHANNEL_LABELS['ledger'],
                                'unit_id': uid,
                                'unit_name': uname,
                                'status': 'Draft',
                                'status_tone': 'warning',
                                'gross_num': amt,
                                'commission_num': 0.0,
                                'promo_fee_num': 0.0,
                                'amount': amt,
                                'amount_display': fmt(amt),
                                'origin': 'Draft Invoice',
                            })

                # Recompute final KPIs
                ebit = currency.round(net_sales - recognized_costs) if activity else 0.0
                total_cogs_val = currency.round(posted_cogs + draft_cogs_delta)
                total_opex_val = currency.round(posted_opex + draft_opex_delta)
                gross_profit = currency.round(net_sales - total_cogs_val)
                operating_margin = pct(ebit, net_sales) if activity else None
                cost_ratio = pct(recognized_costs, net_sales) if activity else None

                sales_delta_pct = None
                sales_delta_dir = 'flat'
                prior_period_incomplete = False
                prior_period_note = ''
                curr_sales_dates = {sr.get('date') for sr in sales_rows if sr.get('date')}
                curr_days_n = len(curr_sales_dates)
                prev_days_n = len(prev_sales_dates)
                if curr_days_n >= 5 and prev_days_n < max(3, int(curr_days_n * 0.7)):
                    prior_period_incomplete = True
                    prior_period_note = f'Prior period incomplete ({prev_days_n}d vs {curr_days_n}d)'
                elif prev_net_sales is not None and abs(prev_net_sales) > 0.01 and activity:
                    sales_delta_pct = round((net_sales - prev_net_sales) / abs(prev_net_sales) * 100.0, 1)
                    sales_delta_dir = 'up' if sales_delta_pct > 0 else ('down' if sales_delta_pct < 0 else 'flat')

                # B1: Detect incomplete mandatory OPEX (Labor / Rental / Utilities)
                missing_opex_labels = []
                if net_sales > 100.0:
                    chk_labor = abs(float(matrix.get('labor', {}).get('total') or 0.0)) + sum(draft_unit_labor.values())
                    chk_rental = abs(float(matrix.get('rental', {}).get('total') or 0.0)) + sum(
                        r['amount'] for r in cost_rows if r.get('category_code') == 'rental' and r.get('origin') == 'draft_bill'
                    )
                    chk_util = abs(float(matrix.get('utilities', {}).get('total') or 0.0)) + sum(
                        r['amount'] for r in cost_rows if r.get('category_code') == 'utilities' and r.get('origin') == 'draft_bill'
                    )
                    if chk_labor < 0.01:
                        missing_opex_labels.append('Labor')
                    if chk_rental < 0.01:
                        missing_opex_labels.append('Rental')
                    if chk_util < 0.01:
                        missing_opex_labels.append('Utilities')
                incomplete_opex = bool(missing_opex_labels)

                sales_rows.sort(key=lambda r: (r['date'], r['amount']), reverse=True)
                cost_rows.sort(key=lambda r: (r['date'], r['amount']), reverse=True)

                # Sales & Channel Insights (Gross -> Commission -> Net -> Promo -> Payout + Daily Pulse)
                si_gross = 0.0
                si_comm = 0.0
                si_promo = 0.0
                si_confirmed_amt = 0.0
                si_confirmed_cnt = 0
                si_pending_amt = 0.0
                si_pending_cnt = 0
                si_by_ch = defaultdict(lambda: {'gross': 0.0, 'comm': 0.0, 'promo': 0.0, 'net': 0.0, 'count': 0, 'label': ''})
                si_by_day = defaultdict(lambda: {'amount': 0.0, 'gross': 0.0, 'count': 0, 'pending_count': 0})

                for sr in sales_rows:
                    sr_net = float(sr.get('amount') or 0.0)
                    sr_gross = float(sr.get('gross_num') if sr.get('gross_num') is not None else sr_net)
                    sr_comm = float(sr.get('commission_num') or 0.0)
                    sr_promo = float(sr.get('promo_fee_num') or 0.0)
                    si_gross += sr_gross
                    si_comm += sr_comm
                    si_promo += sr_promo
                    is_pend = sr.get('status') in ('Pending', 'Draft')
                    if is_pend:
                        si_pending_amt += sr_net
                        si_pending_cnt += 1
                    else:
                        si_confirmed_amt += sr_net
                        si_confirmed_cnt += 1
                    ck = sr.get('channel_key') or 'ledger'
                    si_by_ch[ck]['gross'] += sr_gross
                    si_by_ch[ck]['comm'] += sr_comm
                    si_by_ch[ck]['promo'] += sr_promo
                    si_by_ch[ck]['net'] += sr_net
                    si_by_ch[ck]['count'] += 1
                    si_by_ch[ck]['label'] = sr.get('channel_label') or CHANNEL_LABELS.get(ck, ck)
                    dstr = sr.get('date') or ''
                    if dstr:
                        si_by_day[dstr]['amount'] += sr_net
                        si_by_day[dstr]['gross'] += sr_gross
                        si_by_day[dstr]['count'] += 1
                        if is_pend:
                            si_by_day[dstr]['pending_count'] += 1

                si_net_total = net_sales
                si_gross_total = si_gross if abs(si_gross) > 0.01 else si_net_total
                si_payout_total = si_net_total - si_promo
                si_take_rate = pct(si_comm + si_promo, si_gross_total)

                si_channels = sorted([
                    {
                        'key': ck,
                        'label': cv['label'],
                        'gross': currency.round(cv['gross']),
                        'gross_display': fmt(cv['gross']),
                        'commission': currency.round(cv['comm']),
                        'commission_display': fmt(cv['comm']),
                        'promo_fee': currency.round(cv['promo']),
                        'promo_fee_display': fmt(cv['promo']),
                        'net': currency.round(cv['net']),
                        'net_display': fmt(cv['net']),
                        'payout': currency.round(cv['net'] - cv['promo']),
                        'payout_display': fmt(cv['net'] - cv['promo']),
                        'share_pct': pct(cv['net'], si_net_total) or 0.0,
                        'fee_rate_pct': pct(cv['comm'] + cv['promo'], cv['gross']) or 0.0,
                        'count': cv['count'],
                    }
                    for ck, cv in si_by_ch.items() if abs(cv['net']) > 0.01 or abs(cv['gross']) > 0.01
                ], key=lambda x: x['net'], reverse=True)

                si_days = [
                    {
                        'date': dstr,
                        'amount': currency.round(dv['amount']),
                        'display': fmt(dv['amount']),
                        'count': dv['count'],
                        'pending_count': dv['pending_count'],
                    }
                    for dstr, dv in sorted(si_by_day.items(), key=lambda pair: pair[0])
                ]
                si_avg_amt = (sum(d['amount'] for d in si_days) / len(si_days)) if si_days else 0.0
                si_peak = max(si_days, key=lambda d: d['amount']) if si_days else None
                si_low = min(si_days, key=lambda d: d['amount']) if si_days else None

                sales_insights = {
                    'bridge': {
                        'gross': currency.round(si_gross_total),
                        'gross_display': fmt(si_gross_total),
                        'commission': currency.round(si_comm),
                        'commission_display': fmt(si_comm),
                        'commission_pct': pct(si_comm, si_gross_total),
                        'net_sales': currency.round(si_net_total),
                        'net_sales_display': fmt(si_net_total),
                        'net_pct': pct(si_net_total, si_gross_total),
                        'promo_fee': currency.round(si_promo),
                        'promo_fee_display': fmt(si_promo),
                        'promo_pct': pct(si_promo, si_gross_total),
                        'net_payout': currency.round(si_payout_total),
                        'net_payout_display': fmt(si_payout_total),
                        'payout_pct': pct(si_payout_total, si_gross_total),
                        'take_rate_pct': si_take_rate,
                        'confirmed_amount': currency.round(si_confirmed_amt),
                        'confirmed_display': fmt(si_confirmed_amt),
                        'confirmed_count': si_confirmed_cnt,
                        'pending_amount': currency.round(si_pending_amt),
                        'pending_display': fmt(si_pending_amt),
                        'pending_count': si_pending_cnt,
                    },
                    'channels': si_channels,
                    'daily': {
                        'days': si_days,
                        'days_count': len(si_days),
                        'avg_amount': currency.round(si_avg_amt),
                        'avg_display': fmt(si_avg_amt),
                        'peak': si_peak,
                        'low': si_low,
                    },
                }

                # Format ranked Revenue Sources
                rev_total_base = sum(v['amount'] for v in rev_by_channel.values()) or net_sales or 0.0
                revenue_by_channel = sorted([
                    {
                        'key': k,
                        'label': CHANNEL_LABELS.get(k, k),
                        'amount': currency.round(v['amount']),
                        'display': fmt(v['amount']),
                        'share_pct': pct(v['amount'], rev_total_base) or 0.0,
                        'count': v['count'],
                    }
                    for k, v in rev_by_channel.items() if abs(v['amount']) > 0.01
                ], key=lambda x: x['amount'], reverse=True)

                revenue_by_branch = sorted([
                    {
                        'key': str(uid),
                        'unit_id': uid,
                        'label': v['label'] or 'Shared',
                        'amount': currency.round(v['amount']),
                        'display': fmt(v['amount']),
                        'share_pct': pct(v['amount'], rev_total_base) or 0.0,
                        'count': v['count'],
                        'internal_only': False,
                    }
                    for uid, v in rev_by_branch.items() if abs(v['amount']) > 0.01
                ], key=lambda x: x['amount'], reverse=True)

                # Transparently show CWH (or any unit with internal supply revenue eliminated in consolidation)
                for uid, ev in elim_rev_by_branch.items():
                    if abs(ev['amount']) <= 0.01:
                        continue
                    existing = next((r for r in revenue_by_branch if r['unit_id'] == uid), None)
                    if existing:
                        existing['internal_display'] = fmt(ev['amount'])
                    else:
                        revenue_by_branch.append({
                            'key': str(uid),
                            'unit_id': uid,
                            'label': ev['label'] or 'Central Warehouse',
                            'amount': currency.round(ev['amount']),
                            'display': fmt(ev['amount']),
                            'share_pct': 0.0,
                            'count': ev['count'],
                            'internal_only': True,
                            'internal_display': fmt(ev['amount']),
                        })

                rev_elimination = None
                if is_consolidated and abs(eliminated_sales_total) > 0.01:
                    rev_elimination = {
                        'amount': currency.round(-eliminated_sales_total),
                        'display': fmt(-eliminated_sales_total),
                        'label': 'Intercompany elimination (CWH → Branches)',
                    }

                cost_elimination = None
                if is_consolidated and abs(eliminated_costs_total) > 0.01:
                    cost_elimination = {
                        'amount': currency.round(-eliminated_costs_total),
                        'display': fmt(-eliminated_costs_total),
                        'label': 'Intercompany elimination (Purchases from CWH)',
                    }

                # Format ranked Cost Breakdown
                cost_total_base = sum(v['amount'] for v in cost_by_group.values()) or recognized_costs or 0.0
                group_label_map = {k: lbl for k, lbl, _ in COST_GROUPS}
                costs_by_group = sorted([
                    {
                        'key': k,
                        'label': group_label_map.get(k, k),
                        'amount': currency.round(v['amount']),
                        'display': fmt(v['amount']),
                        'share_pct': pct(v['amount'], cost_total_base) or 0.0,
                        'revenue_pct': pct(v['amount'], net_sales),
                        'count': v['count'],
                    }
                    for k, v in cost_by_group.items() if abs(v['amount']) > 0.01
                ], key=lambda x: x['amount'], reverse=True)
                costs_by_branch = sorted([
                    {
                        'key': str(uid),
                        'unit_id': uid,
                        'label': v['label'] or 'Shared',
                        'amount': currency.round(v['amount']),
                        'display': fmt(v['amount']),
                        'share_pct': pct(v['amount'], cost_total_base) or 0.0,
                        'revenue_pct': pct(v['amount'], net_sales),
                        'count': v['count'],
                    }
                    for uid, v in cost_by_branch.items() if abs(v['amount']) > 0.01
                ], key=lambda x: x['amount'], reverse=True)

                # Supplier Payables (as of period end date; includes prior-month open bills + Drafts in Live mode!)
                bill_rows = []
                bill_domain = [('id', '=', 0)]
                payable_total = 0.0
                overdue_total = 0.0
                overdue_count = 0
                draft_payables_amount = 0.0
                draft_payables_count = 0
                payable_by_cur = defaultdict(float)
                overdue_by_cur = defaultdict(float)
                today = fields.Date.context_today(self)
                if payables_verified:
                    bill_domain = [
                        ('company_id', 'in', scope_ids),
                        ('move_type', '=', 'in_invoice'),
                        ('state', '=', 'posted'),
                        ('date', '<=', end),
                        ('amount_residual', '>', 0),
                        ('partner_id.commercial_partner_id', 'not in', internal_partners),
                    ]
                    open_bills = Move.search(bill_domain, order='invoice_date_due asc, date asc, id asc')
                    for bill in open_bills:
                        bcur = bill.currency_id
                        def bfmt(v, c=bcur):
                            t = c.format(v)
                            return ('₱' + t.replace(c.symbol, '').strip()) if c.name == 'PHP' else t
                        due = bill.invoice_date_due
                        odays = (today - due).days if (due and due < today) else 0
                        if odays > 0:
                            skey, slabel, stone = 'overdue', f'Overdue {odays}d', 'danger'
                            overdue_count += 1
                            overdue_by_cur[bcur] += bill.amount_residual
                            if bcur == currency:
                                overdue_total += bill.amount_residual
                        elif due and due == today:
                            skey, slabel, stone = 'due_today', 'Due today', 'warning'
                        elif not due:
                            skey, slabel, stone = 'no_due', 'Missing due date', 'warning'
                        else:
                            skey, slabel, stone = 'not_due', 'Upcoming', 'neutral'
                        payable_by_cur[bcur] += bill.amount_residual
                        if bcur == currency:
                            payable_total += bill.amount_residual
                        paid_amt = max(0.0, bill.amount_total - bill.amount_residual)
                        payments = []
                        widget = bill.invoice_payments_widget or {}
                        if isinstance(widget, dict):
                            for p in widget.get('content', []):
                                pamt = float(p.get('amount') or 0.0)
                                payments.append({
                                    'date': str(p.get('date') or ''),
                                    'amount': bcur.round(pamt),
                                    'amount_display': bfmt(pamt),
                                    'journal': p.get('journal_name') or '',
                                    'ref': p.get('ref') or p.get('name') or '',
                                    'payment_id': p.get('account_payment_id') or False,
                                    'move_id': p.get('move_id') or False,
                                })
                        bill_rows.append({
                            'id': bill.id,
                            'key': f'bill-{bill.id}',
                            'model': 'account.move',
                            'res_id': bill.id,
                            'reference': bill.name,
                            'vendor': bill.partner_id.name or 'Vendor',
                            'unit_id': bill.company_id.id,
                            'unit_name': _short_unit_name(bill.company_id),
                            'date': str(bill.date),
                            'due_date': str(due) if due else '',
                            'total_amount': bcur.round(bill.amount_total),
                            'total_display': bfmt(bill.amount_total),
                            'paid_amount': bcur.round(paid_amt),
                            'paid_display': bfmt(paid_amt),
                            'residual_amount': bcur.round(bill.amount_residual),
                            'residual_display': bfmt(bill.amount_residual),
                            'overdue_days': odays,
                            'status_key': skey,
                            'status_label': slabel,
                            'status_tone': stone,
                            'currency': bcur.name,
                            'payments': payments,
                        })

                    if include_drafts:
                        draft_payable_domain = [
                            ('company_id', 'in', scope_ids),
                            ('move_type', '=', 'in_invoice'),
                            ('state', '=', 'draft'),
                            ('date', '<=', end),
                            ('amount_total', '>', 0),
                            ('partner_id.commercial_partner_id', 'not in', internal_partners),
                        ]
                        for dbill in Move.search(draft_payable_domain, order='invoice_date_due asc, date asc, id asc'):
                            bcur = dbill.currency_id
                            def dbfmt(v, c=bcur):
                                t = c.format(v)
                                return ('₱' + t.replace(c.symbol, '').strip()) if c.name == 'PHP' else t
                            due = dbill.invoice_date_due or dbill.invoice_date or dbill.date
                            odays = (today - due).days if (due and due < today) else 0
                            payable_by_cur[bcur] += dbill.amount_total
                            draft_payables_count += 1
                            if bcur == currency:
                                payable_total += dbill.amount_total
                                draft_payables_amount += dbill.amount_total
                            if odays > 0:
                                overdue_count += 1
                                overdue_by_cur[bcur] += dbill.amount_total
                                if bcur == currency:
                                    overdue_total += dbill.amount_total
                            bill_rows.append({
                                'id': dbill.id,
                                'key': f'draft-bill-pay-{dbill.id}',
                                'model': 'account.move',
                                'res_id': dbill.id,
                                'reference': dbill.name if dbill.name != '/' else f'Draft Bill #{dbill.id}',
                                'vendor': dbill.partner_id.name or 'Vendor',
                                'unit_id': dbill.company_id.id,
                                'unit_name': _short_unit_name(dbill.company_id),
                                'date': str(dbill.date),
                                'due_date': str(due) if due else '',
                                'total_amount': bcur.round(dbill.amount_total),
                                'total_display': dbfmt(dbill.amount_total),
                                'paid_amount': 0.0,
                                'paid_display': dbfmt(0.0),
                                'residual_amount': bcur.round(dbill.amount_total),
                                'residual_display': dbfmt(dbill.amount_total),
                                'overdue_days': odays,
                                'status_key': 'draft',
                                'status_label': f'Draft · Overdue {odays}d' if odays > 0 else 'Draft',
                                'status_tone': 'warning',
                                'currency': bcur.name,
                                'payments': [],
                            })

                    bill_rows.sort(key=lambda r: (
                        0 if r['status_key'] == 'overdue' else (1 if r['status_key'] == 'draft' else 2),
                        -r['overdue_days'],
                        r['due_date'] or '9999-99-99',
                        -r['residual_amount'],
                    ))

                def fmt_multi(by_cur):
                    if not by_cur:
                        return fmt(0.0)
                    parts = []
                    for c, val in sorted(by_cur.items(), key=lambda pair: pair[0].name):
                        t = c.format(val)
                        parts.append(('₱' + t.replace(c.symbol, '').strip()) if c.name == 'PHP' else t)
                    return ' · '.join(parts)

                payable_display = fmt_multi(payable_by_cur) if payables_verified else '—'
                overdue_display = fmt_multi(overdue_by_cur) if payables_verified else '—'

                review_items = []
                if incomplete_opex:
                    review_items.append({
                        'key': 'incomplete_opex',
                        'label': 'Incomplete OPEX · Provisional margin',
                        'tooltip': 'Missing ' + ', '.join(missing_opex_labels) + ' for this period — Operating Profit and Net Margin are provisional.',
                        'count': len(missing_opex_labels),
                        'tone': 'warning',
                        'action_type': 'open_pnl',
                    })
                if overdue_count:
                    review_items.append({
                        'key': 'overdue_bills',
                        'label': f'{overdue_count} overdue bill' + ('s' if overdue_count != 1 else ''),
                        'tooltip': f'{overdue_count} overdue supplier bill(s)' + (' (incl. drafts)' if include_drafts else '') + f' totaling {overdue_display}',
                        'count': overdue_count,
                        'tone': 'danger',
                        'action_type': 'filter_overdue_bills',
                    })
                if pending_sources:
                    review_items.append({
                        'key': 'pending_sources',
                        'label': f'{pending_sources} pending source' + ('s' if pending_sources != 1 else ''),
                        'tooltip': (
                            f'{pending_sources} unconfirmed Firebase source(s) ' +
                            ('included in Live figures' if include_drafts else 'excluded from Posted P&L')
                        ),
                        'count': pending_sources,
                        'tone': 'warning',
                        'action_type': 'open_pending_sources',
                    })
                if draft_bills:
                    review_items.append({
                        'key': 'draft_bills',
                        'label': f'{draft_bills} draft bill' + ('s' if draft_bills != 1 else ''),
                        'tooltip': (
                            f'{draft_bills} draft supplier bill(s) ' +
                            ('included in Live figures' if include_drafts else 'excluded from Posted P&L')
                        ),
                        'count': draft_bills,
                        'tone': 'warning',
                        'action_type': 'open_draft_bills',
                    })
                if unclassified_cost_count:
                    review_items.append({
                        'key': 'unclassified_costs',
                        'label': f'{unclassified_cost_count} unclassified cost' + ('s' if unclassified_cost_count != 1 else ''),
                        'tooltip': f'{unclassified_cost_count} cost line(s) mapped to Other COGS / Other Expenses',
                        'count': unclassified_cost_count,
                        'tone': 'info',
                        'action_type': 'filter_unclassified_costs',
                    })
                missing_cogs_notes = []
                partial_month_notes = []
                other_issue_notes = []
                for note in issues:
                    if 'Firebase source' in note:
                        continue
                    if note.startswith('Missing opening/ending COGS valuation:'):
                        missing_cogs_notes.append(note)
                    elif 'partial-month report' in note.lower():
                        partial_month_notes.append(note)
                    else:
                        other_issue_notes.append(note)
                if missing_cogs_notes:
                    n = len(missing_cogs_notes)
                    review_items.append({
                        'key': 'missing_cogs_valuation',
                        'label': f'{n} missing COGS valuation' + ('s' if n != 1 else ''),
                        'tooltip': '\n'.join(missing_cogs_notes),
                        'count': n,
                        'tone': 'warning',
                        'action_type': 'open_pnl',
                    })
                if partial_month_notes:
                    review_items.append({
                        'key': 'partial_month_cogs',
                        'label': 'Partial-month COGS',
                        'tooltip': '\n'.join(partial_month_notes),
                        'count': len(partial_month_notes),
                        'tone': 'info',
                        'action_type': 'open_pnl',
                    })
                if other_issue_notes:
                    n = len(other_issue_notes)
                    review_items.append({
                        'key': 'other_pnl_issues',
                        'label': f'{n} P&L review note' + ('s' if n != 1 else ''),
                        'tooltip': '\n'.join(other_issue_notes),
                        'count': n,
                        'tone': 'warning',
                        'action_type': 'open_pnl',
                    })

                # Reconciliation tree for Operating Result sheet
                recon_units = []
                for comp in scope_companies:
                    uk = str(comp.id)
                    u_net = float(matrix.get('net_sales', {}).get(uk) or 0.0) + draft_unit_sales.get(comp.id, 0.0)
                    u_cogs = float(matrix.get('total_cogs', {}).get(uk) or 0.0)
                    u_opex = float(matrix.get('total_opex', {}).get(uk) or 0.0)
                    u_costs = -((u_cogs) + (u_opex)) + draft_unit_costs.get(comp.id, 0.0)
                    u_ebit = u_net - u_costs
                    if any(abs(v) > 0.01 for v in (u_net, u_costs, u_ebit)):
                        recon_units.append({
                            'id': comp.id,
                            'name': _short_unit_name(comp),
                            'net_sales': fmt(u_net),
                            'net_sales_num': currency.round(u_net),
                            'costs': fmt(u_costs),
                            'costs_num': currency.round(u_costs),
                            'operating_result': fmt(u_ebit),
                            'operating_result_num': currency.round(u_ebit),
                            'margin_pct': pct(u_ebit, u_net),
                        })

                # Full Branch Performance Matrix (5 Restaurants + Central Warehouse + active HO)
                branch_matrix = []
                elim_unit_ids = {uid for uid, ev in elim_rev_by_branch.items() if abs(ev['amount']) > 0.01}
                def _unit_kind(comp):
                    nm = (comp.name or '').lower().strip()
                    if 'warehouse' in nm or 'cwh' in nm:
                        return 'cwh'
                    if 'head office' in nm or nm in ('so mot', 'ho', 'so mot ho'):
                        return 'ho'
                    return 'restaurant'

                for comp in scope_companies:
                    ukind = _unit_kind(comp)
                    uk = str(comp.id)
                    u_net = float(matrix.get('net_sales', {}).get(uk) or 0.0) + draft_unit_sales.get(comp.id, 0.0)
                    u_cogs_val = -(float(matrix.get('total_cogs', {}).get(uk) or 0.0)) + draft_unit_cogs.get(comp.id, 0.0)
                    u_labor_posted = -(float(matrix.get('labor', {}).get(uk) or 0.0))
                    u_opex_posted = -(float(matrix.get('total_opex', {}).get(uk) or 0.0))
                    u_labor_val = u_labor_posted + draft_unit_labor.get(comp.id, 0.0)
                    u_other_opex_val = (u_opex_posted - u_labor_posted) + draft_unit_opex.get(comp.id, 0.0)
                    u_total_costs = u_cogs_val + u_labor_val + u_other_opex_val
                    u_gross = u_net - u_cogs_val
                    u_ebit = u_net - u_total_costs
                    has_unit_activity = any(abs(v) > 0.01 for v in (u_net, u_total_costs, u_ebit))
                    # Skip pure parent wrapper companies unless they hold direct activity; include HO only when active
                    if ukind == 'ho' and not has_unit_activity:
                        continue
                    if ukind == 'restaurant' and comp.child_ids and not has_unit_activity:
                        continue
                    if ukind == 'restaurant' and comp.child_ids and 'restaurant' in (comp.name or '').lower():
                        # Parent "So Mot Restaurants" wrapper
                        if not has_unit_activity:
                            continue
                    u_prev_net = prev_unit_sales.get(comp.id, 0.0)
                    u_vs_prev = None
                    if not prior_period_incomplete and abs(u_prev_net) > 0.01 and abs(u_net) > 0.01:
                        u_vs_prev = round((u_net - u_prev_net) / abs(u_prev_net) * 100.0, 1)
                    is_internal_only = bool(is_consolidated and comp.id in elim_unit_ids and not rev_by_branch.get(comp.id, {}).get('amount'))
                    u_share = None if (is_internal_only or ukind == 'ho') else pct(u_net, net_sales)
                    u_has_drafts = bool(
                        include_drafts and (
                            abs(draft_unit_sales.get(comp.id, 0.0)) > 0.01
                            or abs(draft_unit_costs.get(comp.id, 0.0)) > 0.01
                        )
                    )
                    branch_matrix.append({
                        'id': comp.id,
                        'name': _short_unit_name(comp),
                        'unit_type': ukind,
                        'is_cwh': ukind == 'cwh',
                        'is_ho': ukind == 'ho',
                        'tag': 'CWH' if ukind == 'cwh' else ('HO' if ukind == 'ho' else 'Restaurant'),
                        'internal_only': is_internal_only,
                        'has_drafts': u_has_drafts,
                        'net_sales': currency.round(u_net),
                        'net_sales_display': fmt(u_net) if abs(u_net) > 0.01 else '—',
                        'prev_net_sales': currency.round(u_prev_net) if abs(u_prev_net) > 0.01 else None,
                        'vs_prev_pct': u_vs_prev,
                        'share_pct': u_share,
                        'cogs': currency.round(u_cogs_val),
                        'cogs_display': fmt(u_cogs_val) if abs(u_cogs_val) > 0.01 else '—',
                        'cogs_pct': pct(u_cogs_val, u_net),
                        'gross_profit': currency.round(u_gross),
                        'gross_profit_display': fmt(u_gross) if (abs(u_net) > 0.01 or abs(u_cogs_val) > 0.01) else '—',
                        'gross_margin_pct': pct(u_gross, u_net),
                        'labor': currency.round(u_labor_val),
                        'labor_display': fmt(u_labor_val) if abs(u_labor_val) > 0.01 else '—',
                        'labor_pct': pct(u_labor_val, u_net),
                        'other_opex': currency.round(u_other_opex_val),
                        'other_opex_display': fmt(u_other_opex_val) if abs(u_other_opex_val) > 0.01 else '—',
                        'other_opex_pct': pct(u_other_opex_val, u_net),
                        'total_costs': currency.round(u_total_costs),
                        'total_costs_display': fmt(u_total_costs) if abs(u_total_costs) > 0.01 else '—',
                        'cost_ratio_pct': pct(u_total_costs, u_net),
                        'operating_result': currency.round(u_ebit),
                        'operating_result_display': fmt(u_ebit) if has_unit_activity else '—',
                        'margin_pct': pct(u_ebit, u_net),
                    })

                branch_matrix.sort(key=lambda r: (
                    0 if r['unit_type'] == 'restaurant' else (1 if r['unit_type'] == 'cwh' else 2),
                    -r['net_sales'],
                    r['name'],
                ))

                tot_labor_posted = -(float(matrix.get('labor', {}).get('total') or 0.0))
                tot_labor_val = currency.round(tot_labor_posted + sum(draft_unit_labor.values()))
                tot_other_opex_val = currency.round(total_opex_val - tot_labor_val)
                branch_matrix_summary = {
                    'label': 'Consolidated Total' if is_consolidated else (scope_name if len(scope_companies) == 1 else 'Scope Total'),
                    'is_consolidated': is_consolidated,
                    'net_sales': currency.round(net_sales),
                    'net_sales_display': fmt(net_sales),
                    'vs_prev_pct': sales_delta_pct,
                    'cogs': currency.round(total_cogs_val),
                    'cogs_display': fmt(total_cogs_val),
                    'cogs_pct': pct(total_cogs_val, net_sales),
                    'gross_profit': currency.round(gross_profit),
                    'gross_profit_display': fmt(gross_profit),
                    'gross_margin_pct': pct(gross_profit, net_sales),
                    'labor': tot_labor_val,
                    'labor_display': fmt(tot_labor_val),
                    'labor_pct': pct(tot_labor_val, net_sales),
                    'other_opex': tot_other_opex_val,
                    'other_opex_display': fmt(tot_other_opex_val),
                    'other_opex_pct': pct(tot_other_opex_val, net_sales),
                    'total_costs': currency.round(recognized_costs),
                    'total_costs_display': fmt(recognized_costs),
                    'operating_result': currency.round(ebit),
                    'operating_result_display': fmt(ebit),
                    'margin_pct': operating_margin,
                    'elimination_display': rev_elimination['display'] if rev_elimination else '',
                    'has_elimination': bool(rev_elimination),
                }

                top_channel = revenue_by_channel[0] if revenue_by_channel else None
                top_cost = costs_by_group[0] if costs_by_group else None

                base_resp.update({
                    'available': True,
                    'include_drafts': include_drafts,
                    'report_id': False,
                    'can_open_pnl': True,
                    'activity': activity,
                    'scope': {
                        **base_resp['scope'],
                        'scope_ids': scope_ids,
                        'currency': currency.name,
                        'is_consolidated': is_consolidated,
                    },
                    'kpis': {
                        'operating_result': {
                            'amount': currency.round(ebit),
                            'display': fmt(ebit) if activity else fmt(0.0),
                            'margin_pct': None if incomplete_opex else operating_margin,
                            'raw_margin_pct': operating_margin,
                            'incomplete_opex': incomplete_opex,
                            'missing_opex_labels': missing_opex_labels,
                            'negative': bool(ebit < 0),
                            'has_drafts': bool(include_drafts and (draft_sales_count or draft_costs_count)),
                            'reconciliation': {
                                'net_sales': fmt(net_sales),
                                'net_sales_num': currency.round(net_sales),
                                'total_cogs': fmt(total_cogs_val),
                                'total_cogs_num': currency.round(total_cogs_val),
                                'cogs_pct': pct(total_cogs_val, net_sales),
                                'gross_profit': fmt(gross_profit),
                                'gross_profit_num': currency.round(gross_profit),
                                'gross_margin_pct': pct(gross_profit, net_sales),
                                'total_opex': fmt(total_opex_val),
                                'total_opex_num': currency.round(total_opex_val),
                                'opex_pct': pct(total_opex_val, net_sales),
                                'recognized_costs': fmt(recognized_costs),
                                'recognized_costs_num': currency.round(recognized_costs),
                                'operating_result': fmt(ebit),
                                'operating_result_num': currency.round(ebit),
                                'margin_pct': operating_margin,
                                'units': recon_units,
                            },
                        },
                        'net_sales': {
                            'amount': currency.round(net_sales),
                            'display': fmt(net_sales),
                            'prev_amount': currency.round(prev_net_sales) if prev_net_sales is not None else None,
                            'prev_display': fmt(prev_net_sales) if prev_net_sales is not None else None,
                            'delta_pct': sales_delta_pct,
                            'delta_direction': sales_delta_dir,
                            'prior_incomplete': prior_period_incomplete,
                            'prior_note': prior_period_note,
                            'top_channel_label': top_channel['label'] if top_channel else '',
                            'top_channel_share': top_channel['share_pct'] if top_channel else None,
                            'draft_amount': currency.round(draft_sales_amount),
                            'draft_display': fmt(draft_sales_amount),
                            'draft_count': draft_sales_count,
                            'insights': sales_insights,
                        },
                        'recognized_costs': {
                            'amount': currency.round(recognized_costs),
                            'display': fmt(recognized_costs),
                            'revenue_pct': cost_ratio,
                            'top_group_label': top_cost['label'] if top_cost else '',
                            'top_group_share': top_cost['share_pct'] if top_cost else None,
                            'draft_amount': currency.round(draft_costs_amount),
                            'draft_display': fmt(draft_costs_amount),
                            'draft_count': draft_costs_count,
                        },
                        'supplier_payables': {
                            'verified': payables_verified,
                            'reason': payables_reason,
                            'amount': currency.round(payable_total),
                            'display': payable_display,
                            'bill_count': len(bill_rows),
                            'overdue_amount': currency.round(overdue_total),
                            'overdue_display': overdue_display,
                            'overdue_count': overdue_count,
                            'draft_amount': currency.round(draft_payables_amount),
                            'draft_display': fmt(draft_payables_amount),
                            'draft_count': draft_payables_count,
                            'as_of_date': str(end),
                        },
                    },
                    'domains': {
                        'pending_sources': [('branch_id', 'in', scope_ids), ('date', '>=', str(start)), ('date', '<=', str(end)), ('management_ids', 'not any', [('state', '=', 'confirmed')])],
                        'draft_bills': [('company_id', 'in', scope_ids), ('move_type', 'in', ['in_invoice', 'in_refund']), ('state', '=', 'draft'), ('date', '>=', str(start)), ('date', '<=', str(end))],
                        'supplier_payables': [tuple(str(x) if x == end else x for x in leaf) if isinstance(leaf, tuple) else leaf for leaf in bill_domain],
                        'sales_days': [('branch_id', 'in', scope_ids), ('date', '>=', str(start)), ('date', '<=', str(end)), ('is_sample', '=', False)],
                    },
                    'review_items': review_items,
                    'revenue_sources': {
                        'by_channel': revenue_by_channel,
                        'by_branch': revenue_by_branch,
                        'elimination': rev_elimination,
                    },
                    'cost_breakdown': {
                        'by_group': costs_by_group,
                        'by_branch': costs_by_branch,
                        'elimination': cost_elimination,
                    },
                    'branch_matrix': branch_matrix,
                    'branch_matrix_summary': branch_matrix_summary,
                    'transactions': {
                        'default_tab': 'bills' if overdue_count > 0 else 'sales',
                        'default_bill_filter': 'overdue' if overdue_count > 0 else 'all',
                        'sales': sales_rows,
                        'costs': cost_rows,
                        'bills': bill_rows,
                    },
                })
                if include_hero:
                    options = [{'id': c.id, 'name': c.name} for c in available]
                    base_resp['hero'] = self._somot_build_hero_from_snapshot(
                        snap, start, end, chosen, options,
                        pending_override=pending_sources, drafts_override=draft_bills,
                    )
        except (AccessError, UserError) as exc:
            base_resp['reason'] = str(exc)
        return base_resp

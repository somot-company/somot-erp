from datetime import timedelta
import math
import re
from odoo import models
from odoo.exceptions import AccessError, UserError


class ReconciliationDesk(models.Model):
    _inherit = 'account.bank.statement.line'

    def _desk_access(self, write=False):
        self.ensure_one()
        if not self._somot_workspace_enabled():
            raise AccessError('The reconciliation workspace is not enabled in this database.')
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            raise AccessError('Accounting access is required.')
        self.check_access('write' if write else 'read')
        if self.company_id.id not in self.env.companies.ids:
            raise AccessError('Select the bank company in the company switcher.')
        if self.amount <= 0 or self.currency_id != self.company_id.root_id.currency_id:
            raise UserError('Use the existing payment workflow for outgoing or foreign-currency transactions.')

    def _desk_source_amounts(self, source):
        cash = source._name == 'somot.revenue.expectation' and source.channel == 'cash' and 'bank_deposit_expected' in source._fields
        gross = source.amount if source._name == 'somot.revenue.receipt' else source.final_amount
        return {'cash_sales': gross if cash else 0,
                'petty_retained': source.petty_retained if cash else 0,
                'petty_reserved': source.petty_reserved if cash else 0,
                'deposit_expected': source.bank_deposit_expected if cash else gross,
                'has_cash_retention': bool(cash and (source.petty_retained or source.petty_reserved))}

    def _desk_receipt_priority_domain(self, filters):
        """Optional evidence-based search priority; never changes eligibility."""
        return []

    def _desk_rank_candidates(self, rows, filters):
        return rows

    def somot_desk_candidates(self, filters=None):
        self._desk_access()
        f = filters or {}
        allowed = self._somot_source_company_ids()
        branches = self.env['res.company'].search([('id', 'child_of', allowed)], order='name')
        branch = int(f.get('branch') or 0)
        if branch and branch not in branches.ids:
            raise AccessError('This source unit is not available.')
        base = [('company_id', 'in', allowed), ('is_sample', '=', False), ('currency_id', '=', self.currency_id.id)]
        if branch: base.append(('branch_id', '=', branch))
        if not f.get('all_dates'):
            start = f.get('start') or str(self.date - timedelta(days=7))
            end = f.get('end') or str(self.date + timedelta(days=1))
            if start > end: raise UserError('End date must be on or after start date.')
            base += [('date', '>=', start), ('date', '<=', end)]
        query = (f.get('query') or '').strip()[:160]
        allocations = self.env['somot.revenue.match.line'].search([('match_id.bank_line_ids', 'in', self.ids)])
        selected = []
        for a in allocations:
            s = a.receipt_id or a.expectation_id
            selected.append({'id': a.id, 'name': s.source_id if a.receipt_id else dict(s._fields['channel'].selection).get(s.channel, s.channel),
                             'branch': s.branch_id.name, 'date': str(s.date), 'amount': a.amount, **self._desk_source_amounts(s)})
        allocated = sum(a['amount'] for a in selected)
        remaining = self.currency_id.round(self.amount - allocated)
        rows = []; limited = False; receipt_search_limited = False
        bank_text = re.sub(r'[^A-Z0-9]', '', (self.payment_ref or '').upper())
        kind = f.get('kind') or 'all'
        for model, source_type in [('somot.revenue.receipt', 'receipt'), ('somot.revenue.expectation', 'summary')]:
            if kind == 'transfer' and source_type != 'receipt': continue
            if kind not in ('all', 'transfer') and source_type == 'receipt': continue
            domain = list(base)
            if source_type == 'receipt':
                domain += [('allocation_ids', '=', False), ('amount', '>', 0), ('amount', '<=', max(0,remaining)+.005)]
                if query:
                    domain += ['|', '|', ('source_id', 'ilike', query), ('invoice_ref', 'ilike', query), ('branch_id.name', 'ilike', query)]
            else:
                domain += [('channel', '!=', 'bank_transfer'), ('amount_confirmed', '=', True), ('final_amount', '>', 0)]
                if kind not in ('all', 'transfer'): domain.append(('channel', '=', kind))
                if query: domain += ['|', ('branch_id.name', 'ilike', query), ('channel', 'ilike', query)]
            # Bounded search; broad histories require narrower filters, never an unbounded entry dump.
            priority = self._desk_receipt_priority_domain(f) if source_type == 'receipt' else []
            if priority:
                preferred = self.env[model].search(domain + priority, order='date desc,id desc', limit=201)
                rest = self.env[model].search(domain + [('id','not in',preferred.ids)], order='date desc,id desc', limit=max(0,201-len(preferred))) if len(preferred)<201 else self.env[model]
                candidates = preferred | rest
            else:
                candidates = self.env[model].search(domain, order='date desc,id desc', limit=201)
            if source_type == 'receipt': receipt_search_limited = len(candidates) > 200
            limited = limited or len(candidates) > 200
            candidates = candidates[:200]
            used = self.env['somot.revenue.match.line'].search([('receipt_id' if source_type == 'receipt' else 'expectation_id', 'in', candidates.ids)])
            used_amount = {}
            for allocation in used:
                source = allocation.receipt_id if source_type == 'receipt' else allocation.expectation_id
                used_amount[source.id] = used_amount.get(source.id, 0) + allocation.amount
            for source in candidates:
                if source_type == 'summary' and source.control_state != 'ready': continue
                amounts = self._desk_source_amounts(source)
                total = amounts['deposit_expected']
                available = self.currency_id.round(total - used_amount.get(source.id, 0))
                if available <= 0 or source.id in (allocations.receipt_id.ids if source_type == 'receipt' else allocations.expectation_id.ids): continue
                # Individual POS receipts cannot be split in the existing accounting workflow.
                if source_type == 'receipt' and available > remaining + .005: continue
                name = source.source_id if source_type == 'receipt' else dict(source._fields['channel'].selection).get(source.channel, source.channel)
                refs = [getattr(source, 'source_id', '') or '', getattr(source, 'invoice_ref', '') or '']
                ref_match = any(len(v) >= 5 and any(c.isdigit() for c in v) and v in bank_text for v in [re.sub(r'[^A-Z0-9]', '', x.upper()) for x in refs])
                branch_text = re.sub(r'[^A-Z0-9]', '', source.branch_id.name.upper())
                branch_match = len(branch_text) >= 3 and branch_text in bank_text
                exact = self.currency_id.is_zero(available - remaining)
                distance = abs((self.date - source.date).days)
                reasons = (['Reference found'] if ref_match else []) + (['Branch in bank label'] if branch_match else []) + (['Same amount'] if exact else []) + (['Same day'] if distance == 0 else [str(distance) + ' days apart'])
                rows.append({'key': source_type + ':' + str(source.id), 'id': source.id, 'type': source_type,
                             'name': name, 'branch_id': source.branch_id.id, 'branch': source.branch_id.name, 'date': str(source.date), 'available': available,
                             'suggested': min(remaining, available), 'reason': ' · '.join(reasons), **amounts,
                             'score': 100*ref_match + 35*branch_match + 50*exact - distance})
        rows = self._desk_rank_candidates(rows, f)
        rows.sort(key=lambda x: (-x['score'], x['type'], x['id']))
        return {'rows': rows[:20], 'limited': limited or len(rows)>20, 'receipt_search_limited':receipt_search_limited, 'branches': [{'id': b.id, 'name': b.name} for b in branches],
                'selected': selected, 'bank_amount': self.amount, 'allocated': allocated, 'remaining': remaining,
                'currency': self.currency_id.name, 'reconciled': self.is_reconciled, 'ready': self.somot_sources_reconcile_ready}

    def somot_desk_allocate(self, selections):
        self._desk_access(write=True)
        if not isinstance(selections, list) or not selections or len(selections)>20:
            raise UserError('Select between 1 and 20 sources.')
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE', [self.id])
        self.invalidate_recordset()
        if self.is_reconciled: raise UserError('This transaction is already reconciled. Refresh the desk.')
        normalized = []; seen = set()
        for item in selections:
            kind = item.get('type')
            if kind not in ('receipt', 'summary'): raise UserError('Invalid source type.')
            source_id = int(item['id']); amount = float(item['amount'])
            if not math.isfinite(amount) or amount <= 0: raise UserError('Enter a positive allocation amount.')
            key = (kind, source_id)
            if key in seen: raise UserError('A source was selected twice.')
            seen.add(key); normalized.append((kind, source_id, self.currency_id.round(amount)))
        # Consistent lock order across multi-selection requests; no sudo on source data.
        for kind, source_id, amount in sorted(normalized):
            model = 'somot.revenue.receipt' if kind == 'receipt' else 'somot.revenue.expectation'
            source = self.env[model].browse(source_id).exists()
            if not source: raise UserError('A selected source no longer exists.')
            source.check_access('read')
            self.env.cr.execute('SELECT id FROM '+source._table+' WHERE id=%s FOR UPDATE', [source_id])
            source.invalidate_recordset()
            if kind == 'summary':
                if not source.amount_confirmed or source.control_state != 'ready':
                    raise UserError('Review the source and confirm its final amount before allocating.')
                existing = self.env['somot.revenue.match.line'].search([('expectation_id','=',source.id)])
                if amount > self._desk_source_amounts(source)['deposit_expected'] - sum(existing.mapped('amount')) + .005:
                    raise UserError('The source balance changed. Refresh before allocating.')
        # A failure rolls back the entire selection. The native wizard keeps all route/balance checks.
        for kind, source_id, amount in normalized:
            self.env['somot.revenue.bank.allocate'].create({'bank_line_id':self.id,'source_type':kind,
                'receipt_id' if kind=='receipt' else 'expectation_id':source_id,'amount':amount,
                'note':'Manually selected in UAT reconciliation desk.'}).action_allocate()
        return True

    def somot_desk_remove(self, allocation_id):
        self._desk_access(write=True)
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset()
        line = self.somot_allocation_ids.filtered(lambda a:a.id==int(allocation_id))
        if not line: raise UserError('This source is no longer selected on the transaction.')
        line.action_somot_remove()
        return True

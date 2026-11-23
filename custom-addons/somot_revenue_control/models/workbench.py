from datetime import timedelta
import re
from odoo import api, models
from odoo.exceptions import UserError, AccessError


class RevenueWorkbench(models.Model):
    _inherit = 'somot.revenue.receipt'

    @api.model
    def _workbench_access(self):
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            raise AccessError('Accounting access is required.')

    @api.model
    def workbench_sources(self, filters=None, offset=0):
        self._workbench_access()
        f = filters or {}
        domain = [('is_sample', '=', False), ('company_id', 'in', self.env.companies.root_id.ids)]
        if f.get('branch'): domain.append(('branch_id', '=', int(f['branch'])))
        if f.get('start'): domain.append(('date', '>=', f['start']))
        if f.get('end'): domain.append(('date', '<=', f['end']))
        if f.get('query'):
            domain += ['|', '|', ('source_id', 'ilike', f['query']), ('invoice_ref', 'ilike', f['query']), ('branch_id.name', 'ilike', f['query'])]
        if f.get('status', 'waiting') == 'waiting': domain.append(('allocation_ids', '=', False))
        elif f.get('status') == 'progress': domain.append(('allocation_ids', 'any', [('match_id.state', '=', 'draft')]))
        elif f.get('status') == 'linked': domain.append(('allocation_ids', 'any', [('match_id.state', '=', 'confirmed')]))
        offset = max(0, int(offset))
        rows = self.search(domain, order='date desc, id desc', limit=50, offset=offset)
        return {'total': self.search_count(domain), 'offset': offset, 'rows': [r._workbench_source_data() for r in rows],
                'branches': self.env['res.company'].search_read([('parent_id', 'in', self.env.companies.root_id.ids)], ['name'], order='name')}

    def _wb_allocations(self):
        return self.allocation_ids

    def _wb_amount(self):
        return self.amount

    def _workbench_source_data(self):
        self.ensure_one()
        lines = self._wb_allocations()
        banks = lines.match_id.bank_line_ids
        state = 'Reconciled' if banks and all(banks.mapped('is_reconciled')) else 'Fully linked' if lines and all(l.match_id.state == 'confirmed' for l in lines) else 'In progress' if lines else 'Not received'
        return {'id': self.id, 'source': self.source_id, 'invoice': self.invoice_ref or '', 'branch': self.branch_id.name,
                'date': str(self.date), 'amount': self._wb_amount(), 'currency': self.currency_id.symbol, 'state': state,
                'banks': ', '.join(banks.journal_id.mapped('name'))}

    def workbench_detail(self, query='', all_dates=False):
        self._workbench_access(); self.ensure_one()
        self.check_access('read')
        if self.is_sample or self.company_id.id not in self.env.companies.root_id.ids:
            raise UserError('Select an operational source in the current legal company.')
        links = []
        for line in self._wb_allocations():
            for bank in line.match_id.bank_line_ids:
                links.append({'id': line.id, 'bank_id': bank.id, 'bank': bank.journal_id.name, 'date': str(bank.date),
                              'label': bank.payment_ref or '', 'amount': line.amount, 'reconciled': bank.is_reconciled,
                              'ready': bank.somot_sources_reconcile_ready, 'state': line.match_id.state})
        domain = [('company_id', 'child_of', self.env['somot.treasury.route']._bank_companies(self.company_id)), ('currency_id', '=', self.currency_id.id),
                  ('is_reconciled', '=', False), ('amount', '>', 0)]
        if not all_dates:
            domain += [('date', '>=', self.date - timedelta(days=1)), ('date', '<=', self.date + timedelta(days=7))]
        if query:
            domain += ['|', '|', ('payment_ref', 'ilike', query), ('journal_id.name', 'ilike', query), ('ref', 'ilike', query)]
        banks = self.env['account.bank.statement.line'].search(domain, order='date desc, id desc', limit=201)
        controls = self.env['somot.revenue.match'].search([('bank_line_ids', 'in', banks.ids)])
        by_bank = {}
        for control in controls:
            for bank in control.bank_line_ids: by_bank.setdefault(bank.id, []).append(control)
        candidates = []
        for bank in banks[:200]:
            batches = by_bank.get(bank.id, [])
            if len(batches) > 1 or any(len(c.bank_line_ids) != 1 or c.state == 'confirmed' for c in batches): continue
            allocated = sum(sum(c.line_ids.mapped('amount')) for c in batches)
            remaining = bank.amount - allocated
            if remaining <= .005: continue
            if self._name == 'somot.revenue.receipt' and remaining + .005 < self._wb_amount(): continue
            exact = self.currency_id.is_zero(remaining - self._wb_amount())
            text = re.sub(r'[^A-Z0-9]', '', (bank.payment_ref or '').upper())
            refs = [re.sub(r'[^A-Z0-9]', '', value.upper()) for value in [getattr(self, 'source_id', '') or '', getattr(self, 'invoice_ref', '') or '']]
            reference = any(len(ref) >= 5 and any(c.isdigit() for c in ref) and ref in text for ref in refs)
            days = abs((bank.date - self.date).days)
            candidates.append({'id': bank.id, 'bank': bank.journal_id.name, 'date': str(bank.date), 'label': bank.payment_ref or '',
                               'amount': bank.amount, 'remaining': remaining, 'after': remaining-min(remaining,self._wb_amount()), 'allocate_amount': min(remaining,self._wb_amount()),
                               'level': 'Reference + amount' if reference and exact else 'Same amount' if exact else 'Combined receipt',
                               'reason': ('Reference found · ' if reference else '') + '%s day(s) apart' % days,
                               'score': (100 if reference else 0) + (50 if exact else 0) - days})
        candidates.sort(key=lambda c: (-c['score'], c['id']))
        return {'source': self._workbench_source_data(), 'links': links, 'candidates': candidates[:50],
                'limited': len(banks) > 200 or len(candidates) > 50, 'can_link': not bool(self._wb_allocations()) if self._name == 'somot.revenue.receipt' else self._wb_amount() > .005}

    def workbench_link(self, bank_id):
        self._workbench_access(); self.ensure_one(); self.check_access('write')
        bank = self.env['account.bank.statement.line'].browse(int(bank_id)).exists()
        bank.check_access('write')
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE', [bank.id])
        table = 'somot_revenue_receipt' if self._name == 'somot.revenue.receipt' else 'somot_revenue_expectation'
        self.env.cr.execute('SELECT id FROM ' + table + ' WHERE id=%s FOR UPDATE', [self.id])
        bank.invalidate_recordset(); self.invalidate_recordset()
        if bank.is_reconciled or (self._name == 'somot.revenue.receipt' and self._wb_allocations()):
            raise UserError('The bank or source has changed. Refresh before linking.')
        controls = self.env['somot.revenue.match'].search([('bank_line_ids', 'in', bank.ids)])
        available = bank.amount - sum(controls.line_ids.mapped('amount'))
        summary = self._name == 'somot.revenue.expectation'
        if summary and (not self.amount_confirmed or self.control_state != 'ready'):
            raise UserError('Review this source and confirm its final amount in Daily Revenue before linking.')
        if self._wb_allocations().filtered(lambda l:bank in l.match_id.bank_line_ids):
            raise UserError('This source is already linked to this bank receipt.')
        wizard = self.env['somot.revenue.bank.allocate'].create({'bank_line_id':bank.id, 'source_type':'summary' if summary else 'receipt',
                    'expectation_id' if summary else 'receipt_id':self.id,
                    'amount':min(available,self._wb_amount()) if summary else self._wb_amount(), 'note':'Linked manually from Revenue Matching Workbench.'})
        wizard.action_allocate()
        return True

    def workbench_unlink(self, allocation_id):
        self._workbench_access(); self.ensure_one(); self.check_access('write')
        allocation = self._wb_allocations().filtered(lambda l:l.id == int(allocation_id))
        if not allocation: raise UserError('This allocation is no longer attached to the selected source.')
        banks = allocation.match_id.bank_line_ids.sorted('id')
        banks.check_access('write')
        for bank in banks:
            self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE', [bank.id])
        banks.invalidate_recordset()
        allocation.action_somot_remove()
        return True

    def workbench_reconcile(self, bank_id):
        self._workbench_access(); self.ensure_one(); self.check_access('write')
        bank = self._wb_allocations().match_id.bank_line_ids.filtered(lambda b:b.id == int(bank_id))
        if not bank: raise UserError('Select a bank linked to this source.')
        bank.check_access('write')
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE', [bank.id])
        bank.invalidate_recordset()
        if bank.is_reconciled: raise UserError('This bank transaction is already reconciled.')
        if not bank.somot_sources_reconcile_ready: raise UserError('Allocate the full bank receipt before reconciling.')
        bank.reconcile_bank_line()
        return True


class SettlementWorkbench(models.Model):
    _inherit = 'somot.revenue.expectation'

    def _workbench_access(self):
        return RevenueWorkbench._workbench_access(self)

    def _wb_allocations(self):
        return self.env['somot.revenue.match.line'].search([('expectation_id', 'in', self.ids)])

    def _wb_amount(self):
        self.ensure_one()
        total = self.final_amount if self.amount_confirmed else self.expected_amount
        return max(0, total - sum(self._wb_allocations().mapped('amount')))

    def _workbench_source_data(self):
        self.ensure_one()
        lines = self._wb_allocations(); banks = lines.match_id.bank_line_ids
        remaining = self._wb_amount()
        state = 'Not received' if not lines else 'Partially received' if remaining > .005 else 'Reconciled' if banks and all(banks.mapped('is_reconciled')) else 'Fully linked'
        return {'id':self.id, 'source':dict(self._fields['channel'].selection).get(self.channel,self.channel), 'invoice':'',
                'branch':self.branch_id.name, 'date':str(self.date), 'amount':self.final_amount if self.amount_confirmed else self.expected_amount,
                'remaining':remaining, 'currency':self.currency_id.symbol, 'state':state, 'banks':', '.join(banks.journal_id.mapped('name')),
                'reviewed':self.control_state=='ready', 'final_confirmed':self.amount_confirmed}

    @api.model
    def workbench_sources(self, filters=None, offset=0):
        self._workbench_access(); f=filters or {}
        domain=[('is_sample','=',False),('company_id','in',self.env.companies.root_id.ids),('channel','in',['cash','card','grab','foodpanda','shopee'])]
        if f.get('branch'):domain.append(('branch_id','=',int(f['branch'])))
        if f.get('start'):domain.append(('date','>=',f['start']))
        if f.get('end'):domain.append(('date','<=',f['end']))
        if f.get('query'):domain+=['|',('branch_id.name','ilike',f['query']),('channel','ilike',f['query'])]
        rows=self.search(domain,order='date desc, id desc')
        data=[r._workbench_source_data() for r in rows]
        status=f.get('status','waiting')
        if status=='waiting':data=[r for r in data if r['state']=='Not received']
        elif status=='progress':data=[r for r in data if r['state']=='Partially received']
        elif status=='linked':data=[r for r in data if r['state'] in ('Fully linked','Reconciled')]
        offset=max(0,int(offset))
        return {'rows':data[offset:offset+50], 'total':len(data), 'offset':offset,
                'branches':self.env['res.company'].search_read([('parent_id','in',self.env.companies.root_id.ids)],['name'],order='name')}

    def workbench_detail(self, query='', all_dates=False):
        return RevenueWorkbench.workbench_detail(self,query,all_dates)

    def workbench_link(self,bank_id):
        return RevenueWorkbench.workbench_link(self,bank_id)

    def workbench_unlink(self,allocation_id):
        return RevenueWorkbench.workbench_unlink(self,allocation_id)

    def workbench_reconcile(self,bank_id):
        return RevenueWorkbench.workbench_reconcile(self,bank_id)

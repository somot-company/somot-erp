from collections import defaultdict
from odoo import api, fields, models
from odoo.exceptions import ValidationError

class Journal(models.Model):
    _inherit = 'account.journal'

    somot_legacy_account_review = fields.Boolean(string='Historical Account Assignment Needs Review',copy=False)

    @api.model
    def somot_cash_overview(self, journal_domain=None, date_from=None, date_to=None, journal_id=None, currency_id=None):
        start = fields.Date.to_date(date_from) if date_from else fields.Date.context_today(self).replace(day=1)
        end = fields.Date.to_date(date_to) if date_to else fields.Date.context_today(self)
        if start > end:
            raise ValidationError('Start date must be before end date.')
        # ORM applies existing journal / statement record rules. Never elevate access.
        journals = self.search(list(journal_domain or []) + [('type', '=', 'bank'), ('company_id', 'in', self.env.companies.ids)])
        currencies = self.env['res.currency'].browse(list({(j.currency_id or j.company_id.currency_id).id for j in journals}))
        options = [{'id': j.id, 'name': j.name} for j in journals]
        if journal_id:
            journals = journals.filtered(lambda j: j.id == int(journal_id))
        if currency_id:
            journals = journals.filtered(lambda j: (j.currency_id or j.company_id.currency_id).id == int(currency_id))
        Line = self.env['account.bank.statement.line']
        if not journals or not Line.has_access('read'):
            return {'rows': [], 'totals': [], 'recent': [], 'journals': [], 'currencies': [], 'date_from': str(start), 'date_to': str(end)}
        base = [('journal_id', 'in', journals.ids), ('move_id.state', '=', 'posted')]
        period = base + [('date', '>=', start), ('date', '<=', end)]
        incoming = dict(Line._read_group(period + [('amount', '>', 0)], ['journal_id'], ['amount:sum']))
        outgoing = dict(Line._read_group(period + [('amount', '<', 0)], ['journal_id'], ['amount:sum']))
        pending = dict(Line._read_group(period + [('is_reconciled', '=', False)], ['journal_id'], ['__count']))
        daily = Line._read_group(period, ['journal_id', 'date:day'], ['amount:sum'])
        daily_in=Line._read_group(period+[('amount','>',0)],['journal_id','date:day'],['amount:sum'])
        daily_out=Line._read_group(period+[('amount','<',0)],['journal_id','date:day'],['amount:sum'])
        day_in=defaultdict(lambda:defaultdict(float));day_out=defaultdict(lambda:defaultdict(float))
        for journal,day,value in daily_in:day_in[(journal.currency_id or journal.company_id.currency_id).id][str(day)[:10]]+=value
        for journal,day,value in daily_out:day_out[(journal.currency_id or journal.company_id.currency_id).id][str(day)[:10]]-=value
        # Current posted liquidity balances, independent of period movement filters.
        # Native ORM rules remain in force; original currencies are never summed together.
        ledger={}
        AML=self.env['account.move.line']
        for j in journals:
            c=j.currency_id or j.company_id.currency_id
            domain=[('account_id','=',j.default_account_id.id),('company_id','=',j.company_id.id),('parent_state','=','posted')]
            foreign=c!=j.company_id.currency_id
            if foreign:domain.append(('currency_id','=',c.id))
            values=AML._read_group(domain,[],['amount_currency:sum' if foreign else 'balance:sum']) if j.default_account_id and AML.has_access('read') else []
            ledger[j.id]=values[0][0] if values else None
        rows = []; totals = {}; days = defaultdict(lambda: defaultdict(float))
        for j in journals:
            c = j.currency_id or j.company_id.currency_id
            key = c.id
            total = totals.setdefault(key, {'id': key, 'currency': c.name, 'balance': 0, 'ledger': 0, 'ledger_known': False, 'inflow': 0, 'outflow': 0, 'pending': 0, 'unknown': 0, 'accounts': 0, 'gap_count': 0})
            has_balance = bool(j.last_statement_id)
            balance = j.current_statement_balance if has_balance else None
            inflow = incoming.get(j, 0); outflow = -outgoing.get(j, 0)
            code = j.code.lower(); logo = next((n for n in ['tpbank','gcash','bpi','bdo','pnb'] if n in j.name.lower() or n == code), None)
            rows.append({'id': j.id, 'name': j.name, 'company': j.company_id.name, 'currency': c.name, 'logo': logo, 'account_number':j.bank_account_id.acc_number or '', 'account_holder':j.bank_account_id.acc_holder_name or '', 'account_label':j.name if j.bank_account_id else False, 'legacy_review':j.somot_legacy_account_review, 'ledger_balance':c.format(ledger[j.id]) if ledger[j.id] is not None else None, 'ledger_amount':ledger[j.id], 'balance_gap':c.format(balance-ledger[j.id]) if balance is not None and ledger[j.id] is not None else None, 'gap_amount':(balance-ledger[j.id]) if balance is not None and ledger[j.id] is not None else None, 'balance': c.format(balance) if balance is not None else None, 'balance_amount': balance, 'balance_date': str(j.last_statement_id.date) if has_balance else None, 'inflow': c.format(inflow), 'inflow_amount': inflow, 'outflow': c.format(outflow), 'outflow_amount': outflow, 'pending': pending.get(j, 0)})
            total['balance'] += balance or 0; total['unknown'] += not has_balance
            total['accounts'] += 1
            if ledger[j.id] is not None:
                total['ledger'] += ledger[j.id]
                total['ledger_known'] = True
            if balance is not None and ledger[j.id] is not None and abs(balance - ledger[j.id]) > 0.01:
                total['gap_count'] += 1
            total['inflow'] += inflow; total['outflow'] += outflow; total['pending'] += pending.get(j, 0)
        for j, day, amount in daily:
            c = j.currency_id or j.company_id.currency_id
            days[c.id][str(day)[:10]] += amount
        for key, t in totals.items():
            c = self.env['res.currency'].browse(key)
            t['balance_amount'] = t['balance']
            t['ledger_amount'] = t['ledger'] if t['ledger_known'] else None
            t['ledger_balance'] = c.format(t['ledger']) if t['ledger_known'] else None
            t['inflow_amount'] = t['inflow']
            t['outflow_amount'] = t['outflow']
            t['net_amount'] = t['inflow'] - t['outflow']
            t['net'] = c.format(t['net_amount'])
            for name in ('balance','inflow','outflow'): t[name] = c.format(t[name])
            values = sorted(days[key].items()); scale = max([abs(v) for _, v in values] or [1]) or 1
            t['balance_known'] = t['unknown'] < len([row for row in rows if row['currency'] == c.name])
            t['days'] = [{'date': d, 'in_amount':day_in[key][d], 'out_amount':day_out[key][d], 'in_value':c.format(day_in[key][d]), 'out_value':c.format(day_out[key][d]), 'value': c.format(v), 'amount':v, 'positive': v >= 0, 'width': max(2, abs(v)/scale*100)} for d,v in values]
        recent = []
        # Read-only cash movements, already reconciled, in the same authorized scope.
        for line in Line.search(period + [('is_reconciled', '=', True)], order='date desc, id desc', limit=24):
            currency = line.journal_id.currency_id or line.company_id.currency_id
            label = line.payment_ref or line.move_id.ref or line.partner_id.display_name or line.move_id.name
            recent.append({
                'id': line.id, 'move_id': line.move_id.id, 'journal_id': line.journal_id.id,
                'date': str(line.date),
                'label': label, 'partner': line.partner_id.display_name or '',
                'bank': line.journal_id.name, 'currency': currency.name,
                'amount': ('+' if line.amount >= 0 else '−') + currency.format(abs(line.amount)),
                'amount_num': line.amount,
                'incoming': line.amount >= 0,
            })
        return {'recent': recent, 'rows': rows, 'totals': list(totals.values()), 'journals': options, 'currencies': [{'id': c.id, 'name': c.name} for c in currencies], 'date_from': str(start), 'date_to': str(end), 'ui_demo_allowed': self.env.cr.dbname == 'somot_uat_20261120'}

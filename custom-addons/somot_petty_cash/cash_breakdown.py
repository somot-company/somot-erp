from markupsafe import Markup
from odoo import api, fields, models


class CashSettlementSource(models.Model):
    _inherit = 'somot.revenue.expectation'

    cash_settlement_breakdown = fields.Html(compute='_compute_cash_settlement_breakdown', sanitize=True)

    def _cash_breakdown_data(self):
        self.ensure_one()
        if self.channel != 'cash':
            return {}
        self.check_access('read')
        received = self.accounting_received_amount
        batches = self.env['somot.petty.batch']
        if batches.has_access('read'):
            batches = batches.search([('source_id', '=', self.id), ('state', 'in', ['approved', 'retained', 'reversed'])])
        bank_ids = self.bank_receipt_ids.ids
        banks = self.env['account.bank.statement.line']
        if bank_ids and banks.has_access('read'):
            banks = banks.search([('id', 'in', bank_ids)])
        else:
            banks = banks.browse()
        return {
            'source_id': self.id, 'day_id': self.day_id.id, 'branch': self.branch_id.name, 'date': str(self.date),
            'cash_sales': self.final_amount if self.amount_confirmed else self.expected_amount,
            'retained': self.petty_retained, 'reserved': self.petty_reserved,
            'to_deposit': self.bank_deposit_expected, 'bank_received': received,
            'difference': self.currency_id.round(self.bank_deposit_expected - received),
            'currency': self.currency_id.name,
            'revenue_posted': self.day_id.account_move_id.state == 'posted',
            'links': [{'model': 'somot.revenue.day', 'id': self.day_id.id, 'label': 'Revenue Day'}]
                + [{'model': 'somot.petty.batch', 'id': b.id, 'label': b.name} for b in batches]
                + [{'model': 'account.move', 'id': b.retention_move_id.id, 'label': b.retention_move_id.name} for b in batches if b.retention_move_id]
                + [{'model': 'account.move', 'id': b.reversal_move_id.id, 'label': b.reversal_move_id.name} for b in batches if b.reversal_move_id]
                + [{'model': 'account.move', 'id': b.move_id.id, 'label': b.move_id.name} for b in banks],
        }

    def _cash_breakdown_html(self):
        self.ensure_one()
        data = self._cash_breakdown_data()
        if not data:
            return ''
        labels = [('Cash Sales', 'cash_sales'), ('Petty Cash Retained', 'retained'),
                  ('Reserved — Awaiting Retention', 'reserved'), ('To Deposit', 'to_deposit'),
                  ('Bank Received', 'bank_received'), ('Difference', 'difference')]
        heads = Markup('').join(Markup('<th>%s</th>') % label for label, key in labels)
        cells = Markup('').join(Markup('<td>%s</td>') % self.currency_id.format(data[key]) for label, key in labels)
        links = Markup(' · ').join(Markup('<a href="/odoo/%s/%s">%s</a>') % (link['model'], link['id'], link['label']) for link in data['links'])
        note = 'Revenue journal entry posted.' if data['revenue_posted'] else 'Management revenue confirmed separately; revenue journal entry not posted.'
        return Markup('<section class="sm-cash-settlement"><h4>%s · %s</h4><div class="sm-cash-settlement-table"><table><thead><tr>%s</tr></thead><tbody><tr>%s</tr></tbody></table></div><p>%s</p><div>%s</div></section>') % (data['branch'], data['date'], heads, cells, note, links)

    @api.depends('final_amount', 'expected_amount', 'amount_confirmed', 'petty_reserved', 'petty_retained',
                 'bank_deposit_expected', 'accounting_received_amount', 'bank_receipt_ids.is_reconciled',
                 'petty_batch_ids.state', 'petty_batch_ids.retention_move_id', 'petty_batch_ids.reversal_move_id',
                 'day_id.account_move_id.state')
    def _compute_cash_settlement_breakdown(self):
        for source in self:
            source.cash_settlement_breakdown = source._cash_breakdown_html() if source.channel == 'cash' else False


class CashSettlementDay(models.Model):
    _inherit = 'somot.revenue.day'
    cash_settlement_breakdown = fields.Html(compute='_compute_cash_settlement_breakdown', sanitize=True)

    @api.depends('expectation_ids.cash_settlement_breakdown')
    def _compute_cash_settlement_breakdown(self):
        for day in self:
            day.cash_settlement_breakdown = Markup('').join(Markup(source.cash_settlement_breakdown or '') for source in day.expectation_ids.filtered(lambda s: s.channel == 'cash'))

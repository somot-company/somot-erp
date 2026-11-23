from odoo import api, fields, models
from odoo.exceptions import UserError


class StatementImportJournal(models.TransientModel):
    _inherit = 'account.statement.import'

    somot_journal_id = fields.Many2one(
        'account.journal', string='Bank Journal',
        domain="[('type', '=', 'bank')]",
        default=lambda self: self.env.context.get('journal_id') or self.env.context.get('default_journal_id') or (self.env.context.get('active_id') if self.env.context.get('active_model') == 'account.journal' else False),
    )

    somot_import_account_number = fields.Char(related='somot_journal_id.bank_account_id.acc_number',readonly=True)
    somot_import_account_holder = fields.Char(related='somot_journal_id.bank_account_id.acc_holder_name',readonly=True)

    @api.onchange('somot_journal_id')
    def _onchange_somot_import_journal(self):
        if self.somot_journal_id:
            self.sheet_mapping_id = self.somot_journal_id.default_sheet_mapping_id

    def _parse_file(self, data_file):
        self.ensure_one()
        journal = self.somot_journal_id
        if not journal and self.env.context.get('journal_id'):
            journal = self.env['account.journal'].browse(self.env.context['journal_id']).exists()
        if journal:
            journal.check_access('read')
            if journal.type != 'bank' or journal.company_id not in self.env.companies:
                raise UserError('Choose a bank journal in an allowed company before importing.')
            return super(StatementImportJournal, self.with_context(journal_id=journal.id))._parse_file(data_file)
        if self.sheet_mapping_id:
            raise UserError('Choose the Bank Journal (for example BPI) before importing this spreadsheet. Its currency is taken from that journal; no transactions were imported.')
        return super()._parse_file(data_file)

    def _match_journal(self, account_number, currency):
        # Parsing and journal matching are separate calls on the original wizard.
        # Preserve the explicit choice for native account/currency validation too.
        self.ensure_one()
        journal = self.somot_journal_id
        if journal:
            journal.check_access('read')
            if journal.type != 'bank' or journal.company_id not in self.env.companies:
                raise UserError('Choose a bank journal in an allowed company before importing.')
            return super(StatementImportJournal, self.with_context(journal_id=journal.id))._match_journal(account_number, currency)
        return super()._match_journal(account_number, currency)

from decimal import Decimal
from odoo import fields, models
from odoo.exceptions import UserError
from ..gcash_pdf import parse_gcash_pdf


class GCashImport(models.TransientModel):
    _inherit = "account.statement.import"

    somot_pdf_password = fields.Char(string="PDF Password", copy=False,
        help="Password for an encrypted GCash PDF. Cleared after successful parsing.")

    def _parse_file(self, data_file):
        if not data_file.startswith(b"%PDF-"):
            return super()._parse_file(data_file)
        self.ensure_one()
        journal = self.somot_journal_id or self.env["account.journal"].browse(self.env.context.get("journal_id")).exists()
        mapping = journal.default_sheet_mapping_id
        if mapping.somot_bank_format != "gcash":
            return super()._parse_file(data_file)
        journal.check_access("read")
        if journal.type != "bank" or journal.company_id not in self.env.companies or (journal.currency_id or journal.company_id.currency_id).name != "PHP":
            raise UserError("Select an authorized GCash PHP bank journal.")
        try:
            parsed = parse_gcash_pdf(data_file, self.somot_pdf_password or "")
        except ValueError as exc:
            raise UserError(str(exc)) from None
        except Exception:
            raise UserError("The GCash PDF could not be read. Check the file and PDF password.") from None
        transactions = []
        for index, row in enumerate(parsed["transactions"], 1):
            transaction = {"date":row["timestamp"], "amount":float(row["amount"]),
                "payment_ref":row["description"], "ref":row["ref"], "sequence":-index,
                "unique_import_id":"GCASH:" + row["ref"],
                "narration":"GCash reference: " + row["ref"] + " | Local timestamp: " + row["timestamp"].isoformat()}
            candidate = dict(transaction)
            journal._statement_line_import_update_unique_import_id(candidate, None)
            existing = self.env["account.bank.statement.line"].search([
                ("journal_id","=",journal.id), ("unique_import_id","=",candidate["unique_import_id"])], limit=1)
            if existing and (Decimal(str(existing.amount)) != row["amount"] or existing.date != row["timestamp"].date()):
                raise UserError("A GCash reference already exists with different details. Review the earlier import.")
            transactions.append(transaction)
        self.somot_pdf_password = False
        return ("PHP", None, [{"name":"GCash " + str(parsed["start"]) + " / " + str(parsed["end"]),
            "date":parsed["end"], "balance_start":float(parsed["opening"]),
            "balance_end_real":float(parsed["closing"]), "transactions":transactions}])

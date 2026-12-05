import xlrd
from odoo import models


class StatementSheetParser(models.TransientModel):
    _inherit = "account.statement.import.sheet.parser"

    def _get_sheet_type(self, data_file):
        sheet_type = super()._get_sheet_type(data_file)
        if sheet_type or not data_file.startswith(bytes.fromhex("d0cf11e0a1b11ae1")):
            return sheet_type
        # Some bank-generated BIFF workbooks lack the metadata used by MIME
        # sniffers. Validate the workbook rather than trusting an extension.
        try:
            book = xlrd.open_workbook(file_contents=data_file, on_demand=True)
            try:
                if book.nsheets:
                    book.sheet_by_index(0)
                    return "xls"
            finally:
                book.release_resources()
        except (xlrd.XLRDError, ValueError, OSError, EOFError):
            pass
        return sheet_type

    def _get_xlsx_row_values(self, mapping, xlsx, rows, label_line):
        # Upstream stringifies empty cells as "None", defeating skip_empty_lines.
        # Normalize only genuine empty cells; retain literal text for validation.
        values = super()._get_xlsx_row_values(mapping, xlsx, rows, label_line)
        for row_number, parsed in zip(rows, values):
            for index, column in enumerate(
                range(mapping.offset_column + 1, xlsx.max_column + 1)
            ):
                if xlsx.cell(row=row_number, column=column).value is None:
                    parsed[index] = ""
        return values

    def _parse_rows(self, mapping, currency_code, data, columns):
        lines = super()._parse_rows(mapping, currency_code, data, columns)
        if not (mapping.name or "").upper().startswith("BPI BIZLINK"):
            return lines
        # BizLink exports newest first, including rows within each date.
        # A date-only sort cannot recover the chronological bank balance chain.
        from decimal import Decimal
        from odoo.exceptions import UserError

        def valid_chain(ordered):
            return all(
                previous["timestamp"] <= current["timestamp"]
                and abs(Decimal(str(previous["balance"]))
                        + Decimal(str(current["amount"]))
                        - Decimal(str(current["balance"]))) <= Decimal("0.005")
                for previous, current in zip(ordered, ordered[1:])
            )

        if lines and all("balance" in line for line in lines):
            reversed_lines = list(reversed(lines))
            if valid_chain(reversed_lines):
                return self._bpi_sequence(reversed_lines)
            if valid_chain(lines):
                return self._bpi_sequence(lines)
            raise UserError(
                "BPI running balances do not match the transaction sequence. "
                "Review the original file; no transactions were imported."
            )
        return lines

    def _bpi_sequence(self, lines):
        for index, line in enumerate(lines, 1):
            line["somot_bpi_sequence"] = -index
        return lines

    def _convert_line_to_transactions(self, line):
        transactions = super()._convert_line_to_transactions(line)
        if "somot_bpi_sequence" in line:
            for transaction in transactions:
                transaction["sequence"] = line["somot_bpi_sequence"]
        return transactions

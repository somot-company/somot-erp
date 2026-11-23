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

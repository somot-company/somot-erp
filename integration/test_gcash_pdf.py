"""Synthetic fixtures only: no customer PDF or password in the repository."""
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch
from types import SimpleNamespace

spec = importlib.util.spec_from_file_location("gcash_pdf", Path(__file__).resolve().parents[1] / "custom-addons/somot_bank_import/gcash_pdf.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def table_line(date="", description="", reference="", debit="", credit="", balance=""):
    return f"{date:<25}{description:<40}{reference:<20}{debit:>15}{credit:>15}{balance:>15}"


def fixture():
    return "\n".join([
        "GCash Transaction History", "2026-07-10 to 2026-07-11",
        table_line("Date and Time", "Description", "Reference No.", "Debit", "Credit", "Balance"),
        table_line(description="STARTING BALANCE", balance="5.40"),
        table_line("2026-07-10 06:56 PM", "Transfer received", "0000000000001", credit="100.00", balance="105.40"),
        table_line("2026-07-11 01:20 AM", "Payment", "0000000000002", debit="25.00", balance="80.40"),
        "                         Extra merchant details",
        table_line(description="ENDING BALANCE", balance="80.40"),
        table_line(description="Total Debit", debit="25.00"),
        table_line(description="Total Credit", credit="100.00"),
    ])


class GCashPDFTests(unittest.TestCase):
    def parse(self, text):
        reader = SimpleNamespace(is_encrypted=False, pages=[SimpleNamespace(extract_text=lambda **kw:text)])
        with patch.object(module, "PdfReader", return_value=reader):
            return module.parse_gcash_pdf(b"fixture")

    def test_balances_references_and_wrapped_description(self):
        data = self.parse(fixture())
        self.assertEqual(str(data["closing"]), "80.40")
        self.assertEqual(data["transactions"][0]["ref"], "0000000000001")
        self.assertIn("Extra merchant details", data["transactions"][1]["description"])

    def test_wrong_balance_or_totals_rejected(self):
        for old,new in [("105.40","106.40"),("Total Credit", "Missing total")]:
            with self.assertRaises(ValueError):self.parse(fixture().replace(old,new))

    def test_duplicate_reference_rejected(self):
        with self.assertRaises(ValueError):self.parse(fixture().replace("0000000000002","0000000000001"))

    def test_password_required(self):
        reader=SimpleNamespace(is_encrypted=True, decrypt=lambda pwd:False)
        with patch.object(module,"PdfReader",return_value=reader):
            for password in ("", "incorrect"):
                with self.assertRaisesRegex(ValueError,"password"):
                    module.parse_gcash_pdf(b"fixture",password)


if __name__ == "__main__":unittest.main()

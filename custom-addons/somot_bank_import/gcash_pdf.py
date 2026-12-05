"""Strict GCash text-PDF reader; no OCR or persisted passwords."""
import re
from datetime import datetime
from decimal import Decimal
from io import BytesIO
from pypdf import PdfReader


def parse_gcash_pdf(data, password=""):
    reader = PdfReader(BytesIO(data))
    if reader.is_encrypted:
        if not password or not reader.decrypt(password):
            raise ValueError("Enter the correct PDF password.")
    rows = []
    opening = closing = total_debit = total_credit = period = None
    amount_re = re.compile(r"(?<![\d.])-?[\d,]+\.\d{2}(?!\d)")
    for page in reader.pages:
        text = page.extract_text(extraction_mode="layout") or ""
        if period is None:
            match = re.search(r"(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})", text)
            if match:
                period = tuple(datetime.strptime(x, "%Y-%m-%d").date() for x in match.groups())
        header = next((x for x in text.splitlines() if "Date and Time" in x and "Reference No." in x), None)
        if not header:
            raise ValueError("Unsupported GCash PDF page layout.")
        boundary = (header.index("Debit") + header.index("Credit")) / 2
        for line in text.splitlines():
            stripped = line.strip()
            if not stripped or line == header or "GCash Transaction History" in line:
                continue
            amounts = list(amount_re.finditer(line))
            summary = next((key for key in ("STARTING BALANCE", "ENDING BALANCE", "Total Debit", "Total Credit") if stripped.startswith(key)), None)
            if summary:
                if len(amounts) != 1:
                    raise ValueError("Invalid GCash summary amount.")
                value = Decimal(amounts[0].group().replace(",", ""))
                if summary == "STARTING BALANCE": opening = value
                elif summary == "ENDING BALANCE": closing = value
                elif summary == "Total Debit": total_debit = value
                else: total_credit = value
                continue
            match = re.match(r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2} [AP]M)\s+(.+?)\s{2,}(\d{10,})\s{2,}", line)
            if match:
                tail = list(amount_re.finditer(line, match.end()))
                if len(tail) != 2:
                    raise ValueError("Each GCash row must contain one debit or credit and a balance.")
                value = Decimal(tail[0].group().replace(",", ""))
                if value <= 0:
                    raise ValueError("Invalid GCash transaction amount.")
                debit = tail[0].start() < boundary
                rows.append({"timestamp": datetime.strptime(match[1], "%Y-%m-%d %I:%M %p"), "description": match[2].strip(), "ref": match[3], "amount": -value if debit else value, "balance": Decimal(tail[1].group().replace(",", ""))})
            elif re.match(r"^\d{4}-\d{2}-\d{2}\s", stripped):
                if not re.fullmatch(r"\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}", stripped):
                    raise ValueError("A GCash transaction row could not be read.")
            elif rows and stripped and not amounts:
                rows[-1]["description"] += " " + stripped
            elif stripped and not re.fullmatch(r"\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}", stripped):
                raise ValueError("Unrecognized GCash PDF content; no rows imported.")
    if not rows or any(x is None for x in (opening, closing, total_debit, total_credit, period)):
        raise ValueError("GCash statement summaries are incomplete.")
    previous = opening
    seen = set()
    for row in rows:
        if not period[0] <= row["timestamp"].date() <= period[1]:
            raise ValueError("GCash row is outside statement period.")
        if row["ref"] in seen:
            raise ValueError("Duplicate GCash transaction reference in file.")
        seen.add(row["ref"])
        if previous + row["amount"] != row["balance"]:
            raise ValueError("GCash running balance does not match debit/credit.")
        previous = row["balance"]
    if any(a["timestamp"] > b["timestamp"] for a,b in zip(rows, rows[1:])):
        raise ValueError("GCash transaction dates are not chronological.")
    if previous != closing or sum(-x["amount"] for x in rows if x["amount"] < 0) != total_debit or sum(x["amount"] for x in rows if x["amount"] > 0) != total_credit:
        raise ValueError("GCash statement totals do not reconcile.")
    return {"start":period[0], "end":period[1], "opening":opening, "closing":closing, "debit":total_debit, "credit":total_credit, "transactions":rows}

"""Strict TPBank text-PDF parser. No OCR or guessed transaction amounts."""
import io
import re
from datetime import datetime
from pypdf import PdfReader

DATE = r"\d{2}/\d{2}/\d{4}"
MONEY = re.compile(r"(?<![\w,])(-?(?:\d{1,3}(?:,\d{3})+|\d+))(?![\w,])")
ROW = re.compile(r"^\s*(" + DATE + r")\s+(\d{2}:\d{2}:\d{2})\s+([A-Za-z0-9]+)\s+")

def parse_tpbank_pdf(data):
    if len(data) > 20 * 1024 * 1024:
        raise ValueError('TPBank PDF exceeds the supported 20 MB limit.')
    reader = PdfReader(io.BytesIO(data))
    if reader.is_encrypted:
        raise ValueError('Export an unencrypted TPBank PDF before importing.')
    if not 1 <= len(reader.pages) <= 100:
        raise ValueError('Unsupported TPBank PDF page count.')
    pages = [p.extract_text(extraction_mode='layout') or '' for p in reader.pages]
    text = '\n'.join(pages)
    if 'ACCOUNT STATEMENT' not in text or not re.search(r'Ti.n Phong', text, re.I):
        raise ValueError('Not a supported TPBank account statement.')
    period = re.search(r'From:\s*(' + DATE + r')\s+.*?To:\s*(' + DATE + r')', text)
    if not period:
        raise ValueError('Cannot read the statement period.')
    start, end = [datetime.strptime(v, '%d/%m/%Y').date() for v in period.groups()]
    if start > end:
        raise ValueError('Statement period is reversed.')
    lines = text.splitlines()
    account = None
    for i, line in enumerate(lines):
        if "Account's number:" in line and 'Currency' in line:
            values = lines[i+1]
            tail = values
            match = re.search(r'\b(\d{6,30})\b', tail)
            currency = re.search(r'\b([A-Z]{3})\s*$', values)
            if not match or not currency or currency.group(1) != 'VND':
                raise ValueError('The source account/currency is missing or is not VND.')
            number = match.group(1)
            if account and account != number:
                raise ValueError('Multiple source accounts in one PDF are not supported.')
            account = number
    if not account:
        raise ValueError('Cannot read the TPBank source account number.')
    def summary(label):
        matches = re.findall(label + r':\s*(-?[\d,]+)', text)
        if not matches or len(set(matches)) != 1:
            raise ValueError('Missing or inconsistent ' + label + '.')
        return int(matches[0].replace(',', ''))
    opening = summary('Beginning balance'); closing = summary('Closing balance')
    transactions = []; previous = opening; references = set(); total_debit = 0; total_credit = 0
    total_columns = None; footer_seen = False
    for page in pages:
        centers = None; in_table = False; last = None
        for line in page.splitlines():
            if all(s in line for s in ['Transaction Date', 'Reference Number', 'Debit', 'Credit', 'Balance']):
                centers = [(line.index(n) + len(n)/2) for n in ['Debit', 'Credit', 'Balance']]
                in_table = True; continue
            if 'Total amount incurred:' in line:
                if not centers:
                    raise ValueError('Unrecognized TPBank amount columns.')
                totals = [0, 0, None]
                for match in MONEY.finditer(line):
                    center = (match.start()+match.end())/2
                    if center < centers[0]-9: continue
                    col = min(range(3), key=lambda c: abs(center-centers[c]))
                    if abs(center-centers[col]) > 9 or col == 2 or totals[col]:
                        raise ValueError('Cannot read debit/credit totals.')
                    totals[col] = int(match.group(1).replace(',', ''))
                total_columns = totals[:2]; footer_seen = True; in_table = False; last = None; continue
            if not in_table or not line.strip(): continue
            if 'Closing balance:' in line or 'Trang s' in line:
                in_table = False; continue
            match = ROW.match(line)
            if match:
                if not centers: raise ValueError('Missing transaction column header.')
                timestamp = datetime.strptime(match.group(1)+' '+match.group(2), '%d/%m/%Y %H:%M:%S')
                if not start <= timestamp.date() <= end:
                    raise ValueError('A transaction falls outside the statement period.')
                ref = match.group(3)
                if ref in references: raise ValueError('Repeated TPBank transaction reference in source PDF.')
                references.add(ref)
                amounts = [None, None, None]; first_amount = None
                for number in MONEY.finditer(line, match.end()):
                    center = (number.start()+number.end())/2
                    if center < centers[0]-9: continue
                    col = min(range(3), key=lambda c: abs(center-centers[c]))
                    if abs(center-centers[col]) > 9 or amounts[col] is not None:
                        raise ValueError('Ambiguous transaction amount columns.')
                    amounts[col] = int(number.group(1).replace(',', ''))
                    first_amount = number.start() if first_amount is None else min(first_amount,number.start())
                debit, credit, balance = amounts
                if balance is None or bool(debit) == bool(credit) or (debit or credit) <= 0:
                    raise ValueError('Each row requires one positive debit or credit and a running balance.')
                debit = debit or 0; credit = credit or 0; amount = credit-debit
                if previous + amount != balance:
                    raise ValueError('Running balance does not match debit/credit for reference '+ref+'.')
                previous = balance; total_debit += debit; total_credit += credit
                label = line[match.end():first_amount].strip()
                if not label: raise ValueError('Missing transaction description.')
                last = {'date': timestamp.date(), 'timestamp': timestamp.isoformat(), 'ref': ref, 'payment_ref': label, 'amount': amount, 'balance': balance}
                transactions.append(last)
            else:
                # Only a wrapped description is accepted between transaction rows.
                indent = len(line)-len(line.lstrip())
                if last and match is None and 40 <= indent < centers[0]-10 and len(line.rstrip()) < centers[0]-9:
                    last['payment_ref'] += ' '+line.strip()
                else:
                    raise ValueError('Unrecognized row in TPBank transaction table; no transactions imported.')
        if centers is None:
            raise ValueError('A PDF page has no supported transaction table.')
    if not transactions or not footer_seen or total_columns != [total_debit,total_credit] or previous != closing or opening+total_credit-total_debit != closing:
        raise ValueError('Transaction totals or closing balance do not match the source statement.')
    return {'account':account,'currency':'VND','start':start,'end':end,'opening':opening,'closing':closing,'debit':total_debit,'credit':total_credit,'transactions':transactions}

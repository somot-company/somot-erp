"""Conservative bill-header extraction. Labels are evidence, never instructions."""
import re
from datetime import datetime
from decimal import Decimal, InvalidOperation


def normalize(value):
    return re.sub(r'[^A-Z0-9]', '', (value or '').upper())


def parse_date(value):
    value = re.sub(r'(?<=\d)(st|nd|rd|th)\b', '', value.strip(), flags=re.I)
    value = re.sub(r'\s+', ' ', value)
    candidates = set()
    for fmt in ('%Y-%m-%d', '%Y/%m/%d', '%b %d, %Y', '%B %d, %Y', '%b %d %Y', '%B %d %Y', '%d %b %Y', '%d %B %Y', '%m/%d/%Y', '%d/%m/%Y'):
        try:
            candidates.add(datetime.strptime(value, fmt).date().isoformat())
        except ValueError:
            pass
    return candidates.pop() if len(candidates) == 1 else None


DATE = r'(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}/\d{1,2}/\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})'


def parse_bill_text(text):
    lines = [re.sub(r'\s+', ' ', line).strip() for line in text.splitlines() if line.strip()]
    result = {'warnings': [], 'evidence': {}}

    def labelled(key, pattern):
        for line in lines:
            match = re.search(pattern, line, re.I)
            if match:
                result[key] = match.group(1).strip(' :#')
                result['evidence'][key] = line
                return

    labelled('vendor_name', r'^(?:vendor|supplier|biller)\s*(?:name)?\s*[:\-]\s*(.+)$')
    labelled('bill_reference', r'\b(?:invoice|bill|statement)\s*(?:no\.?|number|#)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9/\-]{2,60})\b')
    labelled('payment_reference', r'\b(?:payment\s+reference|remittance\s+reference)\s*[:#\-]\s*([A-Z0-9][A-Z0-9/\-]{2,60})\b')
    labelled('utility_account', r'\b(?:customer|service|electricity|utility|contract)\s*(?:account\s*)?(?:no\.?|number|#)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9 \-]{4,30})')
    # A utility/customer account is NOT a bank account.
    labelled('bank_account', r'\b(?:bank\s+account|beneficiary\s+account|payee\s+account)\s*(?:no\.?|number|#)?\s*[:#\-]?\s*([A-Z0-9][A-Z0-9 \-]{6,33})')
    for key, label in [('bill_date', r'(?:invoice\s+date|bill\s+date|billing\s+date|date\s+issued)'), ('due_date', r'(?:due\s+date|payment\s+due)')]:
        for line in lines:
            match = re.search(r'\b' + label + r'\s*[:\-]?\s*(' + DATE + r')', line, re.I)
            if match:
                result['evidence'][key] = line
                value = parse_date(match.group(1))
                if value:
                    result[key] = value
                else:
                    result['warnings'].append('Ambiguous or invalid %s; enter it manually.' % key.replace('_', ' '))
                break
    currencies = set()
    for code, pattern in [('PHP', r'\bPHP\b|₱|\bpesos?\b'), ('USD', r'\bUSD\b|US\$'), ('VND', r'\bVND\b|₫')]:
        if re.search(pattern, text, re.I):
            currencies.add(code)
    if len(currencies) == 1:
        result['currency'] = currencies.pop()
    elif len(currencies) > 1:
        result['warnings'].append('Multiple currencies detected; verify the bill currency.')
    labelled('total_text', r'\b(?:total\s+amount\s+due|amount\s+due|total\s+due|grand\s+total|total\s+amount)\s*[:\-]?\s*(?:PHP|USD|VND|₱|US\$)?\s*([\d,]+\.\d{2})(?:\s|$)')
    if result.get('total_text'):
        try:
            result['total'] = float(Decimal(result['total_text'].replace(',', '')))
        except InvalidOperation:
            pass
    for key in ('bill_reference', 'bill_date', 'due_date'):
        if not result.get(key):
            result['warnings'].append('%s was not confidently read; verify before applying.' % key.replace('_', ' ').capitalize())
    return result

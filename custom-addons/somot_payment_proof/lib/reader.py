"""Local payment-proof OCR. Extracts candidates; never verifies payment or posts accounting."""
import argparse
import csv
import hashlib
import io
import json
import re
import shutil
import subprocess
import tempfile
import unicodedata
from decimal import Decimal, InvalidOperation
from datetime import datetime
from pathlib import Path

REF_LABEL = re.compile(r"\b(?:reference(?:\s*(?:number|no\.?|#|id))?|ref\.?\s*(?:no\.?|number|#|id)?|transaction\s*(?:id|number|no\.?|reference)|confirmation\s*(?:number|no\.?|#|id)|trace\s*(?:id|number|no\.?))\s*[:#.-]?\s*", re.I)
AMOUNT_LABEL = re.compile(r"\b(?:amount(?:\s*(?:sent|transferred|paid))?|transfer amount|total amount|total paid)\s*[:=-]?\s*", re.I)
MONEY = re.compile(r"(?<![\w.])(?:[-–−]\s*)?(?:(PHP|₱|USD|P)\s*)?([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{2})?)(?![\w.,])", re.I)
OTHER_LABEL = re.compile(r"^(?:date|time|amount|fee|total|reference|ref\b|transaction|account|from|to|sender|recipient|receiver|status|bank|confirmation)\b", re.I)


def normalize_reference(value):
    # Keep leading zeroes and letters. No speculative OCR substitutions.
    return re.sub(r"[\s-]+", "", unicodedata.normalize("NFKC", value)).upper()


def _reference(value):
    value = value.strip().strip(":#.").rstrip("口□▢⧉📋").strip()
    # Permit grouped numbers and hyphenated bank IDs; reject arbitrary prose.
    if not re.fullmatch(r"[A-Za-z0-9]+(?:[ -][A-Za-z0-9]+)*", value):
        return None
    # A detached one-character suffix may be a copy icon misread as a digit.
    # Reject rather than silently append it to an otherwise valid reference.
    if re.search(r"\s+[A-Za-z0-9]$", value):
        return None
    ref = normalize_reference(value)
    if not 6 <= len(ref) <= 40 or sum(c.isdigit() for c in ref) < 4:
        return None
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return None
    return ref


MONTH_DATE = re.compile(
    r"\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
    r"\s+\d{1,2},?\s+\d{4}(?:\s+\d{1,2}:\d{2}\s*(?:am|pm))?\b", re.I)


def split_reference_date(value):
    """Recognize the labelled reference footer's adjacent calendar date.

    Validate the date instead of truncating on arbitrary words or digits.
    The original full OCR line remains evidence for human review.
    """
    for match in MONTH_DATE.finditer(value):
        date_text=match.group()
        normalized=re.sub(r'(\d),?\s+(\d{4})',r'\1, \2',date_text)
        valid=False
        for fmt in ('%b %d, %Y %I:%M %p','%B %d, %Y %I:%M %p','%b %d, %Y','%B %d, %Y'):
            try:
                datetime.strptime(normalized,fmt)
                valid=True
                break
            except ValueError:pass
        if valid and not value[match.end():].strip():
            return value[:match.start()].strip(), normalized
    return value, None


CLOCK = re.compile(r'(?<![\d:])(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]\.?M\.?)?(?![\w:])',re.I)

def transaction_clock(lines):
    """Only date/time-labelled or calendar-date rows, never phone status bars."""
    candidates=[]
    for i,line in enumerate(lines):
        date_match=MONTH_DATE.search(line)
        labelled=bool(re.match(r'^(?:transaction\s+(?:date|time)|date(?:\s*(?:&|and)\s*time)?|time)\b',line,re.I))
        if not date_match and not labelled:continue
        value=line
        if labelled and not CLOCK.search(value) and i+1<len(lines) and not OTHER_LABEL.match(lines[i+1]):value+=' '+lines[i+1]
        calendar=None
        dm=MONTH_DATE.search(value)
        if dm:
            datepart=re.match(r'[A-Za-z]+\s+\d{1,2},?\s+\d{4}',dm.group()).group()
            datepart=re.sub(r'(\d),?\s+(\d{4})',r'\1, \2',datepart)
            for fmt in ('%b %d, %Y','%B %d, %Y'):
                try:calendar=datetime.strptime(datepart,fmt).date().isoformat();break
                except ValueError:pass
            if not calendar:continue
        for match in CLOCK.finditer(value):
            hour,minute=int(match[1]),int(match[2]);second=int(match[3] or 0)
            meridiem=(match[4] or '').replace('.','').upper()
            if minute>59 or second>59 or (meridiem and not 1<=hour<=12) or (not meridiem and hour>23):continue
            if meridiem:hour=hour%12+(12 if meridiem=='PM' else 0)
            clock=f'{hour:02d}:{minute:02d}'+(f':{second:02d}' if match[3] else '')
            candidates.append({'value':clock,'date':calendar,'evidence':value})
    unique={(c['value'],c['date']) for c in candidates}
    return (candidates[0] if len(unique)==1 else None),candidates


def parse_text(text):
    text = unicodedata.normalize("NFKC", text)
    lines = [re.sub(r"[ \t]+", " ", x).strip() for x in text.splitlines() if x.strip()]
    refs, amounts = [], []
    fields = {"sender_name": [], "recipient_name": [], "sender_account": [], "recipient_account": [], "transaction_date_text": []}
    labels = {
        "sender_name": r"(?:sender(?: name)?|from|sent by)",
        "recipient_name": r"(?:recipient(?: name)?|receiver(?: name)?|to|sent to|beneficiary(?: name)?)",
        "sender_account": r"(?:sender account|from account)",
        "recipient_account": r"(?:recipient account|receiver account|to account|beneficiary account)",
        "transaction_date_text": r"(?:transaction date|date(?: and time)?)",
    }
    def tail_or_next(i, match):
        tail = lines[i][match.end():].strip()
        if tail:
            return tail
        if i+1 < len(lines) and not OTHER_LABEL.match(lines[i+1]):
            return lines[i+1]
        return ""
    for i, line in enumerate(lines):
        m = REF_LABEL.search(line)
        # GoTyme's Trace ID label is sometimes recognized as "Trace in".
        # Limit that OCR-label variant to explicitly identified GoTyme receipts.
        if not m and re.search(r'\bGoTyme\b',text,re.I):
            m=re.match(r'Trace\s+in\s*[:#.-]?\s*',line,re.I)
        if m:
            raw = tail_or_next(i, m)
            # A second labelled field on the same OCR line is not part of the ID.
            raw = re.split(r"\s+(?:amount|date|time|status|fee)\b", raw, flags=re.I)[0]
            raw, inline_date = split_reference_date(raw)
            if inline_date:
                fields["transaction_date_text"].append(inline_date)
            ref = _reference(raw)
            if ref:
                refs.append({"value": ref, "raw": raw, "evidence": line})
        m = AMOUNT_LABEL.search(line)
        if m:
            raw = tail_or_next(i, m)
            match = MONEY.fullmatch(raw.strip())
            if match:
                try:
                    amount = Decimal(match[2].replace(",", ""))
                    if amount > 0:
                        amounts.append({"value": format(amount, ".2f"), "currency": (match[1] or "").upper().replace("₱", "PHP") or None, "evidence": line})
                except InvalidOperation:
                    pass
        for key, pattern in labels.items():
            match = re.match(r"^"+pattern+r"(?:\s*[:=-]\s*|\s+)", line, re.I)
            if match:
                value = tail_or_next(i, match)
                if value:
                    fields[key].append(value)
    if not amounts:
        for line in lines:
            match=MONEY.fullmatch(line)
            if match and match[1]:
                value=Decimal(match[2].replace(',', ''))
                if value>0:amounts.append({'value':format(value,'.2f'),'currency':match[1].upper().replace('₱','PHP'),'evidence':line})
    # Maya exposes both its own Reference ID and the interbank InstaPay ID.
    # Prefer the explicitly labelled interbank reference, retaining all evidence.
    all_reference_candidates=list(refs)
    instapay=[r for r in refs if re.search(r'\binsta\s*pay\s*ref',r['evidence'],re.I)]
    if instapay and re.search(r"\bmaya\b", text, re.I):
        refs=instapay
    refs = list({x["value"]: x for x in refs}.values())
    # Philippine receipts commonly print P, and OCR also reads the peso sign as P.
    for candidate in amounts:
        if candidate['currency']=='P':candidate['currency']='PHP'
    amounts = list({(x["value"], x["currency"]): x for x in amounts}.values())
    warnings = []
    if len(refs) != 1:
        warnings.append("reference_missing" if not refs else "multiple_reference_candidates")
    if len(amounts) != 1:
        warnings.append("amount_missing" if not amounts else "multiple_amount_candidates")
    elif not amounts[0]["currency"]:
        warnings.append("currency_missing")
    clock,clock_candidates=transaction_clock(lines)
    if len({(c['value'],c['date']) for c in clock_candidates})>1:warnings.append('multiple_transaction_time_candidates')
    output = {"transaction_time":clock["value"] if clock else None, "transaction_date":clock["date"] if clock else None, "transaction_time_candidates":clock_candidates,
              "reference": refs[0]["value"] if len(refs)==1 else None,
              "amount": amounts[0]["value"] if len(amounts)==1 else None,
              "currency": amounts[0]["currency"] if len(amounts)==1 else None,
              "reference_candidates": refs, "all_reference_candidates": all_reference_candidates, "amount_candidates": amounts,
              "requires_confirmation": True, "warnings": warnings, "raw_text": text}
    for key, values in fields.items():
        unique = list(dict.fromkeys(values))
        output[key] = unique[0] if len(unique)==1 else None
        if len(unique)>1:
            warnings.append("ambiguous_"+key)
    # Bank names are only mentions, not inferred sending/receiving bank identities.
    output["bank_mentions"] = [name for name in ["BPI", "BDO", "GCash", "Metrobank", "UnionBank", "Maya", "PNB"] if re.search(r"\b"+name+r"\b", text, re.I)]
    return output


def strip_copy_icons(lines):
    """Discard only repeated, icon-sized trailing glyphs aligned in a copy column.

    A lone suffix remains ambiguous. Numeric zeroes of normal digit width are
    preserved. Require at least two identifier rows with the same icon geometry.
    """
    suspects=[]
    for key, words in lines.items():
        if len(words)<3:
            continue
        text=' '.join(w['text'] for w in words)
        if not (REF_LABEL.search(text) or re.search(r'\binvoice\s*(?:no\.?|number)',text,re.I)):
            continue
        last, previous=words[-1],words[-2]
        digits=previous['text']
        if last['text'] not in ('0','O','o') or not re.fullmatch(r'[0-9]{6,40}',digits):
            continue
        width,height=int(last['width']),int(last['height'])
        digit_width=int(previous['width'])/len(digits)
        gap=int(last['left'])-int(previous['left'])-int(previous['width'])
        if height and .70<=width/height<=1.35 and width>digit_width*1.10 and gap>=3:
            suspects.append((key,last))
    removed=[]
    for key, word in suspects:
        aligned=[other for other_key,other in suspects if other_key!=key
                 and abs(int(other['left'])-int(word['left']))<=8
                 and abs(int(other['width'])-int(word['width']))<=6]
        if aligned:
            lines[key]=lines[key][:-1]
            removed.append({'text':word['text'],'left':int(word['left']),'top':int(word['top']),
                            'width':int(word['width']),'height':int(word['height'])})
    return removed


def check_runtime():
    binary = shutil.which("tesseract")
    if not binary:
        raise RuntimeError("Tesseract is missing. Install tesseract-ocr and tesseract-ocr-eng on the host/container.")
    result = subprocess.run([binary, "--list-langs"], capture_output=True, text=True, timeout=10, check=True)
    if "eng" not in result.stdout.split():
        raise RuntimeError("Tesseract English language data is missing.")
    return binary


def read_image(path):
    from PIL import Image, ImageOps
    binary = check_runtime()
    path = Path(path)
    if path.stat().st_size > 15*1024*1024:
        raise ValueError("Image exceeds 15 MB.")
    with Image.open(path) as original:
        if original.format not in {"PNG", "JPEG", "WEBP"}:
            raise ValueError("Use a PNG, JPEG or WEBP proof image.")
        if original.width*original.height > 20_000_000:
            raise ValueError("Image exceeds 20 megapixels.")
        image = ImageOps.exif_transpose(original).convert("RGB")
        if image.width < 800:
            scale = min(2, 1200/image.width)
            image = image.resize((int(image.width*scale), int(image.height*scale)))
    with tempfile.TemporaryDirectory(prefix="somot-proof-") as folder:
        source = Path(folder)/"proof.png"
        image.save(source)
        result = subprocess.run([binary, str(source), "stdout", "-l", "eng", "--psm", "6", "tsv"], capture_output=True, text=True, timeout=30, check=True)
    lines, confidence = {}, []
    for row in csv.DictReader(io.StringIO(result.stdout), delimiter="\t", quoting=csv.QUOTE_NONE):
        word = (row.get("text") or "").strip()
        if not word:
            continue
        key = tuple(row[k] for k in ["page_num", "block_num", "par_num", "line_num"])
        lines.setdefault(key, []).append(dict(row,text=word))
        if float(row["conf"]) >= 0:
            confidence.append(float(row["conf"]))
    raw_text="\n".join(" ".join(w['text'] for w in words) for words in lines.values())
    ignored=strip_copy_icons(lines)
    output = parse_text("\n".join(" ".join(w['text'] for w in words) for words in lines.values()))
    output['raw_text']=raw_text
    if ignored:
        output['warnings'].append('copy_icon_column_ignored_verify_reference')
        output['ignored_icon_glyphs']=ignored
    output["ocr_mean_confidence"] = round(sum(confidence)/len(confidence), 2) if confidence else None
    output["image_sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
    output["engine"] = "tesseract"
    if not confidence or output["ocr_mean_confidence"] < 80:
        output["warnings"].append("low_ocr_confidence")
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", nargs="?")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--text", help="Parse a UTF-8 text file without OCR")
    args = parser.parse_args()
    try:
        if args.check:
            print(json.dumps({"ready": True, "binary": check_runtime()}))
        elif args.text:
            print(json.dumps(parse_text(Path(args.text).read_text(encoding="utf-8")), ensure_ascii=False, indent=2))
        elif args.image:
            print(json.dumps(read_image(args.image), ensure_ascii=False, indent=2))
        else:
            parser.error("Provide an image, --text or --check")
    except (RuntimeError, ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, "OCR failed: "+str(exc)+"\n")


if __name__ == "__main__":
    main()

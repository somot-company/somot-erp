import io
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import xlrd

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
CHANNELS = [('cash','Dine-in Cash'),('bank_transfer','Dine-in Bank Transfer'),
            ('card','Dine-in Card'),('grab','GrabFood'),('foodpanda','Foodpanda'),('shopee','Online Order')]

def norm(value):
    return re.sub(r'\s+', ' ', str(value or '').strip()).casefold()

def number(value):
    if value in (None, '', False):
        return Decimal('0')
    try:
        value = Decimal(str(value).replace(',', '').strip())
        if not value.is_finite():
            raise ValueError('Non-finite amount')
        return value
    except (InvalidOperation, ValueError):
        raise ValueError('Invalid monetary value: %s' % str(value)[:50]) from None

def cents(value):
    return number(value).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)

def date_time(value):
    if isinstance(value, datetime):
        return value
    if isinstance(value, (int,float)):
        return xlrd.xldate_as_datetime(value, 0)
    for fmt in ['%d/%m/%Y %H:%M', '%d/%m/%Y %H:%M:%S', '%A, %B %d, %Y', '%Y-%m-%d']:
        try:
            return datetime.strptime(str(value).strip(), fmt)
        except ValueError:
            pass
    raise ValueError('Unrecognized date: %s' % value)

def read_rows(data, filename):
    if len(data) > 20 * 1024 * 1024:
        raise ValueError('Maximum upload size is 20 MB')
    if data.startswith(b'PK'):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist()) > 100 * 1024 * 1024:
                raise ValueError('Workbook decompressed size exceeds 100 MB')
            names = [x for x in z.namelist() if x.startswith('xl/worksheets/') and x.endswith('.xml') and '/_rels/' not in x]
            if len(names) != 1:
                raise ValueError('Exactly one worksheet is required')
            strings = []
            if 'xl/sharedStrings.xml' in z.namelist():
                strings = [''.join(t.text or '' for t in s.findall('.//m:t',NS))
                           for s in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',NS)]
            rows=[]
            for row in ET.fromstring(z.read(names[0])).findall('.//m:sheetData/m:row',NS):
                values=[]
                for c in row.findall('m:c',NS):
                    ref=c.get('r')
                    if ref:
                        letters=re.match(r'[A-Z]+',ref)
                        idx=0
                        for letter in letters.group(): idx=idx*26+ord(letter)-64
                        while len(values)<idx-1: values.append('')
                    node=c.find('m:v',NS)
                    value=node.text if node is not None else ''
                    if c.find('m:is',NS) is not None:
                        value=''.join(t.text or '' for t in c.findall('.//m:is//m:t',NS))
                    elif c.get('t')=='s': value=strings[int(value)] if value else ''
                    if c.find('m:f',NS) is not None and not value:
                        raise ValueError('Formula has no cached result; recalculate/export the workbook first')
                    values.append(value)
                if any(v not in ('',None) for v in values): rows.append(values)
                if len(rows)>100000: raise ValueError('Maximum 100,000 rows')
            return rows
    if data.startswith(bytes.fromhex('d0cf11e0a1b11ae1')):
        book=xlrd.open_workbook(file_contents=data)
        if book.nsheets!=1: raise ValueError('Exactly one worksheet is required')
        sheet=book.sheet_by_index(0)
        return [sheet.row_values(i) for i in range(sheet.nrows) if any(sheet.row_values(i))]
    raise ValueError('Only genuine XLS/XLSX workbooks are supported')

def parse_summary(data,filename):
    rows=read_rows(data,filename)
    if len(rows)<3 or norm(rows[0][0])!='date' or norm(rows[0][1])!='branch':
        raise ValueError('Expected DATE / BRANCH and two summary header rows')
    groups={2:{'dine-in','dine in'},9:{'grabfood','grab'},12:{'foodpanda','food panda'},15:{'online','online order','online orders','shopee','shopeefood','shopee food'}}
    if len(rows[0])<18 or any(norm(rows[0][i]) not in names for i,names in groups.items()):
        raise ValueError('Summary channel groups are not in the approved Dine-in / Grab / Foodpanda / Online Order order')
    expected=['gross sale','deduction','cash','bank transfer','card','card fee','net sale',
              'gross','deduction','net sale','gross','deduction','net sale','gross','deduction','net sale']
    if len(rows[1])<18 or [norm(v) for v in rows[1][2:18]]!=expected:
        raise ValueError('Summary columns differ from the approved 18-column layout')
    result=[]
    for i,row in enumerate(rows[2:],3):
        if len(row)<18: raise ValueError('Row %s: expected 18 columns' % i)
        v=[number(x) for x in row[2:18]]
        if any(x<0 for x in v): raise ValueError('Row %s: negative summary requires manual review' % i)
        if abs(v[0]-v[1]-v[6])>Decimal('.02'):
            raise ValueError('Row %s: Dine-in Gross - Deduction does not equal Net' % i)
        if abs(v[2]+v[3]+v[4]-v[5]-v[6])>Decimal('.02'):
            raise ValueError('Row %s: cash + transfer + card - card fee differs from Dine-in Net' % i)
        amounts=[('cash',v[2],Decimal(0),v[2]),('bank_transfer',v[3],Decimal(0),v[3]),
                 ('card',v[4],v[5],v[4]-v[5])]
        for channel,start in [('grab',7),('foodpanda',10),('shopee',13)]:
            gross,deduction,net=v[start:start+3]
            if abs(gross-deduction-net)>Decimal('.02'):
                raise ValueError('Row %s: %s Gross - Deduction differs from Net' % (i,channel))
            amounts.append((channel,gross,deduction,net))
        warning=''
        if v[10:13]==v[13:16] and any(v[10:13]):
            warning='Foodpanda and Online Order amounts are identical. Verify the source before approval.'
        result.append({'date':date_time(row[0]).date(),'branch':str(row[1]).strip(),
            'gross':v[0], 'deduction':v[1], 'net':v[6], 'warning':warning,
            'amounts':amounts,'raw':row})
    if not result: raise ValueError('No summary data')
    return result

def parse_details(data,filename,kind):
    rows=read_rows(data,filename)
    result=[]
    if kind=='kiot':
        required=['Receipt ID','Created time','Customer','Branch','Subtotal','Discount','Discounted total','Paid']
        if [str(v).strip() for v in rows[0]]!=required:
            raise ValueError('Expected KiotViet 8-column report including Branch; export Bank Transfer only')
        for i,row in enumerate(rows[1:],2):
            if len(row)<8: raise ValueError('Row %s is incomplete' % i)
            amount=number(row[7])
            if amount<=0: raise ValueError('Row %s: refunds/zero receipts require separate review' % i)
            result.append({'source_id':str(row[0]).strip(),'created':date_time(row[1]),
                'branch':str(row[3]).strip(),'amount':amount,'invoice':str(row[0]).strip(),
                'method':'Bank Transfer (pre-filtered export)','raw':row})
    else:
        header=['Created','Invoice','Type','Payment ID','Transaction ID','Paid/Void','Tip','GC Excess','Payment Type','Source','Employee']
        header_idx=next((i for i,row in enumerate(rows) if [str(v).strip() for v in row[:11]]==header),None)
        if header_idx is None: raise ValueError('Expected Ayala Transaction Report header')
        for i,row in enumerate(rows[header_idx+1:],header_idx+2):
            if len(row)<11 or not row[3]: raise ValueError('Row %s: missing Payment ID' % i)
            if norm(row[2])!='payment': raise ValueError('Row %s: void/refund must be reviewed separately' % i)
            if 'gcash' not in norm(row[8]) and 'bank' not in norm(row[8]):
                raise ValueError('Row %s: non-GCash/bank payment found; filter the export' % i)
            if number(row[6]) or number(row[7]):
                raise ValueError('Row %s: tips or GC Excess need separate review' % i)
            amount=number(row[5])
            if amount<=0: raise ValueError('Row %s: non-positive payment' % i)
            result.append({'source_id':str(row[3]).strip(),'created':date_time(row[0]),
                'branch':'AYALA','amount':amount,'invoice':str(row[1]).strip(),
                'method':str(row[8]),'raw':row})
    if not result: raise ValueError('No payment details')
    if len({(norm(r['branch']),r['source_id']) for r in result})!=len(result):
        raise ValueError('Duplicate payment IDs inside file')
    return result

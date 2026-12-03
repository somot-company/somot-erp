"""Read-only Firestore adapter and pure sales normalization. Never logs credentials."""
import hashlib
import json
import math
import os
import subprocess
from pathlib import Path
import requests

PROJECT = 'somotwebapp'
CHANNELS = {'dinein':'dinein', 'grabfood':'grab', 'foodpanda':'foodpanda', 'online':'shopee'}

def number(value):
    result = float(value or 0)
    if not math.isfinite(result): raise ValueError('Invalid numeric source value')
    return result

def is_ayala_dinein(row):
    return row.get('channelId')=='dinein' and str(row.get('branchId','')).strip().casefold() in {'ayala','ayala mall','ayala cloverleaf'}

def normalize(row, *, settlement_adjustment=0, settlement_adjustment_note=""):
    settlement_adjustment=number(settlement_adjustment)
    if settlement_adjustment and (row.get("channelId")!="grabfood" or not settlement_adjustment_note.strip()):
        raise ValueError("A Grab settlement adjustment requires a review note.")
    channel = row.get('channelId')
    if channel not in CHANNELS: raise ValueError('Unmapped source channel: %s' % channel)
    f = row.get('financials') or {}; d = (row.get('breakdown') or {}).get('deductions') or {}
    missing = [key for key in ('gross','net','totalDeductions') if key not in f or f[key] is None or f[key]=='']
    if missing: raise ValueError('Missing financial fields: ' + ', '.join(missing))
    ayala=is_ayala_dinein(row)
    gross=number(f['gross']); net=number(f['net']); marketing=commission=sales=tax=0
    issues=[]; components=[]
    def item(name,value,group):
        value=number(value)
        if value:components.append({'source_field':name,'amount':round(value,4),'group':group})
        return value
    if channel=='grabfood':
        marketing=item('adsFee',d.get('adsFee'),'marketing')+item('marketingSuccessFee',d.get('marketingSuccessFee',d.get('marketingFee')),'marketing')
        if 'channelCommission' in d:
            base=number(d['channelCommission'])
        else:
            base=number(d.get('commission'))-number(d.get('orderCommission'))-number(d.get('marketingSuccessFee',d.get('marketingFee')))
        commission=item('channelCommission',base,'sales_deduction')+item('orderCommission',d.get('orderCommission'),'sales_deduction')
        promo=number(d.get('merchantDiscount')) if 'merchantDiscount' in d else number(d.get('merchantProductDiscount'))+number(d.get('merchantDeliveryDiscount',d.get('deliveryDiscount')))
        sales=item('merchantDiscount',promo,'sales_expense')+item('adjustmentFee',d.get('adjustmentFee'),'sales_expense')+item('otherBaFees',d.get('otherBaFees'),'sales_expense')
        known={'adsFee','adsExVAT','adVAT','marketingSuccessFee','marketingFee','channelCommission','orderCommission','commission','merchantDiscount','merchantProductDiscount','merchantDeliveryDiscount','deliveryDiscount','adjustmentFee','otherBaFees','dineOutPromo','feeTax'}
        if number(d.get('feeTax')):issues.append('Review memo feeTax; do not double count VAT in existing fees.')
    elif channel=='foodpanda':
        commission=item('commission',d.get('commission'),'sales_deduction');marketing=item('adsFee',d.get('adsFee'),'marketing')
        for key in ('discount','marketingFee','others'):sales+=item(key,d.get(key),'sales_expense')
        sales+=item('tax',d.get('tax'),'sales_expense')
        known={'commission','adsFee','discount','marketingFee','others','tax'}
    else:
        for key in ('productDiscount','invoiceDiscount','discount100','discount','seniorCitizenDiscount','pwdDiscount','otherDiscount','bankCardFee'):
            sales+=item(key,d.get(key),'sales_expense')
        for key in ('tax','vatAdjustment'):
            if ayala:sales+=item(key,d.get(key),'sales_expense')
            else:tax+=item(key,d.get(key),'tax_pending')
        if ayala:sales+=item('ayalaGrabDineOut',d.get('ayalaGrabDineOut'),'sales_expense')
        if tax:issues.append('Tax/VAT adjustment requires accounting review.')
        known={'productDiscount','invoiceDiscount','discount100','discount','seniorCitizenDiscount','pwdDiscount','otherDiscount','bankCardFee','tax','vatAdjustment','voidInvoice','grabDineOut','ayalaGrabDineOut'}
    unknown=[key for key,value in d.items() if key not in known and isinstance(value,(int,float)) and number(value)]
    if unknown:issues.append('Unmapped deduction fields: '+', '.join(unknown))
    if gross<0 or net<0:issues.append('Negative sales/payout requires manual handling; no automatic settlement source created.')
    payments=row.get('paymentMethods') or {}
    settlements=[]
    if channel=='online':
        settlements=[{'channel':'shopee','gross':gross,'deduction':gross-net,'net':net}]
    elif channel=='dinein' and ayala:
        if number(payments.get('bankCard')) or number(d.get('bankCardFee')):
            issues.append('Ayala has no card payment method. Review the unexpected card amount.')
        # Cash/transfer are derived later from the complete POS transfer import.
        settlements=[]
    elif channel=='dinein':
        for field,code in [('cash','cash'),('bankTransfer','bank_transfer'),('bankCard','card')]:
            if field not in payments or payments[field] is None or payments[field]=='':issues.append('Missing payment breakdown: '+field);continue
            amount=number(payments[field]);fee=number(d.get('bankCardFee')) if code=='card' else 0
            settlements.append({'channel':code if channel=='dinein' else 'shopee','gross':amount,'deduction':fee,'net':amount-fee})
        if channel=='online':
            settlements=[{'channel':'shopee','gross':gross,'deduction':gross-net,'net':net}]
        elif len(settlements)==3 and abs(sum(x['net'] for x in settlements)-net)>.02:
            issues.append('Payment totals after card fees differ from source net.')
    else:settlements=[{'channel':CHANNELS[channel],'gross':gross,'deduction':gross-net,'net':net}]
    for entry in settlements:
        if entry['net']<0:issues.append('Negative settlement amount requires manual review.')
    classified=commission+marketing+sales+tax
    if abs(number(f['totalDeductions'])-classified)>.02:issues.append('Deduction classification differs from source total by %.2f' % (number(f['totalDeductions'])-classified))
    # Actual source net is authoritative. A reconciliation memo is not another fee.
    # Only an explicitly reviewed adjustment may classify an unexplained difference.
    if settlement_adjustment:
        sales+=item('reviewedNetSettlementAdjustment',settlement_adjustment,'sales_expense')
    settlement_difference=gross-commission-marketing-sales-tax-net
    if channel=='grabfood' and abs(settlement_difference)>.02:
        issues.append('Unclassified Grab Net Settlement difference: %.2f. Review the source breakdown; actual Net Settlement remains %.2f.' % (settlement_difference,net))
    return {'payment_split_pending':ayala,'settlement_adjustment':settlement_adjustment,'settlement_adjustment_note':settlement_adjustment_note,
            'settlement_difference':settlement_difference,'source_reconciliation_memo':row.get('reconciliation') or {},
            'gross':gross,'payout':net,'commission':commission,'marketing':marketing,'sales_expense':sales,'tax_pending':tax,
            'management_net_sales':gross-commission,'components':components,'settlements':settlements,'issues':issues,
            'incomes':(row.get('breakdown') or {}).get('incomes') or {}}

def digest(row):
    return hashlib.sha256(json.dumps({k:v for k,v in row.items() if k!='updatedAt'},sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()

def _decode(v):
    if 'mapValue' in v:return {k:_decode(x) for k,x in v['mapValue'].get('fields',{}).items()}
    if 'arrayValue' in v:return [_decode(x) for x in v['arrayValue'].get('values',[])]
    if 'integerValue' in v:return int(v['integerValue'])
    if 'doubleValue' in v:return v['doubleValue']
    for key in ('stringValue','timestampValue','booleanValue','nullValue'):
        if key in v:return v[key]
    return None

def _access_token():
    if os.environ.get('GOOGLE_APPLICATION_CREDENTIALS'):
        try:
            import google.auth
            from google.auth.transport.requests import Request
            credentials, project = google.auth.default(scopes=['https://www.googleapis.com/auth/datastore'])
            if project and project != PROJECT:
                raise ValueError('Credential project does not match the sales source.')
            credentials.refresh(Request())
            if not credentials.token:
                raise ValueError('No access token returned.')
            return credentials.token
        except Exception as exc:
            raise ValueError('Firebase server authentication failed. Check the configured read-only credential.') from exc
    cli=Path.home()/'.local/share/somot-gcloud/google-cloud-sdk/bin/gcloud'
    auth=subprocess.run([str(cli),'auth','application-default','print-access-token'],capture_output=True,text=True,timeout=60)
    if auth.returncode:raise ValueError('Firebase authentication failed. Renew the local read-only service account login.')
    return auth.stdout.strip()


def fetch_sales(branch,start,end):
    token=_access_token(); rows=[]; cursor=None
    while True:
        query={'from':[{'collectionId':'daily_sales'}],'where':{'compositeFilter':{'op':'AND','filters':[
            {'fieldFilter':{'field':{'fieldPath':'branchId'},'op':'EQUAL','value':{'stringValue':branch}}},
            {'fieldFilter':{'field':{'fieldPath':'date'},'op':'GREATER_THAN_OR_EQUAL','value':{'stringValue':start}}},
            {'fieldFilter':{'field':{'fieldPath':'date'},'op':'LESS_THAN_OR_EQUAL','value':{'stringValue':end}}}]}},
            'orderBy':[{'field':{'fieldPath':'date'},'direction':'ASCENDING'},{'field':{'fieldPath':'__name__'},'direction':'ASCENDING'}],'limit':200}
        if cursor:query['startAt']={'values':cursor,'before':False}
        response=requests.post('https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents:runQuery',
            headers={'Authorization':'Bearer '+token},json={'structuredQuery':query},timeout=60)
        if not response.ok:raise ValueError('Firestore read failed (HTTP %s). Check IAM access and required Firestore indexes.' % response.status_code)
        docs=[r['document'] for r in response.json() if 'document' in r]
        for doc in docs:
            row={k:_decode(v) for k,v in doc.get('fields',{}).items()};row['_document_id']=doc['name'].split('/')[-1]
            rows.append(row)
        if len(rows)>5000:raise ValueError('Preview exceeds 5000 sources; choose a smaller date range.')
        if len(docs)<200:break
        last=docs[-1];cursor=[last['fields']['date'],{'referenceValue':last['name']}]
    return rows

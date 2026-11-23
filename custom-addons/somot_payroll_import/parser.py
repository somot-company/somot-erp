import io
import re
import math
import zipfile
from datetime import date
from decimal import Decimal
import openpyxl

EXCLUDED = 'school-cambridgeshire'
FIELDS = {'Basic Salary':'basic','Deminimis Benefit':'deminimis','Other Nontaxable Benefit':'other_nontaxable','Taxable Benefit':'taxable_benefit','Taxable Allowance':'taxable_allowance','Nontaxable Allowance':'allowance','Overtime':'overtime','Night Differential':'night','Night Differential OT':'night_ot','Holiday Pay':'holiday','SSS':'sss','PhilHealth':'philhealth','Pag-IBIG':'pagibig','Tardiness':'tardiness','Half Day':'half_day','Undertime':'undertime','Absent':'absent','Adjustment':'adjustment','Taxable Income':'taxable_income','Withholding Tax':'withholding','Net Pay':'net','13th Month Accrued — This Period':'thirteenth_accrued','13th Month Paid':'thirteenth_paid'}
EARNINGS=['basic','deminimis','other_nontaxable','taxable_benefit','taxable_allowance','allowance','overtime','night','night_ot','holiday']
DEDUCTIONS=['sss','philhealth','pagibig','tardiness','half_day','undertime','absent','withholding']

def parse_compact(data):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if sum(x.file_size for x in archive.infolist())>50*1024*1024:raise ValueError('Expanded workbook exceeds 50 MB.')
    wb=openpyxl.load_workbook(io.BytesIO(data),data_only=False,read_only=True)
    if len(wb.sheetnames)!=1: raise ValueError('Expected one payroll worksheet.')
    sheet=wb.active
    sheet.calculate_dimension(force=True)
    if sheet.max_row>10000 or sheet.max_column>100: raise ValueError('Payroll exceeds the supported size.')
    rows=list(sheet.iter_rows(values_only=True))
    heading=' '.join(str(v) for row in rows[:5] for v in row if v is not None)
    period=re.search(r'Cut-off:\s*(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})',heading)
    if not period: raise ValueError('Cut-off dates were not found.')
    start,end=map(date.fromisoformat,period.groups())
    if start>end: raise ValueError('Invalid cut-off dates.')
    header_index=next((i for i,row in enumerate(rows[:15]) if row[:2]==('Name','Position')),None)
    if header_index is None: raise ValueError('Payroll column headings were not found.')
    headers=[str(x).strip() if x is not None else '' for x in rows[header_index]]
    if len([x for x in headers if x])!=len(set(x for x in headers if x)):raise ValueError('Duplicate column headings.')
    missing=set(list(FIELDS)[:21])-set(headers)
    if missing: raise ValueError('Missing columns: '+', '.join(sorted(missing)))
    unknown=[x for x in headers if x and x not in FIELDS and x not in ['Name','Position','Per day/hr']]
    group=None; result=[]; excluded=0
    for n,row in enumerate(rows[header_index+1:],header_index+2):
        row=list(row)+[None]*max(0,len(headers)-len(row))
        if not any(v is not None for v in row):continue
        name=str(row[0] or '').strip()
        if name.upper().startswith(('SUBTOTAL','TOTALS')): continue
        if name and all(v is None for v in row[1:]): group=name;continue
        if not name or not row[1] or not group: raise ValueError('Unrecognized payroll row %s.'%n)
        if group.casefold()==EXCLUDED: excluded+=1;continue
        vals={'source_row':n,'employee_name':name,'position':str(row[1]),'source_branch':group}
        for h,key in FIELDS.items():
            value=row[headers.index(h)] if h in headers else None
            if value is None or value=='': value=0
            if isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value): raise ValueError('Row %s, %s must contain a numeric value, not a formula or text.'%(n,h))
            vals[key]=float(value)
        gross=sum(Decimal(str(vals[k])) for k in EARNINGS)
        deductions=sum(Decimal(str(vals[k])) for k in DEDUCTIONS)
        vals.update(gross=float(gross),deductions=float(deductions),difference=float(gross-deductions+Decimal(str(vals['adjustment']))-Decimal(str(vals['net']))))
        result.append(vals)
    if not result:raise ValueError('No included employee rows were found.')
    return start,end,result,excluded,unknown,('13th Month Accrued — This Period' in headers),('13th Month Paid' in headers)


def parse_detailed(data, roster):
    import json
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if sum(x.file_size for x in archive.infolist())>50*1024*1024:raise ValueError('Expanded workbook exceeds 50 MB.')
    wb=openpyxl.load_workbook(io.BytesIO(data),read_only=True,data_only=False)
    if len(wb.sheetnames)!=1:raise ValueError('Expected one payroll worksheet.')
    sh=wb.active;sh.calculate_dimension(force=True)
    if sh.max_column>200 or sh.max_row>10000:raise ValueError('Payroll exceeds the supported size.')
    period=re.fullmatch(r'(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})',sh.title.strip())
    if not period:raise ValueError('Detailed worksheet title must contain the payroll cutoff dates.')
    start,end=map(date.fromisoformat,period.groups())
    if start>end:raise ValueError('Invalid cutoff dates.')
    rows=list(sh.iter_rows(values_only=True))
    hi=next((i for i,r in enumerate(rows[:15]) if r[:2]==('Employee Code','Full Name')),None)
    if hi is None:raise ValueError('Expected HR Detailed format with Employee Code and Full Name.')
    h=[str(v).strip() if v is not None else '' for v in rows[hi]]
    if len([v for v in h if v])!=len(set(v for v in h if v)):raise ValueError('Duplicate payroll headers.')
    ix={v:i for i,v in enumerate(h) if v}
    required=['WD Regular Amount','Basic Pay','Gross Pay','Net Pay','SSS EE','SSS ER','Philhealth EE','Philhealth ER','Pag-ibig EE','Pag-ibig ER','Taxable Income','Withholding Tax','Authority To Deduct','Unearned Allowances','Cash Advance','Position Allowance','Responsibility Allow.','Transportation Allow.','Unused Leave Credits']
    missing=set(required)-set(ix)
    if missing:raise ValueError('Missing columns: '+', '.join(sorted(missing)))
    # The vendor export leaves Adjusted Earnings unnamed in the third header row.
    adj=[i for i,v in enumerate(h) if not v and any(str(rows[j][i]or '').strip()=='Adjusted Earnings' for j in range(hi))]
    if len(adj)!=1:raise ValueError('Cannot uniquely identify Adjusted Earnings.')
    result=[];excluded=0;seen=set()
    for n,row in enumerate(rows[hi+1:],hi+2):
        if not any(v is not None for v in row):continue
        if str(row[0]or '').strip().casefold() in ['totals','total']:continue
        code=str(row[0]or '').strip();name=str(row[1]or '').strip()
        if not code or not name:raise ValueError('Missing employee code/name at row %s.'%n)
        if code in seen:raise ValueError('Repeated employee code at row %s.'%n)
        seen.add(code)
        mapping=roster.get(code)
        if not mapping:raise ValueError('Employee %s (%s) is not mapped. Update Employee Directory; unknown people are never automatically excluded.'%(code,name))
        if mapping['excluded']:excluded+=1;continue
        if ' '.join(name.casefold().split())!=' '.join(mapping['name'].casefold().split()):raise ValueError('Employee name changed for code %s. Review Employee Directory.'%code)
        def number(i):
            value=row[i]
            if value is None or value=='':return Decimal(0)
            if isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value):raise ValueError('Numeric value required at row %s, column %s.'%(n,i+1))
            return Decimal(str(value))
        def v(k):return number(ix[k])
        vals={k:0.0 for k in FIELDS.values()}
        amount=lambda prefix:sum((number(i) for i,label in enumerate(h) if label.startswith(prefix) and label.endswith(' Amount')),Decimal(0))
        vals.update(employee_code=code,source_row=n,employee_name=name,source_branch=mapping['branch'],position='',basic=float(v('Basic Pay')),overtime=float(amount('OT ')),night=float(amount('ND ')-amount('ND OT ')),night_ot=float(amount('ND OT ')),holiday=float(v('Regular Holiday Pay')+v('Special Holiday Pay')) if all(x in ix for x in ['Regular Holiday Pay','Special Holiday Pay']) else 0.0)
        for header,key in {'SSS EE':'sss','SSS ER':'sss_er','Philhealth EE':'philhealth','Philhealth ER':'philhealth_er','Pag-ibig EE':'pagibig','Pag-ibig ER':'pagibig_er','Taxable Income':'taxable_income','Withholding Tax':'withholding','Authority To Deduct':'authority_deduct','Unearned Allowances':'unearned_allowance','Cash Advance':'cash_advance'}.items():vals[key]=float(v(header))
        for header,key in [('Tardiness Amount','tardiness'),('Undertime Amount','undertime'),('Absent Amount','absent')]:
            if header in ix:vals[key]=float(v(header))
        allowance=sum((v(k) for k in ['Position Allowance','Responsibility Allow.','Transportation Allow.']),Decimal(0))
        adjustment=number(adj[0]);gross=v('Gross Pay')+allowance+v('Unused Leave Credits')+adjustment
        deductions=sum((v(k) for k in ['SSS EE','Philhealth EE','Pag-ibig EE','Withholding Tax','Authority To Deduct','Unearned Allowances','Cash Advance']),Decimal(0))
        vals.update(source_gross=float(v('Gross Pay')),allowance=float(allowance),adjustment=float(adjustment),gross=float(gross),deductions=float(deductions),net=float(v('Net Pay')),difference=float(gross-deductions-v('Net Pay')),raw_details=json.dumps({(label or 'Adjusted Earnings' if i==adj[0] else label or 'Column %s'%(i+1)):row[i] for i,label in enumerate(h)},default=str))
        vals['wd_regular_amount']=float(v('WD Regular Amount'))
        vals['thirteenth_accrued']=float(v('WD Regular Amount')/Decimal(12))
        if '13th Month Paid' in ix:vals['thirteenth_paid']=float(v('13th Month Paid'))
        result.append(vals)
    if not result:raise ValueError('No included employees.')
    unknown=[label for label in h if '13th' in label.casefold() and label not in ['13th Month Accrued — This Period','13th Month Paid']]
    return start,end,result,excluded,unknown,True,'13th Month Paid' in ix

def parse(data,roster=None):
    if roster is None:return parse_compact(data)
    return parse_detailed(data,roster)

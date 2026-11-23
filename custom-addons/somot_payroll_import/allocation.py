"""Read-only suggested payroll allocation. Never creates or posts accounting records."""
from decimal import Decimal
import json

def amount(value):
    return Decimal(str(value or 0))

def split_payroll(lines):
    groups={}
    for line in lines:
        company=line['company_id'];g=groups.setdefault(company,{'rows':{},'earnings':Decimal(0),'deductions':Decimal(0),'net':Decimal(0),'difference':Decimal(0),'paid':Decimal(0),'warnings':set()})
        try:raw=json.loads(line.get('raw_details') or '{}')
        except (ValueError,TypeError):raw={};g['warnings'].add('Source detail cannot be read; review the original payroll file.')
        def add(label,code,value,note='',review=False):
            value=amount(value)
            if not value:return
            key=(label,code,note,review);g['rows'][key]=g['rows'].get(key,Decimal(0))+value
        if line.get('source_format')!='HR Detailed':
            add('Unclassified earnings','',line.get('gross'),'Legacy format: review earnings components.',True)
            g['warnings'].add('Detailed HR source is required for account allocation.')
        else:
            overtime=amount(line.get('overtime'));salary=amount(line.get('source_gross'))-overtime
            if salary<0:
                add('HR Gross Pay','',line.get('source_gross'),'Overtime exceeds HR Gross Pay; do not allocate automatically.',True)
            else:
                add('Salaries, night and holiday earnings','623000',salary,'HR Gross Pay less overtime; attendance deductions already included.')
                add('Overtime Pay','623001',overtime)
            add('Allowances','623006',line.get('allowance'),'Proposed allowance grouping; source retained.')
            add('Unused Leave Credits','623015',raw.get('Unused Leave Credits'),'Proposed leave account; confirm leave type.',True)
            add('Adjusted Earnings','623000',line.get('adjustment'),'Salary expense adjustment per approved policy; already included in earnings/Net Pay, not added twice.')
            allocated=amount(line.get('source_gross'))+amount(line.get('allowance'))+amount(raw.get('Unused Leave Credits'))+amount(line.get('adjustment'))
            add('Unclassified source difference','',amount(line.get('gross'))-allocated,'Source components do not match imported earnings.',True)
        # Rows are positive debits and negative credits; negative source values reverse direction.
        for key,label,payable in [('sss','SSS employee deduction','210120'),('philhealth','PhilHealth employee deduction','210130'),('pagibig','Pag-IBIG employee deduction','210140')]:
            add(label,payable,-amount(line.get(key)),'Employee deduction held for remittance; not extra expense.')
        add('Withholding Tax Payable','200306',-amount(line.get('withholding')))
        add('Authority To Deduct','710400',-amount(line.get('authority_deduct')),'Employee fault deduction; Other Income per approved classification.')
        add('Unearned allowance reversal','623006',-amount(line.get('unearned_allowance')),'Reduces allowance expense; not an additional attendance deduction.')
        add('Cash advance recovery','110102',-amount(line.get('cash_advance')))
        add('Net salary payable','210100',-amount(line.get('net')),'Salaries & Wages Payable; settle against payroll payments.')
        for key,label,code,payable in [('sss_er','Employer SSS','623002','210120'),('pagibig_er','Employer Pag-IBIG','623003','210140'),('philhealth_er','Employer PhilHealth','623004','210130')]:
            value=amount(line.get(key));add(label,code,value,'Actual employer amount from HR; no estimate.')
            add(label+' payable',payable,-value,'Employer share held for remittance; same agency payable as employee share.')
        accrued=amount(line.get('thirteenth_accrued'))
        add('13th month accrual — this period','623007',accrued,'WD Regular Amount / 12; proposed accrual, not payment.')
        add('13th month accrual payable','210110',-accrued,'Accrued 13th Month Pay; verify opening accrual and prior postings.',True)
        paid=amount(line.get('thirteenth_paid'));g['paid']+=paid
        if paid:
            g['warnings'].add('13th Month Paid is shown as a memo only, not added again. Locate its included earnings component and prior accrual before expense/payable classification.')
        if line.get('issue'):g['warnings'].add('One or more imported employee rows need review.')
        for key in ['gross','deductions','net','difference']:
            dest='earnings' if key=='gross' else key;g[dest]+=amount(line.get(key))
    for g in groups.values():
        g['debit']=sum((v for v in g['rows'].values() if v>0),Decimal(0))
        g['credit']=-sum((v for v in g['rows'].values() if v<0),Decimal(0))
        g['balance']=g['debit']-g['credit']
        if abs(g['difference'])>Decimal('.01') or abs(g['balance'])>Decimal('.01'):
            g['warnings'].add('Earnings, deductions and Net Pay do not reconcile. Do not post.')
        g['warnings'].add('Employer EC/completeness and prior payroll postings must be checked before posting; missing values are not estimated.')
    return groups

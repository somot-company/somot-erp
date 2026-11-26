"""Owner-approved proposed profiles. Load in Odoo shell, then configure(env, apply=True).
UAT-only guard; no assets, depreciation entries or account auto-profile defaults are created.
"""
from odoo import Command

SPECS = [
 ('FUR','Furniture & Fixtures',60,'110501','110505',False,
  'Policy approval needed; office furniture and dining furniture may be low value individually.'),
 ('IMP','Leasehold Improvements',60,'110500','110504',False,
  'Use the shorter of the approved estimated useful life and applicable remaining lease term. This profile defaults to 60 months; shorten the individual asset schedule before confirmation where required.'),
 ('KIT','Kitchen Equipment',60,'110501','110505',True,
  'Machinery, small appliances and refrigeration; create individual asset units to support partial disposal. Uses the existing Furniture, Fixtures and Equipment ledger accounts.'),
 ('POS','Computers & POS',36,'110503','110507',False,
  'POS, computers, phones, CCTV and network gear; policy review required for very low-value peripherals.'),
]

def configure(env, apply=False):
    assert env.cr.dbname == 'somot_uat_20261120', 'This configuration script is scoped to local UAT.'
    companies=env['res.company'].search([],order='id')
    E=env(user=2,context=dict(env.context,allowed_company_ids=companies.ids))
    Profile=E['account.asset.profile'].with_context(active_test=False)
    plans=[];defaults={}
    for company in companies.with_env(E):
        Accounts=E['account.account'].with_company(company)
        def account(code):
            found=Accounts.search([('company_ids','in',company.root_id.ids),('code','=',code)])
            assert len(found)==1, (company.name,code,'must identify exactly one account')
            return found
        journal=E['account.journal'].search([('company_id','=',company.id),('code','=','DEPR'),('type','=','general')])
        assert len(journal)==1,(company.name,'DEPR journal missing/ambiguous')
        for code,label,months,asset_code,depr_code,per_item,note in SPECS:
            group=E['account.asset.group'].search([('company_id','=',company.id),('code','=',code)])
            assert len(group)==1,(company.name,code,'asset group missing/ambiguous')
            asset=account(asset_code);depreciation=account(depr_code);expense=account('629000')
            assert asset.account_type=='asset_fixed' and depreciation.account_type=='asset_fixed'
            assert expense.account_type=='expense_depreciation'
            defaults.setdefault(asset.id,(asset,asset.asset_profile_id.id or False))
            vals=dict(name=code+' - '+label,company_id=company.id,
                      account_asset_id=asset.id,account_depreciation_id=depreciation.id,
                      account_expense_depreciation_id=expense.id,journal_id=journal.id,
                      group_ids=[Command.set(group.ids)],method='linear',method_time='number',
                      method_number=months,method_period='month',days_calc=False,
                      salvage_type='fixed',salvage_value=0,open_asset=False,
                      asset_product_item=per_item,active=True,
                      note='Proposed policy: Straight Line; %s monthly periods (%s years).\n%s' % (months,months//12,note))
            existing=Profile.search([('company_id','=',company.id),('name','=',vals['name'])])
            assert len(existing)<=1,'Duplicate profile name in company'
            if existing:
                assert existing.method=='linear' and existing.method_time=='number' and existing.method_number==months and existing.method_period=='month', 'Existing profile differs; review manually.'
            plans.append((company,existing,vals))
    result=[]
    for company,existing,vals in plans:
        profile=existing
        if apply and not profile:
            profile=Profile.with_company(company).create(vals)
        result.append((company.id,vals['name'],profile.id if profile else False,vals['method_number']))
    if apply:
        # OCA profile.create sets an account default automatically. Restore it so
        # shared branch accounts do not acquire the first-created profile implicitly.
        for account,old in defaults.values():
            if account.asset_profile_id.id != old:
                account.write({'asset_profile_id':old})
        for company,existing,vals in plans:
            profile=Profile.search([('company_id','=',company.id),('name','=',vals['name'])])
            profile._check_company()
            assert profile.journal_id.company_id==company
            assert profile.group_ids.company_id==company
        assert all((account.asset_profile_id.id or False)==old for account,old in defaults.values())
    return result

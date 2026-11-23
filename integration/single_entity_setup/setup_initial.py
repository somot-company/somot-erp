"""Initial single-entity SO MOT setup. Run once with Odoo shell on somot_erp."""
from pathlib import Path
import json
from odoo import Command

assert env.cr.dbname == 'somot_erp'
out = Path('/home/jimmy/projects/somot-erp/integration/single_entity_setup')
out.mkdir(parents=True, exist_ok=True)
assert not (out/'seed_complete.json').exists(), 'Setup already completed'
data = json.loads(Path('/home/jimmy/projects/somot-erp/backups/structure_reset_20261106/master_data.json').read_text())
root = env.ref('base.main_company')
assert root.chart_template == 'ph'
root.write({k:v for k,v in data['company'].items() if k != 'id'})
root.name = 'SO MOT VIETNAMESE CUISINE'
root.partner_id.name = root.name

branch_specs = [('Central Warehouse','CWH'),('Pioneer Center','PIO'),('Catholic Trade','CAT'),
                ('Unimart','UNI'),('Ayala Mall','AYA'),('UST','UST')]
branches, warehouses = {}, {}
for name, code in branch_specs:
    branch = env['res.company'].create({'name':name,'parent_id':root.id,
        'country_id':root.country_id.id,'currency_id':root.currency_id.id})
    branches[code] = branch
    wh = env['stock.warehouse'].search([('company_id','=',branch.id)], limit=1)
    if wh:
        wh.write({'name':name,'code':code})
    else:
        wh = env['stock.warehouse'].create({'name':name,'code':code,'company_id':branch.id})
    warehouses[code] = wh
    assert branch.root_id == root

# HO holds money, not physical inventory. Retire its unused generated warehouse.
root_wh = env['stock.warehouse'].search([('company_id','=',root.id)])
root_wh.write({'name':'HO - No Physical Inventory','active':False})

# Preserve master data; company-specific stock/account properties are not copied.
uom_map = {}
pending = list(data['uoms'])
while pending:
    progress = False
    for row in pending[:]:
        parent_id = row['relative_uom_id'][0] if row['relative_uom_id'] else None
        if parent_id and parent_id not in uom_map:
            continue
        vals = {'name':row['name'],'relative_factor':row['relative_factor'],'active':row['active'],
                'relative_uom_id':uom_map[parent_id] if parent_id else False}
        match = env['uom.uom'].with_context(active_test=False).search([('name','=',row['name'])],limit=1)
        if not match:
            match = env['uom.uom'].create(vals)
        uom_map[row['id']] = match.id
        pending.remove(row); progress = True
    assert progress, 'Unresolved unit hierarchy'

cat_map = {}
for row in data['categories']:
    match = env['product.category'].search([('name','=',row['name'])],limit=1)
    if not match:
        match = env['product.category'].create({'name':row['name']})
    cat_map[row['id']] = match.id
for row in data['categories']:
    if row['parent_id']:
        env['product.category'].browse(cat_map[row['id']]).parent_id = cat_map[row['parent_id'][0]]

product_map = {}
uncategorized = env['product.category'].create({'name':'To Classify / Can phan loai'})
for row in data['products']:
    vals = {k:v for k,v in row.items() if k not in ['id','uom_id','categ_id']}
    vals.update({'uom_id':uom_map[row['uom_id'][0]] if row['uom_id'] else env.ref('uom.product_uom_unit').id,
                 'categ_id':cat_map[row['categ_id'][0]] if row['categ_id'] else uncategorized.id,
                 'company_id':False})
    product = env['product.template'].with_context(tracking_disable=True).create(vals)
    product_map[row['id']] = product.id

partner_map = {}
for row in data['partners']:
    vals = {k:v for k,v in row.items() if k not in ['id','parent_id','country_id']}
    vals['country_id'] = row['country_id'][0] if row['country_id'] else False
    partner_map[row['id']] = env['res.partner'].create(vals).id
for row in data['partners']:
    if row['parent_id'] and row['parent_id'][0] in partner_map:
        env['res.partner'].browse(partner_map[row['id']]).parent_id = partner_map[row['parent_id'][0]]
supplier_count = 0
for row in data['suppliers']:
    if row['partner_id'][0] not in partner_map or row['product_tmpl_id'][0] not in product_map:
        continue
    vals = {k:v for k,v in row.items() if k not in ['id','partner_id','product_tmpl_id','currency_id']}
    vals.update({'partner_id':partner_map[row['partner_id'][0]],
                 'product_tmpl_id':product_map[row['product_tmpl_id'][0]],
                 'currency_id':row['currency_id'][0] if row['currency_id'] else root.currency_id.id,
                 'company_id':root.id})
    env['product.supplierinfo'].create(vals); supplier_count += 1

# Seven operating units in one analytic plan. No preset management-fee percentages.
plan = env['account.analytic.plan'].create({'name':'Operating Unit / Don vi van hanh',
    'description':'HO, Central Warehouse and five restaurants; management P&L dimension.',
    'default_applicability':'optional'})
analytics = {}
for code, name in [('HO','Head Office')] + [(c,n) for n,c in branch_specs]:
    analytics[code] = env['account.analytic.account'].create({'name':name,'code':code,
        'plan_id':plan.id,'company_id':False})
    company = root if code == 'HO' else branches[code]
    env['account.analytic.distribution.model'].create({'company_id':company.id,
        'analytic_distribution':{str(analytics[code].id):100}})

# Require a unit on P&L lines, leaving bank/receivable/payable lines optional.
pnl_accounts = env['account.account'].search([('company_ids','in',root.ids),
    ('account_type','in',['income','income_other','expense','expense_direct_cost','expense_depreciation'])])
for account in pnl_accounts:
    for domain in ['invoice','bill','general']:
        env['account.analytic.applicability'].create({'analytic_plan_id':plan.id,
            'company_id':root.id,'business_domain':domain,'account_prefix':account.code,
            'applicability':'mandatory'})

bank = env['account.journal'].search([('company_id','=',root.id),('type','=','bank')],limit=1)
bank.write({'name':'BPI','code':'BPI','default_sheet_mapping_id':env.ref('somot_bank_import.bpi_bizlink_xls_mapping').id})
for name, code in [('BDO','BDO'),('PNB','PNB'),('GCash','GCASH')]:
    env['account.journal'].create({'name':name,'code':code,'type':'bank','company_id':root.id})
cash = env['account.journal'].search([('company_id','=',root.id),('type','=','cash')])
cash.write({'name':'HO Cash'})
allocation_journal = env['account.journal'].create({'name':'HO Management Fee Allocation',
    'code':'HOAL','type':'general','company_id':root.id})
allocation_account = env['account.account'].create({'name':'HO Management Cost Allocation',
    'code':'699900','account_type':'expense','company_ids':[Command.set(root.ids)]})
env['account.analytic.applicability'].create({'analytic_plan_id':plan.id,'company_id':root.id,
    'business_domain':'general','account_prefix':allocation_account.code,'applicability':'mandatory'})
env['account.analytic.distribution.model'].search([]).write({
    'account_prefix':', '.join((pnl_accounts | allocation_account).mapped('code'))})

# Non-fiscal price references for internal supply; no fabricated prices or markups.
for name in ['SO MOT Internal Supply - PHP','SO MOT Franchise - PHP']:
    env['product.pricelist'].create({'name':name,'currency_id':root.currency_id.id,
                                   'company_id':root.id})

# Shared transit supports two separate warehouse acknowledgements without PO/SO.
transit = env['stock.location'].create({'name':'SO MOT Internal Transit','usage':'transit','company_id':False})
dispatch_types, receipt_types = {}, {}
for name, code in branch_specs:
    wh = warehouses[code]
    if code == 'CWH':
        operation = env['stock.picking.type'].create({'name':'Internal Supply Dispatch',
            'code':'internal','sequence_code':'SUP','warehouse_id':wh.id,'company_id':branches[code].id,
            'default_location_src_id':wh.lot_stock_id.id,'default_location_dest_id':transit.id})
        dispatch_types[code] = operation.id
    else:
        operation = env['stock.picking.type'].create({'name':'Receive from CWH',
            'code':'internal','sequence_code':'CWR','warehouse_id':wh.id,'company_id':branches[code].id,
            'default_location_src_id':transit.id,'default_location_dest_id':wh.lot_stock_id.id})
        receipt_types[code] = operation.id

# Retain existing credentials, never expose or reset passwords.
admin = env.ref('base.user_admin')
group_ids = [env.ref(x).id for x in ['base.group_system','account.group_account_manager',
    'account.group_account_user','analytic.group_analytic_accounting','stock.group_stock_manager',
    'purchase.group_purchase_manager','sales_team.group_sale_manager','stock.group_stock_multi_locations']]
all_companies = root | sum(branches.values(), env['res.company'])
for row in data['users']:
    if row['is_admin']:
        user = admin
        user.write({'name':row['name'],'login':row['login'],'email':row['email'],
            'company_id':root.id,'company_ids':[Command.set(all_companies.ids)],
            'group_ids':[Command.link(g) for g in group_ids]})
    else:
        branch = next((b for b in branches.values() if b.name in row['company_name']),None)
        assert branch, 'User branch could not be resolved'
        user = env['res.users'].with_context(no_reset_password=True).create({
            'name':row['name'],'login':row['login'],'email':row['email'],'active':row['active'],
            'company_id':branch.id,'company_ids':[Command.set(branch.ids)],
            'group_ids':[Command.set([env.ref('base.group_user').id,
                env.ref('stock.group_stock_user').id,env.ref('purchase.group_purchase_user').id])]})
    if row['password_hash']:
        env.cr.execute('UPDATE res_users SET password=%s WHERE id=%s',[row['password_hash'],user.id])
        user.invalidate_recordset(['password'])

env.cr.commit()
result = {'root_id':root.id,'branches':{c:b.id for c,b in branches.items()},
    'warehouses':{c:w.id for c,w in warehouses.items()},'analytic_plan_id':plan.id,
    'analytic_accounts':{c:a.id for c,a in analytics.items()},'allocation_journal_id':allocation_journal.id,
    'allocation_account_id':allocation_account.id,'transit_id':transit.id,
    'dispatch_types':dispatch_types,'receipt_types':receipt_types,
    'products_transferred':len(product_map),'suppliers_transferred':supplier_count}
(out/'seed_complete.json').write_text(json.dumps(result,indent=2))
print('SETUP COMPLETE',json.dumps(result))

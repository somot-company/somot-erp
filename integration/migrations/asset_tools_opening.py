"""Company-mapped asset/tools opening migration; payload stays outside Git.
Call migrate_opening(env, payload) in Odoo shell. Caller owns commit/rollback.
No invoice, payment or depreciation accounting entries are imported.
"""
from datetime import date
from collections import Counter
from odoo import Command


def migrate_opening(env, payload):
    assert env.cr.dbname in ('somot_staging','somot_production'), 'Wrong target database'
    assert payload['schema']==1 and payload['cutoff']=='2026-12-01'
    companies=env['res.company'].sudo().search([])
    E=env(user=2,context=dict(env.context,allowed_company_ids=companies.ids,
        tracking_disable=True,mail_create_nosubscribe=True,mail_post_autofollow=False,mail_notify_force_send=False))
    companies=E['res.company'].search([])
    def company(name):
        result=companies.filtered(lambda c:c.name==name)
        assert len(result)==1,('Company missing/ambiguous',name)
        return result
    Profile=E['account.asset.profile'].with_context(active_test=False)
    Asset=E['account.asset'];Product=E['product.template'];Quant=E['stock.quant']
    defaults={};profiles={};created=Counter()
    before_moves=E['account.move'].search_count([])
    before_purchases=E['purchase.order'].search_count([])
    for row in sorted(payload['profiles'],key=lambda r:company(r['company']).id):
        c=company(row['company']);Accounts=E['account.account'].with_company(c)
        def account(code):
            found=Accounts.search([('company_ids','in',c.root_id.ids),('code','=',code)])
            assert len(found)==1,('Account missing/ambiguous',c.name,code)
            return found
        aa=account(row['asset_account']);ad=account(row['depreciation_account']);ae=account(row['expense_account'])
        defaults.setdefault(aa.id,(aa,aa.asset_profile_id.id or False))
        journal=E['account.journal'].search([('company_id','=',c.id),('code','=',row['journal']),('type','=','general')])
        groups=E['account.asset.group'].search([('company_id','=',c.id),('code','in',row['groups'])])
        assert len(journal)==1 and len(groups)==len(row['groups'])
        fields=['note','method','method_time','method_number','method_period','prorata','days_calc','use_leap_years','salvage_type','salvage_value','open_asset','asset_product_item','allow_reversal']
        vals={k:row[k] for k in fields}
        vals.update(name=row['name'],company_id=c.id,account_asset_id=aa.id,account_depreciation_id=ad.id,
                    account_expense_depreciation_id=ae.id,journal_id=journal.id,group_ids=[Command.set(groups.ids)])
        p=Profile.search([('company_id','=',c.id),('name','=',row['name'])]);assert len(p)<=1
        if not p:
            p=Profile.with_company(c).create(vals);created['profiles']+=1
        else:
            assert all(p[k]==row[k] for k in fields if k!='note'),('Existing profile differs',row['name'],c.name)
            assert p.account_asset_id==aa and p.account_depreciation_id==ad and p.account_expense_depreciation_id==ae and p.journal_id==journal
        profiles[(c.id,row['name'])]=p
    for aa,old in defaults.values():
        if aa.asset_profile_id.id!=old:aa.write({'asset_profile_id':old})
    cutoff=date.fromisoformat(payload['cutoff']);asset_ids=[]
    for index,row in enumerate(payload['assets'],1):
        c=company(row['company']);currency=c.currency_id;p=profiles[(c.id,row['profile'])]
        a=Asset.search([('company_id','=',c.id),('code','=',row['code'])]);assert len(a)<=1
        if not a:
            a=Asset.with_company(c).create(dict(name=row['name'],code=row['code'],company_id=c.id,profile_id=p.id,
                purchase_value=row['cost'],salvage_value=row['salvage'],date_start=row['start'],note=row['note'],
                analytic_distribution=row.get('analytic_distribution') or False))
            a.compute_depreciation_board()
            lines=a.depreciation_line_ids.filtered(lambda l:l.type=='depreciate').sorted(lambda l:(l.line_date,l.id))
            assert len(lines)==len(row['schedule']),('Schedule length differs',a.code)
            for line,source in zip(lines,row['schedule']):
                assert str(line.line_date)==source['date'] and currency.is_zero(line.amount-source['amount']),('Schedule differs',a.code,str(line.line_date))
            lines.filtered(lambda l:l.line_date<cutoff).write({'init_entry':True})
            if row['state']!='draft':a.validate()
            created['assets']+=1
        assert a.name==row['name'] and a.profile_id==p and str(a.date_start)==row['start']
        assert currency.is_zero(a.purchase_value-row['cost']) and currency.is_zero(a.value_depreciated-row['opening']) and currency.is_zero(a.value_residual-row['residual']),('Asset opening mismatch',a.code)
        assert a.state==row['state'] and not a.depreciation_line_ids.filtered('move_id')
        asset_ids.append(a.id)
        if index%80==0:print('ASSETS_VALIDATED',index,flush=True)
    categories=E['product.category'].search([('name','=','Kitchen Tools'),('parent_id.name','=','SO MOT Tools & Equipment')])
    assert len(categories)==1 and categories.property_valuation=='periodic'
    # Activating this policy also removes buying/selling from existing shared tools,
    # while preserving their costs, quantities and historic documents.
    categories.write({'somot_count_only':True})
    products=[];pending=Quant.browse()
    for row in payload['tools']:
        c=company(row['company']);warehouses=E['stock.warehouse'].search([('company_id','=',c.id)])
        assert len(warehouses)==1,('Warehouse missing/ambiguous',c.name)
        location=warehouses.lot_stock_id
        assert categories.with_company(c).property_valuation=='periodic'
        key='opening202612_'+row['key'];p=E.ref('__import__.'+key,raise_if_not_found=False)
        if not p:
            assert not Product.with_context(active_test=False).search([('company_id','=',c.id),('name','=',row['name'])]),('Unmapped existing product',c.name,row['name'])
            units=E['uom.uom'].search([('name','=',row['uom'])]);assert len(units)==1
            p=Product.with_company(c).create(dict(name=row['name'],company_id=c.id,categ_id=categories.id,
                type='consu',is_storable=True,tracking='none',uom_id=units.id,sale_ok=False,purchase_ok=False,
                list_price=0,standard_price=row['cost'],description=row['description'],default_code=False))
            E['ir.model.data'].create(dict(module='__import__',name=key,model='product.template',res_id=p.id,noupdate=True))
            pending|=Quant.with_company(c).with_context(inventory_mode=True).create(dict(product_id=p.product_variant_id.id,location_id=location.id,inventory_quantity=row['quantity']))
            created['tools']+=1
        assert p.company_id==c and p.name==row['name'] and p.categ_id==categories and p.is_storable
        assert not p.sale_ok and not p.purchase_ok and not p.list_price and not p.default_code
        assert abs(p.with_company(c).standard_price-row['cost'])<.000001
        products.append((p,location,row['quantity']))
    for c in pending.company_id:
        company_quants=pending.filtered(lambda q:q.company_id==c).with_company(c)
        result=company_quants.with_context(inventory_mode=True,inventory_name='December 2026 tools opening balance').action_apply_inventory()
        assert not result or result is True,result
    for p,location,qty in products:
        stock=sum(Quant.search([('product_id','=',p.product_variant_id.id),('location_id','child_of',location.id)]).mapped('quantity'))
        assert abs(stock-qty)<.000001,('Opening stock mismatch',p.name,stock,qty)
    assert E['account.move'].search_count([])==before_moves,'Unexpected journal entries'
    assert E['purchase.order'].search_count([])==before_purchases,'Unexpected purchase orders'
    assets=Asset.browse(asset_ids)
    return dict(database=env.cr.dbname,created=dict(created),profiles=len(profiles),assets=len(assets),tools=len(products),
        asset_cost=round(sum(assets.mapped('purchase_value')),2),opening=round(sum(assets.mapped('value_depreciated')),2),
        residual=round(sum(assets.mapped('value_residual')),2),units=sum(q for p,l,q in products),
        asset_states=dict(Counter(assets.mapped('state'))),journal_entries_created=0)

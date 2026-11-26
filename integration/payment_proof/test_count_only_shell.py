import unittest
if 'env' not in globals():
    raise unittest.SkipTest('Requires explicit Odoo UAT shell; not an isolated unit test.')
# Run in UAT Odoo shell. Test data rolled back.
from odoo import fields
from odoo.exceptions import UserError
assert env.cr.dbname=='somot_uat_20261120'
E=env(user=2,context=dict(env.context,allowed_company_ids=[22],mail_notify_force_send=False,tracking_disable=True))
P=E['product.template'];category=E['product.category'].browse(21)
p=P.with_context(default_categ_id=21).create({'name':'Count Only regression','company_id':22,
 'type':'consu','is_storable':True,'standard_price':12,'sale_ok':True,'purchase_ok':True,'list_price':99})
assert p.somot_count_only and not p.sale_ok and not p.purchase_ok and p.list_price==0
p.write({'sale_ok':True,'purchase_ok':True,'list_price':100})
assert not p.sale_ok and not p.purchase_ok and p.list_price==0 and p.standard_price==12
company=E.company
warehouse=E['stock.warehouse'].search([('company_id','=',22)],limit=1)
sheet=E['somot.inventory.sheet'].create({'company_id':22,'warehouse_id':warehouse.id,
 'date':fields.Date.today(),'scope':'monthly','supplier_id':(company.somot_inventory_supplier_id or company.partner_id).id})
sheet._load_products()
line=sheet.line_ids.filtered(lambda l:l.product_id==p.product_variant_id)
assert len(line)==1,'Count Only tools disappeared from the worksheet'
try:
 with env.cr.savepoint():line.write({'order_qty':1})
except UserError:pass
else:raise AssertionError('Count Only order quantity was accepted')
line.invalidate_recordset()
assert line.order_qty==0
line.write({'counted':True,'count_qty':3})
before=E['purchase.order'].search_count([]);moves=E['account.move'].search_count([])
sheet.action_submit()
assert E['purchase.order'].search_count([])==before
assert E['account.move'].search_count([])==moves
assert sheet.state=='submitted'
E['product.template'].get_view(view_id=E.ref('product.product_template_only_form_view').id,type='form')
env.cr.rollback()
print('PASS: create/default category enforcement, re-enable protection, count-sheet inclusion, ordering rejection, count submission without PO/GL, product form; rolled back')

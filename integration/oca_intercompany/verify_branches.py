"""Run with Odoo shell on the test database only. All changes roll back."""
from odoo import Command, fields

assert env.cr.dbname == 'somot_oca_test_20261105', 'Test database required'
companies = env['res.company'].sudo().search([])
central = companies.filtered(lambda c: c.name == 'So Mot - Central Warehouse')
parent = companies.filtered(lambda c: c.name == 'So Mot Vietnamese Cuisine Restaurants')
branches = companies.filtered(lambda c: c.parent_id == parent)
assert len(central) == 1 and len(branches) == 5
companies.write({'intercompany_invoicing': False, 'invoice_auto_validation': False,
                 'so_from_po': False, 'sale_auto_validation': False})
central.write({'so_from_po': True, 'intercompany_sale_user_id': env.ref('base.user_admin').id})
product = env['product.product'].sudo().create({
    'name': 'SO MOT intercompany test ingredient', 'type': 'consu',
    'is_storable': True, 'company_id': False, 'sale_ok': True,
    'purchase_ok': True, 'list_price': 15,
})
all_ids = companies.ids
central_wh = env['stock.warehouse'].sudo().search([('company_id', '=', central.id)])
env['stock.quant'].sudo().with_company(central)._update_available_quantity(
    product, central_wh.lot_stock_id, 100,
)
for branch in branches:
    warehouse = env['stock.warehouse'].sudo().search([('company_id', '=', branch.id)])
    assert len(warehouse) == 1
    user = env['res.users'].sudo().with_context(no_reset_password=True).create({
        'name': 'Test branch requester ' + branch.name,
        'login': 'somot-test-branch-' + str(branch.id),
        'company_id': branch.id, 'company_ids': [Command.set([branch.id])],
        'group_ids': [Command.set([env.ref('purchase.group_purchase_user').id,
                                  env.ref('stock.group_stock_user').id])],
    })
    purchase = env['purchase.order'].with_user(user).with_context(
        allowed_company_ids=[branch.id], tracking_disable=True,
        mail_create_nosubscribe=True,
    ).create({
        'partner_id': central.partner_id.id, 'company_id': branch.id,
        'picking_type_id': warehouse.in_type_id.id,
        'order_line': [Command.create({
            'product_id': product.id, 'name': product.name,
            'product_qty': 3, 'product_uom_id': product.uom_id.id,
            'price_unit': 15, 'date_planned': fields.Datetime.now(),
        })],
    })
    purchase.button_confirm()
    purchase_admin = purchase.sudo().with_context(allowed_company_ids=all_ids)
    sale = purchase_admin.intercompany_sale_order_id
    assert sale and sale.company_id == central, 'Missing Central SO'
    assert sale.state == 'draft', 'Central approval must remain manual'
    assert sale.warehouse_id.company_id == central, 'Wrong source warehouse'
    assert purchase_admin.picking_ids and all(
        p.company_id == branch and p.picking_type_id == warehouse.in_type_id
        for p in purchase_admin.picking_ids
    ), 'Wrong branch receipt'
    assert sale.partner_shipping_id == branch.partner_id, 'Wrong delivery address'
    sale.action_confirm()
    assert sale.picking_ids and all(p.company_id == central for p in sale.picking_ids)
    assert sum(sale.order_line.mapped('product_uom_qty')) == 3
    assert not sale.invoice_ids and not purchase_admin.invoice_ids
    for picking in sale.picking_ids:
        picking.action_assign()
        for move in picking.move_ids:
            move.quantity = move.product_uom_qty
            move.picked = True
        picking.button_validate()
        assert picking.state == 'done', 'Warehouse delivery not completed'
    assert all(p.state != 'done' for p in purchase_admin.picking_ids), 'Receipt must remain manual'
    for picking in purchase_admin.picking_ids:
        for move in picking.move_ids:
            move.quantity = move.product_uom_qty
            move.picked = True
        picking.button_validate()
        assert picking.state == 'done', 'Branch receipt not completed'
    stock = env['stock.quant'].sudo().search([
        ('product_id', '=', product.id), ('location_id', '=', warehouse.lot_stock_id.id),
    ])
    assert sum(stock.mapped('quantity')) == 3, 'Branch stock did not increase'
    print('PASS branch', branch.name, 'PO->SO; manual approval; completed delivery + receipt; branch stock +3; no invoices')
env.cr.rollback()
print('ALL 5 BRANCH WORKFLOWS PASSED; TEST CHANGES ROLLED BACK')

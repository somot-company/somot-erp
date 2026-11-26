import unittest
if 'env' not in globals():
    raise unittest.SkipTest('Requires explicit Odoo UAT shell; not an isolated unit test.')
# Run in Odoo shell on UAT; all changes are rolled back.
from odoo.exceptions import AccessError, UserError
import base64
assert env.cr.dbname == 'somot_uat_20261120'
ctx = dict(env.context, allowed_company_ids=env['res.company'].search([]).ids)
Sale = env['sale.order'].with_context(ctx)
sale = Sale.browse(26)
order = sale.auto_purchase_order_id
assert order and order._receipt_case_has_shortage()
print('TEST_ORDER', order.name, sale.name)
before = [(l.id, l.product_qty, l.qty_received, l.qty_invoiced) for l in order.order_line]
accounting = [(i.id, i.amount_total, i.amount_residual, i.state) for i in sale.invoice_ids]
W = env['somot.receipt.case.wizard'].with_context(ctx)
def apply(op, seller=False, files=False):
    wizard = W.create({'purchase_id':order.id,'sale_id':sale.id if seller else False,
                       'operation':op,'note':'UAT regression: delivery quantity review'})
    if files:
        attachment=env['ir.attachment'].create({'name':'proof.png','raw':base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII='),
                    'res_model':wizard._name,'res_id':wizard.id})
        wizard.attachment_ids = attachment
    wizard.action_apply()
    return wizard

def denied(fn):
    try:
        with env.cr.savepoint(): fn()
    except (UserError, AccessError): return
    raise AssertionError('Expected workflow/access rejection')

denied(lambda:order.write({'somot_receipt_case_state':'closed'}))
apply('report');assert order.somot_receipt_case_state=='reported'
denied(lambda:apply('report'))
denied(lambda:apply('accept'))
denied(lambda:apply('dispute',True))
apply('dispute',True,True);assert order.somot_receipt_case_state=='disputed'
denied(lambda:apply('close'))
denied(lambda:apply('received'))
apply('accept',True);assert order.somot_receipt_case_state=='accepted'
apply('backorder');assert order.somot_receipt_case_state=='backorder'
assert before == [(l.id,l.product_qty,l.qty_received,l.qty_invoiced) for l in order.order_line]
assert accounting == [(i.id,i.amount_total,i.amount_residual,i.state) for i in sale.invoice_ids]
# Supplier can view the wizard while only the supplying company is active.
seller_wizard=W.with_context(allowed_company_ids=[sale.company_id.id]).create({
 'purchase_id':order.id,'sale_id':sale.id,'operation':'accept','note':'Access check'})
assert seller_wizard.summary and seller_wizard.supplier_side
seller_wizard.read(['purchase_id','case_state','summary','supplier_side'])
# A forged SO link never grants access to another branch PO.
other=Sale.browse(25).auto_purchase_order_id
bad=W.create({'purchase_id':other.id,'sale_id':sale.id,'operation':'accept','note':'Invalid link'})
denied(lambda:bad.action_apply())
# Agreement closure is a separate reviewed outcome, never a stock/payment mutation.
order.write(order._private_values({'somot_receipt_case_state':'accepted'}))
apply('close');assert order.somot_receipt_case_state=='closed'
# External portal suppliers must own the order and provide evidence when disputing.
order.write(order._private_values({'somot_supplier_request':True,'somot_receipt_case_state':'reported'}))
order.partner_id.commercial_partner_id.somot_supply_portal_enabled=True
portal=env['res.users'].sudo().with_context(no_reset_password=True).create({
 'name':'Receipt regression portal','login':'__receipt_regression_portal',
 'partner_id':order.partner_id.id,'company_id':order.company_id.id,
 'company_ids':[(6,0,[order.company_id.id])],
 'group_ids':[(6,0,[env.ref('base.group_portal').id])]})
denied(lambda:order.sudo()._supplier_receipt_case_respond(env.user,'accept','Wrong owner'))
denied(lambda:order.sudo()._supplier_receipt_case_respond(portal,'dispute','Delivered full'))
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII=')
order.sudo()._supplier_receipt_case_respond(portal,'dispute','Delivery slip attached',[('proof.png',png)])
assert order.somot_receipt_case_state=='disputed'
order.sudo()._supplier_receipt_case_respond(portal,'accept','Short quantity accepted')
assert order.somot_receipt_case_state=='accepted'
assert before == [(l.id,l.product_qty,l.qty_received,l.qty_invoiced) for l in order.order_line]
assert accounting == [(i.id,i.amount_total,i.amount_residual,i.state) for i in sale.invoice_ids]
# Real non-sudo users: branch writes its PO; supplying-company salesperson reads only the linked case.
from odoo import Command
Users=env['res.users'].sudo().with_context(no_reset_password=True)
branch_user=Users.create({'name':'Receipt regression branch','login':'__receipt_regression_branch',
 'company_id':order.company_id.id,'company_ids':[Command.set(order.company_id.ids)],
 'group_ids':[Command.set([env.ref('base.group_user').id,env.ref('purchase.group_purchase_user').id])]})
seller_user=Users.create({'name':'Receipt regression seller','login':'__receipt_regression_seller',
 'company_id':sale.company_id.id,'company_ids':[Command.set(sale.company_id.ids)],
 'group_ids':[Command.set([env.ref('base.group_user').id,env.ref('sales_team.group_sale_salesman').id])]})
sale.user_id=seller_user
branch_order=order.with_user(branch_user).with_context(allowed_company_ids=order.company_id.ids)
branch_order.action_receipt_case()
seller_sale=sale.with_user(seller_user).with_context(allowed_company_ids=sale.company_id.ids)
assert seller_sale._receipt_case_purchase().id==order.id
restricted=env['somot.receipt.case.wizard'].with_user(seller_user).with_context(allowed_company_ids=sale.company_id.ids).create({
 'purchase_id':order.id,'sale_id':sale.id,'operation':'accept','note':'Restricted role check'})
restricted.read(['purchase_id','summary','case_state','supplier_side'])
denied(lambda:order.with_user(seller_user).with_context(allowed_company_ids=sale.company_id.ids).action_receipt_case())
# Combined views and portal inheritance compile against the installed registry.
for model,xmlid in [('sale.order','sale.view_order_form'),('purchase.order','purchase.purchase_order_form'),
                    ('somot.receipt.case.wizard','somot_supplier_portal.receipt_case_wizard_form')]:
    env[model].get_view(view_id=env.ref(xmlid).id,type='form')
env.ref('somot_supplier_portal.detail')._get_combined_arch()
env.cr.rollback()
print('PASS: report/dispute/evidence/accept/backorder, invalid transitions/link, stock/accounting unchanged, views; rolled back')

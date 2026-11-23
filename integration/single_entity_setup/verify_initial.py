"""Behavior checks on disposable validation database; every test record rolls back."""
from pathlib import Path
import json
import base64
from odoo import Command, fields
from odoo.exceptions import ValidationError
from odoo.tests import Form

assert env.cr.dbname == 'somot_erp_validation'
cfg = json.loads(Path('/home/jimmy/projects/somot-erp/integration/single_entity_setup/seed_complete.json').read_text())
root = env.ref('base.main_company')
assert env['res.company'].search_count([]) == 7
assert env['res.company'].search_count([('parent_id','=',False)]) == 1
assert all(c.root_id == root for c in env['res.company'].search([]))
assert root.chart_template == 'ph'
assert root.account_sale_tax_id.amount == 12
banks = env['account.journal'].search([('type','=','bank')])
assert len(banks) == 4 and set(banks.mapped('company_id').ids) == {root.id}
assert not env['ir.module.module'].search([('name','=','purchase_sale_inter_company'),('state','=','installed')])
for model in ['account.move','purchase.order','sale.order','stock.picking','stock.quant']:
    assert not env[model].search_count([]), model + ' contains test records'
admin = env.ref('base.user_admin')
dashboard = env['ir.ui.menu'].search([('action','=',
    'ir.actions.act_window,' + str(env.ref('account.open_account_journal_dashboard_kanban').id))],limit=1)
assert dashboard.id in env['ir.ui.menu'].with_user(admin)._visible_menu_ids()
assert admin.has_group('account.group_account_user')
print('PASS structure, PH/VAT defaults, 4 centralized bank journals, empty opening stock/books, Dashboard access')

# Manual HO allocation: real cost once, followed by a zero-net reclassification.
account = env['account.account'].browse(cfg['allocation_account_id'])
journal = env['account.journal'].browse(cfg['allocation_journal_id'])
bank = banks.filtered(lambda b:b.name == 'BPI')
aa = cfg['analytic_accounts']
expense = env['account.move'].create({'journal_id':journal.id,'date':fields.Date.today(),
    'ref':'VALIDATION ONLY: HO cost','line_ids':[
        Command.create({'name':'HO cost','account_id':account.id,'debit':1200,
                        'analytic_distribution':{str(aa['HO']):100}}),
        Command.create({'name':'Payment','account_id':bank.default_account_id.id,'credit':1200}),
    ]})
expense.action_post()
allocation = env['account.move'].create({'journal_id':journal.id,'date':fields.Date.today(),
    'ref':'VALIDATION ONLY: manually selected 50/30/20 allocation','line_ids':[
        Command.create({'name':'Manual split UST 50%, Pioneer 30%, CWH 20%',
                        'account_id':account.id,'debit':1200,
                        'analytic_distribution':{str(aa['UST']):50,
                                                 str(aa['PIO']):30,
                                                 str(aa['CWH']):20}}),
        Command.create({'name':'Release HO allocation','account_id':account.id,'credit':1200,
                        'analytic_distribution':{str(aa['HO']):100}}),
    ]})
allocation.action_post()
assert sum(allocation.line_ids.mapped('balance')) == 0
assert sum(env['account.move.line'].search([('account_id','=',account.id),('parent_state','=','posted')]).mapped('balance')) == 1200
analytic_lines = env['account.analytic.line'].search([('move_line_id','in',(expense|allocation).line_ids.ids)])
analytic_field = env['account.analytic.plan'].browse(cfg['analytic_plan_id'])._column_name()
def analytic_total(code):
    return round(sum(analytic_lines.filtered(lambda l:l[analytic_field].id==aa[code]).mapped('amount')),2)
assert analytic_total('HO') == 0
assert analytic_total('UST') == -600
assert analytic_total('PIO') == -360
assert analytic_total('CWH') == -240
print('PASS manual fee split 50/30/20; HO released; branch P&L correct; total company expense remains 1200')

# Actual BPI format is imported only into this disposable database.
raw = Path('/mnt/c/Users/IT SO MOT/Downloads/TRANSACTION HISTORY REPORTKEYSTONEVENTUHOA06112026095445.xls').read_bytes()
wizard = env['account.statement.import'].with_context(journal_id=bank.id).create({
    'statement_filename':'BPI-validation.xls','statement_file':base64.b64encode(raw),
    'sheet_mapping_id':env.ref('somot_bank_import.bpi_bizlink_xls_mapping').id})
wizard.import_file_button()
lines = env['account.bank.statement.line'].search([('journal_id','=',bank.id)])
assert len(lines) == 9 and round(sum(lines.mapped('amount')),2) == 52533.83
assert not any(lines.mapped('is_reconciled'))
print('PASS BPI import at central journal: 9 positive transactions, no automatic reconciliation')

# HO bank receipt reconciles a restaurant invoice under the same legal root.
branch = env['res.company'].browse(cfg['branches']['UST'])
customer = env['res.partner'].create({'name':'Validation only customer'})
sales_journal = env['account.journal'].search([('type','=','sale'),('company_id','=',root.id)],limit=1)
income = env['account.account'].search([('company_ids','in',root.ids),('account_type','=','income')],limit=1)
invoice = env['account.move'].with_company(branch).create({
    'move_type':'out_invoice','company_id':branch.id,'journal_id':sales_journal.id,
    'partner_id':customer.id,'invoice_date':fields.Date.today(),
    'invoice_line_ids':[Command.create({'name':'Branch sale','account_id':income.id,
        'quantity':1,'price_unit':100,'tax_ids':[Command.set(root.account_sale_tax_id.ids)],
        'analytic_distribution':{str(aa['UST']):100}})]})
invoice.action_post()
assert invoice.company_id == branch
bank_line = env['account.bank.statement.line'].create({'journal_id':bank.id,
    'payment_ref':'Validation only central receipt for UST','partner_id':customer.id,
    'amount':invoice.amount_total,'date':fields.Date.today()})
receivable = invoice.line_ids.filtered(lambda l:l.account_id.account_type=='asset_receivable')
with Form(bank_line,view='account_reconcile_oca.bank_statement_line_form_reconcile_view') as form:
    form.add_account_move_line_id = receivable
    assert form.can_reconcile
bank_line.reconcile_bank_line()
assert invoice.amount_residual == 0 and bank_line.is_reconciled
print('PASS central BPI reconciles UST invoice including VAT; invoice remains in UST; no second revenue entry')

# Physical supply: dispatch at CWH, then independently acknowledge at a branch.
cwh = env['stock.warehouse'].browse(cfg['warehouses']['CWH'])
ust = env['stock.warehouse'].browse(cfg['warehouses']['UST'])
product = env['product.product'].create({'name':'Validation only ingredient','type':'consu','is_storable':True})
env['stock.quant'].with_company(cwh.company_id)._update_available_quantity(product,cwh.lot_stock_id,100)
def transfer(company, picking_type_id, source, destination):
    picking = env['stock.picking'].with_company(company).create({
        'picking_type_id':picking_type_id,'location_id':source.id,'location_dest_id':destination.id,
        'company_id':company.id,'origin':'VALIDATION ONLY','move_ids':[Command.create({
            'product_id':product.id,'product_uom':product.uom_id.id,
            'product_uom_qty':20,'location_id':source.id,'location_dest_id':destination.id,
            'company_id':company.id})]})
    picking.action_confirm(); picking.action_assign()
    for move in picking.move_ids:
        move.quantity=20; move.picked=True
    picking.button_validate()
    assert picking.state == 'done'
    return picking
transit = env['stock.location'].browse(cfg['transit_id'])
transfer(cwh.company_id,cfg['dispatch_types']['CWH'],cwh.lot_stock_id,transit)
transfer(ust.company_id,cfg['receipt_types']['UST'],transit,ust.lot_stock_id)
def quantity(location):
    return sum(env['stock.quant'].search([('product_id','=',product.id),('location_id','=',location.id)]).mapped('quantity'))
assert quantity(cwh.lot_stock_id) == 80 and quantity(ust.lot_stock_id) == 20 and quantity(transit) == 0
print('PASS internal dispatch/receipt: CWH 100->80, UST 0->20, transit cleared; no intercompany PO/SO required')
env.cr.rollback()
print('ALL VALIDATION CHANGES ROLLED BACK')

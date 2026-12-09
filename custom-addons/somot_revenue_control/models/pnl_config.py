from odoo import api,fields,models
from odoo.exceptions import ValidationError

PNL_CATEGORIES=[('sales','Sales'),('deductions','Sales Deductions'),
 ('cogs_processed','COGS — Processed Products'),('cogs_bread','COGS — Bread'),('cogs_vegetables','COGS — Vegetables'),
 ('cogs_beverages','COGS — Beverages'),('cogs_groceries','COGS — Groceries'),('cogs_condiments','COGS — Condiments'),
 ('cogs_packaging','COGS — Take-out Materials'),('cogs_other','COGS — Other'),
 ('labor','Labor Costs'),('marketing','Marketing'),('sales_expense','Sales Expenses'),('rental','Rental'),('utilities','Utilities'),
 ('management_fee','Management Fees'),('depreciation','Depreciation'),('operating_supplies','Operating Supplies'),('other_expense','Other Expenses'),
 ('other_income','Other Income'),('interest','Interest Expense'),('income_tax','Corporate Income Tax')]
COGS=[code for code,name in PNL_CATEGORIES if code.startswith('cogs_')]
OPEX=['labor','marketing','sales_expense','rental','utilities','management_fee','depreciation','operating_supplies','other_expense']

class PnlCompany(models.Model):
 _inherit='res.company'
 somot_pnl_source=fields.Selection([('ledger','Posted accounting'),('management','Confirmed So Mot Revenue + other posted accounting')],default='ledger',string='P&L Sales Source',help='Configured at the root company; branches inherit their parent root policy.')
 somot_pnl_analytic_id=fields.Many2one('account.analytic.account',string='P&L Unit Analytic',ondelete='restrict')
 somot_pnl_internal_cost_timing=fields.Selection([('bill','Expense internal goods on posted bill'),('consumption','Inventory / consumption accounting — review consolidation')],default='bill',string='Internal Goods Cost Basis',help='Configured at the root company; branches use that same policy.')

 @api.constrains('somot_pnl_analytic_id','active')
 def _check_pnl_analytic_unique(self):
  for company in self.filtered(lambda c:c.active and c.somot_pnl_analytic_id):
   if self.search_count([('id','!=',company.id),('active','=',True),('somot_pnl_analytic_id','=',company.somot_pnl_analytic_id.id)]):
    raise ValidationError('Assign a unit analytic to only one active company/branch.')

class PnlAccount(models.Model):
 _inherit='account.account'
 somot_pnl_category=fields.Selection(PNL_CATEGORIES,string='Management P&L Category',help='Optional report classification; does not change ledger balances.')

class PnlProductCategory(models.Model):
 _inherit='product.category'
 somot_pnl_cost_category=fields.Selection([(code,name) for code,name in PNL_CATEGORIES if code.startswith('cogs_')],string='Management P&L COGS Group')

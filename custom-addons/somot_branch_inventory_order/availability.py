from odoo import _, api, fields, models, Command
from odoo.fields import Domain
from odoo.exceptions import AccessError, UserError

BRANCHES = [('somot_inventory_enabled', '=', True)]
OPTIONS = [('keep', 'No change'), ('allow', 'Allow'), ('hide', 'Disable')]
SETTINGS = {'somot_no_count_ids', 'somot_no_order_ids'}


class ProductTemplate(models.Model):
    _inherit = 'product.template'

    somot_no_count_ids = fields.Many2many(
        'res.company', 'sm_product_no_count_rel', 'template_id', 'company_id',
        string='Disable inventory count at', domain=BRANCHES, copy=False)
    somot_no_order_ids = fields.Many2many(
        'res.company', 'sm_product_no_order_rel', 'template_id', 'company_id',
        string='Disable ordering at', domain=BRANCHES, copy=False)

    def _check_availability_access(self, vals):
        if SETTINGS.intersection(vals) and not (self.env.su or self.env.user.has_group('base.group_system')):
            raise AccessError(_('Only administrators can change branch availability.'))

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            self._check_availability_access(vals)
        return super().create(vals_list)

    def write(self, vals):
        self._check_availability_access(vals)
        return super().write(vals)


class ProductActions(models.Model):
    _inherit = 'ir.actions.act_window'

    def _get_action_dict(self):
        action = super()._get_action_dict()
        # Scope the display filter to product menus, never to historical document reads.
        if action.get('res_model') == 'product.template' and not action.get('domain'):
            company = self.env.company
            if company.somot_inventory_enabled and self.id in {
                self.env.ref(x).id for x in ('product.product_template_action_all',
                    'product.product_template_action', 'stock.product_template_action_product')
            }:
                action['domain'] = ['|', ('somot_no_count_ids', 'not in', [company.id]),
                                    ('somot_no_order_ids', 'not in', [company.id])]
        return action


class Availability(models.TransientModel):
    _name = 'somot.branch.availability'
    _description = 'Manage Branch Availability'

    product_ids = fields.Many2many('product.template', required=True,
        default=lambda self: self.env.context.get('active_ids', []))
    branch_ids = fields.Many2many('res.company', required=True, domain=BRANCHES)
    inventory = fields.Selection(OPTIONS, default='keep', required=True)
    ordering = fields.Selection(OPTIONS, default='keep', required=True)

    def action_apply(self):
        self.ensure_one()
        self.check_access('write')
        if not self.product_ids or not self.branch_ids or self.branch_ids.filtered(lambda b: not b.somot_inventory_enabled):
            raise UserError(_('Select products and inventory branches.'))
        vals = {}
        for field, option in [('somot_no_count_ids', self.inventory), ('somot_no_order_ids', self.ordering)]:
            if option != 'keep':
                change = Command.link if option == 'hide' else Command.unlink
                vals[field] = [change(b.id) for b in self.branch_ids]
        if not vals:
            raise UserError(_('Choose a change for Inventory or Ordering.'))
        self.product_ids.write(vals)
        return {'type': 'ir.actions.client', 'tag': 'reload'}


class BranchSheet(models.Model):
    _inherit = 'somot.inventory.sheet'

    @api.model
    def _available_goods(self, company, category_id=False, monthly=False):
        domain = [('type', '=', 'consu'), ('active', '=', True),
                  ('company_id', 'in', [False, company.id]),
                  '|', '|', ('purchase_ok', '=', True), ('sale_ok', '=', True), ('somot_count_only', '=', True)]
        if category_id:
            domain.append(('categ_id', '=', category_id))
        goods = self.env['product.product'].with_company(company).search(domain)
        if monthly:
            return goods
        return goods.filtered(lambda p: company not in p.somot_no_count_ids or
                              (not p.somot_count_only and company not in p.somot_no_order_ids))

    def _is_closing_count(self):
        self.ensure_one()
        return 'monthly_closing_ids' in self._fields and bool(self.monthly_closing_ids)

    def action_submit(self):
        self.line_ids.filtered(lambda l: l.counted or l.count_qty or l.order_qty)._validate_branch_availability()
        return super().action_submit()


class BranchLine(models.Model):
    _inherit = 'somot.inventory.line'

    @api.constrains('product_id', 'sheet_id', 'counted', 'count_qty', 'order_qty')
    def _validate_branch_availability(self):
        for line in self:
            p, sheet = line.product_id, line.sheet_id
            branch = sheet.company_id
            if line.order_qty and branch in p.somot_no_order_ids:
                raise UserError(_('Ordering disabled for %s. Clear the order quantity.', p.display_name))
            if branch in p.somot_no_count_ids and not sheet._is_closing_count():
                if line.counted or line.count_qty or p.somot_count_only or branch in p.somot_no_order_ids:
                    raise UserError(_('Counting disabled for %s. Clear the count or remove the row.', p.display_name))


class Purchase(models.Model):
    _inherit = 'purchase.order'

    def _get_product_catalog_domain(self):
        return super()._get_product_catalog_domain() & Domain('somot_no_order_ids', 'not in', self.company_id.ids)

    def button_confirm(self):
        self.filtered(lambda o: o.state in ('draft', 'sent')).order_line._check_branch_order()
        return super().button_confirm()


class PurchaseLine(models.Model):
    _inherit = 'purchase.order.line'

    @api.constrains('product_id', 'order_id', 'product_qty')
    def _check_branch_order(self):
        for line in self:
            if line.product_id and line.order_id.company_id in line.product_id.somot_no_order_ids:
                raise UserError(_('Ordering disabled for %s at %s.', line.product_id.display_name, line.order_id.company_id.name))

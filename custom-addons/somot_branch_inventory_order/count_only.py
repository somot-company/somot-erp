from odoo import api, fields, models, _
from odoo.exceptions import UserError


class CountCategory(models.Model):
    _inherit = 'product.category'
    somot_count_only = fields.Boolean('Count Only', help='Physical count and reference value only; no purchase or sale.')

    def write(self, vals):
        result = super().write(vals)
        if 'somot_count_only' in vals or 'parent_id' in vals:
            self.env['product.template'].invalidate_model(['somot_count_only'])
            products=self.env['product.template'].search([('categ_id','child_of',self.ids)])
            products.filtered('somot_count_only').write({'sale_ok':False,'purchase_ok':False,'list_price':0})
        return result


class CountProduct(models.Model):
    _inherit = 'product.template'
    somot_count_only = fields.Boolean('Count Only', compute='_compute_count_only', search='_search_count_only')

    @api.depends('categ_id', 'categ_id.parent_path', 'categ_id.somot_count_only')
    def _compute_count_only(self):
        flagged=self.env['product.category'].search([('somot_count_only','=',True)])
        ids=set(flagged.ids)
        for product in self:
            product.somot_count_only=bool(ids.intersection(int(i) for i in (product.categ_id.parent_path or '').split('/') if i))

    def _search_count_only(self, operator, value):
        if operator not in ('=','!='):return NotImplemented
        positive=bool(value) if operator=='=' else not bool(value)
        categories=self.env['product.category'].search([('somot_count_only','=',True)])
        return [('categ_id','child_of' if positive else 'not child_of',categories.ids)]

    @api.model_create_multi
    def create(self, vals_list):
        categories=self.env['product.category'].search([('somot_count_only','=',True)])
        count_categories=set(self.env['product.category'].search([('id','child_of',categories.ids)]).ids)
        for vals in vals_list:
            category_id=vals.get('categ_id',self.default_get(['categ_id']).get('categ_id'))
            if category_id in count_categories:
                vals.update(sale_ok=False,purchase_ok=False,list_price=0)
        return super().create(vals_list)

    def write(self, vals):
        vals=dict(vals)
        if 'categ_id' in vals:
            category=self.env['product.category'].browse(vals['categ_id'])
            flagged=set(self.env['product.category'].search([('somot_count_only','=',True)]).ids)
            only=bool(flagged.intersection(int(i) for i in (category.parent_path or '').split('/') if i))
            target=self if only else self.browse()
        else:
            target=self.filtered('somot_count_only')
        other=self-target
        if target:super(CountProduct,target).write(dict(vals,sale_ok=False,purchase_ok=False,list_price=0))
        if other:super(CountProduct,other).write(vals)
        return True


class CountLine(models.Model):
    _inherit = 'somot.inventory.line'

    @api.constrains('order_qty')
    def _check_count_only_order(self):
        if any(l.order_qty>0 and l.product_id.somot_count_only for l in self):
            raise UserError(_('Count Only tools cannot be ordered. Enter the physical count only.'))


class CountSheet(models.Model):
    _inherit = 'somot.inventory.sheet'

    def action_submit(self):
        if self.line_ids.filtered(lambda l:l.order_qty>0 and l.product_id.somot_count_only):
            raise UserError(_('Remove order quantities for Count Only tools before submitting.'))
        return super().action_submit()

from odoo import api, fields, models, _
from odoo.exceptions import UserError

class ProductQuickUnits(models.Model):
    _inherit='product.template'

    somot_unit_quick_locked=fields.Boolean(compute='_compute_somot_quick_unit_status')
    somot_unit_quick_status=fields.Char(string='Unit Editing',compute='_compute_somot_quick_unit_status')

    @api.depends('product_variant_ids')
    def _compute_somot_quick_unit_status(self):
        for product in self:
            used=product.with_context(active_test=False).product_variant_ids._trigger_uom_warning()
            product.somot_unit_quick_locked=used
            product.somot_unit_quick_status=_('History — use product form') if used else _('Ready for quick edit')

    @api.onchange('uom_id')
    def _somot_quick_unit_packagings(self):
        if self.env.context.get('somot_unit_quick_edit'):
            self.uom_ids-=self.uom_id

    def write(self, vals):
        if self.env.context.get('somot_unit_quick_edit') and vals.get('uom_id'):
            for product in self.filtered(lambda p:p.uom_id.id!=vals['uom_id']):
                if product.with_context(active_test=False).product_variant_ids._trigger_uom_warning():
                    raise UserError(_('This product has stock, purchase or sales history. Keep its base unit unchanged here. Open the product form to review the unit conversion warning.'))
        return super().write(vals)

    def action_somot_open_product_units(self):
        self.ensure_one()
        self.check_access('read')
        return {'type':'ir.actions.act_window','name':self.display_name,'res_model':'product.template',
                'res_id':self.id,'views':[(False,'form')],'target':'current',
                'context':dict(self.env.context,somot_unit_quick_edit=False)}

import json
from datetime import datetime, time, timedelta
import pytz
from markupsafe import Markup
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, UserError
from .models import Sheet as BaseSheet, Line as BaseLine

_TOKEN = object()


class CountCompany(models.Model):
    _inherit = 'res.company'
    somot_count_stock_enabled = fields.Boolean('Submitted counts update physical stock', default=False)


class CountSheet(models.Model):
    _inherit = 'somot.inventory.sheet'
    stock_count_enabled = fields.Boolean(related='company_id.somot_count_stock_enabled')
    stock_count_applied = fields.Boolean(readonly=True, copy=False)
    stock_count_applied_by = fields.Many2one('res.users', readonly=True, copy=False)
    stock_count_applied_at = fields.Datetime(readonly=True, copy=False)
    stock_count_move_ids = fields.One2many('stock.move', 'somot_inventory_sheet_id', readonly=True)

    @api.model_create_multi
    def create(self, vals_list):
        if any(set(vals) & {'stock_count_applied', 'stock_count_applied_by', 'stock_count_applied_at', 'stock_count_move_ids'} for vals in vals_list):
            raise AccessError('Stock application history is managed by Apply Count to Stock.')
        return super().create(vals_list)

    def write(self, vals):
        if set(vals) & {'stock_count_applied', 'stock_count_applied_by', 'stock_count_applied_at', 'stock_count_move_ids'}:
            raise AccessError('Stock application history cannot be edited directly.')
        return super().write(vals)

    def action_submit(self):
        # Submission and quantity application share one transaction: any failure
        # rolls back the count, purchase requests and stock changes together.
        result = super().action_submit()
        if self.company_id.somot_count_stock_enabled and self.line_ids.filtered('counted') and self._auto_apply_submitted_count():
            self.action_apply_submitted_count()
        return result

    def _auto_apply_submitted_count(self):
        return bool(self.date and self.date == fields.Date.context_today(self))

    def action_apply_submitted_count(self):
        """Compatibility for counts submitted before automatic application."""
        self._count_stock_access()
        # Narrow elevation after sheet ACL/company/role checks: order encoders
        # need no general permission to create arbitrary warehouse movements.
        stock_sheet = self.sudo()
        stock_sheet._apply_count_to_stock(stock_sheet._count_stock_preview())
        return True

    def _check_reset_to_draft(self):
        if self.stock_count_applied:
            return False, _('This count has been applied to physical stock. Create a new count for corrections.')
        return super()._check_reset_to_draft()

    def _count_stock_access(self):
        self.ensure_one()
        self.check_access('write')
        if not self.env.su and not self.env.user.has_group('purchase.group_purchase_user'):
            raise AccessError('Inventory & Order access is required to submit physical counts.')
        if self.company_id.id not in self.env.companies.ids or self.warehouse_id.company_id != self.company_id:
            raise AccessError('Select the worksheet company and its own warehouse.')
        if not self.company_id.somot_count_stock_enabled:
            raise UserError('Physical count application is not enabled for this branch.')
        if self.state != 'submitted' or self.stock_count_applied:
            raise UserError('Apply a submitted count once only.')
        if self.date != fields.Date.context_today(self):
            raise UserError('Only a count dated today can update current physical stock. Historical counts remain history; make a fresh count to avoid overwriting later receipts or issues.')

    def _count_stock_preview(self):
        self._count_stock_access()
        location = self.warehouse_id.lot_stock_id
        if location.usage != 'internal' or location.company_id != self.company_id:
            raise UserError('Choose a warehouse with its own internal stock location.')
        rows = self.line_ids.filtered('counted').sorted('product_id')
        if not rows:
            raise UserError('There are no counted products. Blank rows are not zero counts.')
        quants = self.env['stock.quant'].with_company(self.company_id).search([
            ('product_id', 'in', rows.product_id.ids), ('location_id', 'child_of', location.id)])
        if quants.filtered(lambda q: q.location_id != location and (q.quantity or q.reserved_quantity)):
            raise UserError('Stock is distributed across warehouse sublocations. Use location-specific native inventory counts instead.')
        if quants.filtered(lambda q: q.lot_id or q.package_id or q.owner_id):
            raise UserError('Lot, package or owner-specific stock requires a native detailed inventory count.')
        changed = self.env['stock.move'].search_count([
            ('company_id', '=', self.company_id.id), ('product_id', 'in', rows.product_id.ids),
            ('state', '=', 'done'), ('date', '>=', self.submitted_at),
            '|', ('location_id', 'child_of', location.id), ('location_dest_id', 'child_of', location.id)])
        if changed:
            raise UserError('Stock movements occurred after this count was submitted. Make a fresh count before applying stock.')
        result = []
        for row in rows:
            product = row.product_id.with_company(self.company_id)
            if not product.is_storable or product.tracking != 'none':
                raise UserError('Track inventory without lot/serial numbers for %s, or use a detailed native count.' % product.display_name)
            if product.valuation != 'periodic' or product.cost_method != 'standard':
                raise UserError('%s must use Periodic valuation and Standard Cost for quantity-only counts. No stock or accounting changes applied.' % product.display_name)
            inventory = product.property_stock_inventory
            if not inventory or inventory.usage != 'inventory':
                raise UserError('Configure the inventory adjustment location for %s.' % product.display_name)
            own = quants.filtered(lambda q: q.product_id == product and q.location_id == location)
            before = sum(own.mapped('quantity'))
            reserved = sum(own.mapped('reserved_quantity'))
            target = row.uom_id._compute_quantity(row.count_qty, product.uom_id)
            if product.uom_id.compare(target, reserved) < 0:
                raise UserError('Count for %s is below reserved stock. Resolve reservations and recount first.' % product.display_name)
            result.append({'line_id': row.id, 'product_id': product.id, 'name': product.display_name,
                           'uom': product.uom_id.name, 'before': before, 'target': target,
                           'difference': target-before, 'reserved': reserved, 'cost': product.standard_price})
        return {'sheet_id': self.id, 'location_id': location.id, 'rows': result}

    def action_review_stock_count(self):
        self.ensure_one()
        wizard = self.env['somot.inventory.stock.apply'].create({'sheet_id': self.id})
        return {'type': 'ir.actions.act_window', 'name': 'Review Physical Stock Count',
                'res_model': wizard._name, 'res_id': wizard.id, 'view_mode': 'form', 'target': 'new'}

    def _apply_count_to_stock(self, expected):
        self._count_stock_access()
        self.env.cr.execute('SELECT id FROM somot_inventory_sheet WHERE id=%s FOR UPDATE', [self.id])
        self.invalidate_recordset()
        self._count_stock_access()
        products = self.line_ids.filtered('counted').product_id.sorted('id')
        self.env.cr.execute('SELECT id FROM product_product WHERE id IN %s ORDER BY id FOR UPDATE', [tuple(products.ids)])
        quants = self.env['stock.quant'].search([('product_id','in',products.ids), ('location_id','child_of',self.warehouse_id.lot_stock_id.id)])
        if quants:
            self.env.cr.execute('SELECT id FROM stock_quant WHERE id IN %s ORDER BY id FOR UPDATE', [tuple(sorted(quants.ids))])
            quants.invalidate_recordset()
        actual = self._count_stock_preview()
        if actual != expected:
            raise UserError('Stock or count changed since review. Close this preview and review again.')
        moves = self.env['stock.move']
        Quant = self.env['stock.quant'].with_company(self.company_id)
        for row in actual['rows']:
            product = self.env['product.product'].browse(row['product_id']).with_company(self.company_id)
            inventory = product.property_stock_inventory
            if not product.uom_id.is_zero(row['difference']):
                quant = Quant.search([('product_id','=',product.id), ('location_id','=',actual['location_id']),
                                      ('lot_id','=',False), ('package_id','=',False), ('owner_id','=',False)], limit=1)
                if not quant:
                    quant = Quant.with_context(inventory_mode=True).create({'product_id':product.id, 'location_id':actual['location_id']})
                location = self.env['stock.location'].browse(actual['location_id'])
                origin, destination = (inventory,location) if row['difference'] > 0 else (location,inventory)
                vals = quant._get_inventory_move_values(abs(row['difference']), origin, destination)
                vals.update({'somot_inventory_sheet_id':self.id, 'somot_inventory_line_id':row['line_id'],
                             'inventory_name':'Quantity count / '+self.name, 'origin':self.name})
                move = self.env['stock.move'].with_company(self.company_id).with_context(somot_count_stock_token=_TOKEN).create(vals)
                move._action_done()
                if move.account_move_id or move.analytic_account_line_ids:
                    raise UserError('Quantity-only count unexpectedly produced accounting or analytic entries. Entire application rolled back.')
                moves |= move
            product.invalidate_recordset(['standard_price'])
            if product.standard_price != row['cost']:
                raise UserError('Quantity-only count unexpectedly changed cost. Entire application rolled back.')
            after = sum(Quant.search([('product_id','=',product.id), ('location_id','=',actual['location_id'])]).mapped('quantity'))
            if not product.uom_id.is_zero(after-row['target']):
                raise UserError('Physical stock did not match the reviewed count. Entire application rolled back.')
            line = self.env['somot.inventory.line'].browse(row['line_id'])
            super(BaseLine,line).write({'stock_qty_before':row['before'], 'stock_qty_after':after})
        super(BaseSheet,self).write({'stock_count_applied':True, 'stock_count_applied_by':self.env.uid,
                                     'stock_count_applied_at':fields.Datetime.now()})
        return True

    def action_stock_count_moves(self):
        self.ensure_one(); self.check_access('read')
        return {'type':'ir.actions.act_window','name':'Count Stock Movements','res_model':'stock.move',
                'view_mode':'list,form','domain':[('somot_inventory_sheet_id','=',self.id)],'context':{'create':False}}

    @api.model
    def get_workspace(self, sheet_id=False):
        data = super().get_workspace(sheet_id)
        if data.get('sheet'):
            sheet = self.browse(int(sheet_id))
            # Receipts are completed movements crossing into this warehouse,
            # never purchase-order quantities or inventory count adjustments.
            zone = pytz.timezone('Asia/Manila')
            start = zone.localize(datetime.combine(sheet.date, time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
            end = start + timedelta(days=1)
            cutoff = min(end, sheet.stock_count_applied_at or sheet.submitted_at or fields.Datetime.now())
            location = sheet.warehouse_id.lot_stock_id
            moves = self.env['stock.move'].search([
                ('company_id', '=', sheet.company_id.id), ('product_id', 'in', sheet.line_ids.product_id.ids),
                ('state', '=', 'done'), ('date', '>=', start), ('date', '<', end), ('date', '<=', cutoff),
                ('location_dest_id', 'child_of', location.id), '!', ('location_id', 'child_of', location.id),
                ('is_inventory', '=', False)])
            quants = self.env['stock.quant'].search([
                ('product_id', 'in', sheet.line_ids.product_id.ids),
                ('location_id', 'child_of', location.id), ('company_id', '=', sheet.company_id.id)])
            by_product = {line.product_id.id: line for line in sheet.line_ids}
            for row in data['sheet']['lines']:
                line = by_product[row['product_id']]
                row['received_qty'] = sum(m.product_uom._compute_quantity(m.quantity, line.uom_id)
                    for m in moves if m.product_id.id == row['product_id'])
                row['on_hand_qty'] = line.product_id.uom_id._compute_quantity(
                    sum(q.quantity for q in quants if q.product_id.id == row['product_id']), line.uom_id)
            data['sheet']['stock_location'] = location.display_name
            data['sheet']['receipt_cutoff'] = str(cutoff)
            data['sheet']['unapplied_count'] = bool(sheet.state == 'submitted' and not sheet.stock_count_applied and sheet.line_ids.filtered('counted'))
            data['sheet'].update(stock_count_enabled=sheet.stock_count_enabled, stock_count_applied=sheet.stock_count_applied,
                stock_count_applied_at=str(sheet.stock_count_applied_at or ''),
                stock_count_moves=len(sheet.stock_count_move_ids),
                can_apply_stock=bool(sheet.state=='submitted' and not sheet.stock_count_applied
                    and sheet.company_id.somot_count_stock_enabled
                    and (self.env.su or self.env.user.has_group('purchase.group_purchase_user'))))
        return data


class CountLine(models.Model):
    _inherit = 'somot.inventory.line'
    stock_qty_before = fields.Float(readonly=True, copy=False)
    stock_qty_after = fields.Float(readonly=True, copy=False)

    @api.model_create_multi
    def create(self, vals_list):
        if any(set(vals)&{'stock_qty_before','stock_qty_after'} for vals in vals_list):
            raise AccessError('Count application history cannot be supplied directly.')
        return super().create(vals_list)


class CountStockMove(models.Model):
    _inherit = 'stock.move'
    somot_inventory_sheet_id = fields.Many2one('somot.inventory.sheet', readonly=True, copy=False, ondelete='restrict', index=True)
    somot_inventory_line_id = fields.Many2one('somot.inventory.line', readonly=True, copy=False, ondelete='restrict', index=True)

    @api.model_create_multi
    def create(self, vals_list):
        if any(vals.get('somot_inventory_sheet_id') or vals.get('somot_inventory_line_id') for vals in vals_list) and self.env.context.get('somot_count_stock_token') is not _TOKEN:
            raise AccessError('Count stock movements must be created by Apply Count to Stock.')
        return super().create(vals_list)

    def write(self, vals):
        if set(vals)&{'somot_inventory_sheet_id','somot_inventory_line_id'}:
            raise AccessError('Stock count links are immutable.')
        return super().write(vals)


class CountApplyWizard(models.TransientModel):
    _name = 'somot.inventory.stock.apply'
    _description = 'Review a quantity-only physical stock count'
    sheet_id = fields.Many2one('somot.inventory.sheet', required=True, readonly=True)
    snapshot = fields.Json(readonly=True)
    preview_html = fields.Html(compute='_preview_html', sanitize=True)

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            if 'snapshot' in vals:
                raise AccessError('Preview snapshots are generated by the server.')
            vals['snapshot'] = self.env['somot.inventory.sheet'].browse(vals['sheet_id'])._count_stock_preview()
        return super().create(vals_list)

    def write(self, vals):
        raise AccessError('Reopen the review dialog to refresh the count preview.')

    @api.depends('snapshot')
    def _preview_html(self):
        for wizard in self:
            rows = Markup('').join(Markup('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>') %
                (row['name'],row['uom'],row['before'],row['target'],row['difference']) for row in (wizard.snapshot or {}).get('rows',[]))
            wizard.preview_html = Markup('<table class="table"><thead><tr><th>Product</th><th>Unit</th><th>Current Stock</th><th>Counted Stock</th><th>Change</th></tr></thead><tbody>%s</tbody></table>') % rows

    def action_apply(self):
        self.ensure_one(); self.check_access('read')
        self.sheet_id._apply_count_to_stock(self.snapshot)
        return {'type':'ir.actions.act_window_close'}

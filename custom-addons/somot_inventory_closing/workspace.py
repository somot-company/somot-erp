import calendar
from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError
from odoo.addons.somot_branch_inventory_order.models import Line as BaseLine
from odoo.addons.somot_branch_inventory_order.models import Sheet as BaseSheet

_LINK = object()
_CLOSING_TYPES = {
    'monthly': ('cogs', 'monthly', False),
    'opening': ('cogs', 'opening', False),
    'supplies_monthly': ('supplies', 'monthly', False),
    'supplies_opening': ('supplies', 'opening', False),
    'supplies_opening_expense': ('supplies', 'opening', True),
}

class CountLine(models.Model):
    _inherit = 'somot.inventory.line'

    previous_count_unit_name = fields.Char(readonly=True, copy=False)


class Closing(models.Model):
    _inherit='somot.inventory.closing'
    inventory_sheet_id=fields.Many2one('somot.inventory.sheet',readonly=True,copy=False,ondelete='restrict',check_company=True)
    _one_sheet=models.Constraint('unique(inventory_sheet_id)','This worksheet already has a closing.')
    @api.model_create_multi
    def create(self,values):
        if any(v.get('inventory_sheet_id') for v in values) and self.env.context.get('inventory_workspace_token') is not _LINK:
            raise AccessError('The workspace assigns its closing link.')
        return super().create(values)
    def write(self,values):
        if 'inventory_sheet_id' in values:raise AccessError('The inventory worksheet link is immutable.')
        return super().write(values)
    def action_close(self):
        if self.filtered(lambda c:c.inventory_sheet_id and c.inventory_sheet_id.state!='submitted'):
            raise UserError('Submit the inventory worksheet before closing its accounting valuation.')
        if self.filtered(lambda c: c.state == 'draft' and c.inventory_sheet_id._lines_with_changed_units()):
            raise UserError('Product units changed after submission. Return the worksheet for correction, refresh the list, and review costs again.')
        return super().action_close()
    def action_open_workspace(self):
        self.ensure_one()
        return self.inventory_sheet_id.action_open_workspace()

class Sheet(models.Model):
    _inherit='somot.inventory.sheet'
    monthly_closing_ids=fields.One2many('somot.inventory.closing','inventory_sheet_id',readonly=True)
    monthly_closing_state=fields.Selection([('draft','Awaiting Close'),('posted','Closed')],compute='_compute_monthly_closing_state',string='Month-end')

    @api.depends('monthly_closing_ids.state')
    def _compute_monthly_closing_state(self):
        for sheet in self:sheet.monthly_closing_state=sheet.monthly_closing_ids[:1].state if sheet.monthly_closing_ids else False

    def _workspace_closing(self):
        self.ensure_one()
        return self.monthly_closing_ids[:1]

    def _lines_with_changed_units(self):
        return self.line_ids.filtered(lambda row: row.uom_id != row.product_id.uom_id)

    def _auto_apply_submitted_count(self):
        closing = self._workspace_closing()
        if closing and (closing.valuation_type == 'supplies' or self.date < fields.Date.context_today(self)):
            return False
        return super()._auto_apply_submitted_count()

    def _count_stock_access(self):
        super()._count_stock_access()
        if self._workspace_closing().valuation_type == 'supplies':
            raise UserError('Apply physical quantities for operating supplies in Physical Inventory.')

    @api.model
    def _workspace_draft_filter(self, scope):
        domain = super()._workspace_draft_filter(scope)
        if scope != 'monthly':
            return domain + [('monthly_closing_ids', 'not any', [('valuation_type', '=', 'supplies')])]
        closing_type = _CLOSING_TYPES[self.env.context.get('somot_closing_type', 'monthly')]
        valuation_type, kind, from_expense = closing_type
        closing_domain = [('valuation_type', '=', valuation_type), ('kind', '=', kind), ('opening_from_expense', '=', from_expense)]
        return domain + [('monthly_closing_ids', 'any', closing_domain)]

    @api.model
    def open_workspace(self,company_id,warehouse_id,date,scope,mode='new',closing_kind='monthly'):
        if scope=='monthly':
            if closing_kind not in _CLOSING_TYPES:
                raise UserError('Choose a valid inventory closing type.')
            day=fields.Date.to_date(date)
            if not day or day.day!=calendar.monthrange(day.year,day.month)[1]:raise UserError('Monthly Closing requires a month-end date.')
        data=super(Sheet, self.with_context(somot_closing_type=closing_kind)).open_workspace(company_id,warehouse_id,date,scope,mode)
        sheet=self.browse(data['sheet']['id'])
        if sheet.company_id.somot_inventory_closing_only and mode == 'continue' and not sheet._workspace_closing():
            raise UserError('No closing is linked to this draft. Create a new Monthly Closing worksheet.')
        if scope=='monthly' and mode=='new':
            valuation_type, kind, from_expense = _CLOSING_TYPES[closing_kind]
            closing=self.env['somot.inventory.closing'].with_context(inventory_workspace_token=_LINK).create({
                'company_id':sheet.company_id.id,'warehouse_id':sheet.warehouse_id.id,'date':sheet.date,
                'kind':kind,'valuation_type':valuation_type,'opening_from_expense':from_expense,'inventory_sheet_id':sheet.id,
            })
            closing.action_load_products()
            products=closing.line_ids.product_id
            if not products and valuation_type == 'supplies':
                raise UserError('Mark the storable products to include in Operating Supplies Closing first.')
            for offset in range(0,len(products),100):sheet.add_products(products[offset:offset+100].ids)
        if scope == 'monthly' and mode == 'continue':
            closing = sheet._workspace_closing()
            if closing.state == 'draft':
                closing._fill_missing_costs()
        return self.get_workspace(sheet.id)

    @api.model
    def get_workspace(self,sheet_id=False):
        data=super().get_workspace(sheet_id)
        if not data.get('sheet'):return data
        sheet=self.browse(data['sheet']['id']);closing=sheet._workspace_closing()
        if not closing:return data
        finance=self.env.su or self.env.user.has_group('account.group_account_user')
        cost_lines = {line.product_id.id: line for line in closing.line_ids} if finance else {}
        source_labels = dict(closing.line_ids._fields['cost_source']._description_selection(self.env))
        data['sheet']['closing']={'id':closing.id,'kind':closing.kind,'state':closing.state,'can_review':finance,'reviewed':closing.reviewed,'note':closing.note or '', 'value':closing.value if finance else False,'move_id':closing.move_id.id if finance else False}
        data['sheet']['closing']['valuation_type'] = closing.valuation_type
        data['sheet']['closing']['request_kind'] = next(
            key for key, values in _CLOSING_TYPES.items()
            if values == (closing.valuation_type, closing.kind, closing.opening_from_expense)
        )
        if not sheet._auto_apply_submitted_count():
            data['sheet']['can_apply_stock'] = False
            data['sheet']['unapplied_count'] = False
        count_lines = {line.id: line for line in sheet.line_ids}
        changed_unit_ids = set(sheet._lines_with_changed_units().ids) if sheet.state == 'draft' else set()
        data['categories']=[g for g in data.get('categories',[]) if any(l.product_id.categ_id.id==g['id'] for l in closing.line_ids)]
        for row in data['sheet']['lines']:
            row['required_count']=True
            cost_line = cost_lines.get(row['product_id'])
            row['unit_cost'] = (cost_line.unit_cost if cost_line else 0) if finance else None
            row['cost_source'] = (
                source_labels.get(cost_line.cost_source) or ('Manual entry' if cost_line.unit_cost else 'Missing cost')
            ) if cost_line else None
            count_line = count_lines[row['id']]
            row['previous_count_unit'] = count_line.previous_count_unit_name
            row['new_product_uom'] = (
                count_line.product_id.uom_id.display_name if count_line.id in changed_unit_ids else False
            )
        return data

    def action_refresh_monthly_products(self):
        self.ensure_one();self._lock_draft()
        closing=self._workspace_closing()
        if not closing:raise UserError('No monthly closing is linked.')
        closing.action_load_products();closing.write({'reviewed':False})
        products=closing.line_ids.product_id-self.line_ids.product_id
        for offset in range(0,len(products),100):self.add_products(products[offset:offset+100].ids)
        refreshed = self.env['product.product']
        valuation_lines = {line.product_id.id: line for line in closing.line_ids}
        for row in self._lines_with_changed_units():
            old_unit = row.uom_id
            new_unit = row.product_id.uom_id
            values = {
                'uom_id': new_unit.id,
                'previous_count_unit_name': old_unit.display_name,
            }
            convertible = old_unit._has_common_reference(new_unit)
            if row.counted and convertible:
                values['count_qty'] = old_unit._compute_quantity(row.count_qty, new_unit, round=False)
            super(BaseLine, row).write(values)
            refreshed |= row.product_id
            line = valuation_lines[row.product_id.id]
            if line.cost_source == 'manual' or (line.unit_cost and not line.cost_source):
                cost = old_unit._compute_price(line.unit_cost, new_unit) if convertible else line.unit_cost
                line._set_suggested_cost(cost, 'manual', counted=False)
            else:
                line._set_suggested_cost(0, False, counted=False)
        closing._fill_missing_costs(refresh_suggestions=True)
        return {'updated_units': len(refreshed)}

    def action_fill_monthly_costs(self):
        self.ensure_one()
        self.check_access('write')
        closing = self._workspace_closing()
        if not closing:
            raise UserError('No monthly closing is linked.')
        return closing.action_fill_missing_costs()

    def action_submit(self):
        for sheet in self:
            closing=sheet._workspace_closing()
            if not closing and not sheet.supplier_id:
                raise UserError('Create this count using the Monthly Closing workspace.')
            if closing:
                sheet._lock_draft()
                if sheet._lines_with_changed_units():
                    raise UserError('Refresh the list to update the product units before submitting.')
                if sheet.line_ids.filtered(lambda l:not l.counted):raise UserError('Count every product before submitting a monthly closing. Enter 0 for no stock.')
                if sheet.line_ids.filtered(lambda l:l.order_qty):raise UserError('Monthly Closing is count-only. Use Daily Count & Order for purchases.')
                if set(sheet.line_ids.product_id.ids)!=set(closing._goods().ids):raise UserError('The closing catalogue changed. Refresh the product list before submitting.')
                closing.write({'reviewed':False})
                for row in sheet.line_ids:
                    line=closing.line_ids.filtered(lambda l:l.product_id==row.product_id)
                    if not line:raise UserError('A product is missing from the closing valuation.')
                    line.write({'quantity':row.uom_id._compute_quantity(row.count_qty,line.uom_id),'counted':True})
        return super().action_submit()

    def add_products(self,product_ids):
        for sheet in self:
            closing=sheet._workspace_closing()
            if closing:
                products=self.env['product.product'].browse(product_ids)
                if products-closing._goods():raise UserError('Select only products eligible for this closing.')
                closing.action_load_products()
        return super().add_products(product_ids)

    @api.model
    def search_products(self,company_id,query):
        # Search is shared with daily counts; monthly UI only navigates its loaded COGS rows.
        return super().search_products(company_id,query)

    def save_workspace(self,lines,note=False,removed_ids=None):
        self.ensure_one()
        if self._workspace_closing() and removed_ids:raise UserError('Keep the complete list for month-end. Count 0 for products not stocked.')
        return super().save_workspace(lines,note,removed_ids)

    def save_monthly_review(self,costs,note,reviewed=False):
        self.ensure_one();self.check_access('write')
        closing=self._workspace_closing()
        if not closing:raise UserError('This is an operational count, not a monthly closing.')
        closing._finance();closing._lock()
        lookup={l.product_id.id:l for l in closing.line_ids}
        seen=set()
        for row in costs:
            product_id=int(row['product_id'])
            if product_id in seen or product_id not in lookup:raise UserError('Invalid closing cost row.')
            seen.add(product_id)
            if row.get('edited', True):
                lookup[product_id].write({'unit_cost': float(row['unit_cost'])})
        if set(lookup)!=seen:raise UserError('Review the complete cost list.')
        closing.write({'note':str(note or ''),'reviewed':bool(reviewed)})
        return True

    def action_close_monthly(self):
        self.ensure_one();self.check_access('write')
        closing=self._workspace_closing()
        if not closing:raise UserError('No monthly closing is linked to this worksheet.')
        closing.action_close()
        return True

    def _check_reset_to_draft(self):
        okay,reason=super()._check_reset_to_draft()
        if not okay:return okay,reason
        closing=self._workspace_closing()
        if closing and (closing.state!='draft' or closing.move_id):return False,'Inventory is already closed in accounting. Use a reviewed correction.'
        return True,''

    def action_reset_to_draft(self):
        closing=self._workspace_closing()
        result=super().action_reset_to_draft()
        if closing:
            closing.write({'reviewed':False})
            closing.message_post(body='Worksheet reset to Draft for count correction. Existing accountant review has been cleared; no accounting entry was reversed.')
        return result

    def action_return_monthly_count(self):
        self.ensure_one();self.check_access('write')
        closing=self._workspace_closing();closing._finance();closing._lock()
        if self.stock_count_applied:raise UserError('This count has updated physical stock. Create a new reviewed count for quantity corrections.')
        if self.state!='submitted' or self.purchase_ids:raise UserError('Only a count-only monthly worksheet can be returned.')
        # Private, finance-only transition; the ordinary daily submission remains immutable.
        super(BaseSheet,self).write({'state':'draft','submitted_by':False,'submitted_at':False})
        closing.write({'reviewed':False})
        closing.message_post(body='Accountant returned this monthly count to Draft for correction. No accounting entry has been posted.')
        return True

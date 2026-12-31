import calendar
import math
from collections import defaultdict
from dateutil.relativedelta import relativedelta
from odoo import api, fields, models, Command
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.addons.somot_revenue_control.models.pnl_config import COGS, PNL_CATEGORIES

_TOKEN = object()
_SUPPLIES = 'operating_supplies'


class Company(models.Model):
    _inherit = 'res.company'

    somot_supplies_asset_account_id = fields.Many2one('account.account', string='Operating Supplies Inventory Account')
    somot_supplies_expense_account_id = fields.Many2one('account.account', string='Operating Supplies Expense Account')


class ProductTemplate(models.Model):
    _inherit = 'product.template'

    somot_periodic_supplies = fields.Boolean(
        string='Include in Operating Supplies Closing',
        help='Use for storable operating supplies valued through periodic counts. Exclude fixed assets and immediately expensed items.',
    )

class Closing(models.Model):
    _name = 'somot.inventory.closing'
    _description = 'Reviewed monthly COGS inventory valuation'
    _inherit = ['mail.thread', 'mail.activity.mixin']
    _check_company_auto = True
    _order = 'date desc, id desc'
    name = fields.Char(compute='_name_value', store=True)
    company_id = fields.Many2one('res.company', required=True, default=lambda s:s.env.company, index=True)
    warehouse_id = fields.Many2one('stock.warehouse', required=True, check_company=True)
    date = fields.Date(required=True, default=fields.Date.context_today, index=True)
    kind = fields.Selection([('opening','Initial Opening Inventory'),('monthly','Month-end Closing')], default='monthly', required=True)
    valuation_type = fields.Selection([('cogs', 'COGS'), ('supplies', 'Operating Supplies')], default='cogs', required=True)
    opening_from_expense = fields.Boolean(string='Reclassify Previously Expensed Supplies', readonly=True, copy=False)
    state = fields.Selection([('draft','Draft'),('posted','Closed')],default='draft',readonly=True,tracking=True,copy=False)
    currency_id = fields.Many2one(related='company_id.currency_id')
    line_ids = fields.One2many('somot.inventory.closing.line','closing_id',copy=False)
    value = fields.Monetary(compute='_total')
    reviewed = fields.Boolean(string='Quantities, unit costs and coverage reviewed')
    note = fields.Text(string='Valuation / Review Notes')
    move_id = fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict',check_company=True)
    closed_by = fields.Many2one('res.users',readonly=True,copy=False)
    closed_at = fields.Datetime(readonly=True,copy=False)
    _unique_period = models.Constraint('unique(company_id, warehouse_id, date, valuation_type)', 'A warehouse already has this type of inventory valuation on this date.')

    @api.depends('company_id','date','kind','valuation_type')
    def _name_value(self):
        for c in self:
            c.name = '%s / %s / %s%s' % (
                c.company_id.name, c.date, c.kind, ' / Operating Supplies' if c.valuation_type == 'supplies' else '',
            )
    @api.depends('line_ids.value')
    def _total(self):
        for c in self:c.value=sum(c.line_ids.mapped('value'))
    def _finance(self):
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            raise AccessError('An accountant must review and close inventory.')
    def _lock(self):
        self.ensure_one();self.check_access('write')
        self.env.cr.execute('SELECT id FROM somot_inventory_closing WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset()
        if self.state!='draft':raise UserError('Closed inventory is locked. Use a reviewed accounting correction.')
    @api.model_create_multi
    def create(self,values):
        if any(set(v)&{'state','move_id','closed_by','closed_at'} for v in values):raise AccessError('Closing audit is assigned automatically.')
        return super().create(values)

    @api.constrains('valuation_type', 'kind', 'opening_from_expense')
    def _check_opening_from_expense(self):
        if self.filtered(lambda c: c.opening_from_expense and (c.valuation_type != 'supplies' or c.kind != 'opening')):
            raise ValidationError('An expense reclassification is only available for an opening supplies valuation.')
    def write(self,values):
        if self.env.context.get('closing_token') is not _TOKEN:
            if any(c.state!='draft' for c in self):raise UserError('Closed inventory is locked.')
            if set(values)&{'state','move_id','closed_by','closed_at'}:raise AccessError('Use Close Inventory.')
            if set(values)&{'company_id','warehouse_id','date','kind','valuation_type','opening_from_expense'} and any(c.line_ids for c in self):raise UserError('Create a new closing to change branch, date, warehouse or valuation type after loading products.')
        return super().write(values)
    def unlink(self):
        if any(c.state!='draft' for c in self):raise UserError('Closed inventory cannot be deleted.')
        return super().unlink()
    def _goods(self):
        self.ensure_one()
        domain = [('type', '=', 'consu'), ('company_id', 'in', [False, self.company_id.id])]
        if self.valuation_type == 'supplies':
            domain += [
                ('categ_id.somot_pnl_cost_category', '=', False), ('is_storable', '=', True),
                ('somot_periodic_supplies', '=', True),
            ]
            previous_stock = self._previous().line_ids.filtered(lambda line: line.quantity > 0).product_id
            if previous_stock - self.env['product.product'].search(domain + [('active', '=', True), ('id', 'in', previous_stock.ids)]):
                raise UserError('Keep supplies with prior closing stock active and eligible until their stock reaches zero.')
        else:
            domain.append(('categ_id.somot_pnl_cost_category', 'in', COGS))
        domain += ['|', ('active', '=', True), ('id', 'in', self.line_ids.product_id.ids)]
        return self.env['product.product'].with_context(active_test=False).search(domain)
    def action_load_products(self):
        for closing in self:
            closing._lock()
            existing=closing.line_ids.product_id
            self.env['somot.inventory.closing.line'].create([
                {'closing_id': closing.id, 'product_id': product.id}
                for product in closing._goods() - existing
            ])
            closing._fill_missing_costs()
        return True

    def _fill_missing_costs(self, refresh_suggestions=False):
        self.ensure_one()
        self._lock()
        if self.reviewed:
            return
        stale_products = self.inventory_sheet_id._lines_with_changed_units().product_id
        lines = self.line_ids.filtered(lambda line:
            line.product_id not in stale_products
            and ((not line.unit_cost and not line.cost_source)
                 or (refresh_suggestions and line.cost_source in ('purchase', 'default', 'historical')))
        )
        if not lines:
            return
        # The worksheet author may lack bill access. Derive costs for this warehouse/company only.
        company = self.company_id
        warehouse = self.warehouse_id.sudo().with_company(company)
        costs = warehouse._latest_billed_receipt_costs(self.date, lines.product_id)
        defaults = {
            product.id: product.standard_price
            for product in lines.product_id.sudo().with_company(company)
        }
        for line in lines:
            receipt_cost = costs.get(line.product_id.id)
            cost = receipt_cost or defaults[line.product_id.id]
            if cost > 0 and math.isfinite(cost) and round(cost, 6):
                source = 'purchase' if receipt_cost else 'default'
            else:
                cost, source = 0, False
            if round(cost, 6) != line.unit_cost or source != line.cost_source:
                line._set_suggested_cost(cost, source)

    def action_fill_missing_costs(self):
        self._finance()
        for closing in self:
            closing._fill_missing_costs()
        return True
    def action_import_counts(self):
        for closing in self:
            closing._lock();closing.action_load_products()
            domain=[('sheet_id.company_id','=',closing.company_id.id),('sheet_id.warehouse_id','=',closing.warehouse_id.id),('sheet_id.date','=',closing.date),('sheet_id.scope','=','monthly'),('sheet_id.state','=','submitted'),('counted','=',True)]
            if closing.valuation_type == 'supplies':
                domain.append(('sheet_id', '=', closing.inventory_sheet_id.id))
            rows=self.env['somot.inventory.line'].search(domain,order='id desc')
            latest={}
            for row in rows:latest.setdefault(row.product_id.id,row)
            for line in closing.line_ids.filtered(lambda l:not l.counted):
                row=latest.get(line.product_id.id)
                if row:line.write({'quantity':row.uom_id._compute_quantity(row.count_qty,line.uom_id),'counted':True})
        return True
    def _previous(self):
        self.ensure_one()
        return self.search([('company_id','=',self.company_id.id),('warehouse_id','=',self.warehouse_id.id),('state','=','posted'),('valuation_type','=',self.valuation_type),('date','=',self.date.replace(day=1)-relativedelta(days=1))],limit=1)
    def _accounts(self):
        self.ensure_one()
        Account=self.env['account.account'].with_company(self.company_id)
        if self.valuation_type == 'supplies':
            stock = self._supplies_accounts()[0]
        else:
            stock=Account.search([('company_ids','in',[self.company_id.root_id.id]),('code','=','110180')],limit=1)
        opening=Account.search([('company_ids','in',[self.company_id.root_id.id]),('code','=','399920')],limit=1)
        journal=self.env['account.journal'].search([('company_id','=',self.company_id.id),('code','=','ICOG')],limit=1)
        if not stock or not opening or not journal:raise UserError('Configure inventory valuation account, opening clearing and ICOG journal first.')
        return stock,opening,journal

    def _supplies_accounts(self):
        self.ensure_one()
        company = self.company_id
        stock = company.somot_supplies_asset_account_id.with_company(company)
        expense = company.somot_supplies_expense_account_id.with_company(company)
        if (not stock or not expense or stock.account_type != 'asset_current'
                or expense.account_type != 'expense' or expense.somot_pnl_category != _SUPPLIES
                or stock.code in ('110180', '399920') or not stock.active or not expense.active
                or any(company.root_id not in account.company_ids for account in stock | expense)):
            raise UserError('Configure a separate current asset account and an expense account mapped to Operating Supplies for this company.')
        return stock, expense
    def action_close(self):
        self._finance()
        for closing in self:
            closing._lock()
            self.env.cr.execute('SELECT id FROM stock_warehouse WHERE id=%s FOR UPDATE',[closing.warehouse_id.id])
            if not closing.date or closing.date>fields.Date.context_today(closing) or closing.date.day!=calendar.monthrange(closing.date.year,closing.date.month)[1]:raise UserError('Choose a completed month-end date.')
            if not closing.reviewed or not (closing.note or '').strip():raise UserError('Review quantities and unit costs, and enter the valuation basis in Review Notes.')
            goods=closing._goods()
            if not closing.line_ids or set(goods.ids)!=set(closing.line_ids.product_id.ids):raise UserError('Load all eligible products before closing.')
            if closing.line_ids.filtered(lambda l:not l.counted):raise UserError('Count every item. Blank means uncounted; explicitly enter 0 for no stock.')
            if closing.line_ids.filtered(lambda l:l.quantity>0 and l.unit_cost<=0):raise UserError('A positive quantity requires a reviewed positive unit cost, excluding recoverable VAT.')
            previous=closing._previous()
            if closing.kind=='monthly' and not previous:raise UserError('Close the prior month or record Initial Opening Inventory at the preceding month-end first.')
            if closing.valuation_type == 'supplies' and previous.move_id and previous.move_id.state != 'posted':
                raise UserError('The previous supplies valuation entry is no longer posted.')
            if closing.kind=='opening' and closing.search_count([('company_id','=',closing.company_id.id),('warehouse_id','=',closing.warehouse_id.id),('state','=','posted'),('valuation_type','=',closing.valuation_type)]):raise UserError('Opening inventory can only be recorded before the first closing of this type.')
            stock,opening,journal=closing._accounts()
            if closing.valuation_type == 'supplies':
                expense = closing.company_id.somot_supplies_expense_account_id
                for product in goods.with_company(closing.company_id):
                    if product.valuation != 'periodic' or product.product_tmpl_id._get_product_accounts().get('expense') != expense:
                        raise UserError('Use Periodic valuation and the configured Operating Supplies Expense Account for %s.' % product.display_name)
            current=defaultdict(float);old=defaultdict(float)
            for line in closing.line_ids:current[line.category]+=line.value
            for line in previous.line_ids:old[line.category]+=line.value
            commands=[]
            for category in sorted(set(current)|set(old)):
                change=closing.currency_id.round(current[category]-old[category])
                if closing.currency_id.is_zero(change):continue
                if closing.kind == 'opening':
                    counterpart = (
                        closing.company_id.somot_supplies_expense_account_id
                        if closing.valuation_type == 'supplies' and closing.opening_from_expense else opening
                    )
                elif closing.valuation_type == 'supplies':
                    counterpart = closing.company_id.somot_supplies_expense_account_id
                else:
                    counterpart=self.env['account.account'].with_company(closing.company_id).search([('company_ids','in',[closing.company_id.root_id.id]),('somot_pnl_category','=',category),('account_type','in',['expense','expense_direct_cost'])],limit=1)
                if not counterpart:raise UserError('No COGS expense account is mapped for %s.' % category)
                distribution={str(closing.company_id.somot_pnl_analytic_id.id):100} if closing.company_id.somot_pnl_analytic_id else False
                for account,balance in [(stock,change),(counterpart,-change)]:
                    commands.append(Command.create({'name':'%s / %s' % (closing.name,dict(PNL_CATEGORIES)[category]),'account_id':account.id,'debit':max(balance,0),'credit':max(-balance,0),'analytic_distribution':distribution}))
            if commands:
                move=self.env['account.move'].with_company(closing.company_id).create({'company_id':closing.company_id.id,'journal_id':journal.id,'date':closing.date,'ref':closing.name,'line_ids':commands})
                move.action_post()
            else:move=self.env['account.move']
            closing.with_context(closing_token=_TOKEN).write({'move_id':move.id,'state':'posted','closed_by':self.env.user.id,'closed_at':fields.Datetime.now()})
            closing.message_post(body='Reviewed inventory valuation posted. The journal entry records the valuation adjustment.')
        return True
    def action_open_move(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','res_model':'account.move','res_id':self.move_id.id,'view_mode':'form','target':'current'}

class ClosingLine(models.Model):
    _name='somot.inventory.closing.line'
    _description='COGS counted quantity and reviewed unit cost'
    _check_company_auto=True
    closing_id=fields.Many2one('somot.inventory.closing',required=True,ondelete='cascade')
    company_id=fields.Many2one(related='closing_id.company_id',store=True)
    currency_id=fields.Many2one(related='closing_id.currency_id')
    product_id=fields.Many2one('product.product',required=True,ondelete='restrict',check_company=True)
    uom_id=fields.Many2one(related='product_id.uom_id')
    category=fields.Selection([(k,v) for k,v in PNL_CATEGORIES if k in COGS or k == _SUPPLIES],required=True,readonly=True)
    counted=fields.Boolean()
    quantity=fields.Float(digits='Product Unit',string='Actual Quantity')
    unit_cost = fields.Float(string='Reviewed Unit Cost', digits=(16, 6))
    cost_source = fields.Selection([
        ('purchase', 'Last billed receipt'),
        ('default', 'Product Cost'),
        ('manual', 'Manual entry'),
        ('historical', 'Historical weighted average'),
    ], readonly=True, copy=False)
    value=fields.Monetary(compute='_value',store=True)
    _one_product=models.Constraint('unique(closing_id,product_id)','One line per product is allowed.')
    @api.depends('quantity','unit_cost')
    def _value(self):
        for l in self:l.value=l.currency_id.round(l.quantity*l.unit_cost)
    @api.model_create_multi
    def create(self,values):
        if any('cost_source' in value for value in values):
            raise AccessError('Cost source is assigned automatically.')
        allowed={}
        for closing in self.env['somot.inventory.closing'].browse(list({v['closing_id'] for v in values})).sorted('id'):
            closing._lock();allowed[closing.id]=set(closing._goods().ids)
        for v in values:
            p=self.env['product.product'].browse(v['product_id'])
            if p.id not in allowed[v['closing_id']]:raise ValidationError('Choose a COGS product available to this branch.')
            closing = self.env['somot.inventory.closing'].browse(v['closing_id'])
            v['category']=_SUPPLIES if closing.valuation_type == 'supplies' else p.categ_id.somot_pnl_cost_category
            if v.get('unit_cost') and not self.env.su and not self.env.user.has_group('account.group_account_user'):
                raise AccessError('Only accountants can set manual closing unit costs.')
            v['cost_source'] = 'manual' if v.get('unit_cost') else False
        return super().create(values)
    def write(self,values):
        if 'cost_source' in values:
            raise AccessError('Cost source is assigned automatically.')
        if set(values)&{'closing_id','company_id','product_id','category'}:raise UserError('Remove and reload the line to change its product.')
        for c in self.closing_id:c._lock()
        if 'quantity' in values:values=dict(values,counted=True)
        if 'unit_cost' in values:
            changed = self.filtered(lambda line: line.unit_cost != values['unit_cost'])
            if changed:
                if not self.env.su and not self.env.user.has_group('account.group_account_user'):
                    raise AccessError('Only accountants can edit closing unit costs.')
                super(ClosingLine, changed).write(dict(values, cost_source='manual'))
                self = self - changed
        return super().write(values)

    def _set_suggested_cost(self, cost, source, **values):
        for closing in self.closing_id:
            closing._lock()
        return super().write(dict(values, unit_cost=cost, cost_source=source))
    def unlink(self):
        for c in self.closing_id:c._lock()
        return super().unlink()
    @api.constrains('quantity','unit_cost')
    def _valid_amounts(self):
        for l in self:
            if any(not math.isfinite(v) or v<0 for v in [l.quantity,l.unit_cost]):raise ValidationError('Use finite, non-negative quantities and costs.')

class Report(models.TransientModel):
    _inherit='somot.pnl.report'

    def _supplies_breakdown(self, scope, details, issues, notes):
        units = scope.filtered(lambda c: c.somot_supplies_asset_account_id and c.somot_supplies_expense_account_id)
        if not units or self.date_from.day != 1 or self.date_from == self.date_to:
            return {}
        start = self.date_from - relativedelta(days=1)
        records = self.env['somot.inventory.closing'].search([
            ('company_id', 'in', units.ids), ('valuation_type', '=', 'supplies'),
            ('date', '>=', start), ('date', '<=', self.date_to), ('state', '=', 'posted'),
        ]).filtered(lambda c: not c.move_id or c.move_id.state == 'posted')
        # Use the same analytic allocations, refunds and eliminations as the P&L.
        # Exclude every periodic adjustment, including intermediate month ends.
        adjustments = set(records.move_id.line_ids.ids)
        movements = defaultdict(float)
        for line in details:
            if line['category'] == _SUPPLIES and line['move_line_id'] not in adjustments:
                movements[line['unit_id'] or 0] -= line['amount']
        rows = {key: {} for key in ('supplies_beginning', 'supplies_purchases', 'supplies_ending', 'supplies_consumed')}
        warehouses = self.env['stock.warehouse'].search([('company_id', 'in', units.ids)])
        for unit in scope:
            key = str(unit.id)
            stores = warehouses.filtered(lambda wh: wh.company_id == unit)
            def boundary(day):
                matches = records.filtered(lambda c: c.warehouse_id in stores and c.date == day
                                           and (day == start or c.kind == 'monthly' or c.opening_from_expense))
                if not stores or len(matches) != len(stores) or matches.warehouse_id != stores:
                    return None
                return self.currency_id.round(sum(matches.mapped('value')))
            opening, closing = (boundary(start), boundary(self.date_to)) if unit in units else (0, 0)
            purchases = self.currency_id.round(movements[unit.id])
            rows['supplies_beginning'][key] = opening
            rows['supplies_purchases'][key] = purchases
            rows['supplies_ending'][key] = closing
            consumed = None
            if opening is not None and closing is not None:
                consumed = self.currency_id.round(opening + purchases - closing)
            else:
                issues.add('Operating Supplies consumption is provisional for %s until both inventory balances are posted.' % unit.name)
            rows['supplies_consumed'][key] = consumed
        for name, row in rows.items():
            row['elimination'] = self.currency_id.round(movements[0]) if name in ('supplies_purchases', 'supplies_consumed') else 0
            row['total'] = self.currency_id.round(sum(row.values())) if None not in row.values() else None
        notes.add('Operating Supplies consumed = opening + posted purchases and other expense movements less ending inventory. Only posted expense affects profit until closing.')
        return rows

    def _inventory_pnl_context(self,scope,issues,notes):
        partial=self.date_from.day!=1 or self.date_to.day!=calendar.monthrange(self.date_to.year,self.date_to.month)[1]
        if partial:
            issues.add('Inventory COGS closing is monthly. This partial-month report may contain purchases without a matching closing adjustment.')
        opening_date=self.date_from-relativedelta(days=1)
        closings=self.env['somot.inventory.closing'].search([('company_id','in',scope.ids),('valuation_type','=','cogs'),('state','=','posted'),('date','in',[opening_date,self.date_to])])
        all_warehouses=self.env['stock.warehouse'].search([('company_id','in',scope.ids)])
        beginning={};ending={}
        for unit in scope:
            warehouses=all_warehouses.filtered(lambda w:w.company_id==unit)
            first_total=0;last_total=0;first_complete=True;last_complete=True
            for wh in warehouses:
                first=closings.filtered(lambda c:c.warehouse_id==wh and c.date==opening_date)
                last=closings.filtered(lambda c:c.warehouse_id==wh and c.date==self.date_to and c.kind=='monthly')
                if not first or not last:issues.add('Missing opening/ending COGS valuation: %s / %s.' % (unit.name,wh.name))
                for checked in first|last:
                    if checked.move_id and checked.move_id.state!='posted':issues.add('Closing accounting entry is no longer posted: %s.' % checked.name)
                first_valid=bool(first) and (not first.move_id or first.move_id.state=='posted')
                last_valid=bool(last) and (not last.move_id or last.move_id.state=='posted')
                first_complete=first_complete and first_valid;last_complete=last_complete and last_valid
                if first_valid:first_total-=first.value
                if last_valid:last_total+=last.value
            beginning[unit.id]=first_total if first_complete else None
            ending[unit.id]=last_total if last_complete else None
        notes.add('Beginning and ending inventory are always shown. Not closed means missing or unposted valuation, not zero inventory. COGS remains provisional until closing is complete.')
        notes.add('COGS = beginning inventory + posted purchases/other COGS movements - ending inventory. Inventory adjustments are already in the ledger and are not added twice.')
        if closings and self.consolidate and len(scope.root_id)>1:issues.add('Consolidated inventory may contain Pantry internal margin. Review unrealized profit in ending stock before treating group COGS as final.')
        supplies_units = scope.filtered(lambda unit: unit.somot_supplies_asset_account_id and unit.somot_supplies_expense_account_id)
        if supplies_units and not partial:
            supplies_closings = self.env['somot.inventory.closing'].search([
                ('company_id', 'in', supplies_units.ids), ('valuation_type', '=', 'supplies'),
                ('date', 'in', [opening_date, self.date_to]), ('state', '=', 'posted'),
            ]).filtered(lambda c: not c.move_id or c.move_id.state == 'posted')
            notes.add('Operating Supplies uses posted purchases and periodic valuation adjustments in operating expenses.')
            if self.consolidate and len(scope.root_id) > 1 and supplies_closings.filtered(lambda c: c.value):
                issues.add('Review any intercompany margin included in operating supplies valuation before treating consolidated profit as final.')
        return {'inventory_beginning':beginning,'inventory_ending':ending}


class ClosingMove(models.Model):
    _inherit = 'account.move'

    def _somot_check_closing_protected(self):
        if self.env.context.get('closing_token') is _TOKEN or not self.ids:
            return
        closing = self.env['somot.inventory.closing'].sudo().search(
            [('move_id', 'in', self.ids), ('state', '=', 'posted')], limit=1
        )
        if closing:
            raise UserError(
                'Journal entry %s belongs to posted Inventory Closing %s. '
                'Create a follow-up adjustment closing rather than resetting or cancelling it directly.'
                % (closing.move_id.name or closing.move_id.id, closing.name)
            )

    def button_draft(self):
        self.filtered(lambda m: m.state == 'posted')._somot_check_closing_protected()
        return super().button_draft()

    def button_cancel(self):
        self._somot_check_closing_protected()
        return super().button_cancel()

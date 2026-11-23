import calendar
import math
from collections import defaultdict
from dateutil.relativedelta import relativedelta
from odoo import api, fields, models, Command
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.addons.somot_revenue_control.models.pnl_config import COGS, PNL_CATEGORIES

_TOKEN = object()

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
    state = fields.Selection([('draft','Draft'),('posted','Closed')],default='draft',readonly=True,tracking=True,copy=False)
    currency_id = fields.Many2one(related='company_id.currency_id')
    line_ids = fields.One2many('somot.inventory.closing.line','closing_id',copy=False)
    value = fields.Monetary(compute='_total')
    reviewed = fields.Boolean(string='Quantities, unit costs and coverage reviewed')
    note = fields.Text(string='Valuation / Review Notes')
    move_id = fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict',check_company=True)
    closed_by = fields.Many2one('res.users',readonly=True,copy=False)
    closed_at = fields.Datetime(readonly=True,copy=False)
    _unique_period = models.Constraint('unique(company_id, warehouse_id, date)', 'A warehouse already has an inventory valuation on this date.')

    @api.depends('company_id','date','kind')
    def _name_value(self):
        for c in self:c.name='%s / %s / %s' % (c.company_id.name,c.date,c.kind)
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
    def write(self,values):
        if self.env.context.get('closing_token') is not _TOKEN:
            if any(c.state!='draft' for c in self):raise UserError('Closed inventory is locked.')
            if set(values)&{'state','move_id','closed_by','closed_at'}:raise AccessError('Use Close Inventory.')
            if set(values)&{'company_id','warehouse_id','date','kind'} and any(c.line_ids for c in self):raise UserError('Create a new closing to change branch, date or warehouse after loading products.')
        return super().write(values)
    def unlink(self):
        if any(c.state!='draft' for c in self):raise UserError('Closed inventory cannot be deleted.')
        return super().unlink()
    def _goods(self):
        self.ensure_one()
        return self.env['product.product'].with_context(active_test=False).search([('type','=','consu'),('company_id','in',[False,self.company_id.id]),('categ_id.somot_pnl_cost_category','in',COGS),'|',('active','=',True),('id','in',self.line_ids.product_id.ids)])
    def action_load_products(self):
        for closing in self:
            closing._lock()
            existing=closing.line_ids.product_id
            # Cost starts empty; historical bill-based suggestions require explicit accountant refresh.
            self.env['somot.inventory.closing.line'].create([{'closing_id':closing.id,'product_id':p.id,'unit_cost':0} for p in closing._goods()-existing])
        return True
    def action_import_counts(self):
        for closing in self:
            closing._lock();closing.action_load_products()
            rows=self.env['somot.inventory.line'].search([('sheet_id.company_id','=',closing.company_id.id),('sheet_id.warehouse_id','=',closing.warehouse_id.id),('sheet_id.date','=',closing.date),('sheet_id.scope','=','monthly'),('sheet_id.state','=','submitted'),('counted','=',True)],order='id desc')
            latest={}
            for row in rows:latest.setdefault(row.product_id.id,row)
            for line in closing.line_ids.filtered(lambda l:not l.counted):
                row=latest.get(line.product_id.id)
                if row:line.write({'quantity':row.uom_id._compute_quantity(row.count_qty,line.uom_id),'counted':True})
        return True
    def _previous(self):
        self.ensure_one()
        return self.search([('company_id','=',self.company_id.id),('warehouse_id','=',self.warehouse_id.id),('state','=','posted'),('date','=',self.date.replace(day=1)-relativedelta(days=1))],limit=1)
    def _accounts(self):
        self.ensure_one()
        Account=self.env['account.account'].with_company(self.company_id)
        stock=Account.search([('company_ids','in',[self.company_id.root_id.id]),('code','=','110180')],limit=1)
        opening=Account.search([('company_ids','in',[self.company_id.root_id.id]),('code','=','399920')],limit=1)
        journal=self.env['account.journal'].search([('company_id','=',self.company_id.id),('code','=','ICOG')],limit=1)
        if not stock or not opening or not journal:raise UserError('Configure inventory valuation account, opening clearing and ICOG journal first.')
        return stock,opening,journal
    def action_close(self):
        self._finance()
        for closing in self:
            closing._lock()
            self.env.cr.execute('SELECT id FROM stock_warehouse WHERE id=%s FOR UPDATE',[closing.warehouse_id.id])
            if not closing.date or closing.date>fields.Date.context_today(closing) or closing.date.day!=calendar.monthrange(closing.date.year,closing.date.month)[1]:raise UserError('Choose a completed month-end date.')
            if not closing.reviewed or not (closing.note or '').strip():raise UserError('Review quantities and unit costs, and enter the valuation basis in Review Notes.')
            goods=closing._goods()
            if not closing.line_ids or set(goods.ids)!=set(closing.line_ids.product_id.ids):raise UserError('Load all COGS products before closing. Non-COGS items are excluded.')
            if closing.line_ids.filtered(lambda l:not l.counted):raise UserError('Count every COGS item. Blank means uncounted; explicitly enter 0 for no stock.')
            if closing.line_ids.filtered(lambda l:l.quantity>0 and l.unit_cost<=0):raise UserError('A positive quantity requires a reviewed positive unit cost, excluding recoverable VAT.')
            previous=closing._previous()
            if closing.kind=='monthly' and not previous:raise UserError('Close the prior month or record Initial Opening Inventory at the preceding month-end first.')
            if closing.kind=='opening' and closing.search_count([('company_id','=',closing.company_id.id),('warehouse_id','=',closing.warehouse_id.id),('state','=','posted')]):raise UserError('Opening inventory can only be recorded before the first closing.')
            stock,opening,journal=closing._accounts()
            current=defaultdict(float);old=defaultdict(float)
            for line in closing.line_ids:current[line.category]+=line.value
            for line in previous.line_ids:old[line.category]+=line.value
            commands=[]
            for category in sorted(set(current)|set(old)):
                change=closing.currency_id.round(current[category]-old[category])
                if closing.currency_id.is_zero(change):continue
                counterpart=opening if closing.kind=='opening' else self.env['account.account'].with_company(closing.company_id).search([('company_ids','in',[closing.company_id.root_id.id]),('somot_pnl_category','=',category),('account_type','in',['expense','expense_direct_cost'])],limit=1)
                if not counterpart:raise UserError('No COGS expense account is mapped for %s.' % category)
                distribution={str(closing.company_id.somot_pnl_analytic_id.id):100} if closing.company_id.somot_pnl_analytic_id else False
                for account,balance in [(stock,change),(counterpart,-change)]:
                    commands.append(Command.create({'name':'%s / %s' % (closing.name,dict(PNL_CATEGORIES)[category]),'account_id':account.id,'debit':max(balance,0),'credit':max(-balance,0),'analytic_distribution':distribution}))
            if commands:
                move=self.env['account.move'].with_company(closing.company_id).create({'company_id':closing.company_id.id,'journal_id':journal.id,'date':closing.date,'ref':closing.name,'line_ids':commands})
                move.action_post()
            else:move=self.env['account.move']
            closing.with_context(closing_token=_TOKEN).write({'move_id':move.id,'state':'posted','closed_by':self.env.user.id,'closed_at':fields.Datetime.now()})
            closing.message_post(body='Reviewed inventory valuation closed. Only the change in inventory value adjusts COGS; purchases are not booked again. Physical stock quantities were not adjusted.')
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
    category=fields.Selection([(k,v) for k,v in PNL_CATEGORIES if k in COGS],required=True,readonly=True)
    counted=fields.Boolean()
    quantity=fields.Float(digits='Product Unit',string='Actual Quantity')
    unit_cost=fields.Monetary(string='Reviewed Unit Cost',digits=(16,6))
    value=fields.Monetary(compute='_value',store=True)
    _one_product=models.Constraint('unique(closing_id,product_id)','One line per product is allowed.')
    @api.depends('quantity','unit_cost')
    def _value(self):
        for l in self:l.value=l.currency_id.round(l.quantity*l.unit_cost)
    @api.model_create_multi
    def create(self,values):
        allowed={}
        for closing in self.env['somot.inventory.closing'].browse(list({v['closing_id'] for v in values})).sorted('id'):
            closing._lock();allowed[closing.id]=set(closing._goods().ids)
        for v in values:
            p=self.env['product.product'].browse(v['product_id'])
            if p.id not in allowed[v['closing_id']]:raise ValidationError('Choose a COGS product available to this branch.')
            v['category']=p.categ_id.somot_pnl_cost_category
        return super().create(values)
    def write(self,values):
        if set(values)&{'closing_id','company_id','product_id','category'}:raise UserError('Remove and reload the line to change its product.')
        for c in self.closing_id:c._lock()
        if 'quantity' in values:values=dict(values,counted=True)
        return super().write(values)
    def unlink(self):
        for c in self.closing_id:c._lock()
        return super().unlink()
    @api.constrains('quantity','unit_cost')
    def _valid_amounts(self):
        for l in self:
            if any(not math.isfinite(v) or v<0 for v in [l.quantity,l.unit_cost]):raise ValidationError('Use finite, non-negative quantities and costs.')

class Report(models.TransientModel):
    _inherit='somot.pnl.report'
    def _inventory_pnl_context(self,scope,issues,notes):
        partial=self.date_from.day!=1 or self.date_to.day!=calendar.monthrange(self.date_to.year,self.date_to.month)[1]
        if partial:
            issues.add('Inventory COGS closing is monthly. This partial-month report may contain purchases without a matching closing adjustment.')
        opening_date=self.date_from-relativedelta(days=1)
        closings=self.env['somot.inventory.closing'].search([('company_id','in',scope.ids),('state','=','posted'),('date','in',[opening_date,self.date_to])])
        beginning={};ending={}
        for unit in scope:
            warehouses=self.env['stock.warehouse'].search([('company_id','=',unit.id)])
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
        return {'inventory_beginning':beginning,'inventory_ending':ending}

import calendar
import math
from odoo import api, fields, models, Command, _
from odoo.exceptions import UserError, ValidationError, AccessError

FREQUENCIES = [('daily','Daily'),('weekly','Weekly'),('monthly','Monthly')]

class Company(models.Model):
    _inherit = 'res.company'
    somot_inventory_enabled = fields.Boolean('Branch Inventory & Order')
    somot_inventory_closing_only = fields.Boolean('Inventory Closing Only')
    somot_inventory_supplier_id = fields.Many2one('res.partner', string='Inventory order supplier')

class Category(models.Model):
    _inherit = 'product.category'
    somot_count_frequency = fields.Selection(FREQUENCIES, default='monthly', string='Inventory count frequency')

class Product(models.Model):
    _inherit = 'product.template'
    somot_order_supplier_id = fields.Many2one('res.partner', string='Order supplier override', help='Leave empty to order from the branch default supplier (CWH).')
    somot_count_frequency = fields.Selection(FREQUENCIES, string='Count frequency override', help='Leave empty to follow the product category.')

class Sheet(models.Model):
    _name = 'somot.inventory.sheet'
    _description = 'Branch inventory count and purchase request'
    _order = 'date desc, id desc'
    _check_company_auto = True

    name = fields.Char(default='New', readonly=True, copy=False)
    company_id = fields.Many2one('res.company', required=True, default=lambda s:s.env.company, index=True)
    warehouse_id = fields.Many2one('stock.warehouse', required=True, check_company=True)
    date = fields.Date(required=True, default=fields.Date.context_today, index=True)
    scope = fields.Selection(FREQUENCIES, default='daily', required=True)
    state = fields.Selection([('draft','Draft'),('submitted','Submitted')],default='draft',readonly=True,copy=False)
    supplier_id = fields.Many2one('res.partner', check_company=True)
    note = fields.Text()
    line_ids = fields.One2many('somot.inventory.line','sheet_id',copy=False)
    purchase_id = fields.Many2one('purchase.order',readonly=True,copy=False,check_company=True,ondelete='restrict')
    purchase_ids = fields.One2many('purchase.order','somot_inventory_sheet_id',string='Purchase requests')
    submitted_by = fields.Many2one('res.users',readonly=True,copy=False)
    submitted_at = fields.Datetime(readonly=True,copy=False)

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            if any(k in vals for k in ['purchase_id','submitted_by','submitted_at','state']):
                raise AccessError(_('Submission fields cannot be set directly.'))
        records=super().create(vals_list)
        for record in records:
            if record.company_id.somot_inventory_closing_only:
                if record.scope != 'monthly' or record.supplier_id:
                    raise ValidationError(_('This company only accepts supplier-free monthly counts.'))
            elif not record.company_id.somot_inventory_enabled:
                raise ValidationError(_('Enable Branch Inventory & Order for this branch first.'))
            elif not record.supplier_id:
                raise ValidationError(_('Configure the branch order supplier first.'))
            super(Sheet,record).write({'name':'INV-%s-%05d' % (record.date.strftime('%Y%m%d'),record.id)})
        return records

    def write(self, vals):
        if 'scope' in vals and vals['scope'] != 'monthly' and any(not record.supplier_id for record in self):
            raise UserError(_('A supplier-free count must remain monthly.'))
        if any(r.state!='draft' for r in self):
            raise UserError(_('Submitted inventory is locked. Retain it as the count history.'))
        if set(vals)&{'state','purchase_id','submitted_by','submitted_at','name'}:
            raise AccessError(_('Use the submission action.'))
        if set(vals)&{'company_id','warehouse_id','date','supplier_id'}:
            raise UserError(_('Create a new worksheet to change branch, warehouse, date or supplier.'))
        return super().write(vals)

    def unlink(self):
        if any(r.state!='draft' or r.line_ids.filtered(lambda l:l.counted or l.order_qty) for r in self):
            raise UserError(_('Only unused draft worksheets can be deleted.'))
        return super().unlink()

    def _lock_draft(self):
        self.ensure_one()
        self.check_access('write')
        self.env.cr.execute('SELECT id FROM somot_inventory_sheet WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset(['state','purchase_id'])
        if self.state!='draft':raise UserError(_('This worksheet has already been submitted.'))

    def _load_products(self):
        self._lock_draft()
        goods=self.env['product.product'].with_company(self.company_id).search([
            ('type','=','consu'),('active','=',True),('company_id','in',[False,self.company_id.id]),'|','|',('purchase_ok','=',True),('sale_ok','=',True),('somot_count_only','=',True)])
        ranks={'daily':1,'weekly':2,'monthly':3}
        goods=goods.filtered(lambda p:ranks[p.somot_count_frequency or p.categ_id.somot_count_frequency or 'monthly']<=ranks[self.scope])
        existing=set(self.line_ids.product_id.ids)
        self.env['somot.inventory.line'].create([{'sheet_id':self.id,'product_id':p.id,'required_count':False} for p in goods if p.id not in existing])

    @api.model
    def _workspace_companies(self):
        return self.env['res.company'].search([
            ('id', 'child_of', self.env.companies.ids),
            '|', ('somot_inventory_enabled', '=', True), ('somot_inventory_closing_only', '=', True),
        ])

    @api.model
    def get_workspace(self, sheet_id=False):
        branches=self._workspace_companies()
        data={'default_company_id':self.env.company.id if self.env.company in branches else False,'branches':[{'id':c.id,'name':c.name,'closing_only':c.somot_inventory_closing_only,'warehouses':self.env['stock.warehouse'].search([('company_id','=',c.id)]).read(['name'])} for c in branches], 'sheet':False}
        if sheet_id:
            sheet=self.browse(int(sheet_id)).exists()
            if not sheet:raise UserError(_('Worksheet not found.'))
            sheet.check_access('read')
            goods=self.env['product.product'].search([('type','=','consu'),('active','=',True),('company_id','in',[False,sheet.company_id.id]),'|','|',('purchase_ok','=',True),('sale_ok','=',True),('somot_count_only','=',True)])
            data['categories']=[{'id':cat.id,'name':cat.name,'full_name':cat.complete_name} for cat in goods.categ_id.sorted('complete_name')]
            # Never use sudo: history and related purchase links retain native company rules.
            previous=self.env['somot.inventory.line'].search([('sheet_id.company_id','=',sheet.company_id.id),('sheet_id.warehouse_id','=',sheet.warehouse_id.id),('sheet_id.state','=','submitted'),('sheet_id.date','<',sheet.date),('counted','=',True)],order='id desc')
            lookup={}
            for line in sorted(previous,key=lambda l:(l.sheet_id.date,l.sheet_id.submitted_at or l.sheet_id.create_date,l.id),reverse=True):lookup.setdefault(line.product_id.id,line)
            lines=[]
            for line in sheet.line_ids.sorted(lambda l:(l.product_id.categ_id.complete_name,l.product_id.display_name)):
                old=lookup.get(line.product_id.id)
                lines.append({'id':line.id,'product_id':line.product_id.id,'code':line.product_id.default_code or '', 'name':line.product_id.display_name,'category':line.product_id.categ_id.complete_name,'supplier':(line.product_id.somot_order_supplier_id or sheet.supplier_id).display_name,'uom':line.uom_id.display_name,'required_count':line.required_count,'counted':line.counted,'count_qty':line.count_qty,'order_qty':line.order_qty,'count_only':line.product_id.somot_count_only,'previous_qty':old.count_qty if old else False,'previous_uom':old.uom_id.display_name if old else '', 'previous_date':str(old.sheet_id.date) if old else ''})
            data['sheet']={'id':sheet.id,'name':sheet.name,'company_id':sheet.company_id.id,'branch':sheet.company_id.name,'warehouse_id':sheet.warehouse_id.id,'warehouse':sheet.warehouse_id.name,'date':str(sheet.date),'scope':sheet.scope,'state':sheet.state,'note':sheet.note or '', 'supplier':sheet.supplier_id.name,'purchase_id':sheet.purchase_id.id,'purchase_name':sheet.purchase_id.name or '', 'purchases':[{'id':o.id,'name':o.name,'supplier':o.partner_id.name,'state':o.state} for o in sheet.purchase_ids], 'lines':lines}
            okay,reason=sheet._check_reset_to_draft()
            data['sheet']['can_reset']=okay
            data['sheet']['reset_block_reason']=reason
        return data

    @api.model
    def open_workspace(self, company_id, warehouse_id, date, scope, mode='new'):
        date=fields.Date.to_date(date)
        company=self.env['res.company'].browse(int(company_id)).exists()
        allowed=self._workspace_companies()
        if company not in allowed:raise AccessError(_('This branch is not in your active company scope.'))
        if company.somot_inventory_closing_only and scope != 'monthly':
            raise UserError(_('Choose Monthly Closing for this company.'))
        if not date or date>fields.Date.context_today(self):raise UserError(_('Choose today or a prior inventory date.'))
        warehouse=self.env['stock.warehouse'].browse(int(warehouse_id)).exists()
        warehouse.check_access('read')
        if warehouse.company_id!=company:raise AccessError(_('Warehouse does not belong to this branch.'))
        if scope not in dict(FREQUENCIES):raise ValidationError(_('Invalid count scope.'))
        if mode not in ('new','continue'):raise ValidationError(_('Choose New Worksheet or Continue Draft.'))
        if mode=='continue':
            domain=[('company_id','=',company.id),('warehouse_id','=',warehouse.id),('date','=',date),('state','=','draft')]
            domain.extend(self._workspace_draft_filter(scope))
            if company.somot_inventory_closing_only:
                domain.extend([('scope','=','monthly'),('supplier_id','=',False)])
            sheet=self.search(domain,order='id desc',limit=1)
            if not sheet:raise UserError(_('No draft worksheet exists for this branch, warehouse and date. Use Create New Worksheet.'))
        else:
            supplier_id = False if company.somot_inventory_closing_only else company.somot_inventory_supplier_id.id
            sheet=self.with_company(company).create({'company_id':company.id,'warehouse_id':warehouse.id,'date':date,'scope':scope,'supplier_id':supplier_id})
        return self.get_workspace(sheet.id)

    @api.model
    def _workspace_draft_filter(self, scope):
        return []

    @api.model
    def search_products(self, company_id, query):
        import unicodedata
        self.check_access('read')
        company=self.env['res.company'].browse(int(company_id))
        allowed=self._workspace_companies()
        if company not in allowed:raise AccessError(_('This branch is not in your active company scope.'))
        def normalize(value):
            return ''.join(c for c in unicodedata.normalize('NFKD',value or '').casefold().replace('đ','d') if not unicodedata.combining(c))
        words=normalize(str(query)[:150]).split()
        if not words:return []
        products=self.env['product.product'].search([('type','=','consu'),('active','=',True),('company_id','in',[False,company.id]),'|','|',('purchase_ok','=',True),('sale_ok','=',True),('somot_count_only','=',True)])
        matches=[]
        for product in products:
            key=normalize('%s %s %s' % (product.default_code or '',product.display_name,product.barcode or ''))
            if all(word in key for word in words):
                matches.append({'id':product.id,'name':product.display_name,'code':product.default_code or '', 'category':product.categ_id.complete_name,'uom':product.uom_id.display_name})
                if len(matches)>=20:break
        return matches

    def add_products(self, product_ids):
        self._lock_draft()
        if len(product_ids)>100:raise UserError(_('Add up to 100 products at a time.'))
        products=self.env['product.product'].browse(product_ids).exists()
        products.check_access('read')
        existing=set(self.line_ids.product_id.ids)
        values=[]
        for product in products:
            if product.type!='consu' or not product.active or product.company_id not in (self.company_id,self.env['res.company']):raise AccessError(_('Choose an available branch goods product.'))
            if product.id not in existing:values.append({'sheet_id':self.id,'product_id':product.id,'required_count':False})
        self.env['somot.inventory.line'].create(values)
        return True

    def add_group_products(self, category_id):
        self._lock_draft()
        category=self.env['product.category'].browse(int(category_id)).exists()
        if not category:raise UserError(_('Product group not found.'))
        category.check_access('read')
        goods=self.env['product.product'].search([('type','=','consu'),('active','=',True),('company_id','in',[False,self.company_id.id]),('categ_id','=',category.id),'|','|',('purchase_ok','=',True),('sale_ok','=',True),('somot_count_only','=',True)])
        for offset in range(0,len(goods),100):self.add_products(goods[offset:offset+100].ids)
        return True

    def save_workspace(self, lines, note='', removed_ids=None):
        self._lock_draft()
        if len(lines)!=len({int(v['id']) for v in lines}):raise ValidationError(_('Duplicate worksheet row.'))
        own=set(self.line_ids.ids)
        removed=set(int(i) for i in (removed_ids or []))
        if not removed.issubset(own) or removed.intersection(int(v['id']) for v in lines):
            raise AccessError(_('Removed rows must belong to this worksheet and cannot also be edited.'))
        for values in lines:
            ident=int(values['id'])
            if ident not in own:raise AccessError(_('Row does not belong to this worksheet.'))
            count=values.get('count_qty'); order=values.get('order_qty',0)
            if count is not None and (not isinstance(count,(int,float)) or isinstance(count,bool) or not math.isfinite(count) or count<0):raise ValidationError(_('Count must be a non-negative number or blank.'))
            if not isinstance(order,(int,float)) or isinstance(order,bool) or not math.isfinite(order) or order<0:raise ValidationError(_('Order quantity must be non-negative.'))
            self.env['somot.inventory.line'].browse(ident).write({'counted':count is not None,'count_qty':count or 0,'order_qty':order})
        self.env['somot.inventory.line'].browse(list(removed)).unlink()
        self.write({'note':note or ''})
        return True

    def load_suggestions(self, scope):
        self._lock_draft()
        if scope not in dict(FREQUENCIES):raise ValidationError(_('Invalid product suggestion list.'))
        self.write({'scope':scope})
        self._load_products()
        return True

    def action_submit(self):
        self._lock_draft()
        if not self.line_ids.filtered(lambda l:l.counted or l.order_qty>0):
            raise UserError(_('Enter at least one count or an order quantity before submitting.'))
        order_lines=self.line_ids.filtered(lambda l:l.order_qty>0)
        if order_lines and (not self.supplier_id or self.company_id.somot_inventory_closing_only):
            raise UserError(_('Inventory Closing Only worksheets cannot create purchase orders.'))
        orders=self.env['purchase.order']
        grouped={}
        for line in order_lines:
            supplier=line.product_id.somot_order_supplier_id or self.supplier_id
            grouped.setdefault(supplier,self.env['somot.inventory.line'])
            grouped[supplier] |= line
        for supplier, rows in grouped.items():
            orders |= self.env['purchase.order'].with_company(self.company_id).create({
                'partner_id':supplier.id,'company_id':self.company_id.id,
                'picking_type_id':self.warehouse_id.in_type_id.id,'origin':self.name,
                'somot_inventory_sheet_id':self.id,
                'order_line':[Command.create({'product_id':l.product_id.id,'product_qty':l.order_qty,'product_uom_id':l.uom_id.id}) for l in rows]})
        self._after_purchase_created(orders)
        super(Sheet,self).write({'state':'submitted','purchase_id':orders[:1].id,'submitted_by':self.env.uid,'submitted_at':fields.Datetime.now()})
        return True

    def _check_reset_to_draft(self):
        """Read-only eligibility; definitive check runs again under row locks."""
        self.ensure_one()
        if self.state!='submitted':return False, _('Only submitted worksheets can be reset.')
        for order in self.purchase_ids:
            if order.state not in ('draft','sent','cancel'):
                return False, _('Order %s has already been confirmed. Handle its cancellation/return in Purchase first.', order.name)
            if order.invoice_ids.filtered(lambda m:m.state!='cancel') or order.picking_ids.filtered(lambda p:p.state=='done'):
                return False, _('Order %s has billing or completed stock movements. Use a reviewed correction.',order.name)
            if 'somot_supplier_response' in order._fields and order.somot_supplier_response not in (False,'pending','declined'):
                return False, _('Supplier has already responded to %s. Review the supplier order first.',order.name)
            if 'intercompany_sale_order_id' in order._fields:
                sale=order.sudo().intercompany_sale_order_id
                if sale and (sale.state!='cancel' or sale.invoice_ids.filtered(lambda m:m.state!='cancel') or sale.picking_ids.filtered(lambda p:p.state=='done')):
                    return False, _('Order %s has linked CWH processing. Review the linked order first.',order.name)
        return True, ''

    def action_reset_to_draft(self):
        self.ensure_one();self.check_access('write')
        if not self.env.su and not self.env.user.has_group('purchase.group_purchase_user'):
            raise AccessError(_('Purchase access is required.'))
        self.env.cr.execute('SELECT id FROM somot_inventory_sheet WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset()
        orders=self.purchase_ids.sorted('id')
        if orders:
            self.env.cr.execute('SELECT id FROM purchase_order WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(orders.ids)])
            orders.invalidate_recordset()
        okay,reason=self._check_reset_to_draft()
        if not okay:raise UserError(reason)
        # Cancel the unprocessed requests first; retain their links as history.
        for order in orders.filtered(lambda o:o.state!='cancel'):
            order.button_cancel()
            order.message_post(body=_('Cancelled because inventory worksheet %s was reset to Draft by %s. Resubmission creates a new request.',self.name,self.env.user.name))
        super(Sheet,self).write({'state':'draft','purchase_id':False,'submitted_by':False,'submitted_at':False})
        return True

    def _after_purchase_created(self, orders):
        """Extension point for external suppliers; CWH keeps the existing RFQ workflow."""
        return True

    def action_open_workspace(self):
        self.ensure_one();self.check_access('read')
        return {'type':'ir.actions.client','tag':'somot_inventory_workspace','name':self.name,'params':{'sheet_id':self.id}}

class Line(models.Model):
    _name='somot.inventory.line'
    _description='Branch inventory count row'
    _check_company_auto=True
    sheet_id=fields.Many2one('somot.inventory.sheet',required=True,ondelete='cascade',index=True)
    company_id=fields.Many2one(related='sheet_id.company_id',store=True,index=True)
    product_id=fields.Many2one('product.product',required=True,check_company=True,ondelete='restrict')
    uom_id=fields.Many2one('uom.uom',required=True)
    required_count=fields.Boolean(default=True,readonly=True)
    counted=fields.Boolean(default=False)
    count_qty=fields.Float(digits='Product Unit')
    order_qty=fields.Float(digits='Product Unit')
    _one_product=models.Constraint('unique(sheet_id,product_id)','Each product can appear only once on a worksheet.')

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            sheet=self.env['somot.inventory.sheet'].browse(vals['sheet_id']);sheet._lock_draft()
            product=self.env['product.product'].browse(vals['product_id'])
            if product.type!='consu' or not product.active:raise ValidationError(_('Choose an active goods product.'))
            vals['uom_id']=product.uom_id.id
        return super().create(vals_list)

    def write(self,vals):
        for sheet in self.sheet_id:sheet._lock_draft()
        if set(vals)-{'counted','count_qty','order_qty'}:raise AccessError(_('Product and unit cannot be changed on an existing count row.'))
        return super().write(vals)

    @api.constrains('count_qty','order_qty')
    def _check_quantities(self):
        for line in self:
            if any(not math.isfinite(v) or v<0 for v in [line.count_qty,line.order_qty]):raise ValidationError(_('Quantities must be non-negative finite numbers.'))

    def unlink(self):
        for sheet in self.sheet_id:sheet._lock_draft()
        return super().unlink()

class Purchase(models.Model):
    _inherit='purchase.order'
    somot_inventory_sheet_id=fields.Many2one('somot.inventory.sheet',string='Inventory worksheet',copy=False,readonly=True,check_company=True,ondelete='restrict')

    def action_open_inventory_worksheet(self):
        self.ensure_one()
        return self.somot_inventory_sheet_id.action_open_workspace()

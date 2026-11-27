import json
from datetime import datetime, time, timedelta
import pytz
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, ValidationError
from odoo.tools.misc import format_amount

class CwhSalesDashboard(models.AbstractModel):
    _name='somot.cwh.dashboard'
    _description='CWH Sales dashboard'

    @api.model
    def _scope(self, date_from=None, date_to=None, branch_id=None):
        if not (self.env.user.has_group('sales_team.group_sale_salesman') or self.env.user.has_group('account.group_account_user')):
            raise AccessError(_('Sales or accounting access is required.'))
        Company=self.env['res.company']
        units=Company._somot_overview_units()
        cwh=units.filtered(lambda c:c._somot_is_cwh())[:1]
        # This dedicated dashboard may be opened while a branch is selected.
        # Activate CWH only when it is explicitly allowed for this user; never sudo
        # sales/stock records or grant a branch-only user access to the warehouse.
        if not cwh:
            cwh=self.env.user.company_ids.filtered(lambda c:c._somot_is_cwh())[:1]
        if not cwh:raise AccessError(_('CWH is outside your permitted company scope.'))
        ctx=Company._somot_overview_data_context()
        ctx=dict(ctx,allowed_company_ids=[cwh.id]+[i for i in self.env.companies.ids if i!=cwh.id])
        cwh=cwh.with_context(ctx)
        # Branch metadata must not disappear when CWH alone is the active company.
        # Financial sale records still use their native active-company ACL/rules.
        branches=cwh._somot_cwh_branch_companies()
        if branch_id:
            selected=branches.filtered(lambda c:c.id==int(branch_id))
            if not selected:raise AccessError(_('This branch is outside your permitted scope.'))
        else:selected=branches
        end=fields.Date.to_date(date_to) if date_to else fields.Date.context_today(self)
        start=fields.Date.to_date(date_from) if date_from else end-timedelta(days=29)
        if start>end:raise ValidationError(_('Start date must be on or before end date.'))
        if (end-start).days>1095:raise ValidationError(_('Choose a period of three years or less.'))
        Sales=self.env['sale.order'].with_context(ctx)
        Sales.check_access('read')
        base=[('company_id','=',cwh.id),('partner_id.commercial_partner_id','in',selected.partner_id.commercial_partner_id.ids)]
        return cwh,branches,Sales,base,start,end,ctx

    def _dated_domain(self, base, start, end):
        zone=pytz.timezone(self.env.context.get('tz') or self.env.user.tz or 'UTC')
        lower=zone.localize(datetime.combine(start,time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        upper=zone.localize(datetime.combine(end+timedelta(days=1),time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        return base+[('date_order','>=',fields.Datetime.to_string(lower)),('date_order','<',fields.Datetime.to_string(upper))]

    @api.model
    def overview(self, date_from=None, date_to=None, branch_id=None):
        cwh,branches,Sales,base,start,end,ctx=self._scope(date_from,date_to,branch_id)
        orders=Sales.search(self._dated_domain(base,start,end)+[('state','in',['draft','sent','sale'])],order='date_order desc,id desc')
        confirmed=orders.filtered(lambda o:o.state=='sale');quotes=orders-confirmed
        length=(end-start).days+1
        previous=Sales.search(self._dated_domain(base,start-timedelta(days=length),start-timedelta(days=1))+[('state','=','sale')])
        def amount(order):
            date=fields.Datetime.context_timestamp(self,order.date_order).date()
            return order.currency_id._convert(order.amount_untaxed,cwh.currency_id,cwh,date)
        revenue=sum(amount(o) for o in confirmed);prior=sum(amount(o) for o in previous)
        days={str(start+timedelta(days=i)):dict(date=str(start+timedelta(days=i)),in_amount=0,out_amount=0,count=0) for i in range(length)}
        by_branch={};by_product={};by_category={}
        for order in confirmed:
            value=amount(order);date=str(fields.Datetime.context_timestamp(self,order.date_order).date())
            days[date]['in_amount']+=value;days[date]['count']+=1
            partner=order.partner_id.commercial_partner_id
            bucket=by_branch.setdefault(partner.id,dict(id=partner.id,name=partner.name,amount=0,count=0,delivered=0))
            bucket['amount']+=value;bucket['count']+=1;bucket['delivered']+=int(order.delivery_status=='full')
            for line in order.order_line.filtered(lambda l:not l.display_type and l.product_id):
                date=fields.Datetime.context_timestamp(self,order.date_order).date()
                subtotal=order.currency_id._convert(line.price_subtotal,cwh.currency_id,cwh,date)
                product=line.product_id
                qty=line.product_uom_id._compute_quantity(line.product_uom_qty,product.uom_id)
                p=by_product.setdefault(product.id,dict(id=product.id,name=product.display_name,amount=0,quantity=0,uom=product.uom_id.name))
                p['amount']+=subtotal;p['quantity']+=qty
                category=product.categ_id
                cat=by_category.setdefault(category.id,dict(id=category.id,name=category.display_name,amount=0))
                cat['amount']+=subtotal
        money=lambda value:format_amount(self.env,value,cwh.currency_id)
        def ranked(items):
            result=sorted(items.values(),key=lambda v:v['amount'],reverse=True)[:7]
            maximum=max([v['amount'] for v in result]+[1])
            for value in result:value.update(display=money(value['amount']),percent=max(0,value['amount']/maximum*100))
            return result
        flow=[dict(key='quotations',label='Quotation',count=len(quotes)),
              dict(key='delivery',label='Awaiting delivery',count=len(confirmed.filtered(lambda o:o.delivery_status in ('pending','started','partial')))),
              dict(key='delivered',label='Delivered',count=len(confirmed.filtered(lambda o:o.delivery_status=='full'))),
              dict(key='uninvoiced',label='To invoice',count=len(confirmed.filtered(lambda o:o.invoice_status=='to invoice'))),
              dict(key='invoiced',label='Fully invoiced',count=len(confirmed.filtered(lambda o:o.invoice_status=='invoiced')))]
        attention=[dict(id=o.id,name=o.name,branch=o.partner_id.commercial_partner_id.name,
                        reason='Partial delivery' if o.delivery_status=='partial' else 'Ready to invoice',amount=money(amount(o)))
                   for o in confirmed if o.delivery_status=='partial' or o.invoice_status=='to invoice'][:5]
        return dict(mapConfiguration=self._map_configuration(cwh,branches),flow=flow,attention=attention,warehouse=self._warehouse_metrics(cwh,ctx),dateFrom=str(start),dateTo=str(end),currency=cwh.currency_id.name,company=cwh.name,
            branches=[dict(id=c.id,name=c.name) for c in branches.sorted('name')],days=list(days.values()),
            metrics=[dict(key='revenue',label='Confirmed Order Value',value=money(revenue),note='Order value excl. tax; not posted revenue or cash received',icon='banknotes',hero=True,change=round((revenue-prior)/abs(prior)*100,1) if prior else None),
                     dict(key='quotations',label='Open Quotations',value=str(len(quotes)),note=money(sum(amount(o) for o in quotes)),icon='folder-invoices'),
                     dict(key='orders',label='Confirmed Orders',value=str(len(confirmed)),note='In selected period',icon='purchase-order'),
                     dict(key='average',label='Average Order',value=money(revenue/len(confirmed) if confirmed else 0),note='Confirmed sales / orders',icon='bar-chart'),
                     dict(key='delivery',label='Awaiting Delivery',value=str(len(confirmed.filtered(lambda o:o.delivery_status in ('pending','started','partial')))),note='Pending, started or partially delivered',icon='exchange'),
                     dict(key='uninvoiced',label='To Invoice',value=str(len(confirmed.filtered(lambda o:o.invoice_status=='to invoice'))),note='Orders ready for invoicing',icon='billing')],
            topBranches=ranked(by_branch),topProducts=ranked(by_product),topCategories=ranked(by_category),
            orders=[dict(id=o.id,name=o.name,date=str(fields.Datetime.context_timestamp(self,o.date_order).date()),branch=o.partner_id.commercial_partner_id.name,amount=money(amount(o)),state=o.state,delivery=o.delivery_status or 'no',invoice=o.invoice_status) for o in orders[:15]])

    def _map_configuration(self, company, branches):
        # Called only after _scope authorization. Read only this feature's two settings.
        settings=self.env['ir.config_parameter'].sudo()
        key=settings.get_param('somot_cwh_dashboard.geoapify_key','')
        try:
            configured=json.loads(settings.get_param('somot_cwh_dashboard.map_locations','{}'))
        except (ValueError,TypeError):
            configured={}
        if not isinstance(configured,dict):configured={}
        locations=[]
        for unit in company | branches:
            position=configured.get(str(unit.id))
            if not isinstance(position,list) or len(position)!=2:continue
            try:lat,lng=map(float,position)
            except (TypeError,ValueError):continue
            if not (-90<=lat<=90 and -180<=lng<=180):continue
            locations.append(dict(id=unit.id,name=unit.name,partnerId=unit.partner_id.commercial_partner_id.id,
                                  lat=lat,lng=lng,warehouse=unit.id==company.id))
        # Browser map key is intentionally sent only to authorized CWH viewers.
        # Keep it out of source and restrict it to the application domains in Geoapify.
        return dict(key=key,locations=locations)

    def _warehouse_metrics(self, company, ctx):
        # Current inventory snapshot, independent of the sales date/branch filters.
        if not self.env.user.has_group('stock.group_stock_manager'):
            return None
        Quant=self.env['stock.quant'].with_context(ctx).with_company(company)
        quants=Quant.search([('company_id','=',company.id),('location_id.usage','=','internal')])
        money=lambda v:format_amount(self.env,v,company.currency_id)
        quantity=sum(quants.mapped('quantity'));reserved=sum(quants.mapped('reserved_quantity'))
        value=sum(quants.mapped('value'))
        reserved_value=sum(q.value*q.reserved_quantity/q.quantity for q in quants if q.quantity)
        products={};locations={};negative={}
        for q in quants:
            for buckets,record in [(products,q.product_id),(locations,q.location_id)]:
                row=buckets.setdefault(record.id,dict(id=record.id,name=record.display_name,quantity=0,reserved=0,value=0,reservedValue=0))
                row['quantity']+=q.quantity;row['reserved']+=q.reserved_quantity;row['value']+=q.value
                row['reservedValue']+=q.value*q.reserved_quantity/q.quantity if q.quantity else 0
            if q.quantity<0:
                row=negative.setdefault(q.product_id.id,dict(id=q.product_id.id,name=q.product_id.display_name,quantity=0,uom=q.product_id.uom_id.name))
                row['quantity']+=q.quantity
        def ranked(buckets,measure):
            rows=sorted(buckets.values(),key=lambda x:x[measure],reverse=True)[:10]
            for row in rows:
                row=dict(row);row['available']=row['quantity']-row['reserved'];row['displayValue']=money(row['value'])
                row['availableValue']=money(row['value']-row['reservedValue']);row['displayReservedValue']=money(row['reservedValue'])
                row['reservedPercent']=max(0,min(100,row['reserved']/row['quantity']*100)) if row['quantity']>0 else 0
                row['uom']=self.env['product.product'].browse(row['id']).uom_id.name if buckets is products else ''
                yield row
        pct=lambda a,b:('%.1f%%'%(a/b*100)) if b else '—'
        return dict(company=company.name,asOf=str(fields.Date.context_today(self)),
            metrics=[dict(label='Inventory Value',value=money(value),note='Current CWH internal stock',style='revenue',icon='banknotes'),
                     dict(label='Reserved Stock Qty',value=pct(reserved,quantity),note='Share of on-hand quantity · mixed units',style='quotations',icon='purchase-order'),
                     dict(label='Reserved Stock Value',value=pct(reserved_value,value),note=money(reserved_value)+' reserved',style='average',icon='billing'),
                     dict(label='Negative Stock Lines',value=str(len(quants.filtered(lambda q:q.quantity<0))),note=str(len(negative))+' affected products',style='orders',icon='exchange')],
            products=list(ranked(products,'quantity')),locations=list(ranked(locations,'value')),
            negative=sorted(negative.values(),key=lambda x:x['quantity'])[:10])

    @api.model
    def open_records(self, date_from=None, date_to=None, branch_id=None, kind='orders', record_id=None):
        cwh,branches,Sales,base,start,end,ctx=self._scope(date_from,date_to,branch_id)
        domain=self._dated_domain(base,start,end)
        valid={'revenue','quotations','orders','average','delivery','uninvoiced','branch','product','category','order','delivered','invoiced'}
        if kind not in valid:raise ValidationError(_('Invalid dashboard link.'))
        domain += [('state','in',['draft','sent'])] if kind=='quotations' else [('state','=','sale')]
        if kind=='delivery':domain += [('delivery_status','in',['pending','started','partial'])]
        if kind=='delivered':domain += [('delivery_status','=','full')]
        if kind=='invoiced':domain += [('invoice_status','=','invoiced')]
        if kind=='uninvoiced':domain += [('invoice_status','=','to invoice')]
        if kind=='branch':domain += [('partner_id.commercial_partner_id','=',int(record_id))]
        if kind=='product':domain += [('order_line.product_id','=',int(record_id))]
        if kind=='category':domain += [('order_line.product_id.categ_id','=',int(record_id))]
        action=dict(type='ir.actions.act_window',name='CWH Sales',res_model='sale.order',view_mode='list,form',views=[(False,'list'),(False,'form')],domain=domain,context=ctx,target='current')
        if kind=='order':
            # Quotes and confirmed orders may both appear in the recent list.
            record=Sales.search(self._dated_domain(base,start,end)+[('id','=',int(record_id)),('state','in',['draft','sent','sale'])],limit=1)
            if not record:raise AccessError(_('Order outside dashboard scope.'))
            action.update(res_id=record.id,view_mode='form',views=[(False,'form')])
        return action

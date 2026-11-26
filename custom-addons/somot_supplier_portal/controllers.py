from odoo import http
from odoo.http import content_disposition
from odoo.tools.mimetypes import guess_mimetype
from odoo.http import request
from odoo.exceptions import AccessError, UserError
from werkzeug.exceptions import NotFound, Forbidden
from odoo.addons.portal.controllers.portal import CustomerPortal, pager

class SupplierPortal(CustomerPortal):
    def _supplier_domain(self):
        user=request.env.user
        partner=user.partner_id.commercial_partner_id
        if not user.has_group('base.group_portal') or not partner.somot_supply_portal_enabled:raise Forbidden()
        return [('somot_supplier_request','=',True),('partner_id','child_of',partner.id)]

    def _supplier_order(self,order_id):
        # Native purchase company rules limit a portal session to its active company.
        # This scoped lookup allows only this supplier's dedicated requests across branches.
        order=request.env['purchase.order'].sudo().search(self._supplier_domain()+[('id','=',order_id)],limit=1)
        if not order:raise NotFound()
        order._supplier_check_owner(request.env.user)
        return order

    def _order_values(self,order):
        warehouse=order.picking_type_id.warehouse_id
        address=warehouse.partner_id or order.company_id.partner_id
        return {'receipt_case_state':order.somot_receipt_case_state or 'none','receipt_case_label':dict(order._fields['somot_receipt_case_state'].selection).get(order.somot_receipt_case_state,''),'receipt_case_note':order.somot_receipt_case_note or '', 'receipt_case_summary':order.somot_receipt_case_summary, 'id':order.id,'name':order.name,'branch':order.company_id.name,
            'address':address.contact_address or '', 'phone':address.phone or '',
            'receipt_status':order._supplier_receipt_status(),'delivery_stage':order.somot_delivery_stage or ('preparing' if order.somot_supplier_response=='accepted' else 'awaiting'),'messages':order._supplier_conversation_values(),'can_deliver':order.state=='purchase' and order.somot_supplier_response=='accepted' and order._supplier_receipt_status()!='received','can_respond':order._supplier_can_respond(),'state':order.state,'response':order.somot_supplier_response,
            'response_label':dict(order._fields['somot_supplier_response'].selection).get(order.somot_supplier_response,''),
            'response_note':order.somot_supplier_response_note or '',
            'total':order.amount_total,'currency':order.currency_id.name,
            'lines':[{'id':l.id,'available':l.somot_supplier_available_qty if l.somot_supplier_qty_set else l.product_qty,'name':l.name,'quantity':l.product_qty,'received':l.qty_received,'unit':l.product_uom_id.display_name,'date':str(l.date_planned.date()) if l.date_planned else '', 'price':l.price_unit if l.price_unit>0 else None} for l in order.order_line if not l.display_type]}

    @http.route(['/my/supply-orders','/my/supply-orders/page/<int:page>'],type='http',auth='user',website=True)
    def orders(self,page=1,**kw):
        domain=self._supplier_domain();model=request.env['purchase.order'].sudo()
        count=model.search_count(domain)
        pageinfo=pager(url='/my/supply-orders',total=count,page=page,step=25)
        orders=model.search(domain,order='id desc',limit=25,offset=pageinfo['offset'])
        values=self._prepare_portal_layout_values()
        values.update({'orders':[self._order_values(o) for o in orders],'pager':pageinfo,'page_name':'supply_orders','default_url':'/my/supply-orders'})
        return request.render('somot_supplier_portal.orders',values)

    @http.route('/my/supply-orders/<int:order_id>',type='http',auth='user',website=True)
    def detail(self,order_id,**kw):
        order=self._supplier_order(order_id)
        values=self._prepare_portal_layout_values()
        values.update({'supply':self._order_values(order),'page_name':'supply_order','error':kw.get('error','')})
        return request.render('somot_supplier_portal.detail',values)

    @http.route('/my/supply-orders/<int:order_id>/respond',type='http',auth='user',website=True,methods=['POST'])
    def respond(self,order_id,response='',note='',**kw):
        order=self._supplier_order(order_id)
        try:
            with request.env.cr.savepoint():
                if any('price' in key.lower() for key in kw):raise AccessError('Supplier price changes are not allowed.')
                quantities={key[4:]:value for key,value in kw.items() if key.startswith('qty_')}
                order._supplier_respond(request.env.user,response,note,quantities)
        except AccessError:raise Forbidden()
        except UserError as error:
            values=self._prepare_portal_layout_values()
            values.update({'supply':self._order_values(order),'page_name':'supply_order','error':str(error)})
            return request.render('somot_supplier_portal.detail',values)
        return request.redirect('/my/supply-orders/%s'%order.id)

    @http.route('/my/supply-orders/<int:order_id>/message',type='http',auth='user',website=True,methods=['POST'])
    def message(self,order_id,body='',operation='message',**kw):
        order=self._supplier_order(order_id)
        try:
            with request.env.cr.savepoint():
                uploads=request.httprequest.files.getlist('proofs')
                if len(uploads)>5:raise UserError('Attach up to 5 photos/PDFs per message.')
                files=[(f.filename,f.stream.read(10*1024*1024+1)) for f in uploads if f.filename]
                order._supplier_share_message(request.env.user,body,files,operation)
        except AccessError:raise Forbidden()
        except UserError as error:
            values=self._prepare_portal_layout_values()
            values.update({'supply':self._order_values(order),'page_name':'supply_order','error':str(error)})
            return request.render('somot_supplier_portal.detail',values)
        return request.redirect('/my/supply-orders/%s#conversation'%order.id)

    @http.route('/my/supply-orders/<int:order_id>/messages/<int:message_id>/files/<int:attachment_id>',type='http',auth='user',website=True)
    def proof_file(self,order_id,message_id,attachment_id,**kw):
        order=self._supplier_order(order_id)
        message=order._supplier_shared_messages().filtered(lambda m:m.id==message_id)
        file=message.attachment_ids.filtered(lambda a:a.id==attachment_id)
        if not file:raise NotFound()
        data=file.raw or b''
        mime=guess_mimetype(data)
        safe=mime in {'image/jpeg','image/png','image/gif','image/webp','application/pdf'}
        return request.make_response(data,headers=[('Content-Type',mime if safe else 'application/octet-stream'),('Content-Disposition',content_disposition(file.name,disposition_type='inline' if safe else 'attachment')),('X-Content-Type-Options','nosniff'),('Cache-Control','private, no-store')])

    @http.route('/my/supply-orders/<int:order_id>/receipt-review',type='http',auth='user',website=True,methods=['POST'])
    def receipt_review(self,order_id,operation='',note='',**kw):
        order=self._supplier_order(order_id)
        try:
            with request.env.cr.savepoint():
                uploads=request.httprequest.files.getlist('proofs')
                if len(uploads)>5:raise UserError('Attach up to five evidence files.')
                files=[(f.filename,f.stream.read(10*1024*1024+1)) for f in uploads if f.filename]
                order._supplier_receipt_case_respond(request.env.user,operation,note,files)
        except AccessError:raise Forbidden()
        except UserError as error:
            values=self._prepare_portal_layout_values()
            values.update({'supply':self._order_values(order),'page_name':'supply_order','error':str(error)})
            return request.render('somot_supplier_portal.detail',values)
        return request.redirect('/my/supply-orders/%s'%order.id)

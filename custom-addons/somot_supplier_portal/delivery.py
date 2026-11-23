import os
from markupsafe import Markup
from odoo import fields, models, _
from odoo.exceptions import AccessError, UserError
from odoo.tools.mimetypes import guess_mimetype
from .models import _TOKEN, _PROTECTED

_PROTECTED.update({'somot_delivery_stage','somot_dispatched_at','somot_delivery_proof_at'})
_ALLOWED={'image/jpeg','image/png','image/gif','image/webp','application/pdf'}

class PurchaseDelivery(models.Model):
    _inherit='purchase.order'
    somot_delivery_stage=fields.Selection([('preparing','Preparing'),('dispatched','Out for Delivery'),('proof','Delivery Proof Submitted')],readonly=True,copy=False)
    somot_dispatched_at=fields.Datetime(readonly=True,copy=False)
    somot_delivery_proof_at=fields.Datetime(readonly=True,copy=False)

    def _supplier_receipt_status(self):
        self.ensure_one()
        rows=self.order_line.filtered(lambda l:not l.display_type and l.product_qty>0)
        precision=self.env['decimal.precision'].precision_get('Product Unit')
        from odoo.tools.float_utils import float_compare
        if rows and all(float_compare(l.qty_received,l.product_qty,precision_digits=precision)>=0 for l in rows):return 'received'
        if any(l.qty_received>0 for l in rows):return 'partial'
        return 'waiting'

    def _supplier_shared_messages(self):
        self.ensure_one()
        return self.message_ids.filtered(lambda m:m.message_type=='comment' and not m.is_internal and (not m.subtype_id or not m.subtype_id.internal)).sorted(lambda m:(m.date,m.id))

    def _supplier_conversation_values(self):
        self.ensure_one()
        result=[]
        for msg in self._supplier_shared_messages():
            files=[]
            for file in msg.attachment_ids:
                url='/my/supply-orders/%s/messages/%s/files/%s'%(self.id,msg.id,file.id)
                files.append({'id':file.id,'name':file.name,'url':url,'image':file.mimetype in {'image/jpeg','image/png','image/gif','image/webp'}})
            result.append({'id':msg.id,'author':msg.author_id.name or _('So Mot'),'supplier':msg.author_id.commercial_partner_id==self.partner_id.commercial_partner_id,'date':fields.Datetime.context_timestamp(self.with_context(tz=self.env.user.tz or 'Asia/Manila'),msg.date).strftime('%d/%m/%Y %H:%M') if msg.date else '','body':Markup(msg.body or ''),'files':files})
        return result

    def _supplier_share_message(self,user,body='',files=None,operation='message'):
        self.ensure_one();self._supplier_check_owner(user)
        if operation not in ('message','dispatch','delivered'):raise UserError(_('Invalid delivery update.'))
        files=files or []
        if len(files)>5:raise UserError(_('Attach up to 5 photos/PDFs per message.'))
        attachments=[];total=0
        for filename,data in files:
            total+=len(data)
            if not data or len(data)>10*1024*1024 or total>20*1024*1024:raise UserError(_('Each file must be at most 10 MB; total attachments at most 20 MB.'))
            if guess_mimetype(data) not in _ALLOWED:raise UserError(_('Please attach a JPG, PNG, GIF, WebP image or PDF.'))
            filename=os.path.basename((filename or 'proof').replace('\\','/'))[:180]
            attachments.append((filename,data))
        text=(body or '').strip()[:8000]
        if operation=='message' and not text and not attachments:raise UserError(_('Write a message or attach a proof.'))
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset();self._supplier_check_owner(user)
        if operation!='message':
            if self.state!='purchase' or self.somot_supplier_response!='accepted':raise UserError(_('Accept the order before reporting delivery.'))
            if self._supplier_receipt_status()=='received':raise UserError(_('The branch already received this order. You can still send messages and attachments.'))
            values={}
            if operation=='dispatch':
                if self.somot_delivery_stage in ('dispatched','proof'):raise UserError(_('Dispatch has already been reported. Send a message for additional updates.'))
                values={'somot_delivery_stage':'dispatched','somot_dispatched_at':fields.Datetime.now()}
                text=_('Supplier reported: Out for Delivery.')+('\n'+text if text else '')
            else:
                if not attachments:raise UserError(_('Attach a delivery photo or signed delivery slip before submitting delivery proof.'))
                values={'somot_delivery_stage':'proof','somot_delivery_proof_at':fields.Datetime.now()}
                text=_('Supplier submitted proof of delivery. Branch receipt confirmation is pending.')+('\n'+text if text else '')
            self.write(self._private_values(values))
        return self.with_context(mail_create_nosubscribe=True,mail_post_autofollow=False,mail_notify_force_send=False).message_post(
            body=text,author_id=user.partner_id.id,message_type='comment',subtype_xmlid='mail.mt_comment',attachments=attachments)

    def action_supplier_receipt_proof(self):
        self.ensure_one();self.check_access('write')
        if not self.somot_supplier_request:raise AccessError(_('Not a direct supplier order.'))
        return {'type':'ir.actions.act_window','name':_('Share Receipt Proof with Supplier'),'res_model':'mail.compose.message','view_mode':'form','target':'new','context':{
            'default_model':'purchase.order','default_res_ids':repr(self.ids),'default_composition_mode':'comment',
            'mail_notify_force_send':False,'default_subtype_id':self.env.ref('mail.mt_comment').id,'default_body':'<p>Proof of receipt / quantity check:</p>',
        }}

class Picking(models.Model):
    _inherit='stock.picking'

    def _action_done(self):
        newly_done=self.filtered(lambda p:p.state!='done' and p.picking_type_id.code=='incoming')
        result=super()._action_done()
        for picking in newly_done.filtered(lambda p:p.state=='done'):
            for order in picking.move_ids.purchase_line_id.order_id.filtered('somot_supplier_request'):
                order.sudo().with_company(order.company_id).with_context(mail_create_nosubscribe=True,mail_post_autofollow=False,mail_notify_force_send=False).message_post(
                    body=_('Branch confirmed receipt %(receipt)s. Check the actual received quantities on this order.',receipt=picking.name),
                    message_type='comment',subtype_xmlid='mail.mt_comment')
        return result

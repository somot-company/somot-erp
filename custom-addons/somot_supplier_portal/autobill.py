from odoo import api, fields, models, Command, _
from odoo.exceptions import UserError, AccessError, ValidationError
from odoo.tools.float_utils import float_compare
from .models import _PROTECTED

_BILL_TOKEN=object()
_PROTECTED.update({'somot_auto_bill_status','somot_auto_bill_error'})

class Partner(models.Model):
    _inherit='res.partner'
    somot_auto_supplier_bill=fields.Boolean('Auto-create draft bill on branch receipt',help='Only direct supplier orders. Never posts a bill or makes a payment.')

class Bill(models.Model):
    _inherit='account.move'
    somot_supplier_auto_po_id=fields.Many2one('purchase.order',string='Auto-draft source PO',readonly=True,copy=False,check_company=True,ondelete='restrict')

    @api.model_create_multi
    def create(self,vals_list):
        if any(v.get('somot_supplier_auto_po_id') for v in vals_list) and self.env.context.get('somot_auto_bill_token') is not _BILL_TOKEN:
            raise AccessError(_('Auto-bill source is assigned by branch receipt processing.'))
        return super().create(vals_list)

    def write(self,vals):
        if 'somot_supplier_auto_po_id' in vals and self.env.context.get('somot_auto_bill_token') is not _BILL_TOKEN:
            raise AccessError(_('Auto-bill source cannot be reassigned manually.'))
        return super().write(vals)

class Purchase(models.Model):
    _inherit='purchase.order'
    somot_auto_bill_status=fields.Selection([('ready','Draft bill prepared'),('error','Billing setup needed')],readonly=True,copy=False)
    somot_auto_bill_error=fields.Text(readonly=True,copy=False)

    def button_draft(self):
        if self.filtered(lambda o:o.somot_supplier_request and (any(l.qty_received for l in o.order_line) or o.invoice_ids.filtered(lambda m:m.state!='cancel'))):
            raise UserError(_('This supplier order has receipts or bills. Use a return or reviewed correction instead of resetting it to Draft.'))
        return super().button_draft()

    def _supplier_sync_draft_bill(self):
        self.ensure_one()
        if not self.somot_supplier_request or not self.partner_id.commercial_partner_id.somot_auto_supplier_bill:return self.env['account.move']
        if self.state not in ('purchase','done'):raise UserError(_('Confirm the received purchase order before preparing its bill.'))
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id=%s FOR UPDATE',[self.id])
        self.order_line.invalidate_recordset(['qty_received','qty_invoiced','qty_to_invoice'])
        precision=self.env['decimal.precision'].precision_get('Product Unit')
        rows=self.order_line.filtered(lambda l:not l.display_type and float_compare(l.qty_received-l.qty_invoiced,0,precision_digits=precision)>0)
        if not rows:
            if self.invoice_ids.filtered(lambda m:m.move_type=='in_invoice' and m.state!='cancel'):
                self.write(self._private_values({'somot_auto_bill_status':'ready','somot_auto_bill_error':False}))
            return self.env['account.move']
        if rows.filtered(lambda l:l.price_unit<=0):raise UserError(_('Set the agreed supplier purchase price before preparing the draft bill.'))
        # Append received, not-yet-billed quantities to an existing auto draft. Never overwrite reviewed lines.
        draft=self.invoice_ids.filtered(lambda m:m.state=='draft' and m.move_type=='in_invoice' and m.somot_supplier_auto_po_id==self and m.partner_id==self.partner_id and m.currency_id==self.currency_id)[:1]
        commands=[]
        for line in rows:
            vals=line._prepare_account_move_line(move=draft)
            vals['quantity']=line.qty_received-line.qty_invoiced
            commands.append(Command.create(vals))
        context={'default_move_type':'in_invoice','somot_auto_bill_token':_BILL_TOKEN,'mail_create_nosubscribe':True,'tracking_disable':True}
        if draft:
            draft.with_context(**context).write({'invoice_line_ids':commands})
        else:
            vals=self._prepare_invoice()
            vals.update({'invoice_line_ids':commands,'somot_supplier_auto_po_id':self.id})
            draft=self.env['account.move'].with_company(self.company_id).with_context(**context).create(vals)
        assert draft.state=='draft' and draft.company_id==self.company_id and draft.move_type=='in_invoice'
        self.write(self._private_values({'somot_auto_bill_status':'ready','somot_auto_bill_error':False}))
        # Put a review task on the draft for an accountant with access to this branch/root.
        accountants=self.env['res.users'].search([('active','=',True),('share','=',False),('company_ids','in',[self.company_id.id,self.company_id.root_id.id])],order='id')
        accountant=accountants.filtered(lambda u:u.has_group('account.group_account_invoice'))[:1]
        if accountant and not draft.activity_ids.filtered(lambda a:a.summary=='Review supplier draft bill'):
            draft.activity_schedule('mail.mail_activity_data_todo',user_id=accountant.id,summary='Review supplier draft bill',note=_('Check supplier invoice, bill date, fixed price, tax and expense mapping before posting. Receipt proof alone is not a supplier invoice.'))
        return draft

    def _supplier_try_auto_bill(self):
        self.ensure_one()
        if not self.somot_supplier_request or not self.partner_id.commercial_partner_id.somot_auto_supplier_bill:return self.env['account.move']
        try:
            with self.env.cr.savepoint():return self._supplier_sync_draft_bill()
        except (UserError,ValidationError,AccessError) as error:
            self.write(self._private_values({'somot_auto_bill_status':'error','somot_auto_bill_error':str(error)[:2000]}))
            return self.env['account.move']

    def action_retry_supplier_draft_bill(self):
        for order in self:
            order.check_access('write')
            if not self.env.user.has_group('purchase.group_purchase_user'):raise AccessError(_('Purchase access is required.'))
            order.sudo().with_company(order.company_id)._supplier_try_auto_bill()
        return True

class Picking(models.Model):
    _inherit='stock.picking'

    def _action_done(self):
        newly_done=self.filtered(lambda p:p.state!='done' and p.picking_type_id.code=='incoming')
        result=super()._action_done()
        for picking in newly_done.filtered(lambda p:p.state=='done'):
            for order in picking.move_ids.purchase_line_id.order_id.filtered('somot_supplier_request'):
                # Elevate only the internal bill creation derived from this validated receipt.
                # The receiver does not gain accounting access and the bill remains unposted.
                order.sudo().with_company(order.company_id)._supplier_try_auto_bill()
        return result

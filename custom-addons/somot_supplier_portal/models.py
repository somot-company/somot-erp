import math
from odoo import api, fields, models, _
from odoo.tools.float_utils import float_compare
from odoo.exceptions import AccessError, UserError

_TOKEN=object()
_PROTECTED={'somot_supplier_request','somot_supplier_response','somot_supplier_response_note','somot_supplier_responded_by','somot_supplier_responded_at'}

class Partner(models.Model):
    _inherit='res.partner'
    somot_supply_portal_enabled=fields.Boolean('Direct-delivery supplier portal', help='Inventory orders routed to this supplier are made available directly, without manager approval.')

class Purchase(models.Model):
    _inherit='purchase.order'
    somot_supplier_request=fields.Boolean(readonly=True,copy=False)
    somot_supplier_response=fields.Selection([('pending','Awaiting supplier'),('accepted','Accepted'),('change','Change requested'),('declined','Declined')],readonly=True,copy=False)
    somot_supplier_response_note=fields.Text(readonly=True,copy=False)
    somot_supplier_responded_by=fields.Many2one('res.users',readonly=True,copy=False)
    somot_supplier_responded_at=fields.Datetime(readonly=True,copy=False)

    @api.model_create_multi
    def create(self,vals_list):
        if any(_PROTECTED.intersection(vals) for vals in vals_list):raise AccessError(_('Supplier response fields cannot be set directly.'))
        return super().create(vals_list)

    def write(self,vals):
        vals=dict(vals);token=vals.pop('_somot_supplier_token',None)
        if _PROTECTED.intersection(vals) and token is not _TOKEN:
            raise AccessError(_('Supplier response is controlled by the supplier portal.'))
        return super().write(vals)

    @classmethod
    def _private_values(cls,vals):
        return dict(vals,_somot_supplier_token=_TOKEN)

    def _publish_supplier_request(self):
        self.ensure_one();self.check_access('write')
        if not self.env.user.has_group('purchase.group_purchase_user'):raise AccessError(_('Purchase access is required.'))
        if not self.somot_inventory_sheet_id or not self.partner_id.commercial_partner_id.somot_supply_portal_enabled:
            raise UserError(_('This supplier is not enabled for direct portal ordering.'))
        if self.state not in ('draft','sent','purchase') or self.invoice_ids or any(l.qty_received for l in self.order_line):
            raise UserError(_('Only an unfulfilled request can be published.'))
        self.with_context(tracking_disable=True).write(self._private_values({'state':('purchase' if self.state=='purchase' else 'sent'),'somot_supplier_request':True,'somot_supplier_response':'pending','somot_supplier_response_note':False,'somot_supplier_responded_by':False,'somot_supplier_responded_at':False}))

    def action_resend_supplier_request(self):
        for order in self:
            if order.somot_supplier_response!='change':raise UserError(_('Only requests awaiting changes can be resent.'))
            order._publish_supplier_request()
        return True

    def _approval_allowed(self):
        self.ensure_one()
        if self.somot_supplier_request:return True
        return super()._approval_allowed()

    def _supplier_check_owner(self,user):
        self.ensure_one()
        if (not user.active or not user.has_group('base.group_portal')
            or not self.somot_supplier_request
            or not self.partner_id.commercial_partner_id.somot_supply_portal_enabled
            or self.partner_id.commercial_partner_id!=user.partner_id.commercial_partner_id):
            raise AccessError(_('This supplier request is not available to your account.'))

    def _supplier_can_respond(self):
        self.ensure_one()
        return (self.somot_supplier_request and self.state in ('draft','sent','purchase')
                and self.somot_supplier_response=='pending'
                and not self.invoice_ids and not any(l.qty_received for l in self.order_line))

    def _supplier_respond(self,user,response,note='',quantities=None):
        self.ensure_one();self._supplier_check_owner(user)
        if response not in ('accepted','change','declined'):raise UserError(_('Invalid supplier response.'))
        self.env.cr.execute('SELECT id FROM purchase_order WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset()
        self._supplier_check_owner(user)
        if not self._supplier_can_respond():raise UserError(_('This request has already been answered, received, invoiced or cancelled.'))
        rows=self.order_line.filtered(lambda l:not l.display_type)
        if quantities is None:quantities={str(l.id):l.product_qty for l in rows}
        if not isinstance(quantities,dict) or set(quantities)!=set(str(l.id) for l in rows):
            raise UserError(_('Availability must refer to all and only the lines on this order.'))
        changes=[];precision=self.env['decimal.precision'].precision_get('Product Unit')
        for line in rows:
            try:value=float(quantities[str(line.id)])
            except (TypeError,ValueError):raise UserError(_('Enter valid available quantities.'))
            if not math.isfinite(value) or value<0:raise UserError(_('Available quantities cannot be negative.'))
            if float_compare(value,line.product_qty,precision_digits=precision):changes.append(line)
            line.write({'somot_supplier_available_qty':value,'somot_supplier_qty_set':True,'_somot_supplier_token':_TOKEN})
        note=(note or '').strip()[:2000]
        if response=='accepted' and changes:
            response='change'
            note=note or _('Supplier proposed different quantities. Branch confirmation is required; ordered quantities and fixed prices are unchanged.')
        if response=='accepted' and any(l.price_unit<=0 for l in rows):
            raise UserError(_('The agreed purchase price is not configured. So Mot must set it before acceptance; suppliers cannot change prices.'))
        if response in ('change','declined') and not note:raise UserError(_('Please give a reason or describe the required changes.'))
        self.with_context(tracking_disable=True).write(self._private_values({'somot_supplier_response':response,'somot_supplier_response_note':note,'somot_supplier_responded_by':user.id,'somot_supplier_responded_at':fields.Datetime.now()}))
        if response=='accepted':
            if self.state in ('draft','sent'):
                self.with_company(self.company_id).with_context(tracking_disable=True,mail_create_nosubscribe=True,mail_notify_force_send=False).button_confirm()
            self.with_context(tracking_disable=True).write({'acknowledged':True})
        elif response=='declined' and self.state in ('draft','sent'):
            self.with_context(tracking_disable=True).button_cancel()
        # Declining an already-confirmed PO is a response, never a silent cancellation of its receipt.
        return True

    def action_apply_supplier_quantities(self):
        for order in self:
            order.check_access('write')
            if not self.env.user.has_group('purchase.group_purchase_user'):raise AccessError(_('Purchase access is required.'))
            if order.somot_supplier_response!='change' or order.state not in ('sent','purchase') or order.invoice_ids or any(l.qty_received for l in order.order_line):
                raise UserError(_('Only an unreceived request awaiting changes can be updated.'))
            lines=order.order_line.filtered(lambda l:not l.display_type and l.somot_supplier_qty_set)
            if not any(l.somot_supplier_available_qty>0 for l in lines):raise UserError(_('No positive available quantity was proposed. Review or cancel the order.'))
            for line in lines:
                # Native procurement updates open receipt quantities. Preserve every agreed price/discount/tax.
                line.write({'product_qty':line.somot_supplier_available_qty,'price_unit':line.price_unit,'discount':line.discount,'tax_ids':[(6,0,line.tax_ids.ids)]})
            order._publish_supplier_request()
        return True

class PurchaseLine(models.Model):
    _inherit='purchase.order.line'
    somot_supplier_available_qty=fields.Float(string='Supplier Available Qty',readonly=True,copy=False,digits='Product Unit')
    somot_supplier_qty_set=fields.Boolean(readonly=True,copy=False)

    @api.model_create_multi
    def create(self,vals_list):
        if any({'somot_supplier_available_qty','somot_supplier_qty_set'}.intersection(v) for v in vals_list):
            raise AccessError(_('Availability is recorded by the supplier portal.'))
        return super().create(vals_list)

    def write(self,vals):
        vals=dict(vals);token=vals.pop('_somot_supplier_token',None)
        if {'somot_supplier_available_qty','somot_supplier_qty_set'}.intersection(vals) and token is not _TOKEN:
            raise AccessError(_('Availability is recorded by the supplier portal.'))
        return super().write(vals)

class Inventory(models.Model):
    _inherit='somot.inventory.sheet'

    def _after_purchase_created(self,orders):
        result=super()._after_purchase_created(orders)
        warehouse_orders = self._create_cwh_order_requests(orders)
        for order in (orders - warehouse_orders).filtered(lambda o:o.partner_id.commercial_partner_id.somot_supply_portal_enabled):
            order._publish_supplier_request()
        return result

    @api.model
    def get_workspace(self,sheet_id=False):
        result=super().get_workspace(sheet_id)
        if result['sheet']:
            sheet=self.browse(result['sheet']['id'])
            lookup={o.id:o for o in sheet.purchase_ids}
            for item in result['sheet']['purchases']:
                order=lookup[item['id']]
                request = order.sudo().somot_cwh_request_ids
                if request:
                    state_labels = dict(request._fields['state']._description_selection(request.env))
                    item['state'] = state_labels[request.state]
                elif order.somot_supplier_request:
                    item['state']=dict(order._fields['somot_supplier_response'].selection).get(order.somot_supplier_response,'')
                    item['response_note']=order.somot_supplier_response_note or ''
        return result

from odoo import api,fields,models
from odoo.exceptions import UserError,AccessError

TOKEN=object()

class BillEvidence(models.Model):
    _inherit='account.move'
    somot_evidence_exception=fields.Boolean(string='Approved Missing-Document Exception',copy=False,tracking=True)
    somot_evidence_reason=fields.Text(string='Missing-Document Reason',copy=False,tracking=True)
    somot_evidence_approved_by=fields.Many2one('res.users',readonly=True,copy=False)
    somot_evidence_approved_at=fields.Datetime(readonly=True,copy=False)

    def _somot_has_bill_evidence(self,exclude_ids=None):
        self.ensure_one()
        if self.env['ir.attachment'].sudo().search_count([('res_model','=','account.move'),('res_id','=',self.id),('type','=','binary'),('file_size','>',0),('id','not in',exclude_ids or [])]):return True
        # A real posted inter-unit invoice is already the source document.
        source=self.sudo().auto_invoice_id
        if source and source.state=='posted' and source.move_type=='out_invoice' and source.company_id.root_id!=self.company_id.root_id and self.commercial_partner_id==source.company_id.partner_id.commercial_partner_id:
            return True
        return False

    def _somot_validate_exception_write(self,values):
        if {'somot_evidence_approved_by','somot_evidence_approved_at'} & values.keys() and self.env.context.get('somot_evidence_internal') is not TOKEN:raise AccessError('Document-exception audit is assigned at posting.')
        if {'somot_evidence_exception','somot_evidence_reason'} & values.keys():
            if not self.env.su and not self.env.user.has_group('somot_revenue_control.group_bill_evidence_exception'):raise AccessError('Vendor Bill Missing-Document Exception permission is required.')
            if self.filtered(lambda m:m.state!='draft'):raise UserError('Posted evidence exception details are locked.')

    @api.model_create_multi
    def create(self,values_list):
        for values in values_list:self._somot_validate_exception_write({k:v for k,v in values.items() if v and k.startswith('somot_evidence_')})
        return super().create(values_list)

    def write(self,values):
        self._somot_validate_exception_write(values)
        return super().write(values)

    def _post(self,soft=True):
        exceptions=self.browse()
        for bill in self.filtered(lambda m:m.move_type in ('in_invoice','in_refund') and m.state=='draft'):
            if bill._somot_has_bill_evidence():continue
            if not bill.somot_evidence_exception:raise UserError('Attach the supplier invoice or supporting document before posting this Vendor Bill. You may save a Draft without attachments. Authorized accountants can approve a documented exception.')
            if not self.env.su and not self.env.user.has_group('somot_revenue_control.group_bill_evidence_exception'):raise AccessError('Only an authorized accountant may post a missing-document exception.')
            if not (bill.somot_evidence_reason or '').strip():raise UserError('Enter the reason for the missing supporting document before posting.')
            exceptions|=bill
        result=super()._post(soft=soft)
        for bill in exceptions.filtered(lambda m:m.state=='posted'):
            bill.with_context(somot_evidence_internal=TOKEN).write({'somot_evidence_approved_by':self.env.user.id,'somot_evidence_approved_at':fields.Datetime.now()})
        return result

class BillEvidenceAttachment(models.Model):
    _inherit='ir.attachment'
    def _somot_protect_bill_evidence(self):
        ids=self.filtered(lambda a:a.res_model=='account.move' and a.res_id).mapped('res_id')
        bills=self.env['account.move'].sudo().browse(ids).exists().filtered(lambda m:m.move_type in ('in_invoice','in_refund') and m.state=='posted')
        for bill in bills:
            if bill.somot_evidence_exception and bill.somot_evidence_approved_by and bill.somot_evidence_reason:continue
            if not bill._somot_has_bill_evidence(exclude_ids=self.ids):raise UserError('This is the last supporting document of a posted Vendor Bill. Review/reset the bill through the accounting workflow before removing or replacing its evidence.')
    def unlink(self):
        self._somot_protect_bill_evidence()
        return super().unlink()
    def write(self,values):
        if {'datas','raw','res_model','res_id','type'} & values.keys():self._somot_protect_bill_evidence()
        return super().write(values)

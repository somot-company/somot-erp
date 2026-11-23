import base64
from odoo import fields, models
from odoo.exceptions import UserError
from ..parsers import parse_details

class DailyTransferImport(models.TransientModel):
    _inherit='somot.revenue.import.wizard'
    revenue_day_id=fields.Many2one('somot.revenue.day',readonly=True)
    transfer_only=fields.Boolean(readonly=True)

    def action_import(self):
        self.ensure_one()
        day=self.revenue_day_id
        if self.transfer_only or day:
            if self.kind not in ('kiot','ayala'):raise UserError('This workflow imports bank-transfer detail only. Daily sales are synced from Firebase.')
            if not day or day.company_id!=self.company_id or day.is_sample!=self.is_sample:raise UserError('Import must use the selected revenue day/company/data mode.')
            try:rows=parse_details(base64.b64decode(self.file_data),self.filename,self.kind)
            except (ValueError,KeyError,IndexError,TypeError) as exc:raise UserError('Invalid transfer file: %s' % exc) from exc
            for row in rows:
                mapping=self.env['somot.revenue.branch.map'].resolve(row['branch'],self.company_id)
                if mapping.branch_id!=day.branch_id or row['created'].date()!=day.date:
                    raise UserError('This file contains another branch/date. Export transfers for the selected revenue day before importing.')
        action=super().action_import()
        if self.kind=='ayala':
            batch=self.env[action.get('res_model')].browse(action.get('res_id')) if action.get('res_model')=='somot.revenue.import' else self.env['somot.revenue.import']
            affected=day or batch.receipt_ids.day_id
            for target in affected.filtered(lambda d:d._ayala_dinein_source()):
                target.ayala_transfer_details_loaded=True
                target._sync_ayala_payment_split()
        if day:return {'type':'ir.actions.act_window','name':'Daily Revenue','res_model':'somot.revenue.day','res_id':day.id,'view_mode':'form','target':'current'}
        return action

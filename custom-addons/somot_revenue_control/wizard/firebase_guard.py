from odoo import models
from odoo.exceptions import UserError

class FirebaseAccountingGuard(models.TransientModel):
    _inherit='somot.revenue.accounting.wizard'
    def action_create(self):
        for wizard in self:
            self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[wizard.day_id.id])
            if wizard.day_id.ayala_split_pending:raise UserError('Import the complete Ayala transfer file before creating accounting. Revenue confirmation does not require the payment split.')
            sources=wizard.day_id.firebase_source_ids
            sources.invalidate_recordset()
            if sources.filtered(lambda s:s.state!='imported' or not s.reviewed or not s.management_confirmed or s.issue_text):
                raise UserError('Review all Firebase sources and resolve missing/changed source data before creating an accounting draft.')
        return super().action_create()

from odoo import fields, models
from odoo.exceptions import UserError

class DailyRevenueHub(models.Model):
    _inherit='somot.revenue.day'

    def action_sync_sales(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','name':'Sync / Preview Sales','res_model':'somot.revenue.firebase.sync','view_mode':'form','target':'new',
                'context':{'default_company_id':self.company_id.id,'default_branch_id':self.branch_id.id,'default_date_from':str(self.date),'default_date_to':str(self.date)}}

    def action_import_transfer_file(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','name':'Import Bank Transfer Details','res_model':'somot.revenue.import.wizard','view_mode':'form','target':'new',
                'context':{'default_company_id':self.company_id.id,'default_revenue_day_id':self.id,'default_transfer_only':True,
                           'default_kind':'ayala' if self.branch_id.name=='Ayala Mall' else 'kiot','default_is_sample':self.is_sample,'default_bank_transfer_only':True}}

    def action_open_matching(self):
        self.ensure_one()
        action=self.env.ref('somot_revenue_control.action_revenue_workbench').read()[0]
        action['params']={'branch_id':self.branch_id.id,'date':str(self.date)}
        return action

class DailyFirebaseReview(models.Model):
    _inherit='somot.revenue.firebase.source'
    def action_open_review(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','res_model':self._name,'res_id':self.id,'view_mode':'form','target':'new'}

class DailySyncPreview(models.TransientModel):
    _inherit='somot.revenue.firebase.sync'
    preview_source_ids=fields.Many2many('somot.revenue.firebase.source',readonly=True)
    preview_complete=fields.Boolean(readonly=True)
    preview_scope=fields.Char(readonly=True)

    def action_preview(self):
        self=self._sync_wizard_context()
        action=super().action_preview()
        sources=self.env['somot.revenue.firebase.source'].search(action['domain'])
        self.write({'preview_source_ids':[(6,0,sources.ids)],'preview_complete':True,'preview_scope':self._preview_scope_key(sources)})
        return {'type':'ir.actions.act_window','name':'Sales Preview','res_model':self._name,'res_id':self.id,'view_mode':'form','target':'new'}

    def action_import_preview(self):
        self.ensure_one()
        self=self._sync_wizard_context()
        if not self.preview_complete or not self.preview_source_ids:raise UserError('Preview the selected branches and dates with available sales first.')
        sources=self.preview_source_ids
        if self.preview_scope!=self._preview_scope_key(sources):
            raise UserError('The branch, dates or sales data changed. Preview again before importing.')
        mappings=self._sync_mappings()
        allowed_pairs={(m.branch_id.id,m.source_name) for m in mappings}
        if any(s.company_id!=self.company_id or (s.branch_id.id,s.source_branch) not in allowed_pairs
               or not self._scan_start() <= s.date <= self.date_to
               or (s.date < self.date_from and (not s.late_arrival or s.state not in ('preview', 'imported')))
               for s in sources):
            raise UserError('The selection changed. Preview again before importing.')
        if sources.filtered(lambda s:s.state=='missing'):raise UserError('Some sources are missing. Review the source changes before continuing.')
        sources.filtered(lambda s:s.state in ('preview','changed')).sorted('id').action_import()
        days=sources.day_id
        if len(days)==1:
            return {'type':'ir.actions.act_window','name':'Daily Revenue','res_model':'somot.revenue.day','res_id':days.id,'view_mode':'form','target':'current','context':{'allowed_company_ids':self.env.companies.ids}}
        action=self.env['ir.actions.actions']._for_xml_id('somot_revenue_control.action_days')
        action['domain']=[('id','in',days.ids)]
        action['context']={'allowed_company_ids':self.env.companies.ids}
        return action

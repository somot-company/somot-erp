from odoo import api, fields, models
from odoo.exceptions import AccessError,UserError

class UserAccess(models.Model):
    _inherit='res.users'
    somot_petty_assigned_funds=fields.Many2many('somot.petty.fund',compute='_somot_assigned_funds',string='Custodian Funds')

    def _somot_assigned_funds(self):
        for user in self:user.somot_petty_assigned_funds=self.env['somot.petty.fund'].sudo().search([('employee_id.user_id','=',user.id)])

    somot_access_scope=fields.Text(compute='_somot_access_summary',string='Effective Company / Branch Scope')
    somot_petty_role_label=fields.Char(compute='_somot_access_summary',string='Petty Cash Role')
    @api.depends('company_ids','group_ids')
    def _somot_access_summary(self):
        for user in self:
            user.somot_petty_role_label='No Access'
            for role,label in [('group_fund_admin','Fund Administrator'),('group_treasurer','Treasurer'),('group_branch_manager','Branch Supervisor'),('group_branch','Branch User'),('group_viewer','Viewer')]:
                if self.env.ref('somot_petty_cash.'+role) in user.all_group_ids:
                    user.somot_petty_role_label=label;break
            lines=[]
            for company in user.company_ids:
                children=self.env['res.company'].sudo().search([('id','child_of',company.id),('id','!=',company.id),('active','=',True)])
                lines.append(company.name+(' — includes branch scope: '+', '.join(children.mapped('name')) if children else ''))
            user.somot_access_scope='\n'.join(lines)

class ExpenseRoleAccess(models.Model):
    _inherit='hr.expense'
    def write(self,values):
        if self.petty_batch_id:self.petty_batch_id.check_access('write')
        return super().write(values)
    def unlink(self):
        if self.petty_batch_id:self.petty_batch_id.check_access('write')
        return super().unlink()

class ReceiptRoleAccess(models.Model):
    _inherit='ir.attachment'
    def _petty_evidence_check(self):
        ids=self.filtered(lambda a:a.res_model=='hr.expense' and a.res_id).mapped('res_id')
        expenses=self.env['hr.expense'].sudo().browse(ids).exists() if ids else self.env['hr.expense']
        if expenses.petty_batch_id:
            self.env['somot.petty.batch'].browse(expenses.petty_batch_id.ids).check_access('write')
        return super()._petty_evidence_check()
    @api.model_create_multi
    def create(self,values_list):
        for values in values_list:
            if values.get('res_model')=='hr.expense' and values.get('res_id'):
                expense=self.env['hr.expense'].sudo().browse(values['res_id']).exists()
                if expense.petty_batch_id:
                    batch=self.env['somot.petty.batch'].browse(expense.petty_batch_id.id)
                    batch.check_access('write')
                    if batch.state not in ('draft','returned'):raise UserError('Return the batch to draft before adding receipt evidence.')
        return super().create(values_list)

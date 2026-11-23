from odoo import api, fields, models, Command
from odoo.exceptions import UserError, ValidationError

class AccountingWizard(models.TransientModel):
    _name='somot.revenue.accounting.wizard'
    _description='Create reviewed revenue accounting draft'
    day_id=fields.Many2one('somot.revenue.day',required=True,readonly=True)
    company_id=fields.Many2one(related='day_id.company_id')
    currency_id=fields.Many2one(related='company_id.currency_id')
    journal_id=fields.Many2one('account.journal',required=True,domain="[('company_id','=',company_id),('type','=','general')]")
    expected_total=fields.Monetary(compute='_compute_balance')
    line_ids=fields.One2many('somot.revenue.accounting.line','wizard_id')
    counter_balance=fields.Monetary(compute='_compute_balance')
    difference=fields.Monetary(compute='_compute_balance')
    reviewed=fields.Boolean(string='I reviewed revenue, VAT, discounts, fees and withholding separately')
    review_note=fields.Text(required=True)

    @api.depends('line_ids.debit','line_ids.credit','day_id.expectation_ids.final_amount')
    def _compute_balance(self):
        for rec in self:
            rec.expected_total=sum(rec.day_id.expectation_ids.mapped('final_amount'))
            rec.counter_balance=sum(l.credit-l.debit for l in rec.line_ids)
            rec.difference=rec.currency_id.round(rec.expected_total-rec.counter_balance)

    def action_create(self):
        self.ensure_one()
        if not self.env.is_superuser() and not self.env.user.has_group('account.group_account_user'):raise UserError('Full accounting access is required.')
        day=self.day_id
        self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[day.id])
        day.invalidate_recordset(['account_move_id','state'])
        if day.account_move_id or day.is_sample or not day.accounting_ready:raise UserError('Only an approved non-sample day without an existing accounting draft is eligible.')
        if not self.reviewed or not self.review_note or not self.line_ids or self.expected_total<=0:raise UserError('Enter and review the accounting breakdown. Net receipt is not automatically revenue.')
        if abs(self.difference)>.005:raise UserError('Credits minus debits in the breakdown must equal the total expected receipts.')
        if self.journal_id.company_id!=day.company_id:raise UserError('Select a journal under the legal company.')
        vals=[]
        channels=self.env['somot.revenue.channel'].search([('company_id','=',day.company_id.id)])
        for expected in day.expectation_ids.filtered(lambda l:l.final_amount):
            channel=channels.filtered(lambda c:c.code==expected.channel)
            if not channel or not channel.clearing_account_id.reconcile:raise UserError('Configure a reconcilable clearing account for every channel.')
            vals.append(Command.create({'name':'%s / %s' % (day.name,channel.name),
                'account_id':channel.clearing_account_id.id,'debit':expected.final_amount,
                'analytic_distribution':False}))
        for line in self.line_ids:
            if day.company_id not in line.account_id.company_ids and not any(c==day.company_id.root_id for c in line.account_id.company_ids):
                raise UserError('Breakdown account belongs to another legal company.')
            distribution={str(day.analytic_id.id):100}
            if line.channel_id:
                if line.channel_id.company_id!=day.company_id:raise UserError('Breakdown channel belongs to another company.')
                distribution={str(day.analytic_id.id)+','+str(line.channel_id.analytic_id.id):100}
            vals.append(Command.create({'name':line.name,'account_id':line.account_id.id,
                'debit':line.debit,'credit':line.credit,'analytic_distribution':distribution
                if line.account_id.account_type in ['income','income_other','expense','expense_direct_cost','expense_depreciation'] else False}))
        move=self.env['account.move'].with_company(day.company_id).create({'journal_id':self.journal_id.id,
            'date':day.date,'ref':'SO MOT revenue %s' % day.name,'line_ids':vals})
        day.account_move_id=move
        day.message_post(body='Accounting draft created after manual classification. '+self.review_note)
        return {'type':'ir.actions.act_window','res_model':'account.move','res_id':move.id,'view_mode':'form'}

class AccountingLine(models.TransientModel):
    _name='somot.revenue.accounting.line'
    _description='Manually reviewed revenue/fee/tax breakdown'
    wizard_id=fields.Many2one('somot.revenue.accounting.wizard',required=True,ondelete='cascade')
    company_id=fields.Many2one(related='wizard_id.company_id')
    currency_id=fields.Many2one(related='wizard_id.currency_id')
    name=fields.Char(required=True)
    account_id=fields.Many2one('account.account',required=True)
    channel_id=fields.Many2one('somot.revenue.channel')
    debit=fields.Monetary()
    credit=fields.Monetary()

    @api.constrains('debit','credit')
    def _check_sides(self):
        for rec in self:
            if rec.debit<0 or rec.credit<0 or bool(rec.debit)==bool(rec.credit):
                raise ValidationError('Use a positive debit OR credit on each breakdown line.')

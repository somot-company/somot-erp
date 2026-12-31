import json
from odoo import api, fields, models
from odoo.exceptions import UserError
from ..firebase_sales import normalize


class ManagementRevenue(models.Model):
    _name='somot.revenue.management'
    _description='Confirmed management revenue contribution'
    _inherit=['mail.thread']
    _order='date desc, branch_id, channel'
    name=fields.Char(required=True,readonly=True)
    source_id=fields.Many2one('somot.revenue.firebase.source',required=True,readonly=True,ondelete='restrict')
    day_id=fields.Many2one(related='source_id.day_id',store=True,readonly=True)
    company_id=fields.Many2one('res.company',required=True,readonly=True)
    branch_id=fields.Many2one('res.company',required=True,readonly=True)
    analytic_id=fields.Many2one('account.analytic.account',required=True,readonly=True)
    date=fields.Date(required=True,readonly=True)
    channel=fields.Selection([('dinein','Dine-in'),('grabfood','GrabFood'),('foodpanda','Foodpanda'),('online','Online Order')],readonly=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    gross=fields.Monetary(readonly=True,tracking=True)
    commission=fields.Monetary(readonly=True,tracking=True)
    net_sales=fields.Monetary(readonly=True,tracking=True)
    marketing=fields.Monetary(readonly=True,tracking=True)
    sales_expense=fields.Monetary(readonly=True,tracking=True)
    contribution=fields.Monetary(readonly=True,string='After Sales / Marketing',tracking=True)
    expected_receipts=fields.Monetary(readonly=True,tracking=True,string='Net Settlement')
    source_hash=fields.Char(readonly=True)
    mapping_version=fields.Char(readonly=True)
    classification_json=fields.Text(readonly=True)
    confirmed_by=fields.Many2one('res.users',readonly=True)
    confirmed_at=fields.Datetime(readonly=True)
    state=fields.Selection([('confirmed','Confirmed'),('void','Reopened')],readonly=True,tracking=True)
    source_state=fields.Selection(related='source_id.state')
    _unique_source=models.Constraint('unique(source_id)','This source already has a management record.')

    def unlink(self):
        raise UserError('Management history cannot be deleted. Reopen it from the source with a review note.')


class ManagementSource(models.Model):
    _inherit='somot.revenue.firebase.source'
    management_ids=fields.One2many('somot.revenue.management','source_id',readonly=True)
    management_confirmed=fields.Boolean(compute='_compute_management_confirmed')

    settlement_adjustment=fields.Monetary(string='Reviewed Settlement Deduction', help='Positive: additional Sales Expense deducted from settlement. Negative: reviewed credit. Never changes source Net Settlement.')
    settlement_adjustment_note=fields.Text(string='Settlement Review Note')
    settlement_adjusted_by=fields.Many2one('res.users',readonly=True)
    settlement_adjusted_at=fields.Datetime(readonly=True)

    def _normalized_sales(self, row):
        self.ensure_one()
        return normalize(row, settlement_adjustment=self.settlement_adjustment,
                         settlement_adjustment_note=self.settlement_adjustment_note or '')

    def write(self, values):
        review_fields={'settlement_adjustment','settlement_adjustment_note'}
        if {'settlement_adjusted_by','settlement_adjusted_at'} & values.keys():
            raise UserError('Settlement reviewer audit is assigned automatically.')
        if review_fields & values.keys():
            for source in self.sorted('id'):
                self.env.cr.execute('SELECT id FROM somot_revenue_firebase_source WHERE id=%s FOR UPDATE',[source.id])
                source.invalidate_recordset()
                if source.day_id:
                    self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[source.day_id.id])
                    source.day_id.invalidate_recordset()
                if source.management_confirmed or source.day_id.account_move_id:
                    raise UserError('Reopen management confirmation before reviewing an adjustment. Posted accounting requires a separate correction.')
                if source.day_id and self.env['somot.revenue.match.line'].search_count(['|',('expectation_id','in',source.day_id.expectation_ids.ids),('receipt_id','in',source.day_id.receipt_ids.ids)]):
                    raise UserError('Review existing bank allocations before changing settlement classification.')
                amount=values.get('settlement_adjustment',source.settlement_adjustment)
                note=values.get('settlement_adjustment_note',source.settlement_adjustment_note) or ''
                if amount and (source.channel!='grabfood' or not note.strip()):
                    raise UserError('Only Grab sources support a reviewed settlement adjustment; a review note is required.')
            values=dict(values,settlement_adjusted_by=self.env.user.id,settlement_adjusted_at=fields.Datetime.now(),reviewed=False)
        return super().write(values)

    @api.depends('management_ids.state')
    def _compute_management_confirmed(self):
        for source in self:source.management_confirmed=bool(source.management_ids.filtered(lambda r:r.state=='confirmed'))

    def _management_mapping(self):
        self.ensure_one()
        data=self._normalized_sales(json.loads(self.source_json))
        self.write({'mapping_json':json.dumps(data),'issue_text':'\n'.join(data['issues']),
                    **{k:data[k] for k in ('gross','payout','commission','marketing','sales_expense','tax_pending')}})
        return data

    def action_confirm_management(self):
        for source in self.sorted('id'):
            self.env.cr.execute('SELECT id FROM somot_revenue_firebase_source WHERE id=%s FOR UPDATE',[source.id])
            source.invalidate_recordset()
            if source.day_id:
                self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[source.day_id.id])
                source.day_id.invalidate_recordset()
            if source.state in ('changed','missing'):raise UserError('Resolve changed/missing source data before confirming management revenue.')
            data=source._management_mapping()
            if data['issues']:raise UserError('Resolve the source checks before confirming management revenue:\n'+source.issue_text)
            if source.management_confirmed:continue
            if not source.day_id:source.action_import()
            values={'name':source.name,'source_id':source.id,'company_id':source.company_id.id,'branch_id':source.branch_id.id,
                'analytic_id':source.analytic_id.id,'date':source.date,'channel':source.channel,'gross':data['gross'],
                'commission':data['commission'],'net_sales':data['management_net_sales'],'marketing':data['marketing'],
                'sales_expense':data['sales_expense'],'contribution':data['management_net_sales']-data['marketing']-data['sales_expense'],
                'expected_receipts':data['payout'],'source_hash':source.source_hash,'mapping_version':'2026-11-09.actual-net-settlement.v2',
                'classification_json':json.dumps(data),'confirmed_by':self.env.user.id,'confirmed_at':fields.Datetime.now(),'state':'confirmed'}
            record=source.management_ids
            if record:record.write(values)
            else:record=self.env['somot.revenue.management'].create(values)
            record.message_post(body='Confirmed to branch/company management revenue. No accounting entry or bank reconciliation was created.')
            source.write({'reviewed':True,'review_note':source.review_note or 'Confirmed and classified for management reporting.'})
        return True

    def action_reopen_management(self):
        for source in self:
            self.env.cr.execute('SELECT id FROM somot_revenue_firebase_source WHERE id=%s FOR UPDATE',[source.id])
            if source.day_id:
                self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[source.day_id.id])
                source.day_id.invalidate_recordset()
            if source.day_id.account_move_id:raise UserError('An accounting document exists. Use a reviewed accounting correction instead.')
            if not source.review_note:raise UserError('Enter the reason for reopening in Review Note first.')
            record=source.management_ids.filtered(lambda r:r.state=='confirmed')
            record.write({'state':'void'})
            record.message_post(body='Management confirmation reopened: '+source.review_note)
            source.reviewed=False
        return True

    def action_import(self):
        if self.filtered('management_confirmed'):raise UserError('Reopen management confirmation before updating a confirmed sales source.')
        return super().action_import()

    def action_review(self):
        for source in self:
            if source.state=='imported':source._management_mapping()
        return super().action_review()


class ManagementDay(models.Model):
    _inherit='somot.revenue.day'
    management_ids=fields.One2many('somot.revenue.management','day_id',readonly=True)

    management_net_sales=fields.Monetary(compute='_compute_management_totals',string='Confirmed Net Sales')
    management_marketing=fields.Monetary(compute='_compute_management_totals',string='Confirmed Marketing')
    management_sales_expense=fields.Monetary(compute='_compute_management_totals',string='Confirmed Sales Expenses')
    management_expected=fields.Monetary(compute='_compute_management_totals',string='Confirmed Net Settlement')
    management_confirmed_count=fields.Integer(compute='_compute_management_totals',string='Confirmed Sources')
    management_pending_count=fields.Integer(compute='_compute_management_totals',string='Sources Needing Attention')

    @api.depends('management_ids.state','management_ids.net_sales','management_ids.marketing','management_ids.sales_expense','management_ids.expected_receipts','firebase_source_ids.state')
    def _compute_management_totals(self):
        for day in self:
            active=day.management_ids.filtered(lambda r:r.state=='confirmed')
            day.management_net_sales=sum(active.mapped('net_sales'))
            day.management_marketing=sum(active.mapped('marketing'))
            day.management_sales_expense=sum(active.mapped('sales_expense'))
            day.management_expected=sum(active.mapped('expected_receipts'))
            day.management_confirmed_count=len(active)
            day.management_pending_count=len(day.firebase_source_ids.filtered(lambda s:not s.management_confirmed or s.state!='imported'))

    def action_confirm_management(self):
        return self._confirm_day_sources(self.firebase_source_ids)

    def _confirm_day_sources(self, sources):
        for day in self:
            candidates=(day.firebase_source_ids & sources).filtered(lambda s:s.state=='imported')
            if not candidates:
                continue
            for source in candidates:
                data=source._management_mapping()
                if not data['issues']:source.action_confirm_management()
            pending=day.firebase_source_ids.filtered(lambda s:not s.management_confirmed)
            day.message_post(body='Management sales confirmation completed. %s source(s) remain pending checks. No ledger posting or bank reconciliation.' % len(pending))
        return True

    def action_open_management_report(self):
        self.ensure_one()
        action=self.env.ref('somot_revenue_control.action_management_revenue').read()[0]
        action['domain']=[('company_id','=',self.company_id.id),('branch_id','=',self.branch_id.id),('date','=',self.date),('state','=','confirmed')]
        return action


class ManagementSync(models.TransientModel):
    _inherit='somot.revenue.firebase.sync'
    def action_import_preview(self):
        self=self._sync_wizard_context()
        action=super().action_import_preview()
        # A late channel must not also confirm an earlier review or a reopened sibling.
        eligible = self.preview_source_ids.filtered(lambda s: s.state == 'imported' and not s.management_ids)
        eligible.day_id._confirm_day_sources(eligible)
        return action

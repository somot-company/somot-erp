import json
from datetime import timedelta
from odoo import api, fields, models, Command
from odoo.exceptions import UserError, ValidationError
from ..parsers import CHANNELS, norm

class BranchMap(models.Model):
    _name='somot.revenue.branch.map'
    _description='Revenue branch alias'
    _order='source_name'
    source_name=fields.Char(required=True)
    normalized_name=fields.Char(compute='_compute_normalized',store=True)
    company_id=fields.Many2one('res.company',required=True,default=lambda s:s.env.company.root_id)
    branch_id=fields.Many2one('res.company',required=True)
    analytic_id=fields.Many2one('account.analytic.account',required=True)
    active=fields.Boolean(default=True)
    _alias_unique=models.Constraint('unique(company_id,normalized_name)','This branch alias already exists.')

    @api.depends('source_name')
    def _compute_normalized(self):
        for rec in self: rec.normalized_name=norm(rec.source_name)

    @api.constrains('company_id','branch_id')
    def _check_root(self):
        for rec in self:
            if rec.branch_id.root_id!=rec.company_id:
                raise ValidationError('Branch must belong to the selected legal company.')

    @api.model
    def resolve(self,name,company):
        rec=self.search([('normalized_name','=',norm(name)),('company_id','=',company.id)],limit=1)
        if not rec: raise UserError('Unknown branch "%s". Add a Branch Mapping first; no rows were imported.' % name)
        return rec

    @api.model
    def setup_defaults(self):
        root=self.env.company.root_id
        spec=[('AYA','Ayala Mall',['AYALA','Ayala Mall','Ayala Cloverleaf']),('PIO','Pioneer Center',['PIONEER','PC','Pioneer Center']),
              ('CAT','Catholic Trade',['TAYUMAN','Tayuman ( Catholic Trade )','Catholic Trade']),
              ('UNI','Unimart',['UNIMART','Unimart Capitol Commons','Unimart Capitol']),('UST','UST',['UST','Ust Branch'])]
        for code,name,aliases in spec:
            branch=self.env['res.company'].search([('name','=',name),('parent_id','=',root.id)],limit=1)
            analytic=self.env['account.analytic.account'].search([('code','=',code)],limit=1)
            if not branch or not analytic: continue
            for alias in aliases:
                if not self.search_count([('company_id','=',root.id),('normalized_name','=',norm(alias))]):
                    self.create({'source_name':alias,'company_id':root.id,'branch_id':branch.id,'analytic_id':analytic.id})
        if not self.env['account.journal'].search_count([('company_id','=',root.id),('code','=','KVREV')]):
            self.env['account.journal'].create({'name':'KiotViet / Delivery Revenue','code':'KVREV','type':'general','company_id':root.id})
        plan=self.env['account.analytic.plan'].search([('name','=','Revenue Channel')],limit=1)
        if not plan: plan=self.env['account.analytic.plan'].create({'name':'Revenue Channel','default_applicability':'optional'})
        for index,(code,label) in enumerate(CHANNELS):
            if self.env['somot.revenue.channel'].search_count([('company_id','=',root.id),('code','=',code)]):continue
            account_code=str(110910+index)
            while self.env['account.account'].search_count([('code','=',account_code),('company_ids','in',root.ids)]):
                account_code=str(int(account_code)+10)
            account=self.env['account.account'].create({'name':label+' - Revenue Clearing','code':account_code,
                'account_type':'asset_cash' if code=='cash' else 'asset_current',
                'reconcile':True,'company_ids':[Command.set(root.ids)]})
            aa=self.env['account.analytic.account'].create({'name':label,'code':'REV_'+code.upper(),'plan_id':plan.id})
            self.env['somot.revenue.channel'].create({'code':code,'name':label,'company_id':root.id,
                'clearing_account_id':account.id,'analytic_id':aa.id})

class RevenueChannel(models.Model):
    _name='somot.revenue.channel'
    _description='Revenue channel accounting configuration'
    name=fields.Char(required=True)
    code=fields.Selection(CHANNELS,required=True)
    company_id=fields.Many2one('res.company',required=True)
    clearing_account_id=fields.Many2one('account.account',required=True)
    analytic_id=fields.Many2one('account.analytic.account',required=True)
    _unique_channel=models.Constraint('unique(company_id,code)','Channel already exists for this company.')

class ImportBatch(models.Model):
    _name='somot.revenue.import'
    _description='Revenue source import'
    _inherit=['mail.thread']
    _order='id desc'
    name=fields.Char(required=True)
    kind=fields.Selection([('summary','Cash / Delivery Summary'),('kiot','KiotViet Bank Transfer'),('ayala','Ayala GCash / Bank')],required=True)
    company_id=fields.Many2one('res.company',required=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    filename=fields.Char(required=True)
    file_data=fields.Binary(attachment=True,required=True)
    file_hash=fields.Char(required=True,index=True)
    is_sample=fields.Boolean(default=True,tracking=True,readonly=True)
    day_ids=fields.One2many('somot.revenue.day','batch_id')
    receipt_ids=fields.One2many('somot.revenue.receipt','batch_id')
    import_note=fields.Text(readonly=True)
    _unique_file=models.Constraint('unique(company_id,kind,file_hash,is_sample)','This file was already imported.')

    def unlink(self):
        for rec in self:
            if rec.day_ids.filtered(lambda d:d.state!='draft' or d.account_move_id) or rec.receipt_ids.filtered('matched'):
                raise UserError('Reviewed, matched or accounted imports cannot be deleted. Reverse/unlink the related records first.')
        return super().unlink()

class RevenueDay(models.Model):
    _name='somot.revenue.day'
    _description='Branch daily revenue summary'
    _inherit=['mail.thread']
    _order='date desc,branch_id'
    name=fields.Char(compute='_compute_name',store=True)
    batch_id=fields.Many2one('somot.revenue.import',required=True,ondelete='cascade')
    company_id=fields.Many2one(related='batch_id.company_id',store=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    branch_id=fields.Many2one('res.company',required=True)
    analytic_id=fields.Many2one('account.analytic.account',required=True)
    date=fields.Date(required=True)
    is_sample=fields.Boolean(related='batch_id.is_sample',store=True)
    dine_gross=fields.Monetary(readonly=True)
    dine_deduction=fields.Monetary(readonly=True)
    dine_net=fields.Monetary(readonly=True)
    source_json=fields.Text(readonly=True)
    warning=fields.Text(readonly=True)
    warning_acknowledged=fields.Boolean(tracking=True)
    review_note=fields.Text(tracking=True)
    state=fields.Selection([('draft','Imported / To Review'),('partial','Partially Reviewed'),('approved','Sources Reviewed')],default='draft',tracking=True)
    expectation_ids=fields.One2many('somot.revenue.expectation','day_id')
    receipt_ids=fields.One2many('somot.revenue.receipt','day_id')
    transfer_total=fields.Monetary(compute='_compute_totals')
    transfer_detail_total=fields.Monetary(compute='_compute_totals')
    transfer_gap=fields.Monetary(compute='_compute_totals')
    total_expected=fields.Monetary(compute='_compute_totals')
    account_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    accounting_state=fields.Selection(related='account_move_id.state')
    ready_source_count=fields.Integer(compute='_compute_source_progress')
    pending_amount_count=fields.Integer(compute='_compute_source_progress')
    accounting_ready=fields.Boolean(compute='_compute_source_progress')

    @api.depends('expectation_ids.control_state','expectation_ids.amount_confirmed','is_sample')
    def _compute_source_progress(self):
        for rec in self:
            sources=rec.expectation_ids
            rec.ready_source_count=len(sources.filtered(lambda e:e.control_state=='ready'))
            rec.pending_amount_count=len(sources.filtered(lambda e:not e.amount_confirmed))
            rec.accounting_ready=bool(sources) and not rec.is_sample and all(e.control_state=='ready' and e.amount_confirmed for e in sources)

    def _sync_review_state(self):
        for rec in self:
            sources=rec.expectation_ids
            ready=sources.filtered(lambda e:e.control_state=='ready')
            rec.state='approved' if sources and len(ready)==len(sources) else ('partial' if ready else 'draft')

    _day_unique=models.Constraint('unique(company_id,branch_id,date,is_sample)','A summary already exists for this branch/day/sample mode.')

    @api.depends('date','branch_id')
    def _compute_name(self):
        for rec in self:rec.name='%s / %s' % (rec.branch_id.name,rec.date)

    @api.depends('expectation_ids.expected_amount','receipt_ids.amount')
    def _compute_totals(self):
        for rec in self:
            rec.transfer_total=sum(rec.expectation_ids.filtered(lambda e:e.channel=='bank_transfer').mapped('expected_amount'))
            rec.transfer_detail_total=sum(rec.receipt_ids.mapped('amount'))
            rec.transfer_gap=rec.currency_id.round(rec.transfer_total-rec.transfer_detail_total)
            rec.total_expected=sum(rec.expectation_ids.mapped('expected_amount'))

    def action_approve(self):
        reviewed=pending=0
        for rec in self:
            for source in rec.expectation_ids:
                if source._review_blocker():
                    pending+=1
                    continue
                source.reviewed=True
                reviewed+=1
            rec._sync_review_state()
        return {'type':'ir.actions.client','tag':'display_notification','params':{
            'title':'Source review complete','message':'%s sources reviewed; %s still waiting. Bank control matching does not require an accounting draft.' % (reviewed,pending),
            'type':'warning' if pending else 'success','sticky':bool(pending),'next':{'type':'ir.actions.client','tag':'reload'}}}

    def action_reset(self):
        for rec in self:
            if rec.account_move_id or rec.expectation_ids.filtered(lambda e:e.matched_amount):
                raise UserError('Cannot reset a summary with accounting or confirmed matches.')
            rec.expectation_ids.write({'reviewed':False})
            rec._sync_review_state()

    def action_accounting(self):
        self.ensure_one()
        if self.is_sample: raise UserError('Sample imports cannot create accounting entries.')
        if not self.accounting_ready: raise UserError('Accounting is a later, separate step. Review sources and confirm final expected amounts first. You can match bank receipts without creating this draft.')
        if self.account_move_id: return {'type':'ir.actions.act_window','res_model':'account.move','res_id':self.account_move_id.id,'view_mode':'form'}
        return {'type':'ir.actions.act_window','res_model':'somot.revenue.accounting.wizard','view_mode':'form','target':'new','context':{'default_day_id':self.id}}

    def unlink(self):
        if any(r.state!='draft' or r.account_move_id for r in self):raise UserError('Only unreviewed, unaccounted summaries can be deleted.')
        return super().unlink()

class Expectation(models.Model):
    _name='somot.revenue.expectation'
    _description='Expected cash or channel settlement'
    _order='date desc,branch_id,channel'
    name=fields.Char(compute='_compute_name')
    day_id=fields.Many2one('somot.revenue.day',required=True,ondelete='cascade')
    company_id=fields.Many2one(related='day_id.company_id',store=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    branch_id=fields.Many2one(related='day_id.branch_id',store=True)
    date=fields.Date(related='day_id.date',store=True)
    is_sample=fields.Boolean(related='day_id.is_sample',store=True)
    channel=fields.Selection(CHANNELS,required=True)
    gross_amount=fields.Monetary(readonly=True)
    deduction_amount=fields.Monetary(readonly=True)
    expected_amount=fields.Monetary(readonly=True,string='Source Estimate')
    final_amount=fields.Monetary(string='Final Expected Amount')
    amount_confirmed=fields.Boolean(default=False,copy=False,readonly=True)
    amount_note=fields.Text(string='Amount Confirmation / Adjustment Note')
    account_move_id=fields.Many2one(related='day_id.account_move_id')
    reviewed=fields.Boolean(default=False,copy=False,readonly=True)
    control_state=fields.Selection([('to_review','To Review'),('waiting_details','Waiting for Transfer Detail'),('warning','Source Warning'),('ready','Reviewed')],compute='_compute_control_state')
    settlement_status=fields.Selection([('waiting_amount','Final Amount Unconfirmed'),('waiting','Awaiting Receipt'),('partial','Partially Received'),('received','Fully Received'),('none','No Receipt Expected')],compute='_compute_matched')

    @api.model_create_multi
    def create(self,vals_list):
        for vals in vals_list:
            vals.setdefault('final_amount',vals.get('expected_amount',0))
        return super().create(vals_list)

    def _review_blocker(self):
        self.ensure_one()
        if self.channel=='bank_transfer' and abs(self.day_id.transfer_gap)>.01:
            return 'Transfer details do not match the same branch/day summary yet.'
        if self.channel in ('foodpanda','shopee') and self.day_id.warning and (not self.day_id.warning_acknowledged or not self.day_id.review_note):
            return 'Acknowledge the platform-source warning and add a review note.'
        return False

    @api.depends('reviewed','channel','day_id.receipt_ids.amount','day_id.warning','day_id.warning_acknowledged','day_id.review_note')
    def _compute_control_state(self):
        for rec in self:
            blocker=rec._review_blocker()
            rec.control_state=('waiting_details' if rec.channel=='bank_transfer' else 'warning') if blocker else ('ready' if rec.reviewed else 'to_review')

    def action_review(self):
        for rec in self:
            blocker=rec._review_blocker()
            if blocker:raise UserError(blocker)
            rec.reviewed=True
        self.day_id._sync_review_state()

    def action_confirm_amount(self):
        for rec in self:
            if rec.channel=='bank_transfer' and (abs(rec.day_id.transfer_gap)>.01 or abs(rec.final_amount-rec.day_id.transfer_detail_total)>.005):
                raise UserError('Confirm bank-transfer amounts only after the same-day POS detail total matches the summary and final amount.')
            if rec.final_amount<0:raise UserError('Final expected amount cannot be negative.')
            if rec.final_amount+0.005<rec.matched_amount:raise UserError('Final amount is below receipts already allocated. Review the difference rather than hiding it.')
            if abs(rec.final_amount-rec.expected_amount)>.005 and not rec.amount_note:
                raise UserError('Explain why the final amount differs from the source estimate.')
            if rec.day_id.account_move_id and abs(rec.final_amount-rec.expected_amount)>.005:
                raise UserError('An accounting draft/entry already exists. Correct accounting separately before changing the expected amount.')
            rec.amount_confirmed=True

    def action_reset_amount(self):
        if self.day_id.account_move_id:raise UserError('An accounting document already exists; review it before changing final amounts.')
        self.write({'amount_confirmed':False})

    def write(self,vals):
        if 'final_amount' in vals and any(r.amount_confirmed or r.day_id.account_move_id for r in self):
            raise UserError('Reset amount confirmation before adjusting the final expected amount; accounted sources must be corrected separately.')
        return super().write(vals)

    def action_match(self):
        self.ensure_one()
        if self.is_sample:raise UserError('Sample sources cannot be linked to live bank receipts.')
        if self.channel=='bank_transfer':raise UserError('Use Bank Transfer Details to match individual POS payments. Other sources can be matched from here.')
        if self.control_state!='ready':raise UserError('Review this source first. Other pending channels do not block it.')
        return {'type':'ir.actions.act_window','res_model':'somot.revenue.match','view_mode':'form','target':'current',
            'context':{'default_company_id':self.company_id.id,'default_name':self.name,
                       'default_line_ids':[Command.create({'expectation_id':self.id,'amount':max(0,self.remaining_amount)})]}}

    allocation_ids=fields.One2many('somot.revenue.match.line','expectation_id')
    matched_amount=fields.Monetary(compute='_compute_matched')
    remaining_amount=fields.Monetary(compute='_compute_matched')

    def _compute_name(self):
        labels=dict(CHANNELS)
        for rec in self:rec.name='%s / %s / %s' % (rec.branch_id.name,rec.date,labels.get(rec.channel))

    @api.depends('expected_amount','final_amount','amount_confirmed','allocation_ids.amount','allocation_ids.match_id.state','day_id.receipt_ids.allocation_ids.amount','day_id.receipt_ids.allocation_ids.match_id.state')
    def _compute_matched(self):
        for rec in self:
            allocations=self.env['somot.revenue.match.line'].search([('match_id.state','=','confirmed'),'|',
                ('expectation_id','=',rec.id),('receipt_id.day_id','=',rec.day_id.id)])
            if rec.channel!='bank_transfer':allocations=allocations.filtered(lambda l:l.expectation_id==rec)
            else:allocations=allocations.filtered(lambda l:l.receipt_id or l.expectation_id==rec)
            rec.matched_amount=sum(allocations.mapped('amount'))
            target=rec.final_amount if rec.amount_confirmed else rec.expected_amount
            rec.remaining_amount=rec.currency_id.round(target-rec.matched_amount)
            rec.settlement_status=('waiting_amount' if not rec.amount_confirmed else
                ('none' if not target and not rec.matched_amount else
                 ('received' if abs(rec.remaining_amount)<.005 else ('partial' if rec.matched_amount else 'waiting'))))

class Receipt(models.Model):
    _name='somot.revenue.receipt'
    _description='POS bank-transfer payment detail'
    _order='created desc'
    name=fields.Char(compute='_compute_name')
    batch_id=fields.Many2one('somot.revenue.import',required=True,ondelete='cascade')
    company_id=fields.Many2one(related='batch_id.company_id',store=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    is_sample=fields.Boolean(related='batch_id.is_sample',store=True)
    branch_id=fields.Many2one('res.company',required=True)
    analytic_id=fields.Many2one('account.analytic.account',required=True)
    source_kind=fields.Selection([('kiot','KiotViet'),('ayala','Ayala')],required=True)
    source_id=fields.Char(required=True,index=True)
    invoice_ref=fields.Char()
    created=fields.Datetime(required=True)
    date=fields.Date(required=True)
    amount=fields.Monetary(required=True)
    method=fields.Char(readonly=True)
    source_json=fields.Text(readonly=True)
    day_id=fields.Many2one('somot.revenue.day',ondelete='set null')
    allocation_ids=fields.One2many('somot.revenue.match.line','receipt_id')
    matched=fields.Boolean(compute='_compute_matched')
    matched_amount=fields.Monetary(compute='_compute_matched')
    candidate_ids=fields.Many2many('account.bank.statement.line',compute='_compute_candidates')
    _source_unique=models.Constraint('unique(company_id,branch_id,source_kind,source_id,is_sample)','POS payment was already imported.')

    def _compute_name(self):
        for rec in self:rec.name='%s / %s' % (rec.branch_id.name,rec.source_id)

    @api.depends('allocation_ids.amount','allocation_ids.match_id.state','amount')
    def _compute_matched(self):
        for rec in self:
            total=sum(self.env['somot.revenue.match.line'].search([('receipt_id','=',rec.id),('match_id.state','=','confirmed')]).mapped('amount'))
            rec.matched_amount=total
            rec.matched=abs(total-rec.amount)<.01

    def _compute_candidates(self):
        used=self.env['somot.revenue.match'].search([('state','=','confirmed')]).bank_line_ids
        for rec in self:
            rec.candidate_ids=self.env['account.bank.statement.line'].search([
                ('company_id','child_of',self.env['somot.treasury.route']._bank_companies(rec.company_id)),('journal_id.type','=','bank'),('currency_id','=',rec.currency_id.id),
                ('date','>=',rec.date-timedelta(days=1)),('date','<=',rec.date+timedelta(days=3)),
                ('amount','>=',rec.amount-.005),('amount','<=',rec.amount+.005),('id','not in',used.ids)])

    def action_match(self):
        self.ensure_one()
        if self.is_sample:raise UserError('Sample payments cannot be linked to live bank transactions.')
        if self.matched:raise UserError('Payment is already matched.')
        return {'type':'ir.actions.act_window','res_model':'somot.revenue.match','view_mode':'form','target':'current',
            'context':{'default_company_id':self.company_id.id,'default_name':self.name,
                       'default_line_ids':[Command.create({'receipt_id':self.id,'amount':self.amount})]}}

class BankMatch(models.Model):
    _name='somot.revenue.match'
    _description='Revenue-to-bank control match (not accounting reconciliation)'
    _inherit=['mail.thread']
    _order='id desc'
    name=fields.Char(required=True,default='New Settlement')
    company_id=fields.Many2one('res.company',required=True,default=lambda s:s.env.company.root_id)
    currency_id=fields.Many2one(related='company_id.currency_id')
    bank_line_ids=fields.Many2many('account.bank.statement.line',string='Actual bank transactions')
    line_ids=fields.One2many('somot.revenue.match.line','match_id',string='Source allocations')
    bank_total=fields.Monetary(compute='_compute_totals')
    allocated_total=fields.Monetary(compute='_compute_totals')
    difference=fields.Monetary(compute='_compute_totals')
    state=fields.Selection([('draft','Draft'),('confirmed','Control Matched')],default='draft',tracking=True)
    note=fields.Text(tracking=True)
    accounting_reconciled=fields.Boolean(compute='_compute_totals')

    @api.depends('bank_line_ids.amount','bank_line_ids.is_reconciled','line_ids.amount')
    def _compute_totals(self):
        for rec in self:
            rec.bank_total=sum(rec.bank_line_ids.mapped('amount'))
            rec.allocated_total=sum(rec.line_ids.mapped('amount'))
            rec.difference=rec.currency_id.round(rec.bank_total-rec.allocated_total)
            rec.accounting_reconciled=bool(rec.bank_line_ids) and all(rec.bank_line_ids.mapped('is_reconciled'))

    def write(self,vals):
        if any(r.state=='confirmed' for r in self) and set(vals)-{'state','message_follower_ids','message_ids','note'}:
            raise UserError('Reset the control match before changing its allocation.')
        return super().write(vals)

    def action_confirm(self):
        for rec in self:
            if not rec.bank_line_ids or not rec.line_ids:raise UserError('Select bank transactions and source allocations.')
            # Serialize confirmation against other controls using the same bank lines.
            self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id IN %s FOR UPDATE',[tuple(rec.bank_line_ids.ids)])
            if self.search_count([('id','!=',rec.id),('state','=','confirmed'),('bank_line_ids','in',rec.bank_line_ids.ids)]):
                raise UserError('A selected bank transaction is already used by another control match.')
            if any(b.company_id.root_id!=rec.company_id or b.currency_id!=rec.currency_id or b.amount<=0 for b in rec.bank_line_ids):
                raise UserError('Select positive receipts under the same legal company.')
            if len(rec.bank_line_ids)>1 and any((l.receipt_id or l.expectation_id).company_id!=rec.company_id for l in rec.line_ids):
                raise UserError('HO collections require one bank transaction per control; allocate each bank receipt separately.')
            if abs(rec.difference)>.005:raise UserError('Bank total must equal source allocations. Do not hide fees or differences.')
            for table,ids in [('somot_revenue_receipt',rec.line_ids.receipt_id.ids),('somot_revenue_expectation',rec.line_ids.expectation_id.ids)]:
                if ids:self.env.cr.execute('SELECT id FROM '+table+' WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(ids)])
            for line in rec.line_ids:
                target=line.receipt_id or line.expectation_id
                if not target or target.company_id.id not in rec.bank_line_ids._somot_source_company_ids() or target.is_sample:
                    raise UserError('Source must belong to this company and must not be sample data.')
                day=line.receipt_id.day_id if line.receipt_id else line.expectation_id.day_id
                if line.expectation_id and line.expectation_id.control_state!='ready':raise UserError('Review the selected source first. Pending channels or accounting do not block other sources.')
                others=self.env['somot.revenue.match.line'].search([('id','not in',rec.line_ids.ids),('match_id.state','=','confirmed'),
                    ('receipt_id' if line.receipt_id else 'expectation_id','=',target.id)])
                siblings=rec.line_ids.filtered(lambda l:(l.receipt_id or l.expectation_id)==target)
                if len(siblings)>1:raise UserError('A source may appear only once in one control match.')
                if line.receipt_id:
                    if others or abs(line.amount-target.amount)>.005:raise UserError('Direct-transfer receipts must match in full, once.')
                else:
                    if target.channel=='bank_transfer':raise UserError('Match bank transfers using individual POS receipts, not the summary total.')
                    if target.amount_confirmed and sum(others.mapped('amount'))+line.amount>target.final_amount+.005:
                        raise UserError('Allocation exceeds the confirmed final amount. Review the final amount or remove the excess allocation.')
            rec.state='confirmed'

    def action_reset(self):
        self.write({'state':'draft'})

    def action_open_oca(self):
        self.ensure_one()
        if not self.bank_line_ids:raise UserError('No bank transaction selected.')
        action=self.env.ref('account_reconcile_oca.action_bank_statement_line_reconcile').read()[0]
        action['domain']=[('id','in',self.bank_line_ids.ids)]
        action['context']={'search_default_not_reconciled':0}
        return action

    def unlink(self):
        if any(r.state=='confirmed' for r in self):raise UserError('Reset confirmed controls before deleting them.')
        return super().unlink()

class MatchLine(models.Model):
    _name='somot.revenue.match.line'
    _description='Bank settlement source allocation'
    match_id=fields.Many2one('somot.revenue.match',required=True,ondelete='cascade')
    company_id=fields.Many2one(related='match_id.company_id',store=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    receipt_id=fields.Many2one('somot.revenue.receipt',ondelete='restrict')
    expectation_id=fields.Many2one('somot.revenue.expectation',ondelete='restrict')
    amount=fields.Monetary(required=True)

    @api.constrains('receipt_id','expectation_id','amount')
    def _check_source(self):
        for rec in self:
            if bool(rec.receipt_id)==bool(rec.expectation_id) or rec.amount<=0:
                raise ValidationError('Select one source (detail OR summary) and a positive amount.')

    def write(self,vals):
        if any(r.match_id.state=='confirmed' for r in self):raise UserError('Reset the control before editing allocations.')
        return super().write(vals)

    def unlink(self):
        if any(r.match_id.state=='confirmed' for r in self):raise UserError('Reset the control before removing allocations.')
        return super().unlink()

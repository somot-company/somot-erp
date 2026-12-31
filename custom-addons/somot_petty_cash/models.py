from odoo import api, fields, models, Command
from odoo.exceptions import UserError, AccessError, ValidationError

TOKEN=object()

def internal(record):
    return record.with_context(petty_internal=TOKEN)

def treasury(record):
    if not record.env.su and not record.env.user.has_group('somot_petty_cash.group_treasurer'):
        raise AccessError('Petty Cash Treasurer access is required.')

def lock(record, table):
    record.check_access('read')
    if record.ids:
        record.env.cr.execute('SELECT id FROM '+table+' WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(record.ids)])
        record.invalidate_recordset()


class Fund(models.Model):
    _name='somot.petty.fund'
    _description='Branch petty cash fund'
    _inherit=['mail.thread']
    name=fields.Char(required=True)
    active=fields.Boolean(default=True)
    company_id=fields.Many2one('res.company',required=True,ondelete='restrict',string='Branch')
    currency_id=fields.Many2one(related='company_id.currency_id')
    employee_id=fields.Many2one('hr.employee',required=True,ondelete='restrict',string='Custodian')
    limit=fields.Monetary(required=True,string='Fund Limit')
    account_id=fields.Many2one('account.account',required=True,ondelete='restrict',string='Petty Cash Account')
    journal_id=fields.Many2one('account.journal',required=True,ondelete='restrict')
    opening_balance=fields.Monetary(string='Existing Opening Balance')
    opening_date=fields.Date(string='Opening As Of')
    opening_note=fields.Text(string='Opening Balance Reference')
    opening_counterpart_id=fields.Many2one('account.account',string='Opening Balance Counterpart',ondelete='restrict')
    opening_move_id=fields.Many2one('account.move',readonly=True,ondelete='restrict',string='Opening Balance Entry')
    batch_ids=fields.One2many('somot.petty.batch','fund_id')
    book_balance=fields.Monetary(compute='_balances',string='Posted Fund Balance')
    pending=fields.Monetary(compute='_balances',string='Spent — Awaiting Settlement / Recovery')
    available=fields.Monetary(compute='_balances',string='Expected Cash on Hand')
    allow_overspend=fields.Boolean(string='Allow Overspend (Employee Advance)',default=False,help='When enabled (e.g. Central Warehouse), staff may submit expenses exceeding the current cash fund for later settlement/reimbursement.')

    @api.constrains('company_id','employee_id','account_id','journal_id','limit')
    def _check_config(self):
        for f in self:
            if f.limit<=0 or f.company_id.currency_id.name!='PHP':raise ValidationError('Set a positive PHP fund limit.')
            if f.employee_id.company_id!=f.company_id:raise ValidationError('Custodian must belong to this branch.')
            if f.company_id.root_id not in f.account_id.company_ids or f.account_id.account_type!='asset_cash':raise ValidationError('Use a branch-compatible cash asset account.')
            if f.journal_id.company_id!=f.company_id.root_id or f.journal_id.type!='general':raise ValidationError('Use a miscellaneous journal in the branch root company.')
            if self.search_count([('id','!=',f.id),('company_id','=',f.company_id.id),('account_id','=',f.account_id.id)]):raise ValidationError('Use a unique fund account for each branch fund.')

    @api.depends('batch_ids.state','batch_ids.expense_ids.total_amount','batch_ids.expense_ids.petty_move_id.state','batch_ids.expense_ids.petty_recovered','batch_ids.retention_move_id.state','batch_ids.reversal_move_id.state')
    def _balances(self):
        for f in self:
            # A custodian can see the balance of their own fund without general-ledger access.
            lines=self.env['account.move.line'].sudo().search([('company_id','=',f.company_id.id),('account_id','=',f.account_id.id),('parent_state','=','posted')])
            f.book_balance=sum(lines.mapped('balance'))
            expenses=self.env['hr.expense'].sudo().search([('petty_batch_id.fund_id','=',f.id),('petty_batch_id.state','in',['draft','submitted','returned','approved','retained','closed','reversed']),('petty_move_id','=',False),('petty_recovered','=',False)])
            f.pending=sum(e._petty_cash_amount() for e in expenses)
            f.available=f.currency_id.round(f.book_balance-f.pending)

    def action_record_existing_opening(self):
        treasury(self)
        for f in self:
            f.check_access('write');lock(f,'somot_petty_fund')
            if f.opening_move_id:raise UserError('This fund already has an opening entry. Do not record the original grant twice.')
            if not f.opening_date or not f.opening_note or f.opening_balance<=0 or f.opening_balance>f.limit:raise UserError('Enter the existing cash balance, cutover date and reference, within the fund limit.')
            if f.opening_date>fields.Date.context_today(f):raise UserError('Opening date cannot be in the future.')
            account=f.opening_counterpart_id
            if not account or f.company_id.root_id not in account.company_ids or account.account_type not in ('equity','equity_unaffected','asset_current','liability_current') or account==f.account_id:raise UserError('Select a compatible opening-balance clearing/equity account; not revenue, expense or the petty cash account itself.')
            existing=self.env['account.move.line'].search([('company_id','=',f.company_id.id),('account_id','=',f.account_id.id),('parent_state','=','posted')])
            if existing:raise UserError('This fund already has posted cash activity. Review the ledger opening rather than adding it again.')
            dates=f.batch_ids.expense_ids.mapped('date')
            if dates and f.opening_date>min(dates):raise UserError('Opening date must be on or before the first recorded petty cash expense.')
            move=self.env['account.move'].with_company(f.company_id).create({'company_id':f.company_id.id,'journal_id':f.journal_id.id,'move_type':'entry','date':f.opening_date,'ref':'Existing fund opening / '+f.name+' / '+f.opening_note,'petty_opening_fund_id':f.id,
              'line_ids':[Command.create({'name':'Existing petty cash at cutover','account_id':f.account_id.id,'debit':f.opening_balance}),Command.create({'name':'Opening balance migration — review against complete opening trial balance','account_id':account.id,'credit':f.opening_balance})]})
            move.action_post()
            internal(f).write({'opening_move_id':move.id})
            f.invalidate_recordset(['book_balance','pending','available'])
            f.message_post(body='Recorded existing cash at software cutover. No cash-sales reservation, bank movement or expense was created. Opening counterpart must be reconciled with the full migration balances.')
        return True

    def _check_cash_history(self):
        for f in self:
            daily={}
            for line in self.env['account.move.line'].sudo().search([('company_id','=',f.company_id.id),('account_id','=',f.account_id.id),('parent_state','=','posted')]):
                daily[line.date]=daily.get(line.date,0)+line.balance
            balance=0
            for date,amount in sorted(daily.items()):
                balance+=amount
                if balance<-.005:raise UserError('This posting would make the fund negative on %s. Check expense and funding dates.' % date)

    def write(self,values):
        if 'opening_move_id' in values and self.env.context.get('petty_internal') is not TOKEN:raise AccessError('Opening entry audit is assigned by Record Existing Opening Balance.')
        if {'opening_balance','opening_date','opening_note','opening_counterpart_id'} & values.keys() and self.filtered('opening_move_id'):raise UserError('Posted opening balance setup is locked.')
        has_activity = any(b.state!='draft' or b.expense_ids or b.retention_move_id for f in self for b in f.batch_ids)
        if {'company_id','account_id','journal_id'} & values.keys() and has_activity:raise UserError('Fund accounting configuration is locked after activity.')
        old_custodians = {}
        if 'employee_id' in values and has_activity:
            if not self.env.su and not self.env.user.has_group('somot_petty_cash.group_fund_admin'):
                raise UserError('Only Fund Administrators can reassign custodian after activity.')
            old_custodians = {f.id: f.employee_id.name for f in self}
        res = super().write(values)
        for f in self:
            if f.id in old_custodians and old_custodians[f.id] != f.employee_id.name:
                f.message_post(body='Custodian reassigned from %s to %s.' % (old_custodians[f.id] or '-', f.employee_id.name or '-'))
        return res


class Batch(models.Model):
    _name='somot.petty.batch'
    _description='Petty cash expense and replenishment batch'
    _inherit=['mail.thread','mail.activity.mixin']
    _order='id desc'
    name=fields.Char(default='New',required=True)
    fund_id=fields.Many2one('somot.petty.fund',required=True,ondelete='restrict')
    company_id=fields.Many2one(related='fund_id.company_id',store=True)
    currency_id=fields.Many2one(related='fund_id.currency_id')
    employee_id=fields.Many2one(related='fund_id.employee_id')
    kind=fields.Selection([('expenses','Expense Replenishment'),('opening','Additional Cash-Sales Funding')],default='expenses',required=True)
    expense_ids=fields.One2many('hr.expense','petty_batch_id')
    opening_amount=fields.Monetary(string='Additional Funding Amount')
    amount=fields.Monetary(compute='_amount',string='Amount to Retain')
    spent_total=fields.Monetary(compute='_amount')
    sheet_to_submit=fields.Monetary(compute='_sheet_pipeline',string='To Submit')
    sheet_waiting_approval=fields.Monetary(compute='_sheet_pipeline',string='Waiting Approval')
    sheet_waiting_replenishment=fields.Monetary(compute='_sheet_pipeline',string='Waiting Replenishment')

    @api.depends('fund_id','state','spent_total','amount')
    def _sheet_pipeline(self):
        for sheet in self:
            batches=self.search([('fund_id','=',sheet.fund_id.id),('kind','=','expenses'),('state','in',['draft','returned','submitted','approved'])]) if sheet.fund_id else self.browse()
            totals={'submit':0,'approval':0,'replenish':0}
            for batch in batches:
                # Use unsaved inline edits for the current worksheet.
                current=sheet if batch.id==sheet._origin.id else batch
                if current.state in ('draft','returned'):totals['submit']+=current.spent_total
                elif current.state=='submitted':totals['approval']+=current.spent_total
                elif current.state=='approved':totals['replenish']+=current.amount
            sheet.sheet_to_submit=totals['submit']
            sheet.sheet_waiting_approval=totals['approval']
            sheet.sheet_waiting_replenishment=totals['replenish']

    fund_cash_available=fields.Monetary(compute='_cash_on_hand',string='Cash on Hand')
    @api.depends('fund_id','fund_id.book_balance','fund_id.pending','state','expense_ids.total_amount','expense_ids.petty_move_id','expense_ids.petty_recovered')
    def _cash_on_hand(self):
        for sheet in self:
            if not sheet.fund_id:
                sheet.fund_cash_available=0
                continue
            others=self.env['hr.expense'].sudo().search([('petty_batch_id.fund_id','=',sheet.fund_id.id),('petty_batch_id','!=',sheet._origin.id or 0),('petty_move_id','=',False),('petty_recovered','=',False),('petty_batch_id.state','in',['draft','submitted','returned','approved','retained','closed','reversed'])])
            own=sheet.expense_ids.filtered(lambda e:not e.petty_move_id and not e.petty_recovered)
            sheet.fund_cash_available=sheet.currency_id.round(sheet.fund_id.book_balance-sum(e._petty_cash_amount() for e in others)-sum(e._petty_cash_amount() for e in own))

    fund_pending=fields.Monetary(related='fund_id.pending',string='Awaiting Settlement')
    source_id=fields.Many2one('somot.revenue.expectation',ondelete='restrict',string='Cash Sales Source',domain="[('channel','=','cash'),('branch_id','=',company_id),('is_sample','=',False)]")
    transfer_date=fields.Date(string='Cash Retained On')
    note=fields.Text()
    receipt_duplicate_warning=fields.Text(compute='_receipt_duplicate_warning',string='Shared Receipt Check')
    receipt_duplicate_note=fields.Text(string='Treasury Shared Receipt Confirmation')
    state=fields.Selection([('draft','Draft'),('submitted','Submitted'),('returned','Returned for Correction'),('merged','Returned — Merged into Draft'),('approved','Approved'),('retained','Cash Retained'),('closed','No Replenishment'),('reversed','Retention Reversed')],default='draft',readonly=True,tracking=True)
    submitted_by=fields.Many2one('res.users',readonly=True)
    approved_by=fields.Many2one('res.users',readonly=True)
    approved_at=fields.Datetime(readonly=True)
    retained_by=fields.Many2one('res.users',readonly=True)
    returned_into_id=fields.Many2one('somot.petty.batch',readonly=True,ondelete='set null',string='Returned Into Draft')
    returned_into_reference=fields.Char(readonly=True,string='Returned Draft Reference')
    returned_expense_ids=fields.Many2many('hr.expense',compute='_returned_expenses',string='Expenses Returned to Draft')

    def _returned_expenses(self):
        for batch in self:batch.returned_expense_ids=self.env['hr.expense'].search([('petty_return_origin_ids','in',batch.ids)])

    correction_note=fields.Text(string='Cancellation / Reversal Reason')
    reversal_move_id=fields.Many2one('account.move',readonly=True,ondelete='restrict')
    retention_move_id=fields.Many2one('account.move',readonly=True,ondelete='restrict')

    @api.depends('kind','opening_amount','expense_ids.total_amount','expense_ids.petty_decision')
    def _amount(self):
        for b in self:
            b.spent_total=sum(b.expense_ids.mapped('total_amount'))
            b.amount=b.opening_amount if b.kind=='opening' else sum(b.expense_ids.filtered(lambda e:e.petty_decision=='accept').mapped('total_amount'))

    def _receipt_duplicates(self):
        self.ensure_one()
        # Do not call hr.expense.same_receipt_expense_ids here: its native
        # compute removes integer IDs from a set and fails on onchange NewId.
        rows=[]
        for expense in self.expense_ids:
            attachments=expense.petty_receipt_ids|expense.attachment_ids
            checksums=set(attachments.mapped('checksum'))-{False,''}
            rows.append((expense,checksums))
        checksums=set().union(*(values for expense,values in rows)) if rows else set()
        if not checksums:return []
        attachments=self.env['ir.attachment'].search([('res_model','=','hr.expense'),('res_id','>',0),('checksum','in',list(checksums))])
        candidates=self.env['hr.expense'].search([('id','in',attachments.mapped('res_id'))])
        by_checksum={}
        for attachment in attachments:
            by_checksum.setdefault(attachment.checksum,set()).add(attachment.res_id)
        references=set()
        def add_reference(other):
            if other.petty_recovered and other.petty_decision=='refuse':return
            origin=other._origin.id
            references.add('%s: %s — %s' % (origin or 'Draft line',other.name or 'Expense',other.petty_batch_id.name or 'Native Expense'))
        for expense,values in rows:
            origin=expense._origin.id
            matching=set().union(*(by_checksum.get(value,set()) for value in values)) if values else set()
            matching.discard(origin)
            for other in candidates.filtered(lambda e:e.id in matching):add_reference(other)
            # Uploaded attachments may not be linked to a saved expense yet.
            for other,other_values in rows:
                if other!=expense and values.intersection(other_values):add_reference(other)
        return sorted(references)

    @api.depends('expense_ids.petty_receipt_ids','expense_ids.attachment_ids')
    def _receipt_duplicate_warning(self):
        for batch in self:
            duplicates=batch._receipt_duplicates()
            batch.receipt_duplicate_warning=('Receipt images are shared with other expense lines. This may be legitimate itemization; treasury must check that no amount is claimed twice.\n'+'\n'.join(duplicates)) if duplicates else False

    def write(self,values):
        if self.env.context.get('petty_internal') is not TOKEN:
            if {'state','submitted_by','approved_by','approved_at','retained_by','retention_move_id','reversal_move_id','returned_into_id','returned_into_reference'} & values.keys():raise AccessError('Use the workflow buttons to change the batch state.')
            if any(b.state in ('approved','retained','closed','reversed','merged') for b in self) and set(values)-{'message_ids','message_follower_ids','correction_note'}:raise UserError('Approved batches are locked.')
            if any(b.state!='draft' for b in self) and {'fund_id','kind','opening_amount'} & values.keys():raise UserError('Submitted batch financial details are locked.')
            if 'receipt_duplicate_note' in values:
                treasury(self)
                if self.filtered(lambda b:b.state!='submitted'):raise UserError('Confirm shared receipts during treasury review of a submitted batch.')
            if {'source_id','transfer_date','correction_note'} & values.keys():treasury(self)
        return super().write(values)

    @api.model_create_multi
    def create(self,values_list):
        for values in values_list:
            if values.get('state','draft')!='draft' or any(values.get(k) for k in ['submitted_by','approved_by','approved_at','retained_by','retention_move_id','reversal_move_id','returned_into_id','returned_into_reference']):raise AccessError('Create a draft batch first.')
            if values.get('kind')=='opening':treasury(self)
        records=super().create(values_list)
        for b in records:
            if b.name=='New':b.name='PC-%05d'%b.id
        return records

    def unlink(self):
        for batch in self:
            batch.check_access('unlink');lock(batch,'somot_petty_batch')
            if batch.expense_ids:raise UserError('This batch still contains expense records. Remove only unsubmitted draft lines before deleting it.')
            if batch.state not in ('draft','returned','merged','closed'):raise UserError('This batch is still in an active approval or retention workflow. Complete or cancel that workflow before deleting it.')
            if batch.retention_move_id or batch.reversal_move_id or self.env['account.move'].sudo().search_count([('petty_batch_id','=',batch.id)]):raise UserError('This batch has accounting history and cannot be deleted.')
            if self.env['hr.expense'].sudo().search_count([('petty_return_origin_ids','in',batch.ids)]):raise UserError('Existing expense records still refer to this return history. Keep the batch for audit.')
        return super().unlink()

    def _worksheet_action(self):
        self.ensure_one();self.check_access('read')
        return {'type':'ir.actions.act_window','name':'Petty Cash Worksheet','res_model':self._name,'res_id':self.id,'view_mode':'form','views':[(self.env.ref('somot_petty_cash.worksheet_form').id,'form')],'target':'current','context':dict(self.env.context,form_view_initial_mode='edit')}

    @api.model
    def _new_worksheet_action(self, fund):
        return {
            'type': 'ir.actions.act_window',
            'name': 'Petty Cash Worksheet',
            'res_model': self._name,
            'res_id': False,
            'view_mode': 'form',
            'views': [(self.env.ref('somot_petty_cash.worksheet_form').id, 'form')],
            'target': 'current',
            'context': dict(
                self.env.context,
                default_fund_id=fund.id,
                default_kind='expenses',
                form_view_initial_mode='edit',
            ),
        }

    @api.model
    def action_open_worksheet(self):
        fund=self.env['somot.petty.fund'].search([('active','=',True),('company_id','=',self.env.company.id)],order='id',limit=1) or self.env['somot.petty.fund'].search([('active','=',True)],order='id',limit=1)
        if not fund:return self.env['ir.actions.actions']._for_xml_id('somot_petty_cash.action_funds')
        batch=self.search([('fund_id','=',fund.id),('kind','=','expenses'),('state','in',['draft','returned'])],order='id desc',limit=1)
        if batch:
            return batch._worksheet_action()
        return self._new_worksheet_action(fund)

    def action_new_worksheet(self):
        self.ensure_one();self.check_access('write')
        if self.state in ('draft','returned') and not self.expense_ids:return self._worksheet_action()
        return self._new_worksheet_action(self.fund_id)

    def action_batch_history(self):
        self.ensure_one()
        action=self.env['ir.actions.actions']._for_xml_id('somot_petty_cash.action_batches')
        action['domain']=[('fund_id','=',self.fund_id.id)]
        return action

    def action_batch_details(self):
        self.ensure_one();self.check_access('read')
        return {'type':'ir.actions.act_window','name':self.name,'res_model':self._name,'res_id':self.id,'views':[(self.env.ref('somot_petty_cash.batch_form').id,'form')],'view_mode':'form','target':'current'}

    def action_save_draft(self):
        self.ensure_one();self.check_access('write')
        if self.state not in ('draft','returned'):raise UserError('This batch is already submitted.')
        return {'type':'ir.actions.client','tag':'display_notification','params':{'title':'Draft saved','message':'Your entries are saved. Submit Batch when the receipts and amounts are ready.','type':'success','sticky':False}}

    def action_submit(self):
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
            if b.state not in ('draft','returned'):raise UserError('Submit a draft or returned batch only.')
            if not b.fund_id.active:raise UserError('This fund is inactive.')
            if b.kind=='opening':
                treasury(b)
                if b.opening_amount<=0:raise UserError('Enter the initial fund allocation.')
            else:
                if not b.expense_ids and not b._has_purchase_requests():raise UserError('Add expenses first.')
                for e in b.expense_ids:
                    if e.company_id!=b.company_id or e.employee_id!=b.employee_id or e.currency_id!=b.currency_id or e.payment_mode!='company_account':raise UserError('Expenses must use this branch, custodian, PHP and company-paid mode.')
                    if e.total_amount<=0 or not e.product_id or not e.product_id.petty_expense_category:raise UserError('Each expense needs a category and a positive amount.')
                    today = fields.Date.context_today(b)
                    if e.date and e.date > today:
                        raise UserError('%s: expense date (%s) cannot be in the future.' % (e.name or 'Expense line', e.date))
                    if b.fund_id.opening_date and e.date and e.date < b.fund_id.opening_date:
                        raise UserError('%s: expense date (%s) is before fund opening date (%s).' % (e.name or 'Expense line', e.date, b.fund_id.opening_date))
                    if not e.attachment_ids and not e.petty_no_receipt:
                        raise UserError('%s: attach a receipt image or tick No Receipt and enter a clear reason.' % e.name)
                    if not e.attachment_ids and e.petty_no_receipt:
                        reason_txt = ((e.description or '') + ' ' + (e.name or '')).strip()
                        if len(reason_txt) < 6:
                            raise UserError('%s: No Receipt requires a clear description/reason.' % (e.name or 'Expense line'))
                    if e.tax_ids:raise UserError('Pilot: tax-bearing purchases require a Vendor Bill. Do not remove taxes just to bypass this check.')
                    if e.account_move_id or e.approval_state:raise UserError('An expense already approved/posted outside petty cash cannot be reused.')
                    if e.account_id!=e.product_id.with_company(b.company_id).product_tmpl_id.get_product_accounts()['expense']:raise UserError('Expense account must match the selected petty cash category.')
                    if e.account_id.account_type not in ('expense','expense_direct_cost','expense_depreciation') or not e.account_id.somot_pnl_category:raise UserError('Choose a mapped P&L expense category.')
                b.fund_id.invalidate_recordset(['book_balance','pending','available'])
                cash_spent=sum(e._petty_cash_amount() for e in b.expense_ids)
                is_cwh_overspend_ok = bool(b.fund_id.allow_overspend or getattr(b.fund_id, 'replenishment_method', '') == 'ho_bank')
                if b.fund_id.available < -0.005:
                    if not is_cwh_overspend_ok:
                        raise UserError('Expenses exceed available branch petty cash by ₱{:,.2f}. Reduce the batch or request fund replenishment first.'.format(abs(b.fund_id.available)))
                    b.message_post(body='Overspend notice: batch exceeds current cash fund by ₱{:,.2f} (permitted for CWH — to be settled via employee advance / replenishment).'.format(abs(b.fund_id.available)))
            internal(b).write({'state':'submitted','submitted_by':self.env.user.id,'receipt_duplicate_note':False})
            b.message_post(body='Submitted for treasury review. Pending expenses reduce expected cash on hand; no P&L entry yet.')
        return True

    def _has_purchase_requests(self):
        return False

    def _return_purchase_requests(self,target):
        pass

    def action_return_for_correction(self):
        treasury(self)
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
            reason=b.note or b.return_instructions
            if b.state not in ('submitted','returned') or not reason:raise UserError('Enter correction instructions on a submitted batch.')
            if b.retention_move_id or b.expense_ids.filtered(lambda e:e.petty_move_id or e.account_move_id or e.approval_state):raise UserError('Accounted or natively approved expenses require an accounting correction, not a return to draft.')
            target=self.search([('fund_id','=',b.fund_id.id),('kind','=','expenses'),('state','=','draft'),('id','!=',b.id)],order='id desc',limit=1) or b
            lock(target,'somot_petty_batch')
            expenses=b.expense_ids
            instructions=(target.return_instructions+'\n' if target!=b and target.return_instructions else '')+b.name+': '+reason
            # Move the same expense records: receipts and amounts retain their original IDs.
            for expense in expenses:
                values={'petty_decision':'pending','petty_return_origin_ids':[Command.link(b.id)]}
                if target!=b:values['petty_batch_id']=target.id
                internal(expense).write(values)
            b._return_purchase_requests(target)
            if target!=b:
                internal(b).with_context(petty_task_no_event=True).write({'state':'merged','returned_into_id':target.id,'returned_into_reference':target.name,'return_instructions':reason,'receipt_duplicate_note':False})
            internal(target).with_context(petty_task_no_event=True).write({'state':'draft','return_instructions':instructions,'receipt_duplicate_note':False})
            target._sync_petty_tasks(event='returned')
            b.with_context(petty_task_silent=True).message_post(body='Returned to editable draft '+target.name+'. Original expense records and receipt links retained. '+reason)
        return True

    def _lock_source(self):
        self.ensure_one()
        s=self.source_id
        if not s or s.channel!='cash' or s.branch_id!=self.company_id or s.is_sample:raise UserError('Select live cash sales from the same branch.')
        lock(s,'somot_revenue_expectation')
        if not s.amount_confirmed or s.control_state!='ready':raise UserError('Review and confirm the cash source amount first.')
        if self.transfer_date!=s.date:raise UserError('Cash retention date must be the selected sales date.')
        other=self.search([('source_id','=',s.id),('id','!=',self.id),('state','in',['approved','retained'])])
        allocations=self.env['somot.revenue.match.line'].search([('expectation_id','=',s.id)])
        if self.amount+sum(other.mapped('amount'))+sum(allocations.mapped('amount'))>s.final_amount+.005:raise UserError('Cash sales are already reserved/deposited or insufficient. Choose another date.')
        return s

    def _expense_move_lines(self,e,analytic):
        return [Command.create({'name':e.name,'product_id':e.product_id.id,'account_id':e.account_id.id,'debit':e.total_amount,'analytic_distribution':analytic}),Command.create({'name':self.name,'account_id':self.fund_id.account_id.id,'credit':e.total_amount})]

    def _approval_cash_required(self):
        self.ensure_one()
        return self.amount

    def action_accept_all_pending(self):
        treasury(self)
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch')
            if b.state!='submitted':raise UserError('Accept pending expenses on a submitted batch only.')
            pending=b.expense_ids.filtered(lambda e:e.petty_decision=='pending')
            if pending:internal(pending).write({'petty_decision':'accept'})
        return True

    def action_approve(self):
        treasury(self)
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
            if b.state!='submitted':raise UserError('Approve a submitted batch only.')
            if b.kind=='expenses' and not self.env.su and (b.submitted_by==self.env.user or (b.employee_id.user_id and b.employee_id.user_id==self.env.user)):raise UserError('A different treasurer must approve this batch (custodian/submitter cannot self-approve).')
            if b.kind=='expenses':
                if b._receipt_duplicates() and not (b.receipt_duplicate_note or '').strip():raise UserError('Shared receipt images detected. Enter Treasury Shared Receipt Confirmation explaining the itemization or why these are separate expenses before approval.')
                if b.expense_ids.filtered(lambda e:e.petty_decision=='pending'):raise UserError('Accept or refuse every expense first.')
                if b.expense_ids.filtered(lambda e:e.petty_decision=='refuse' and not e.petty_review_note):raise UserError('Explain refused expenses. They remain pending recovery, not deleted.')
            if b.amount:
                b._lock_source()
                b.fund_id.invalidate_recordset(['book_balance','pending','available'])
                if b.amount+b.fund_id.book_balance-(b.amount if b.kind=='expenses' else 0)>b.fund_id.limit+.005:raise UserError('This transfer would exceed the fund limit.')
                if b.kind=='expenses' and b._approval_cash_required()>b.fund_id.book_balance+.005:raise UserError('Insufficient posted petty cash balance.')
            for e in b.expense_ids.filtered(lambda e:e.petty_decision=='accept'):
                analytic={str(b.company_id.somot_pnl_analytic_id.id):100} if b.company_id.somot_pnl_analytic_id else {}
                move=self.env['account.move'].with_company(b.company_id).create({'company_id':b.company_id.id,'journal_id':b.fund_id.journal_id.id,'move_type':'entry','date':e.date,'ref':b.name+' / '+e.name,'petty_batch_id':b.id,
                  'line_ids':b._expense_move_lines(e,analytic)})
                move.action_post()
                internal(e).write({'petty_move_id':move.id})
            b.fund_id._check_cash_history()
            internal(b).write({'state':'approved' if b.amount else 'closed','approved_by':self.env.user.id,'approved_at':fields.Datetime.now()})
            b.message_post(body='Expense settlement approved. Accepted expenses posted once; refused amounts remain awaiting recovery. Cash retention is a separate step.')
        return True

    def action_retain(self):
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
            if not self.env.su and not self.env.user.has_group('somot_petty_cash.group_treasurer') and b.employee_id.user_id!=self.env.user:raise AccessError('Only the custodian or treasurer can confirm retention.')
            if b.state!='approved' or b.retention_move_id:raise UserError('Cash retention is allowed once, after approval.')
            worker=b.sudo()
            s=worker._lock_source();worker.fund_id.invalidate_recordset(['book_balance','pending','available'])
            if b.fund_id.book_balance+b.amount>b.fund_id.limit+.005:raise UserError('Fund limit exceeded.')
            cash=self.env['somot.revenue.channel'].sudo().search([('company_id','=',b.company_id.root_id.id),('code','=','cash')],limit=1).clearing_account_id
            if not cash or cash==b.fund_id.account_id or not cash.reconcile:raise UserError('Configure a separate reconcilable cash-sales clearing account.')
            move=self.env['account.move'].sudo().with_company(b.company_id).create({'company_id':b.company_id.id,'journal_id':b.fund_id.journal_id.id,'move_type':'entry','date':b.transfer_date,'ref':'Cash retained / '+b.name,'petty_batch_id':b.id,
              'line_ids':[Command.create({'name':b.name,'account_id':b.fund_id.account_id.id,'debit':b.amount}),Command.create({'name':s.name,'account_id':cash.id,'credit':b.amount})]})
            move.action_post()
            internal(b).write({'state':'retained','retained_by':self.env.user.id,'retention_move_id':move.id})
            worker._reconcile_cash()
            b.message_post(body='Cash retention confirmed. Petty cash increased and the bank-deposit requirement decreased. Sales and expenses were not recognized again.')
        return True

    def action_cancel_reservation(self):
        treasury(self)
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
            if b.state!='approved' or not b.correction_note:raise UserError('Enter a reason on an approved, unretained batch.')
            lock(b.source_id,'somot_revenue_expectation')
            internal(b).write({'state':'closed'})
            b.message_post(body='Cash reservation cancelled; posted expenses are retained. '+b.correction_note)
        return True

    def action_reverse_retention(self):
        treasury(self)
        for b in self:
            b.check_access('write');lock(b,'somot_petty_batch');lock(b.fund_id,'somot_petty_fund')
            if b.state!='retained' or b.reversal_move_id or not b.correction_note:raise UserError('Enter a reason for reversing a retained transfer once only.')
            lock(b.source_id,'somot_revenue_expectation');b.fund_id.invalidate_recordset(['book_balance','pending','available'])
            if b.fund_id.available+.005<b.amount:raise UserError('The retained money has already been spent or is pending settlement. Recover it before reversing.')
            reversal=internal(b.retention_move_id)._reverse_moves([{'date':max(fields.Date.context_today(b),b.transfer_date),'ref':'Undo cash retention / '+b.name,'petty_batch_id':b.id}],cancel=True)
            b.fund_id._check_cash_history()
            internal(b).write({'state':'reversed','reversal_move_id':reversal.id})
            b.message_post(body='Cash retention reversed; bank-deposit requirement restored. Expenses were not reversed. '+b.correction_note)
        return True

    def _reconcile_cash(self):
        for b in self.filtered(lambda b:b.state=='retained' and b.source_id.day_id.account_move_id.state=='posted'):
            account=b.retention_move_id.line_ids.filtered(lambda l:l.credit).account_id
            credit=b.retention_move_id.line_ids.filtered(lambda l:l.account_id==account and not l.reconciled)
            debit=b.source_id.day_id.account_move_id.line_ids.filtered(lambda l:l.account_id==account and l.amount_residual>0)
            if credit and debit:(credit|debit).reconcile()


class Expense(models.Model):
    _inherit='hr.expense'
    petty_batch_id=fields.Many2one('somot.petty.batch',ondelete='restrict',copy=False,index=True)
    petty_receipt_ids=fields.Many2many('ir.attachment','somot_petty_expense_attachment_rel','expense_id','attachment_id',string='Receipts',copy=False)
    petty_no_receipt=fields.Boolean(string='No Receipt',copy=False)

    @api.constrains('petty_no_receipt','petty_receipt_ids','petty_batch_id')
    def _check_petty_no_receipt(self):
        for expense in self.filtered('petty_no_receipt'):
            if not expense.petty_batch_id or expense.petty_receipt_ids:
                raise ValidationError('No Receipt is only available for a Petty Cash expense without a receipt.')

    def _petty_cash_amount(self):
        self.ensure_one()
        return self.total_amount

    def _sync_petty_receipts(self):
        for e in self:
            for a in e.petty_receipt_ids:
                if a.res_id and (a.res_model!='hr.expense' or a.res_id!=e.id):raise UserError('Use a receipt uploaded for this expense only.')
                if a.res_model!='hr.expense' or a.res_id!=e.id:a.write({'res_model':'hr.expense','res_id':e.id})

    petty_fund_id=fields.Many2one(related='petty_batch_id.fund_id',store=True,readonly=True,string='Fund')
    petty_batch_state=fields.Selection(related='petty_batch_id.state',store=True,readonly=True,string='Batch Status')
    petty_decision=fields.Selection([('pending','Pending'),('accept','Accept'),('refuse','Refuse')],default='pending',copy=False,string='Review')
    petty_review_note=fields.Text()
    petty_recovered=fields.Boolean(readonly=True,copy=False)
    petty_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')

    @api.model
    def default_get(self, fields_list):
        values = super().default_get(fields_list)
        if 'date' in fields_list and not values.get('date') and (self.env.context.get('default_petty_batch_id') or self.env.context.get('petty_worksheet')):
            values['date'] = fields.Date.context_today(self)
        return values

    @api.model_create_multi
    def create(self,values_list):
        for values in values_list:
            if any(values.get(k) for k in ['petty_move_id','petty_recovered','petty_return_origin_ids']):raise AccessError('Petty cash audit fields are read-only.')
            if values.get('petty_batch_id'):
                b=self.env['somot.petty.batch'].browse(values['petty_batch_id']);b.check_access('write')
                if b.state not in ('draft','returned'):raise UserError('Add expenses to a draft or returned batch only.')
                if not values.get('date'):
                    values['date'] = fields.Date.context_today(self)
                values.update(company_id=b.company_id.id,employee_id=b.employee_id.id,payment_mode='company_account')
                if values.get('petty_decision','pending')!='pending':treasury(self)
        records=super().create(values_list)
        records.filtered('petty_batch_id')._sync_petty_receipts()
        return records

    def write(self,values):
        old_receipts={e.id:e.petty_receipt_ids for e in self} if 'petty_receipt_ids' in values else {}
        if self.env.context.get('petty_internal') is not TOKEN:
            if {'petty_move_id','petty_recovered','petty_return_origin_ids'} & values.keys():raise AccessError('Petty cash audit fields are read-only.')
            if {'approval_state','approval_date','account_move_id','state','payment_method_line_id','journal_id'} & values.keys() and self.filtered('petty_batch_id'):raise UserError('Native approval/payment fields are controlled by the petty cash batch.')
            if {'petty_decision','petty_review_note'} & values.keys():
                treasury(self)
                if self.filtered(lambda e:e.petty_batch_id and e.petty_batch_id.state!='submitted'):raise UserError('Review submitted expenses only.')
            if 'petty_batch_id' in values:
                if self.filtered('petty_batch_id'):raise UserError('A petty cash expense cannot be moved to another batch.')
                if values['petty_batch_id']:
                    b=self.env['somot.petty.batch'].browse(values['petty_batch_id']);b.check_access('write')
                    if b.state!='draft' or self.filtered(lambda e:e.account_move_id or e.approval_state):raise UserError('Use new unapproved expenses in a draft batch only.')
            financial={'name','date','company_id','employee_id','currency_id','product_id','account_id','total_amount','total_amount_currency','quantity','price_unit','tax_ids','payment_mode','analytic_distribution','attachment_ids','petty_receipt_ids'}
            if (financial | {'petty_no_receipt'}) & values.keys() and self.filtered(lambda e:e.petty_batch_id and e.petty_batch_id.state not in ('draft','returned')):raise UserError('Submitted petty cash documents are locked.')
        result=super().write(values)
        if 'petty_receipt_ids' in values:
            for e in self:
                removed=old_receipts.get(e.id,self.env['ir.attachment'])-e.petty_receipt_ids
                removed.filtered(lambda a:a.res_model=='hr.expense' and a.res_id==e.id).unlink()
            self.filtered('petty_batch_id')._sync_petty_receipts()
        return result

    def unlink(self):
        if self.filtered(lambda e:e.petty_batch_id and e.petty_batch_id.state!='draft'):raise UserError('Submitted petty cash expenses cannot be deleted.')
        return super().unlink()

    def _check_native(self):
        if self.filtered('petty_batch_id'):raise UserError('Use the Petty Cash batch workflow. Native expense approval/payment would duplicate accounting.')

    def action_submit(self):self._check_native();return super().action_submit()
    def action_approve(self):self._check_native();return super().action_approve()
    def action_post(self):self._check_native();return super().action_post()
    def action_pay(self):self._check_native();return super().action_pay()
    def action_reset(self):self._check_native();return super().action_reset()
    def action_refuse(self):self._check_native();return super().action_refuse()
    def _create_company_paid_moves(self):self._check_native();return super()._create_company_paid_moves()

    def action_split_wizard(self):self._check_native();return super().action_split_wizard()
    def action_open_split_expense(self):self._check_native();return super().action_open_split_expense()

    def action_petty_recover(self):
        treasury(self)
        for e in self:
            lock(e.petty_batch_id.fund_id,'somot_petty_fund')
            if e.petty_decision!='refuse' or e.petty_batch_id.state not in ('approved','retained','closed','reversed') or e.petty_recovered:raise UserError('Confirm recovery only for an unresolved refused expense.')
            internal(e).write({'petty_recovered':True})
            e.petty_batch_id.message_post(body='Cash physically recovered for refused expense: '+e.name)
        return True

    def action_open_petty_batch(self):
        self.ensure_one()
        if not self.petty_batch_id:
            raise UserError('This expense is not linked to a petty cash batch.')
        return self.petty_batch_id.action_batch_details()

    def action_open_petty_move(self):
        self.ensure_one()
        if not self.petty_move_id:
            raise UserError('No posted petty cash journal entry is linked to this expense yet.')
        self.petty_move_id.check_access('read')
        return {
            'type': 'ir.actions.act_window',
            'name': self.petty_move_id.name or 'Journal Entry',
            'res_model': 'account.move',
            'res_id': self.petty_move_id.id,
            'view_mode': 'form',
            'target': 'current',
        }


class CashSource(models.Model):
    _inherit='somot.revenue.expectation'
    petty_batch_ids=fields.One2many('somot.petty.batch','source_id')
    petty_reserved=fields.Monetary(compute='_petty_totals',string='Petty Cash Reserved')
    petty_retained=fields.Monetary(compute='_petty_totals',string='Petty Cash Retained')
    bank_deposit_expected=fields.Monetary(compute='_petty_totals',string='Expected Bank Deposit')
    settlement_status=fields.Selection(selection_add=[('petty_pending','Awaiting Cash Retention')])

    @api.depends('petty_batch_ids.state','petty_batch_ids.amount','final_amount','expected_amount','amount_confirmed')
    def _petty_totals(self):
        for s in self:
            batches=s.sudo().petty_batch_ids.filtered(lambda b:b.state in ('approved','retained'))
            s.petty_reserved=sum(batches.filtered(lambda b:b.state=='approved').mapped('amount'))
            s.petty_retained=sum(batches.filtered(lambda b:b.state=='retained').mapped('amount'))
            s.bank_deposit_expected=(s.final_amount if s.amount_confirmed else s.expected_amount)-s.petty_reserved-s.petty_retained

    @api.depends('expected_amount','final_amount','amount_confirmed','allocation_ids.amount','allocation_ids.match_id.state','allocation_ids.match_id.bank_line_ids.is_reconciled','petty_batch_ids.state','petty_batch_ids.amount','day_id.receipt_ids.allocation_ids.amount','day_id.receipt_ids.allocation_ids.match_id.state','day_id.receipt_ids.allocation_ids.match_id.bank_line_ids.is_reconciled')
    def _compute_matched(self):
        super()._compute_matched()
        for s in self.filtered(lambda s:s.channel=='cash'):
            s.remaining_amount=s.currency_id.round(s.bank_deposit_expected-s.matched_amount)
            if s.petty_reserved:s.settlement_status='petty_pending'
            elif s.amount_confirmed:
                if abs(s.remaining_amount)<.005:s.settlement_status=('none' if not s.bank_deposit_expected and not s.petty_retained else ('received' if s.accounting_received_amount+.005>=s.bank_deposit_expected else 'accounting_pending'))
                else:s.settlement_status='partial' if s.matched_amount or s.petty_retained else 'waiting'

    def write(self,values):
        if {'expected_amount','final_amount','amount_confirmed','day_id','channel','reviewed'} & values.keys() and self.filtered(lambda s:s.sudo().petty_batch_ids.filtered(lambda b:b.state in ('approved','retained'))):raise UserError('Cash sales reserved for petty cash cannot be changed.')
        return super().write(values)

    def unlink(self):
        if self.sudo().mapped('petty_batch_ids'):raise UserError('This cash source has petty cash history.')
        return super().unlink()

    def _wb_amount(self):
        return max(0,self.bank_deposit_expected-sum(self._wb_allocations().mapped('amount'))) if self.channel=='cash' else super()._wb_amount()

    def _workbench_source_data(self):
        data=super()._workbench_source_data()
        if self.channel=='cash':data.update(amount=self.bank_deposit_expected)
        return data


class CashMatch(models.Model):
    _inherit='somot.revenue.match'
    def action_confirm(self):
        for m in self:
            sources=m.line_ids.expectation_id.filtered(lambda s:s.channel=='cash' and (s.petty_reserved or s.petty_retained))
            lock(sources,'somot_revenue_expectation')
            for s in sources:
                others=self.env['somot.revenue.match.line'].search([('expectation_id','=',s.id),('match_id.state','=','confirmed'),('match_id','!=',m.id)])
                selected=m.line_ids.filtered(lambda l:l.expectation_id==s)
                if sum((others|selected).mapped('amount'))>s.bank_deposit_expected+.005:raise UserError('Bank allocation exceeds cash remaining after petty cash retention/reservations.')
        return super().action_confirm()


class PettyMove(models.Model):
    _inherit='account.move'
    petty_opening_fund_id=fields.Many2one('somot.petty.fund',readonly=True,copy=False,ondelete='restrict')
    petty_batch_id=fields.Many2one('somot.petty.batch',readonly=True,copy=False,ondelete='restrict')
    def _reverse_moves(self, default_values_list=None, cancel=False):
        if self.filtered(lambda m:m.petty_batch_id or m.petty_opening_fund_id) and self.env.context.get('petty_internal') is not TOKEN:raise UserError('Use Reverse Cash Retention on the petty batch. Expense corrections require a separate reviewed entry.')
        return super()._reverse_moves(default_values_list, cancel=cancel)

    def button_cancel(self):
        if self.filtered(lambda m:(m.petty_batch_id or m.petty_opening_fund_id) and m.state=='posted'):raise UserError('Posted petty cash entries cannot be cancelled directly.')
        return super().button_cancel()

    def button_draft(self):
        if self.filtered(lambda m:(m.petty_batch_id or m.petty_opening_fund_id) and m.state=='posted'):raise UserError('Posted petty cash entries are locked. Prepare a reviewed correction.')
        return super().button_draft()
    def action_post(self):
        result=super().action_post()
        days=self.env['somot.revenue.day'].search([('account_move_id','in',self.ids)]) if self.env.su or self.env.user.has_group('account.group_account_user') else self.env['somot.revenue.day']
        if days:self.env['somot.petty.batch'].search([('source_id.day_id','in',days.ids),('state','=','retained')])._reconcile_cash()
        return result


class PettyAttachment(models.Model):
    _inherit='ir.attachment'
    def _petty_evidence_check(self):
        ids=self.filtered(lambda a:a.res_model=='hr.expense').mapped('res_id')
        if ids:
            expenses=self.env['hr.expense'].sudo().browse(ids).exists()
            if expenses.filtered(lambda e:e.petty_batch_id and e.petty_batch_id.state!='draft'):
                raise UserError('Receipt evidence for submitted petty cash expenses is locked.')
    def write(self,values):
        if {'datas','raw','res_model','res_id','name','mimetype'} & values.keys():self._petty_evidence_check()
        return super().write(values)
    def unlink(self):
        self._petty_evidence_check()
        return super().unlink()


class PettyExpenseCategory(models.Model):
    _inherit='product.template'
    petty_expense_category=fields.Boolean(string='Petty Cash Expense Category')

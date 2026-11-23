from odoo import api, fields, models, Command
from odoo.exceptions import UserError

def source_allocations(source):
    if source._name=='somot.revenue.receipt':
        domain=[('receipt_id','=',source.id)]
    elif source.channel=='bank_transfer':
        domain=['|',('expectation_id','=',source.id),('receipt_id.day_id','=',source.day_id.id)]
    else:
        domain=[('expectation_id','=',source.id)]
    return source.env['somot.revenue.match.line'].search([('match_id.state','=','confirmed')]+domain)

def bank_details(source):
    allocations=source_allocations(source)
    banks=allocations.match_id.bank_line_ids
    reconciled=sum(line.amount for line in allocations if line.match_id.bank_line_ids and all(line.match_id.bank_line_ids.mapped('is_reconciled')))
    descriptions=[]
    for line in allocations:
        entries=line.match_id.bank_line_ids
        if len(entries)==1:
            descriptions.append('%s | %s | %s | %.2f' % (entries.journal_id.name,entries.date,entries.payment_ref or '',line.amount))
        else:
            descriptions.append('Multi-bank batch (%s), source amount %.2f; per-bank split not specified' % (', '.join(entries.journal_id.mapped('name')),line.amount))
    return banks,reconciled,'\n'.join(descriptions)

def allocation_action(source):
    bank=source.env['account.bank.statement.line'].browse(source.env.context.get('somot_bank_line_id')).exists()
    if not bank:raise UserError('Open this action from the SO MOT Sources tab of a bank transaction.')
    return {'type':'ir.actions.act_window','res_model':'somot.revenue.bank.allocate','view_mode':'form','target':'new',
        'context':{'default_bank_line_id':bank.id,'default_receipt_id':source.id if source._name=='somot.revenue.receipt' else False,
                   'default_expectation_id':source.id if source._name=='somot.revenue.expectation' else False,
                   'default_source_type':'receipt' if source._name=='somot.revenue.receipt' else 'summary'}}

class RevenueExpectation(models.Model):
    _inherit='somot.revenue.expectation'
    draft_allocation_label=fields.Char(compute='_compute_draft_assignment',string='Draft allocation at')
    has_draft_allocation=fields.Boolean(compute='_compute_draft_assignment')

    @api.depends('allocation_ids.amount','allocation_ids.match_id.state','allocation_ids.match_id.bank_line_ids')
    def _compute_draft_assignment(self):
        for rec in self:
            drafts=rec.allocation_ids.filtered(lambda a:a.match_id.state=='draft')
            rec.has_draft_allocation=bool(drafts)
            labels=[]
            for control in drafts.match_id:
                for bank in control.bank_line_ids:
                    labels.append('%s / %s' % (bank.journal_id.name,bank.payment_ref or bank.id))
            rec.draft_allocation_label='; '.join(labels)

    bank_receipt_ids=fields.Many2many('account.bank.statement.line',compute='_compute_bank_links',string='Receiving Bank Transactions')
    receiving_journal_ids=fields.Many2many('account.journal',compute='_compute_bank_links',string='Money Received At')
    accounting_received_amount=fields.Monetary(compute='_compute_bank_links',string='Accounting Reconciled Amount')
    bank_receipt_detail=fields.Text(compute='_compute_bank_links',string='Bank / Date / Reference / Allocated Amount')
    settlement_status=fields.Selection(selection_add=[('accounting_pending','Ready for bank reconciliation')])

    @api.depends('allocation_ids.amount','allocation_ids.match_id.state','allocation_ids.match_id.bank_line_ids.is_reconciled',
                 'day_id.receipt_ids.allocation_ids.amount','day_id.receipt_ids.allocation_ids.match_id.state',
                 'day_id.receipt_ids.allocation_ids.match_id.bank_line_ids.is_reconciled')
    def _compute_bank_links(self):
        for rec in self:
            banks,amount,details=bank_details(rec)
            rec.bank_receipt_ids=banks;rec.receiving_journal_ids=banks.journal_id
            rec.accounting_received_amount=amount;rec.bank_receipt_detail=details

    @api.depends('expected_amount','final_amount','amount_confirmed','allocation_ids.amount','allocation_ids.match_id.state',
                 'allocation_ids.match_id.bank_line_ids.is_reconciled','day_id.receipt_ids.allocation_ids.amount',
                 'day_id.receipt_ids.allocation_ids.match_id.state','day_id.receipt_ids.allocation_ids.match_id.bank_line_ids.is_reconciled')
    def _compute_matched(self):
        super()._compute_matched()
        for rec in self:
            if rec.settlement_status=='received' and bank_details(rec)[1]+.005<rec.final_amount:
                rec.settlement_status='accounting_pending'

    def action_allocate_from_bank(self):return allocation_action(self)

class RevenueReceipt(models.Model):
    _inherit='somot.revenue.receipt'
    draft_allocation_label=fields.Char(compute='_compute_draft_assignment',string='Draft allocation at')
    has_draft_allocation=fields.Boolean(compute='_compute_draft_assignment')

    @api.depends('allocation_ids.amount','allocation_ids.match_id.state','allocation_ids.match_id.bank_line_ids')
    def _compute_draft_assignment(self):
        for rec in self:
            drafts=rec.allocation_ids.filtered(lambda a:a.match_id.state=='draft')
            rec.has_draft_allocation=bool(drafts)
            labels=[]
            for control in drafts.match_id:
                for bank in control.bank_line_ids:
                    labels.append('%s / %s' % (bank.journal_id.name,bank.payment_ref or bank.id))
            rec.draft_allocation_label='; '.join(labels)

    bank_receipt_ids=fields.Many2many('account.bank.statement.line',compute='_compute_bank_links',string='Receiving Bank Transactions')
    receiving_journal_ids=fields.Many2many('account.journal',compute='_compute_bank_links',string='Money Received At')
    accounting_reconciled=fields.Boolean(compute='_compute_bank_links',string='Accounting Reconciled')
    bank_receipt_detail=fields.Text(compute='_compute_bank_links',string='Bank Receipt Details')

    @api.depends('allocation_ids.amount','allocation_ids.match_id.state','allocation_ids.match_id.bank_line_ids.is_reconciled')
    def _compute_bank_links(self):
        for rec in self:
            banks,amount,details=bank_details(rec)
            rec.bank_receipt_ids=banks;rec.receiving_journal_ids=banks.journal_id
            rec.accounting_reconciled=bool(banks) and abs(amount-rec.amount)<.005
            rec.bank_receipt_detail=details

    def action_allocate_from_bank(self):return allocation_action(self)

class BankStatementLine(models.Model):
    _inherit='account.bank.statement.line'
    somot_control_ids=fields.Many2many('somot.revenue.match',compute='_compute_somot_progress',string='Revenue Source Controls')
    somot_allocation_ids=fields.Many2many('somot.revenue.match.line',compute='_compute_somot_progress',string='Selected Revenue Sources')
    somot_pending_receipt_ids=fields.Many2many('somot.revenue.receipt',compute='_compute_somot_sources',string='POS Transfer Sources')
    somot_pending_expected_ids=fields.Many2many('somot.revenue.expectation',compute='_compute_somot_sources',string='Cash / Card / Delivery Sources')
    somot_allocated_amount=fields.Monetary(compute='_compute_somot_progress',currency_field='currency_id',string='Source Amount Allocated')
    somot_unallocated_amount=fields.Monetary(compute='_compute_somot_progress',currency_field='currency_id',string='Bank Amount Still Unallocated')
    somot_source_status=fields.Char(compute='_compute_somot_progress')
    somot_allocation_state=fields.Selection([('empty','No source assigned'),('draft','In progress'),('ready','Ready to reconcile'),('linked','Ready to reconcile'),('done','Reconciled'),('grouped','Grouped allocation'),('difference','Allocation difference')],compute='_compute_somot_progress',string='Revenue Source Progress')
    somot_source_count=fields.Integer(compute='_compute_somot_progress')
    somot_sources_reconcile_ready=fields.Boolean(compute='_compute_somot_progress')

    def _compute_somot_progress(self):
        all_controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',self.ids)])
        for rec in self:
            controls=all_controls.filtered(lambda c:rec in c.bank_line_ids)
            rec.somot_control_ids=controls;rec.somot_allocation_ids=controls.line_ids
            total=sum(controls.line_ids.mapped('amount'))
            rec.somot_allocated_amount=total
            rec.somot_unallocated_amount=rec.currency_id.round(rec.amount-total) if rec.currency_id else 0
            if not controls:status='No revenue source selected'
            elif all(c.state=='confirmed' for c in controls):status='Accounting reconciled' if rec.is_reconciled else 'Source linked; ready to reconcile'
            else:status='Draft source allocations; confirm when the bank amount is fully allocated'
            rec.somot_source_status=status
            rec.somot_source_count=len(controls.line_ids)
            if not controls.line_ids:progress='empty'
            elif len(controls.bank_line_ids)>1:progress='grouped'
            elif total>rec.amount+.005:progress='difference'
            elif all(c.state=='confirmed' for c in controls):progress='done' if rec.is_reconciled else 'linked'
            else:progress='ready' if abs(rec.amount-total)<.005 else 'draft'
            rec.somot_allocation_state=progress
            rec.somot_sources_reconcile_ready=progress in ('ready','linked') and rec.amount>0 and rec.currency_id==rec.company_id.root_id.currency_id

    def _compute_somot_sources(self):
        for rec in self:
            controls=rec.somot_control_ids
            if rec.amount<=0:
                rec.somot_pending_receipt_ids=False;rec.somot_pending_expected_ids=False;continue
            receipts=self.env['somot.revenue.receipt'].search([('company_id','in',rec._somot_source_company_ids()),('is_sample','=',False)],limit=300)
            rec.somot_pending_receipt_ids=receipts.filtered(lambda r:not r.matched and r not in controls.line_ids.receipt_id)
            expectations=self.env['somot.revenue.expectation'].search([('company_id','in',rec._somot_source_company_ids()),('is_sample','=',False),('channel','!=','bank_transfer')],limit=300)
            rec.somot_pending_expected_ids=expectations.filtered(lambda e:e not in controls.line_ids.expectation_id and e.control_state=='ready' and (not e.amount_confirmed or e.remaining_amount>.005))

    def action_somot_add_source(self):
        self.ensure_one()
        return {'type':'ir.actions.act_window','res_model':'somot.revenue.bank.allocate','view_mode':'form','target':'new',
            'context':{'default_bank_line_id':self.id}}

    def action_somot_confirm_sources(self):
        self.ensure_one()
        controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',self.ids),('state','=','draft')])
        if not controls:raise UserError('No draft source allocation to confirm.')
        controls.action_confirm()
        return {'type':'ir.actions.client','tag':'reload'}

    def _prepare_somot_clearing_reconciliation(self):
        self.ensure_one()
        controls=self.somot_control_ids
        if self.journal_id.reconcile_mode=='keep' and not self.journal_id.suspense_account_id.reconcile:
            raise UserError('Preserve-entry reconciliation requires a reconcilable Bank Suspense account. Configure the journal/account before reconciling in keep mode.')
        if not self.somot_sources_reconcile_ready:
            raise UserError('Allocate the full bank receipt to valid sources before reconciling.')
        controls.filtered(lambda c:c.state=='draft').action_confirm()
        current=self.reconcile_data_info.get('data',[])
        if any(line.get('kind') not in ('liquidity','suspense') for line in current):
            raise UserError('Finish or reset the existing manual accounting lines before reconciling selected sources.')
        base=self._default_reconcile_data()
        data=[line for line in base['data'] if line.get('kind')=='liquidity']
        groups={}
        for allocation in controls.line_ids:
            source=allocation.receipt_id or allocation.expectation_id
            day=allocation.receipt_id.day_id if allocation.receipt_id else allocation.expectation_id.day_id
            code='bank_transfer' if allocation.receipt_id else allocation.expectation_id.channel
            route=self._somot_collection_route(source.company_id)
            channel=self.env['somot.revenue.channel'].search([('company_id','=',source.company_id.id),('code','=',code)],limit=1)
            account=route.held_funds_account_id if route else channel.clearing_account_id
            partner=source.branch_id.partner_id if route else False
            if not account or not account.reconcile or account==self.journal_id.suspense_account_id:
                raise UserError('Configure a reconcilable channel clearing account different from Bank Suspense.')
            if self.company_id.root_id not in account.company_ids:
                raise UserError('The channel clearing account belongs to a different legal company.')
            remaining=allocation.amount
            posted=day.account_move_id if not route and day and day.account_move_id.state=='posted' else self.env['account.move']
            if posted:
                for line in posted.line_ids.filtered(lambda l:l.account_id==account and l.amount_residual>.005).sorted('id'):
                    key=(account.id,line.id)
                    used=groups.get(key,{}).get('amount',0)
                    available=max(0,line.amount_residual-used)
                    amount=min(remaining,available)
                    if amount>.005:
                        item=groups.setdefault(key,{'account':account,'counterpart':line,'amount':0,'names':[]})
                        item['amount']+=amount;item['names'].append(source.name);remaining-=amount
                    if remaining<.005:break
                if remaining>.005:
                    raise UserError('The posted source accounting balance is smaller than this allocation. Review prior receipts before reconciling again.')
            else:
                key=(account.id,0,partner.id if partner else 0)
                item=groups.setdefault(key,{'account':account,'counterpart':False,'partner':partner,'amount':0,'names':[]})
                item['amount']+=remaining;item['names'].append(source.name)
        auxiliary=base.get('reconcile_auxiliary_id',1)+1
        for item in groups.values():
            line=item['counterpart'];amount=self.currency_id.round(item['amount'])
            data.append({'reference':'reconcile_auxiliary;%s'%auxiliary,'id':False,'kind':'other',
                'account_id':[item['account'].id,item['account'].display_name],
                'name':' / '.join(item['names']),'date':self.date,
                'partner_id':[line.partner_id.id,line.partner_id.display_name] if line and line.partner_id else ([item['partner'].id,item['partner'].display_name] if item.get('partner') else False),
                'amount':-amount,'credit':amount,'debit':0,'currency_amount':-amount,
                'currency_id':self.currency_id.id,'line_currency_id':self.currency_id.id,
                'analytic_distribution':False,'counterpart_line_ids':line.ids if line else []})
            auxiliary+=1
        self.reconcile_data_info=self._recompute_suspense_line(data,auxiliary,False)
        self.can_reconcile=self.reconcile_data_info.get('can_reconcile',False)
        if not self.can_reconcile:raise UserError('The source clearing entries do not balance the actual bank receipt.')

    def action_somot_reconcile_sources(self):
        self.ensure_one()
        self.reconcile_bank_line()
        return {'type':'ir.actions.client','tag':'reload'}

    def reconcile_bank_line(self):
        self.ensure_one()
        self.invalidate_recordset(['somot_control_ids','somot_allocation_ids','somot_sources_reconcile_ready'])
        if not self.is_reconciled and self.somot_sources_reconcile_ready and (not self.can_reconcile or any((l.receipt_id or l.expectation_id).company_id!=self.company_id.root_id for l in self.somot_allocation_ids)):
            self._prepare_somot_clearing_reconciliation()
        result=super().reconcile_bank_line()
        for rec in self:
            if rec.is_reconciled:
                controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',rec.ids),('state','=','draft')])
                for control in controls:
                    if control.line_ids and abs(control.difference)<.005:control.action_confirm()
        return result

    def unreconcile_bank_line(self):
        result=super().unreconcile_bank_line()
        controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',self.ids),('state','=','confirmed')])
        controls.action_reset()
        return result

    def clean_reconcile(self):
        result=super().clean_reconcile()
        controls=self.env['somot.revenue.match'].search([('bank_line_ids','in',self.ids),('state','=','confirmed')])
        controls.action_reset()
        return result

class SourceAllocation(models.Model):
    _inherit='somot.revenue.match.line'
    allocation_ui_state=fields.Selection([('draft','In progress'),('confirmed','Source linked')],compute='_compute_ui_state',string='Status')

    @api.depends('match_id.state')
    def _compute_ui_state(self):
        for rec in self:rec.allocation_ui_state=rec.match_id.state


    def action_somot_remove(self):
        self.ensure_one()
        if any(self.match_id.bank_line_ids.mapped('is_reconciled')):
            raise UserError('Unreconcile the bank transaction before changing a confirmed revenue-source allocation.')
        control=self.match_id
        # Reversed HO collection moves remain accounting history. Only their
        # obsolete source-allocation pointer is released; bank/move links remain.
        moves=self.env['account.move'].with_context(active_test=False).search([('somot_ho_allocation_id','=',self.id)])
        if any(not move.somot_ho_collection_reversed for move in moves):
            raise UserError('Reset bank reconciliation to reverse the HO collection entries before removing this allocation.')
        control.action_reset()
        if moves:
            source=self.receipt_id or self.expectation_id
            for move in moves:
                move.message_post(body='Reversed HO collection: source allocation removed. Allocation #%s; control #%s; source %s #%s; amount %s %s. Original journal entry and bank transaction retained.' % (self.id,control.id,source._name,source.id,self.amount,self.currency_id.name),subtype_xmlid='mail.mt_note')
            moves.write({'somot_ho_allocation_id':False})
        self.unlink()
        if not control.line_ids:control.unlink()
        return {'type':'ir.actions.client','tag':'reload'}


class BankSidebarNavigation(models.Model):
    _inherit = 'account.bank.statement.line'

    @api.model
    def action_somot_switch_bank(self, journal_id):
        journal = self.env['account.journal'].search([
            ('id', '=', int(journal_id)), ('type', 'in', ['bank', 'cash']),
        ], limit=1)
        if not journal:
            raise UserError('This bank journal is not available.')
        action = self.env.ref('account_reconcile_oca.action_bank_statement_line_reconcile_all').read()[0]
        action['domain'] = [('journal_id', '=', journal.id)]
        action['context'] = {
            'active_model': 'account.journal', 'active_id': journal.id,
            'default_journal_id': journal.id,
            'allowed_company_ids': self.env.companies.ids,
            'view_ref': 'account_reconcile_oca.bank_statement_line_form_reconcile_view',
        }
        return action


class BankSuggestedSources(models.Model):
    _inherit = 'account.bank.statement.line'

    somot_suggested_receipt_ids = fields.Many2many('somot.revenue.receipt', compute='_compute_somot_suggestions')
    somot_suggestion_note = fields.Char(compute='_compute_somot_suggestions')

    def action_somot_refresh_suggestions(self):
        return {'type': 'ir.actions.client', 'tag': 'reload'}

    def _somot_ranked_receipts(self):
        from datetime import timedelta
        import re
        self.ensure_one()
        if self.is_reconciled or self.amount <= 0 or self.currency_id != self.company_id.root_id.currency_id:
            return []
        controls = self.env['somot.revenue.match'].search([('bank_line_ids', 'in', self.ids)])
        remaining = self.amount - sum(controls.line_ids.mapped('amount'))
        if remaining <= 0:
            return []
        candidates = self.env['somot.revenue.receipt'].search([
            ('company_id', 'in', self._somot_source_company_ids()), ('is_sample', '=', False),
            ('date', '>=', self.date - timedelta(days=7)), ('date', '<=', self.date + timedelta(days=1)),
            ('amount', '>=', remaining - 0.005), ('amount', '<=', remaining + 0.005),
        ])
        used = set(self.env['somot.revenue.match.line'].search([('receipt_id', 'in', candidates.ids)]).receipt_id.ids)
        bank_text = re.sub(r'[^A-Z0-9]', '', ('%s %s' % (self.payment_ref or '', self.ref or '')).upper())
        ranked = []
        for receipt in candidates:
            if receipt.id in used or not self.currency_id.is_zero(receipt.amount - remaining):
                continue
            refs = [re.sub(r'[^A-Z0-9]', '', value.upper()) for value in [receipt.source_id or '', receipt.invoice_ref or '']]
            ref_match = any(len(value) >= 5 and any(char.isdigit() for char in value) and value in bank_text for value in refs)
            distance = abs((self.date - receipt.date).days)
            ranked.append((receipt, ref_match, distance))
        ranked.sort(key=lambda row: (not row[1], row[2], row[0].id))
        return ranked

    @api.depends('amount', 'date', 'payment_ref', 'ref', 'is_reconciled', 'somot_allocation_ids')
    def _compute_somot_suggestions(self):
        for bank in self:
            ranked = bank._somot_ranked_receipts()
            bank.somot_suggested_receipt_ids = [Command.set([r.id for r, _, _ in ranked[:20]])]
            if bank.is_reconciled:
                bank.somot_suggestion_note = 'This bank transaction is already reconciled.'
            elif ranked:
                bank.somot_suggestion_note = '%s possible source(s). Showing up to 20. Same remaining amount; source date within 7 days before or 1 day after the bank date. Review before linking.' % len(ranked)
            else:
                bank.somot_suggestion_note = 'No eligible exact-amount transfer found in the date window. Use Add Revenue Source for split receipts, combined payments or older sources.'


class ReceiptSuggestedLink(models.Model):
    _inherit = 'somot.revenue.receipt'

    somot_suggestion_level = fields.Char(compute='_compute_somot_suggestion_reason')
    somot_suggestion_reason = fields.Char(compute='_compute_somot_suggestion_reason')

    @api.depends_context('somot_bank_line_id')
    def _compute_somot_suggestion_reason(self):
        bank = self.env['account.bank.statement.line'].browse(self.env.context.get('somot_bank_line_id')).exists()
        ranked = bank._somot_ranked_receipts() if bank else []
        reference_count = sum(1 for _, ref, _ in ranked if ref)
        lookup = {r.id: (ref, days) for r, ref, days in ranked}
        for receipt in self:
            info = lookup.get(receipt.id)
            receipt.somot_suggestion_level = 'Strong match' if info and info[0] and reference_count == 1 else 'Possible match'
            receipt.somot_suggestion_reason = ('Same amount · Reference found · %s day(s) apart' if info and info[0] else 'Same amount · %s day(s) apart · Check reference/branch') % info[1] if info else 'No longer eligible. Refresh suggestions.'

    def action_somot_link_suggestion(self):
        self.ensure_one()
        bank = self.env['account.bank.statement.line'].browse(self.env.context.get('somot_bank_line_id')).exists()
        if not bank:
            raise UserError('Open the source from a bank transaction.')
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE', [bank.id])
        self.env.cr.execute('SELECT id FROM somot_revenue_receipt WHERE id=%s FOR UPDATE', [self.id])
        bank.invalidate_recordset()
        self.invalidate_recordset()
        if self.id not in [r.id for r, _, _ in bank._somot_ranked_receipts()]:
            raise UserError('This suggestion is no longer eligible. Refresh and select another source.')
        wizard = self.env['somot.revenue.bank.allocate'].create({
            'bank_line_id': bank.id, 'source_type': 'receipt', 'receipt_id': self.id,
            'amount': self.amount, 'note': 'Manually accepted suggested transfer match.',
        })
        wizard.action_allocate()
        return {'type': 'ir.actions.client', 'tag': 'reload'}

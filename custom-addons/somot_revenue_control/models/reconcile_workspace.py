from datetime import timedelta
import copy
import math
import re
from odoo import models, fields
from odoo.tools import html2plaintext
from odoo.exceptions import AccessError, UserError


def token(text):
    return re.sub(r'[^A-Z0-9]', '', (text or '').upper())


class ReconciliationWorkspace(models.Model):
    _inherit = 'account.bank.statement.line'

    somot_partial_allocation = fields.Boolean(compute='_compute_partial_allocation', search='_search_partial_allocation')

    def _compute_partial_allocation(self):
        for bank in self:
            allocated = bank.somot_allocated_amount
            if not bank.somot_allocation_ids:
                signed = -sum(row.get('amount', 0) for row in (bank.reconcile_data_info or {}).get('data', []) if row.get('kind') not in ('liquidity', 'suspense'))
                allocated = signed if bank.amount > 0 else -signed
            bank.somot_partial_allocation = bool(not bank.is_reconciled and bank.currency_id.compare_amounts(allocated, 0) > 0 and bank.currency_id.compare_amounts(abs(bank.amount), allocated) > 0)

    def _search_partial_allocation(self, operator, value):
        if operator not in ('=', '!=', 'in', 'not in'):
            raise UserError('Unsupported partial allocation filter.')
        positive = (True in value) if operator in ('in', 'not in') else bool(value)
        if operator in ('!=', 'not in'):
            positive = not positive
        # ORM search preserves record rules/company access; no sudo or raw SQL.
        candidates = self.search([('is_reconciled', '=', False)])
        ids = candidates.filtered('somot_partial_allocation').ids
        return [('id', 'in' if positive else 'not in', ids)]

    def _somot_workspace_enabled(self):
        params=self.env['ir.config_parameter'].sudo()
        return params.get_param('somot.uat_environment')=='True' or params.get_param('somot.reconcile_workspace_enabled')=='True'

    def _workspace_access(self, write=False):
        self.ensure_one()
        if not self._somot_workspace_enabled():
            raise AccessError('The reconciliation workspace is not enabled in this database.')
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):
            raise AccessError('Accounting access is required.')
        self.check_access('write' if write else 'read')
        if self.company_id.id not in self.env.companies.ids:
            raise AccessError('Select the bank company before opening this transaction.')
        if self.foreign_currency_id or self.currency_id != self.company_id.currency_id:
            raise UserError('Use the native advanced workflow for foreign currency and exchange differences.')

    def _workspace_entry_domain(self):
        self.ensure_one()
        # Direct matching never crosses a legal/company boundary. Routed revenue uses the native source flow.
        return [('company_id','=',self.company_id.id),('parent_state','=','posted'),
                ('account_id.reconcile','=',True),('reconciled','=',False),('move_id','!=',self.move_id.id),
                ('account_id','!=',self.journal_id.suspense_account_id.id),
                ('currency_id','=',self.currency_id.id),('amount_residual','>' if self.amount>0 else '<',0)]

    def _workspace_audit(self, event, details):
        self.move_id.with_context(mail_create_nosubscribe=True,mail_post_autofollow=False).message_post(
            body='Reconciliation workspace | '+event+' | '+details, subtype_xmlid='mail.mt_note')

    def somot_workspace_data(self, filters=None):
        self._workspace_access()
        f=dict(filters or {})
        mode=f.get('mode') or ('sources' if self.amount>0 else 'entries')
        if mode not in ('sources','entries'):raise UserError('Choose revenue sources or accounting entries.')
        if mode=='sources' and self.amount<=0:mode='entries'
        if mode=='sources':
            result=self.somot_desk_candidates(f)
            # Source remainder is independent from the unallocated bank amount.
            allocations=self.somot_allocation_ids
            for row in result['selected']:
                a=allocations.filtered(lambda x:x.id==row['id'])
                source=a.receipt_id or a.expectation_id
                used=self.env['somot.revenue.match.line'].search([('receipt_id' if a.receipt_id else 'expectation_id','=',source.id)])
                row['outstanding']=max(0,self._desk_source_amounts(source)['deposit_expected']-sum(used.mapped('amount')))
                row['reference']=str(a.id)
        else:
            info=self.reconcile_data_info
            selected=[]
            for data in info.get('data',[]):
                if data.get('kind') in ('liquidity','suspense'):continue
                counterpart=self.env['account.move.line'].browse(data.get('counterpart_line_ids',[])).exists()
                original=sum(abs(x.amount_residual) for x in counterpart)
                amount=abs(data.get('amount',0))
                selected.append({'id':data['reference'],'reference':data['reference'],'name':counterpart.move_id.name if len(counterpart.move_id)==1 else data.get('name','Adjustment'),
                    'branch':counterpart.partner_id.display_name if len(counterpart.partner_id)==1 else '', 'date':data.get('date',''),
                    'amount':amount,'outstanding':original if self.is_reconciled else max(0,original-amount),'adjustment':not bool(counterpart)})
            signed=-sum(data.get('amount',0) for data in info.get('data',[]) if data.get('kind') not in ('liquidity','suspense'))
            allocated=signed if self.amount>0 else -signed
            remaining=self.currency_id.round(abs(self.amount)-allocated)
            domain=self._workspace_entry_domain()
            if not f.get('all_dates'):
                start=f.get('start') or str(self.date-timedelta(days=30));end=f.get('end') or str(self.date+timedelta(days=1))
                if start>end:raise UserError('End date must be on or after start date.')
                domain += [('date','>=',start),('date','<=',end)]
            if f.get('partner'):domain.append(('partner_id','=',int(f['partner'])))
            kind=f.get('entry_kind') or 'all'
            if kind=='payments':domain.append(('payment_id','!=',False))
            elif kind=='invoices':domain.append(('move_id.move_type','in',['out_invoice','out_refund','in_invoice','in_refund']))
            q=(f.get('query') or '').strip()[:160]
            if q:domain+=['|','|','|',('move_id.name','ilike',q),('move_id.ref','ilike',q),('name','ilike',q),('partner_id.name','ilike',q)]
            entries=self.env['account.move.line'].search(domain,order='date desc,id desc',limit=201)
            selected_ids={x for data in info.get('data',[]) for x in data.get('counterpart_line_ids',[])}
            rows=[];banktext=token((self.payment_ref or '')+' '+(self.ref or ''))
            for line in entries[:200]:
                if line.id in selected_ids:continue
                available=abs(line.amount_residual)
                refs=[line.move_id.name,line.move_id.ref,line.name,line.payment_id.memo if line.payment_id else '']
                reference=any(len(x)>=5 and any(c.isdigit() for c in x) and x in banktext for x in map(token,refs))
                partner=bool(self.partner_id and line.partner_id.commercial_partner_id==self.partner_id.commercial_partner_id)
                exact=self.currency_id.is_zero(available-remaining)
                days=abs((line.date-self.date).days)
                reasons=(['Reference found'] if reference else [])+(['Same partner'] if partner else [])+(['Same amount'] if exact else [])+(['Same day'] if days==0 else [str(days)+' days apart'])
                rows.append({'id':line.id,'key':'entry:'+str(line.id),'type':'entry','name':line.move_id.name,'branch':line.partner_id.display_name or 'No partner',
                    'date':str(line.date),'available':available,'suggested':min(max(0,remaining),available),'reason':' · '.join(reasons),
                    'label':line.name or '', 'account':line.account_id.display_name,'company':line.company_id.name,
                    'reference_match':reference,'exact':exact,'score':100*reference+35*partner+50*exact-days})
            rows.sort(key=lambda x:(-x['score'],x['id']))
            result={'rows':rows[:20],'limited':len(rows)>20 or len(entries)>200,'branches':[], 'selected':selected,
                'bank_amount':abs(self.amount),'allocated':allocated,'remaining':remaining,'currency':self.currency_id.name,
                'ready':bool(self.can_reconcile and self.currency_id.is_zero(remaining) and not any(x.get('kind')=='suspense' for x in info.get('data',[]))),
                'reconciled':self.is_reconciled}
        rows=result['rows'];linked=bool(result['selected'])
        exacts=[row for row in rows if ('Reference found' in row['reason'] and 'Same amount' in row['reason'])]
        exception=''
        if self.somot_allocation_ids and mode=='entries':exception='Revenue sources are already linked. Remove those links before matching accounting entries.'
        if mode=='sources' and any(x.get('kind') not in ('liquidity','suspense') for x in self.reconcile_data_info.get('data',[])) and not self.is_reconciled:
            exception='Accounting selections already exist. Finish or reset them before allocating revenue sources.'
        if result['remaining'] < -.005:exception='Selections exceed the bank transaction amount.'
        if self.somot_allocation_state=='grouped':exception='This transaction belongs to a multi-bank batch; review its original control.'
        result.update({'mode':mode,'direction':'Incoming' if self.amount>0 else 'Outgoing','bank_signed':self.amount,'exception':exception,
            'status':'Reconciled' if self.is_reconciled else 'Exception' if exception else 'Ready for validation' if result['ready'] else 'Partial allocation' if linked else 'Suggested' if rows else 'Unmatched',
            'match_type':'Multiple sources' if len(result['selected'])>1 else 'Single source' if linked else 'Not selected',
            'confidence':'Reference + amount' if len(exacts)==1 else 'Ambiguous: review candidates' if len(exacts)>1 else 'Review required',
            'exact_keys':[row['key'] for row in exacts] if len(exacts)==1 else [],
            'company':self.company_id.name,'bank':self.journal_id.name,'label':self.payment_ref or self.name,'date':str(self.date),'partner':self.partner_id.display_name or 'Not identified','checked':self.checked})
        scope=[('journal_id','=',self.journal_id.id)]
        total=self.search_count(scope);completed=self.search_count(scope+[('is_reconciled','=',True)])
        result['overview']={'total':total,'completed':completed,'pending':total-completed,'to_check':self.search_count(scope+[('is_reconciled','=',False),('checked','=',False)])}
        messages=self.env['mail.message'].search([('model','=','account.move'),('res_id','=',self.move_id.id),('body','ilike','Reconciliation workspace |')],order='date desc,id desc',limit=20)
        result['audit']=[{'id':m.id,'user':m.author_id.display_name,'date':str(m.date),'text':html2plaintext(m.body or '')} for m in messages]
        result['cash_breakdowns'] = []
        if hasattr(self.env['somot.revenue.expectation'], '_cash_breakdown_data'):
            try:
                sources = self.somot_allocation_ids.expectation_id.filtered(lambda source: source.channel == 'cash')
                result['cash_breakdowns'] = [source._cash_breakdown_data() for source in sources]
            except AccessError:
                # Keep reconciliation usable when the optional revenue-expectation
                # breakdown belongs to a company the current user cannot read.
                result['cash_breakdowns'] = []
        result['statement_id']=self.statement_id.id
        return result

    def somot_workspace_apply_entries(self, selections):
        self._workspace_access(write=True)
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if self.is_reconciled or self.somot_allocation_ids:raise UserError('The bank state changed or revenue allocations already exist. Refresh first.')
        if not isinstance(selections,list) or not selections or len(selections)>20:raise UserError('Select 1 to 20 entries.')
        if any(item.get('type') != 'entry' for item in selections):raise UserError('Choose accounting entries in this matching mode.')
        ids=[int(item['id']) for item in selections]
        if len(set(ids))!=len(ids):raise UserError('An entry was selected twice.')
        lines=self.env['account.move.line'].search(self._workspace_entry_domain()+[('id','in',ids)])
        if set(lines.ids)!=set(ids):raise UserError('A selected entry is unavailable, reconciled, in another company/currency or in the wrong direction.')
        for line in lines.sorted('id'):
            self.env.cr.execute('SELECT id FROM account_move_line WHERE id=%s FOR UPDATE',[line.id])
        lines.invalidate_recordset()
        data=copy.deepcopy(self.reconcile_data_info)
        current=[row for row in data['data'] if row.get('kind')!='suspense']
        if any(row.get('kind') not in ('liquidity','suspense') and not row.get('counterpart_line_ids') for row in current):
            raise UserError('Review existing manual adjustments in the advanced workflow first.')
        used={i for row in current for i in row.get('counterpart_line_ids',[])}
        remaining=abs(sum(row.get('amount',0) for row in current))
        for item in selections:
            line=lines.filtered(lambda x:x.id==int(item['id']));amount=self.currency_id.round(float(item['amount']))
            if line.id in used or not math.isfinite(amount) or amount<=0 or amount>abs(line.amount_residual)+.005 or amount>remaining+.005:
                raise UserError('Allocation exceeds the available bank/entry balance or the entry is already selected.')
            signed=amount if self.amount>0 else -amount
            auxiliary,prepared=self._get_reconcile_line(line,'other',is_counterpart=True,max_amount=signed,move=True)
            current+=prepared;remaining=self.currency_id.round(remaining-amount);used.add(line.id)
        self.reconcile_data_info=self._recompute_suspense_line(current,data.get('reconcile_auxiliary_id',1),False)
        self._workspace_audit('Selected accounting entries',str([{'id':x['id'],'amount':x['amount']} for x in selections]))
        return True

    def somot_workspace_remove_entry(self, reference):
        self._workspace_access(write=True)
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if self.is_reconciled:raise UserError('Unreconcile the transaction before changing its selections.')
        data=copy.deepcopy(self.reconcile_data_info)
        found=[x for x in data['data'] if x.get('reference')==reference and x.get('kind') not in ('liquidity','suspense')]
        if not found:raise UserError('This selection no longer exists.')
        keep=[x for x in data['data'] if x.get('reference')!=reference]
        self.reconcile_data_info=self._recompute_suspense_line(keep,data.get('reconcile_auxiliary_id',1),False)
        self._workspace_audit('Removed accounting selection',reference)
        return True

    def somot_desk_allocate(self, selections):
        self._workspace_access(write=True)
        if any(x.get('kind') not in ('liquidity','suspense') for x in self.reconcile_data_info.get('data',[])):
            raise UserError('Accounting selections exist. Finish or reset them before allocating revenue sources.')
        result=super().somot_desk_allocate(selections)
        self._workspace_audit('Allocated revenue sources',str(selections))
        return result

    def somot_desk_remove(self, allocation_id):
        result=super().somot_desk_remove(allocation_id)
        self._workspace_audit('Removed revenue allocation',str(allocation_id))
        return result

    def somot_workspace_confirm(self):
        self._workspace_access(write=True)
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if self.is_reconciled:raise UserError('This transaction is already reconciled.')
        if not self.checked:raise UserError('This transaction is marked To check. Review it and mark it checked before confirming.')
        source_ready=self.somot_sources_reconcile_ready
        data=self.reconcile_data_info.get('data',[])
        if not source_ready and (not self.can_reconcile or any(x.get('kind')=='suspense' for x in data) or not self.currency_id.is_zero(sum(x.get('amount',0) for x in data))):
            raise UserError('Resolve the bank difference with verified selections or an approved adjustment before confirming.')
        before=str({'bank':self.id,'amount':self.amount,'source_allocations':self.somot_allocation_ids.ids,'accounting':data})
        self.reconcile_bank_line()
        if not self.is_reconciled:raise UserError('Native reconciliation did not complete. Review the accounting details.')
        self._workspace_audit('Confirmed reconciliation',before)
        return True


    def somot_workspace_finalize(self, mode, selections, expected_amount, expected_allocated):
        self._workspace_access(write=True)
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if self.is_reconciled:raise UserError('This transaction was already reconciled. Refresh the workspace.')
        current=self.somot_workspace_data({'mode':mode})
        if not self.currency_id.is_zero(abs(self.amount)-float(expected_amount)) or not self.currency_id.is_zero(current['allocated']-float(expected_allocated)):
            raise UserError('The bank amount or saved allocations changed. Refresh before confirming.')
        if current['exception']:raise UserError(current['exception'])
        if selections:
            if mode=='sources':self.somot_desk_allocate(selections)
            elif mode=='entries':self.somot_workspace_apply_entries(selections)
            else:raise UserError('Choose a matching mode.')
        self.somot_workspace_confirm()
        return True

    def somot_workspace_review(self, checked):
        self._workspace_access(write=True)
        self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if checked:self.action_checked()
        else:self.action_to_check()
        self._workspace_audit('Review state','Checked' if checked else 'Needs investigation')
        return True

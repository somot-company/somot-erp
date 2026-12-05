"""Read-only expense workboard. Document/settlement totals are not P&L costs."""
from collections import defaultdict
from odoo import api, fields, models
from odoo.exceptions import AccessError, ValidationError
from odoo.addons.somot_revenue_control.models.pnl_config import PNL_CATEGORIES

class ExpenseWorkspace(models.Model):
    _inherit = 'account.journal'

    @api.model
    def somot_expense_workspace(self, date_from=None, date_to=None, scope_id=None, mode='needs_action'):
        start=fields.Date.to_date(date_from) if date_from else fields.Date.context_today(self).replace(day=1)
        end=fields.Date.to_date(date_to) if date_to else fields.Date.context_today(self)
        if start>end or mode not in ('needs_action','all'):
            raise ValidationError('Choose a valid period and workboard filter.')
        selected=self.env.companies
        available=self.env['res.company'].search([('id','child_of',selected.ids)])
        if not self.env.su:available &= self.env.user.company_ids
        chosen=self.env['res.company'].browse(int(scope_id)).exists() if scope_id else selected
        if not chosen or chosen-available:raise AccessError('Choose a currently selected, authorized business unit.')
        scope=self.env['res.company'].search([('id','child_of',chosen.ids)]) & available
        groups={key:{'key':key,'title':title,'icon':icon,'description':desc,'items':[],'money':[],'available':False} for key,title,icon,desc in [
            ('purchases','Purchases & COGS','purchase-order','Supply bills and goods purchases'),
            ('operating','Operating Expenses','billing','Rent, utilities and branch overhead'),
            ('petty','Petty Cash & Reimbursements','banknotes','Expense batches and fund settlement'),
            ('sales','Sales & Marketing','bar-chart','Platform fees and advertising sources')]}
        amounts=defaultdict(lambda:defaultdict(float));label=dict(PNL_CATEGORIES);today=fields.Date.context_today(self)
        def add(group,item):
            item['key']=item['model']+'-'+str(item['id'])
            groups[group]['items'].append(item)
        def money(group,basis,currency,amount):amounts[(group,basis)][currency.id]+=amount
        def company_name(company):return company.name.replace('So Mot — ','')
        Move=self.env['account.move']
        bill_role=self.env.su or any(self.env.user.has_group(g) for g in ('account.group_account_invoice','account.group_account_user','account.group_account_readonly'))
        bill_read=bill_role and Move.has_access('read')
        bill_create=Move.has_access('create') and (self.env.su or any(self.env.user.has_group(g) for g in ('account.group_account_invoice','account.group_account_user')))
        if bill_read:
            for key in ('purchases','operating','sales'):groups[key]['available']=True
            bills=Move.search([('company_id','in',scope.ids),('move_type','in',['in_invoice','in_refund']),('state','in',['draft','posted']),('date','>=',start),('date','<=',end)],order='date,id')
            classifier=self.env['somot.pnl.report']
            buckets={}
            for bill in bills:
                internal=bool(bill.auto_invoice_id or bill.auto_generated or bill.commercial_partner_id.ref_company_ids)
                internal_goods=internal and bill.company_id.root_id.somot_pnl_internal_cost_timing=='bill'
                categories={classifier._category(line,internal_goods) for line in bill.invoice_line_ids if line.account_id.account_type in ('expense','expense_direct_cost','expense_depreciation')}
                if any(c.startswith('cogs_') for c in categories):key='purchases'
                elif categories and categories.issubset({'marketing','sales_expense'}):key='sales'
                else:key='operating'
                sign=-1 if bill.move_type=='in_refund' else 1
                residual=sign*bill.amount_residual if bill.state=='posted' else 0
                money(key,'Open payables',bill.currency_id,residual)
                open_balance=not bill.currency_id.is_zero(bill.amount_residual)
                due=bill.invoice_date_due
                approved_exception=bool(bill.somot_evidence_exception and bill.somot_evidence_approved_by and bill.somot_evidence_reason)
                evidence_missing=bill.state=='posted' and bill.move_type=='in_invoice' and not approved_exception and not bill._somot_has_bill_evidence()
                exception=bill.state=='draft' or evidence_missing or bill.payment_state=='blocked' or (bill.state=='posted' and open_balance and not due)
                if bill.state=='draft':status='Review draft';tone='review';priority=1;needs=True;timing='draft'
                elif evidence_missing:status='Missing document';tone='review';priority=1;needs=True;timing='evidence'
                elif bill.payment_state=='blocked':status='Payment blocked';tone='urgent';priority=1;needs=True;timing='blocked'
                elif bill.payment_state=='in_payment':status='Payment in progress';tone='pending';priority=2;needs=True;timing='in_payment'
                elif open_balance and not due:status='Review due date';tone='review';priority=1;needs=True;timing='missing_due'
                elif bill.move_type=='in_refund' and open_balance:status='Credit available';tone='pending';priority=2;needs=True;timing='credit'
                elif open_balance and due<today:status='Overdue';tone='urgent';priority=0;needs=True;timing='overdue'
                elif open_balance and due==today:status='Due today';tone='pending';priority=2;needs=True;timing='due_today'
                elif open_balance:status='Not due';tone='scheduled';priority=6;needs=False;timing='not_due'
                else:status='Settled';tone='done';priority=9;needs=False;timing='settled'
                value=residual if bill.state=='posted' and open_balance else sign*bill.amount_total
                basis='Available credit' if sign<0 and bill.state=='posted' and open_balance else 'Outstanding' if bill.state=='posted' and open_balance else 'Credit note total' if sign<0 else 'Bill total'
                names=sorted(label.get(c,c).replace('COGS — ','') for c in categories)
                category=names[0] if len(names)==1 else 'Mixed categories' if names else 'Accounting review'
                item={'model':'account.move','move_type':bill.move_type,'id':bill.id,'title':bill.partner_id.name or 'Vendor bill','reference':bill.name if bill.name!='/' else 'Draft bill',
                      'unit':company_name(bill.company_id),'category':category,'detail':', '.join(names),'currency':bill.currency_id.name,'amount':bill.currency_id.format(value),'basis':basis,
                      'status':status,'tone':tone,'needs_action':needs,'date':str(bill.date),'due':str(due) if due else None,'priority':priority}
                if exception:
                    # Individual problems must not disappear into a supplier total.
                    add(key,item)
                    continue
                period=(due or bill.date).replace(day=1)
                # Timing is a separate bucket: overdue debts must never pull
                # future installments into today's task or payment amount.
                bucket_key=(key,bill.commercial_partner_id.id,bill.company_id.id,bill.currency_id.id,period,bill.move_type,timing)
                if bucket_key not in buckets:
                    buckets[bucket_key]={'item':item,'ids':[],'value':0,'dates':[],'categories':set(),'currency':bill.currency_id,'vendor':bill.commercial_partner_id.name or item['title'],'period':period}
                bucket=buckets[bucket_key];bucket['ids'].append(bill.id);bucket['value']+=value;bucket['categories'].update(names)
                if due:bucket['dates'].append(due)
            for bucket_key,bucket in buckets.items():
                item=bucket['item'];count=len(bucket['ids']);period_label=bucket['period'].strftime('%b %Y')
                item.update({'bill_ids':bucket['ids'],'bill_count':count,'currency':bucket['currency'].name,'amount':bucket['currency'].format(bucket['value']),
                             'title':bucket['vendor']+' · '+period_label,'reference':str(count)+' bill'+('s' if count!=1 else '')+' · '+period_label,
                             'category':next(iter(bucket['categories'])) if len(bucket['categories'])==1 else 'Mixed categories' if bucket['categories'] else 'Accounting review',
                             'detail':'Grouped display only; original bills remain separate. '+', '.join(sorted(bucket['categories']))})
                if bucket['dates']:
                    item['due']=str(min(bucket['dates']));item['due_end']=str(max(bucket['dates']))
                add(bucket_key[0],item)
        if 'somot.petty.batch' in self.env and self.env['somot.petty.batch'].has_access('read'):
            groups['petty']['available']=True
            Batch=self.env['somot.petty.batch']
            batches=Batch.search([('company_id','in',scope.ids),('kind','=','expenses'),('state','!=','merged'),('expense_ids.date','>=',start),('expense_ids.date','<=',end)])
            for batch in batches:
                dates=[e.date for e in batch.expense_ids if start<=e.date<=end]
                if not dates or not batch.spent_total:continue
                needs=batch.state in ('draft','returned','submitted','approved')
                outstanding=0
                bank_mode='cwh_bank_mode' in batch._fields and batch.cwh_bank_mode
                if batch.state=='approved':
                    if bank_mode and batch.cwh_payout_ids:
                        outstanding=sum(p.amount for p in batch.cwh_payout_ids if p.state=='draft' or (p.purpose=='fund' and p.state=='paid'))
                    else:outstanding=batch.amount+(batch.cwh_employee_due if bank_mode else 0)
                money('petty','Awaiting settlement',batch.currency_id,outstanding)
                if batch.state in ('draft','returned'):status='Return to correct' if batch.state=='returned' else 'Ready to submit';tone='review';priority=1 if batch.state=='returned' else 4
                elif batch.state=='submitted':status='Awaiting approval';tone='pending';priority=2
                elif batch.state=='approved':status='Bank settlement' if bank_mode else 'Awaiting replenishment';tone='pending';priority=3
                else:status='Reversed' if batch.state=='reversed' else 'Completed';tone='done';priority=9
                add('petty',{'model':'somot.petty.batch','id':batch.id,'title':batch.name,'reference':batch.fund_id.name,'unit':company_name(batch.company_id),
                             'view_id':self.env.ref('somot_petty_cash.worksheet_form' if batch.state in ('draft','returned') else 'somot_petty_cash.batch_form').id,
                             'initial_mode':'edit' if batch.state in ('draft','returned') and batch.has_access('write') else 'view',
                             'category':'Fund + employee' if bank_mode and batch.cwh_employee_due else 'Petty cash','detail':'Settlement is a fund movement, not another expense.',
                             'currency':batch.currency_id.name,'amount':batch.currency_id.format(outstanding if batch.state=='approved' else batch.spent_total),'basis':'Settlement balance' if batch.state=='approved' else 'Expense batch total',
                             'status':status,'tone':tone,'needs_action':needs,'date':str(max(dates)),'due':None,'priority':priority})
        Source=self.env['somot.revenue.firebase.source']
        if Source.has_access('read'):
            groups['sales']['available']=True
            sources=Source.search([('branch_id','in',scope.ids),('date','>=',start),('date','<=',end),'|',('day_id','=',False),('day_id.is_sample','=',False)])
            channels={'grabfood':'GrabFood','foodpanda':'Foodpanda','online':'Online Order','dinein':'Dine-in'}
            for source in sources:
                confirmation_access=self.env['somot.revenue.management'].has_access('read')
                confirmed=source.management_ids.filtered(lambda m:m.state=='confirmed') if confirmation_access else self.env['somot.revenue.management']
                value=sum(confirmed.mapped('marketing'))+sum(confirmed.mapped('sales_expense')) if confirmed else source.marketing+source.sales_expense
                if not value and not source.issue_text:continue
                if confirmed:money('sales','Source costs · confirmed',source.currency_id,value)
                changed=source.state in ('changed','missing')
                needs=not bool(confirmed) or changed or bool(source.issue_text)
                status='Confirmation access required' if not confirmation_access else 'Source changed' if changed else 'Review source' if source.issue_text else 'Awaiting confirmation' if not confirmed else 'Confirmed'
                add('sales',{'model':'somot.revenue.firebase.source','id':source.id,'title':channels.get(source.channel,source.channel or 'Sales source')+' · Fees & ads',
                             'reference':source.name,'unit':company_name(source.branch_id),'category':'Sales & Marketing','detail':source.issue_text or 'Commission is excluded; it remains a sales deduction.',
                             'currency':source.currency_id.name,'amount':source.currency_id.format(value),'basis':'Source costs — confirmed' if confirmed else 'Source cost estimate',
                             'status':status,'tone':'urgent' if changed else 'review' if needs else 'done','needs_action':needs,'date':str(source.date),'due':None,'priority':0 if changed else 1 if needs else 9})
        for key,group in groups.items():
            for (money_key,basis),currencies in amounts.items():
                if money_key!=key:continue
                for currency_id,value in currencies.items():
                    if self.env['res.currency'].browse(currency_id).is_zero(value):continue
                    c=self.env['res.currency'].browse(currency_id)
                    group['money'].append({'label':basis,'currency':c.name,'display':c.format(value)})
            items=group['items'];group['all_count']=len(items);group['needs_count']=sum(bool(i['needs_action']) for i in items)
            cur_counts=defaultdict(lambda:{'all':0,'needs':0})
            for i in items:
                c_code=i.get('currency') or ''
                if c_code:
                    cur_counts[c_code]['all']+=1
                    if i['needs_action']:cur_counts[c_code]['needs']+=1
            group['currency_counts']=dict(cur_counts)
            if mode=='needs_action':items=[i for i in items if i['needs_action']]
            group['items']=sorted(items,key=lambda i:(i['priority'],i['due'] or i['date'],i['id']))
            group['count']=len(group['items'])
        bill_action=self.env['ir.actions.actions']._for_xml_id('account.action_move_in_invoice_type') if bill_read else {}
        return {'bill_views':bill_action.get('views',[]),'bill_search_view_id':bill_action.get('search_view_id',False),'groups':list(groups.values()),'scope_name':chosen.name if len(chosen)==1 else str(len(chosen))+' selected companies',
                'date_from':str(start),'date_to':str(end),'mode':mode,'scope_ids':scope.ids,'can_view_bills':bill_read,'can_create_bill':bill_create,'default_company_id':chosen.id if len(chosen)==1 else self.env.company.id}

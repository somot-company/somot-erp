from datetime import timedelta
from markupsafe import Markup, escape
from odoo import api, fields, models, Command
from odoo.exceptions import UserError, AccessError, ValidationError
from .models import TOKEN, internal, lock

ACTIVITIES={'draft':'activity_draft','review':'activity_review','correct':'activity_correct','retain':'activity_retain','recover':'activity_recover'}

class FundTasks(models.Model):
    _inherit='somot.petty.fund'
    treasurer_id=fields.Many2one('res.users',string='Primary Treasurer',default=lambda self:self.env.ref('base.user_admin'))
    backup_treasurer_id=fields.Many2one('res.users',string='Backup Treasurer')
    review_days=fields.Integer(default=1,string='Review Due In (Days)')

    @api.constrains('treasurer_id','backup_treasurer_id','review_days','company_id')
    def _validate_task_routing(self):
        for fund in self:
            if not 0<=fund.review_days<=30:raise ValidationError('Review deadline must be 0–30 days.')
            if fund.treasurer_id and fund.treasurer_id==fund.backup_treasurer_id:raise ValidationError('Choose different primary and backup treasurers.')
            for user in fund.treasurer_id|fund.backup_treasurer_id:
                if not user.active or user.share or not user.has_group('somot_petty_cash.group_treasurer'):raise ValidationError('Choose an active internal user with Petty Cash Treasurer access.')
                if fund.company_id not in user.company_ids and fund.company_id.root_id not in user.company_ids:raise ValidationError('The treasurer needs access to this branch or its root company.')

    def write(self,values):
        result=super().write(values)
        if {'treasurer_id','backup_treasurer_id','review_days'} & values.keys():self.batch_ids._sync_petty_tasks()
        return result


class BatchTasks(models.Model):
    _inherit='somot.petty.batch'
    task_user_ids=fields.Many2many('res.users','somot_petty_batch_task_user_rel',readonly=True,string='Assigned To')
    task_label=fields.Char(readonly=True,string='Next Action')
    task_due=fields.Date(readonly=True,string='Due Date')
    task_open=fields.Boolean(readonly=True)
    task_overdue=fields.Boolean(compute='_task_age')
    submitted_at=fields.Datetime(readonly=True)
    return_instructions=fields.Text(readonly=True,string='Correction Required')

    @api.depends('task_due','task_open')
    def _task_age(self):
        today=fields.Date.context_today(self)
        for b in self:b.task_overdue=bool(b.task_open and b.task_due and b.task_due<today)

    def _notify_get_recipients(self,message,msg_vals=False,**kwargs):
        recipients=super()._notify_get_recipients(message,msg_vals=msg_vals,**kwargs)
        if self.env.context.get('petty_task_silent'):return []
        # Petty cash notices stay inside Odoo; do not enqueue external email.
        recipients=[dict(r,notif='inbox') for r in recipients if r.get('uid')]
        return recipients

    def _task_branch_users(self):
        self.ensure_one()
        return (self.employee_id.user_id|self.submitted_by|self.create_uid).filtered(lambda u:u.active and not u.share and (u==self.employee_id.user_id or u==self.submitted_by or (not self.submitted_by and not self.employee_id.user_id)))

    def _task_reviewers(self):
        self.ensure_one()
        return (self.fund_id.treasurer_id|self.fund_id.backup_treasurer_id).filtered(lambda u:u.active and not u.share)

    def _sync_petty_tasks(self,event=None):
        for batch in self:
            batch.check_access('read')
            b=batch.sudo()
            today=fields.Date.context_today(b)
            branch=b._task_branch_users();reviewers=b._task_reviewers()
            refused=b.expense_ids.filtered(lambda e:e.petty_decision=='refuse' and not e.petty_recovered)
            jobs=[];labels=[];owners=self.env['res.users'].sudo().browse()
            if b.kind=='expenses' and b.state=='draft' and (b.expense_ids or b._has_purchase_requests()):
                kind='correct' if b.return_instructions else 'draft'
                jobs += [(kind,user,'Correct and resubmit petty cash expenses' if b.return_instructions else 'Complete and submit petty cash expenses',today) for user in branch];labels.append('Correct and Resubmit' if b.return_instructions else 'Complete Draft');owners|=branch
            if b.state=='submitted':
                assigned=b.fund_id.treasurer_id or b.fund_id.backup_treasurer_id
                independent=not (b.kind=='expenses' and assigned==b.submitted_by)
                if not independent and b.fund_id.backup_treasurer_id and b.fund_id.backup_treasurer_id!=b.submitted_by:
                    assigned=b.fund_id.backup_treasurer_id;independent=True
                due=fields.Date.to_date(b.submitted_at or b.create_date)+timedelta(days=b.fund_id.review_days)
                if assigned:jobs.append(('review',assigned,'Review submitted petty cash batch' if independent else 'Assign an independent treasurer for this batch',due))
                labels.append(('Treasury Review' if independent else 'Assign Independent Treasurer') if assigned else 'Assign Treasurer');owners|=reviewers
            if b.state=='returned':
                jobs += [('correct',user,'Correct and resubmit petty cash expenses',today) for user in branch];labels.append('Correct and Resubmit');owners|=branch
            if b.state=='approved':
                if b.cwh_bank_mode:
                    if b.cwh_has_pending:
                        jobs += [('retain',user,'Record actual HO transfers for CWH settlement',today) for user in reviewers];labels.append('HO Transfer Required');owners|=reviewers
                    if b.cwh_can_receive:
                        jobs += [('retain',user,'Confirm actual replenishment receipt into CWH fund',today) for user in branch];labels.append('Confirm Fund Received');owners|=branch
                else:
                    jobs += [('retain',user,'Confirm physical cash retention',today) for user in branch];labels.append('Confirm Cash Retained');owners|=branch
            if b.state in ('approved','retained','closed','reversed') and refused:
                jobs += [('recover',user,'Resolve or recover refused petty cash spending',today) for user in branch];labels.append('Resolve Refused Spending');owners|=branch
            if b.state in ('approved','retained','closed','reversed') and refused:owners|=reviewers
            types={key:self.env.ref('somot_petty_cash.'+xmlid).id for key,xmlid in ACTIVITIES.items()}
            activities=self.env['mail.activity'].sudo().with_context(petty_inbox_only=True).search([('res_model','=','somot.petty.batch'),('res_id','=',b.id),('activity_type_id','in',list(types.values()))])
            desired={(types[key],user.id):(summary,due) for key,user,summary,due in jobs}
            existing={}
            for activity in activities:
                key=(activity.activity_type_id.id,activity.user_id.id)
                if key not in desired or key in existing:
                    activity.with_context(petty_inbox_only=True,petty_task_silent=True).action_feedback(feedback='Petty cash workflow updated.')
                else:existing[key]=activity
            due_dates=[]
            for key,(summary,due) in desired.items():
                values={'summary':summary+' / '+b.name,'note':Markup('<p>%s — %s</p>')%(escape(b.company_id.name),escape(b.task_label or summary)),'date_deadline':due}
                if key in existing:
                    # Preserve an existing deadline so repeated saves never postpone work.
                    due=existing[key].date_deadline;values['date_deadline']=due
                    existing[key].write(values)
                else:
                    self.env['mail.activity'].sudo().with_context(petty_inbox_only=True,mail_activity_quick_update=True).create(dict(values,res_model_id=self.env['ir.model']._get_id('somot.petty.batch'),res_id=b.id,activity_type_id=key[0],user_id=key[1]))
                due_dates.append(due)
            internal(b).write({'task_user_ids':[Command.set(owners.ids)],'task_label':' / '.join(labels) if labels else 'Complete','task_due':min(due_dates) if due_dates else False,'task_open':bool(labels)})
            if event:
                targets=reviewers if event in ('submitted','retained','recovery') else branch
                if event in ('closed','reversed'):targets|=reviewers
                if targets:
                    descriptions={
                      'submitted':'New or resubmitted batch awaiting treasury review.',
                      'returned':'Returned for correction: '+(b.return_instructions or ''),
                      'approved':'Approved: retain %s on %s, then confirm physical retention.'%(b.amount,b.transfer_date or 'the assigned sales date'),
                      'retained':'Branch confirmed cash retention. Replenishment transfer is complete.',
                      'closed':'No cash retention is pending. Review any refused items below.',
                      'reversed':'Cash retention reversed; review the restored bank-deposit requirement.',
                      'recovery':'Refused spending has been recovered.'}
                    detail=descriptions.get(event,'Petty cash workflow updated.')
                    if refused and event in ('approved','closed'):
                        detail+=' Refused: '+'; '.join('%s — %s: %s'%(e.name,e.total_amount,e.petty_review_note or '') for e in refused)
                    body=Markup('<p><b>%s · %s</b></p><p>%s</p><p><a href="/odoo/somot.petty.batch/%s">Open Batch</a></p>')%(escape(b.name),escape(b.company_id.name),escape(detail),b.id)
                    b.with_context(petty_inbox_only=True).message_post(body=body,partner_ids=targets.partner_id.ids,message_type='notification',subtype_xmlid='mail.mt_note',notify_skip_followers=True,notify_author=True)

    @api.model_create_multi
    def create(self,values_list):
        for values in values_list:
            if any(values.get(k) for k in ['task_user_ids','task_label','task_due','task_open','submitted_at','return_instructions']):raise AccessError('Workflow task fields are managed automatically.')
        records=super().create(values_list)
        records._sync_petty_tasks()
        return records

    def write(self,values):
        if {'task_user_ids','task_label','task_due','task_open','submitted_at','return_instructions'} & values.keys() and self.env.context.get('petty_internal') is not TOKEN:raise AccessError('Workflow task fields are managed automatically.')
        previous={b.id:b.state for b in self} if 'state' in values else {}
        if values.get('state')=='submitted':values=dict(values,submitted_at=fields.Datetime.now())
        if values.get('state')=='returned':values=dict(values,return_instructions=self[:1].note)
        result=super().write(values)
        for b in self:
            if b.id in previous and previous[b.id]!=b.state:b._sync_petty_tasks(event=None if self.env.context.get('petty_task_no_event') else b.state)
        return result

    def action_open_task(self):
        self.ensure_one()
        return self._worksheet_action() if self.state in ('draft','returned') and self.kind=='expenses' else self.action_batch_details()

    def action_open_my_tasks(self):
        return self.env[self._name].action_my_tasks()

    @api.model
    def action_my_tasks(self):
        action=self.env['ir.actions.actions']._for_xml_id('somot_petty_cash.action_my_tasks_list')
        action['domain']=[('task_open','=',True),('task_user_ids','in',self.env.user.ids)]
        return action


class ExpenseTasks(models.Model):
    _inherit='hr.expense'
    petty_return_origin_ids=fields.Many2many('somot.petty.batch','somot_petty_expense_return_rel','expense_id','batch_id',readonly=True,copy=False,string='Return History')
    @api.model_create_multi
    def create(self,values_list):
        records=super().create(values_list)
        records.petty_batch_id._sync_petty_tasks()
        return records
    def write(self,values):
        batches=self.petty_batch_id
        if {'total_amount','total_amount_currency','petty_decision','petty_recovered','petty_move_id','petty_batch_id'} & values.keys():lock(batches,'somot_petty_batch')
        result=super().write(values)
        if {'total_amount','total_amount_currency','petty_decision','petty_recovered','petty_move_id','petty_batch_id'} & values.keys():(batches|self.petty_batch_id)._sync_petty_tasks(event='recovery' if values.get('petty_recovered') else None)
        return result
    def unlink(self):
        batches=self.petty_batch_id
        result=super().unlink()
        batches._sync_petty_tasks()
        return result

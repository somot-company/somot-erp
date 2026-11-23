"""Reviewed payroll draft journals. Source rows remain private and immutable."""
from decimal import Decimal
import json
from odoo import api, fields, models, Command
from odoo.exceptions import UserError, AccessError
from .allocation import split_payroll

SOURCE_FIELDS=['source_gross','overtime','allowance','adjustment','gross','deductions','net','difference',
    'sss','philhealth','pagibig','withholding','authority_deduct','unearned_allowance','cash_advance',
    'sss_er','philhealth_er','pagibig_er','thirteenth_accrued','thirteenth_paid','raw_details','issue']

class PayrollAccounting(models.Model):
    _inherit='somot.payroll.preview'
    account_move_ids=fields.One2many('account.move','somot_payroll_batch_id',readonly=True,copy=False,groups='account.group_account_user,account.group_account_manager')
    account_move_count=fields.Integer(compute='_compute_move_count',groups='account.group_account_user,account.group_account_manager')
    accounting_reviewed=fields.Boolean(string='Prior payroll/accruals and employer contributions (including EC) checked',copy=False)

    @api.depends('account_move_ids')
    def _compute_move_count(self):
        for batch in self:batch.account_move_count=len(batch.account_move_ids)

    def _check_accounting_access(self,review=False):
        if not self.env.user.has_group('somot_payroll_import.group_payroll_preview') or not (self.env.user.has_group('account.group_account_user') or self.env.user.has_group('account.group_account_manager')):
            raise AccessError('Payroll access and accounting access are both required.')
        if review and not self.env.user.has_group('account.group_account_manager'):
            raise AccessError('An accounting manager must complete the posting review.')
        self.check_access('read')

    def write(self,vals):
        if 'accounting_reviewed' in vals:
            self._check_accounting_access(review=True)
            if any(batch.account_move_ids.filtered(lambda move:move.state=='posted') for batch in self):
                raise UserError('Posted payroll review cannot be changed.')
        return super().write(vals)

    def unlink(self):
        if self.sudo().account_move_ids:raise UserError('Payroll with linked accounting entries cannot be deleted. Review the entries first.')
        return super().unlink()

    def _draft_groups(self):
        self.ensure_one()
        if self.state!='preview' or not self.line_ids:raise UserError('Import and review a detailed payroll first.')
        if self.source_format!='HR Detailed':raise UserError('Draft entries require the HR Detailed source format.')
        if self.line_ids.filtered('issue'):raise UserError('Resolve employee source issues before creating payroll entries.')
        if any(abs(line.difference)>0.01 for line in self.line_ids):raise UserError('Employee payroll does not reconcile to Net Pay.')
        data=[]
        for line in self.line_ids:
            values={key:line[key] for key in SOURCE_FIELDS}
            values.update(company_id=line.company_id.id,source_format=self.source_format)
            if line.thirteenth_paid:
                raise UserError('13th Month Paid needs source reclassification and prior accrual review before draft entries can be created. It must not be expensed twice.')
            raw=json.loads(line.raw_details or '{}')
            if raw.get('Unused Leave Credits'):
                raise UserError('Confirm the unused leave classification before creating draft entries.')
            data.append(values)
        groups=split_payroll(data)
        if any(abs(g['balance'])>Decimal('.01') or any(not key[1] for key in g['rows']) for g in groups.values()):
            raise UserError('The allocation is unbalanced or includes unmapped components. Review Labor Breakdown.')
        return groups

    def action_open_payroll_entries(self):
        self.ensure_one();self._check_accounting_access()
        return {'type':'ir.actions.act_window','name':'Payroll Journal Entries','res_model':'account.move',
            'view_mode':'list,form','domain':[('somot_payroll_batch_id','=',self.id)],
            'context':{'default_move_type':'entry','create':False}}

    def action_create_draft_entries(self):
        self.ensure_one();self._check_accounting_access()
        self.env.cr.execute('SELECT id FROM somot_payroll_preview WHERE id=%s FOR UPDATE',[self.id])
        self.invalidate_recordset(['account_move_ids'])
        groups=self._draft_groups()
        existing=self.account_move_ids
        if existing:
            if set(existing.company_id.ids)!=set(groups):raise UserError('Payroll entries already exist with a different company scope. Review them instead of creating duplicates.')
            return self.action_open_payroll_entries()
        prepared=[]
        for cid,g in groups.items():
            company=self.env['res.company'].browse(cid)
            if company not in self.env.companies:raise AccessError('Select every payroll unit before creating entries.')
            if company.currency_id!=self.currency_id:raise UserError('Payroll and unit currencies must match; cross-currency payroll requires separate review.')
            journal=self.env['account.journal'].with_company(company).search([('company_id','=',company.root_id.id),('code','=','PAY'),('type','=','general')],limit=1)
            if not journal:raise UserError('Configure a PAY general journal for '+company.root_id.name+'.')
            merged={}
            for (label,code,note,review),value in g['rows'].items():
                account=self.env['account.account'].with_company(company).search([('company_ids','in',company.root_id.id),('code','=',code)],limit=2)
                if len(account)!=1:raise UserError('Missing or ambiguous account '+code+' for '+company.name+'.')
                if code.startswith('623') and account.account_type not in ('expense','expense_direct_cost'):
                    raise UserError('Payroll expense account has the wrong type: '+code)
                if code.startswith('210') and account.account_type!='liability_current':raise UserError('Payroll payable account has the wrong type: '+code)
                merged.setdefault(account.id,[]).append((label,value))
            lines=[]
            for aid,parts in merged.items():
                # Keep debit and credit components distinct on expense accounts for clear audit.
                for label,value in parts:
                    signed=company.currency_id.round(float(value))
                    if not signed:continue
                    vals={'account_id':aid,'name':label,'debit':max(signed,0),'credit':max(-signed,0)}
                    if aid and self.env['account.account'].browse(aid).account_type in ('expense','expense_direct_cost') and 'somot_pnl_analytic_id' in company._fields and company.somot_pnl_analytic_id:
                        vals['analytic_distribution']={str(company.somot_pnl_analytic_id.id):100}
                    lines.append(Command.create(vals))
            balance=sum(cmd[2]['debit']-cmd[2]['credit'] for cmd in lines)
            if not company.currency_id.is_zero(balance):
                raise UserError('Rounded accounting lines do not balance for '+company.name+'. Review rounding; no automatic balancing expense is added.')
            prepared.append((company,{'move_type':'entry','company_id':company.id,'journal_id':journal.id,'date':self.date_to,
                'ref':'Payroll %s / %s - %s' % (company.name,self.date_from,self.date_to),
                'somot_payroll_batch_id':self.id,'line_ids':lines}))
        for company,vals in prepared:self.env['account.move'].with_company(company).create(vals)
        return self.action_open_payroll_entries()

class PayrollJournalMove(models.Model):
    _inherit='account.move'
    somot_payroll_batch_id=fields.Many2one('somot.payroll.preview',readonly=True,copy=False,index=True,ondelete='restrict',groups='somot_payroll_import.group_payroll_preview')
    _somot_payroll_unit_unique=models.Constraint('unique(somot_payroll_batch_id,company_id)','Payroll entries already exist for this unit.')

    def write(self,vals):
        if 'somot_payroll_batch_id' in vals and any(move.sudo().somot_payroll_batch_id.id!=vals['somot_payroll_batch_id'] for move in self):
            raise UserError('The payroll audit link cannot be changed on an existing journal entry.')
        return super().write(vals)

    def _post(self,soft=True):
        # Read only the link in sudo so unrelated postings remain usable without payroll access.
        for move in self:
            batch_id=move.sudo().somot_payroll_batch_id.id
            if not batch_id:continue
            batch=self.env['somot.payroll.preview'].browse(batch_id)
            batch._check_accounting_access(review=True)
            if not batch.accounting_reviewed:
                raise UserError('Review prior payroll/accruals and employer contributions (including EC) on the payroll batch before posting.')
            batch._draft_groups()
        return super()._post(soft=soft)

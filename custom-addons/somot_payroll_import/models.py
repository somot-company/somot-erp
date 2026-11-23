import base64,hashlib,unicodedata
from markupsafe import Markup, escape
from .allocation import split_payroll
from odoo import api,fields,models
from odoo.exceptions import UserError
from .parser import parse,FIELDS
IMPORT_TOKEN=object()
ALIASES={'Ayala Cloverleaf':'Ayala Mall','Catholic Trade':'Catholic Trade','Office':'So Mot — Head Office','Pantry':'So Mot — Central Warehouse','Pioneer':'Pioneer Center','Unimart':'Unimart','UST P. Noval':'UST'}
def norm(s):return ' '.join(unicodedata.normalize('NFKC',s or '').casefold().split())
def company_norm(s):return norm((s or '').replace('—','-').replace('–','-'))
class Batch(models.Model):
    _name='somot.payroll.preview'
    _description='Payroll preview (no accounting)'
    _order='id desc'
    name=fields.Char(default='New Payroll Preview',readonly=True)
    company_id=fields.Many2one('res.company',required=True,default=lambda s:s.env.company,readonly=True)
    currency_id=fields.Many2one('res.currency',related='company_id.currency_id')
    file=fields.Binary(attachment=True,copy=False,groups='somot_payroll_import.group_payroll_preview')
    filename=fields.Char()
    date_from=fields.Date(readonly=True)
    date_to=fields.Date(readonly=True)
    digest=fields.Char(readonly=True,copy=False)
    state=fields.Selection([('draft','Upload'),('preview','Preview Only')],default='draft',readonly=True)
    line_ids=fields.One2many('somot.payroll.preview.line','batch_id',readonly=True)
    summary_ids=fields.One2many('somot.payroll.preview.summary','batch_id',readonly=True)
    excluded_count=fields.Integer(readonly=True)
    source_format=fields.Char(readonly=True)
    notice=fields.Text(readonly=True)
    filter_company_id=fields.Many2one('res.company',string='Unit')
    @api.model
    def _selection_filter_units(self):
        units=self.env['somot.payroll.preview.summary'].search([]).company_id.sorted('name')
        return [('all','All units')]+[('company_%s' % c.id,c.name) for c in units]

    filter_unit_choice=fields.Selection(selection='_selection_filter_units',string='Unit',
        compute='_compute_filter_unit_choice',inverse='_inverse_filter_unit_choice')

    @api.depends('filter_company_id')
    def _compute_filter_unit_choice(self):
        for batch in self:batch.filter_unit_choice='company_%s' % batch.filter_company_id.id if batch.filter_company_id else 'all'

    def _inverse_filter_unit_choice(self):
        for batch in self:
            if not batch.filter_unit_choice or batch.filter_unit_choice=='all':batch.filter_company_id=False
            else:
                try:cid=int((batch.filter_unit_choice or '').removeprefix('company_'))
                except ValueError:raise UserError('Choose a valid payroll unit.')
                if cid not in batch.available_company_ids.ids:raise UserError('This unit is not included in this payroll batch.')
                batch.filter_company_id=cid

    @api.onchange('filter_unit_choice')
    def _onchange_filter_unit_choice(self):
        self._inverse_filter_unit_choice()

    filter_query=fields.Char(string='Find employee')
    filter_review=fields.Selection([('all','All'),('review','Needs review')],default='all',string='Review')
    available_company_ids=fields.Many2many('res.company',compute='_filter_rows')
    visible_line_ids=fields.Many2many('somot.payroll.preview.line',compute='_filter_rows')
    visible_summary_ids=fields.Many2many('somot.payroll.preview.summary',compute='_filter_rows')
    thirteenth_total=fields.Monetary(compute='_totals',string='13th Month Accrual')
    @api.depends('filter_company_id','filter_query','filter_review','line_ids','line_ids.issue','summary_ids')
    def _filter_rows(self):
        for b in self:
            b.available_company_ids=b.summary_ids.company_id
            q=norm(b.filter_query)
            lines=b.line_ids.filtered(lambda l:(not b.filter_company_id or l.company_id==b.filter_company_id) and (not q or q in norm(l.employee_name+' '+(l.employee_code or ''))) and (b.filter_review!='review' or bool(l.issue)))
            b.visible_line_ids=lines
            units=lines.company_id if q else b.summary_ids.company_id
            b.visible_summary_ids=b.summary_ids.filtered(lambda l:(not b.filter_company_id or l.company_id==b.filter_company_id) and l.company_id in units and (b.filter_review!='review' or l.issue_count>0))
    accounting_split_html=fields.Html(string='Labor Breakdown',compute='_compute_accounting_split',sanitize=True)

    @api.depends('visible_line_ids','filter_company_id','filter_query','filter_review','line_ids')
    def _compute_accounting_split(self):
        for batch in self:
            data=[]
            for line in batch.visible_line_ids:
                values={key:line[key] for key in ['source_gross','overtime','allowance','adjustment','gross','deductions','net','difference',
                    'sss','philhealth','pagibig','withholding','authority_deduct','unearned_allowance','cash_advance',
                    'sss_er','philhealth_er','pagibig_er','thirteenth_accrued','thirteenth_paid','raw_details','issue']}
                values.update(company_id=line.company_id.id,source_format=batch.source_format)
                data.append(values)
            groups=split_payroll(data)
            chunks=['<div class="spp-accounting-split"><p>Suggested allocation only. Draft journal entries are opened separately; this table does not post or pay payroll. Follows the current unit/employee filters.</p>']
            money=lambda v:'{:,.2f}'.format(v)
            for cid,g in groups.items():
                company=self.env['res.company'].browse(cid)
                chunks.append('<h3>%s</h3>' % escape(company.name))
                chunks.append('<p>Earnings %s − Deductions %s = Net Pay %s · Source difference %s</p>' % tuple(money(g[k]) for k in ['earnings','deductions','net','difference']))
                chunks.append('<table class="table table-sm"><thead><tr><th>Component</th><th>Suggested account</th><th>Debit</th><th>Credit</th><th>Review / basis</th></tr></thead><tbody>')
                for (label,code,note,review),value in g['rows'].items():
                    chunks.append('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s%s</td></tr>' % (
                        escape(label),escape(code or 'Needs mapping'),money(value) if value>0 else '',money(-value) if value<0 else '',
                        'Review: ' if review else '',escape(note)))
                chunks.append('</tbody><tfoot><tr><th>Total</th><td></td><th>%s</th><th>%s</th><td>Balance difference: %s</td></tr></tfoot></table>' % tuple(money(g[k]) for k in ['debit','credit','balance']))
                if g['paid']:chunks.append('<p><strong>13th Month Paid (source memo, not added again): %s</strong></p>' % money(g['paid']))
                chunks.append('<ul>'+''.join('<li>%s</li>' % escape(w) for w in sorted(g['warnings']))+'</ul>')
            if not groups:chunks.append('<p>No payroll rows match these filters.</p>')
            chunks.append('</div>')
            batch.accounting_split_html=Markup(''.join(chunks))

    def action_new_import(self):
        return {'type':'ir.actions.act_window','name':'Import Payroll File','res_model':self._name,'view_mode':'form','views':[(self.env.ref('somot_payroll_import.batch_form').id,'form')],'target':'current','context':dict(self.env.context)}
    employee_count=fields.Integer(compute='_totals')
    gross=fields.Monetary(compute='_totals')
    net=fields.Monetary(compute='_totals')
    difference=fields.Monetary(compute='_totals')
    issue_count=fields.Integer(compute='_totals')
    @api.depends('line_ids.net','line_ids.gross','line_ids.difference','line_ids.issue','line_ids.thirteenth_accrued')
    def _totals(self):
        for b in self:
            b.thirteenth_total=sum(b.line_ids.mapped('thirteenth_accrued'));b.employee_count=len(b.line_ids);b.gross=sum(b.line_ids.mapped('gross'));b.net=sum(b.line_ids.mapped('net'));b.difference=sum(b.line_ids.mapped('difference'));b.issue_count=len(b.line_ids.filtered('issue'))
    def write(self,vals):
        if self.env.context.get('_payroll_import') is not IMPORT_TOKEN and any(b.state=='preview' for b in self) and set(vals)-{'filter_company_id','filter_query','filter_review','accounting_reviewed','filter_unit_choice'}:raise UserError('Read-only preview. Delete an incorrect preview before importing a corrected file.')
        return super().write(vals)
    def action_directory(self):
        return {'type':'ir.actions.act_window','name':'Payroll Employee Directory','res_model':'somot.payroll.employee.map','view_mode':'list,form','target':'current'}
    def action_preview(self):
        self.ensure_one()
        if self.state!='draft':raise UserError('Already previewed.')
        if not self.file or not (self.filename or '').lower().endswith('.xlsx'):raise UserError('Upload the HR payroll XLSX.')
        raw=base64.b64decode(self.file)
        if len(raw)>10*1024*1024:raise UserError('Maximum file size is 10 MB.')
        roster={x.employee_code:{'name':x.name,'branch':x.source_branch,'excluded':x.excluded} for x in self.env['somot.payroll.employee.map'].search([])}
        try:start,end,rows,excluded,unknown,accrual,paid=parse(raw,roster)
        except Exception as e:raise UserError('Cannot read payroll: %s'%e) from e
        digest=hashlib.sha256(raw).hexdigest()
        self.env.cr.execute('SELECT pg_advisory_xact_lock(%s)',[731941])
        if self.sudo().search_count([('id','!=',self.id),('state','=','preview'),('digest','=',digest)]):raise UserError('File already imported. Ask payroll administration to review existing previews.')
        counts={}
        for x in rows:counts[norm(x['employee_name'])]=counts.get(norm(x['employee_name']),0)+1
        for x in rows:
            company=self.env.companies.filtered(lambda c:company_norm(c.name)==company_norm(ALIASES.get(x['source_branch'])))
            if len(company)!=1:raise UserError('Select all included units in the company switcher. Missing or unknown branch: %s'%x['source_branch'])
            if company.currency_id!=self.currency_id or self.currency_id.name!='PHP':raise UserError('Payroll requires PHP companies.')
            candidates=self.env['hr.employee'].with_context(active_test=False).search([('company_id','=',company.id)])
            matches=candidates.filtered(lambda e:norm(e.name)==norm(x['employee_name']))
            issues=[]
            if len(matches)>1:issues.append('Duplicate HR employee name')
            if counts[norm(x['employee_name'])]>1:issues.append('Repeated name; review allocation')
            if abs(x['difference'])>0.011:issues.append('Net Pay does not reconcile')
            if self.env['somot.payroll.preview.line'].sudo().search_count([('batch_id.state','=','preview'),('batch_id.date_from','<=',end),('batch_id.date_to','>=',start),('company_id','=',company.id),('employee_key','=',norm(x['employee_name']))]):raise UserError('Overlapping payroll period exists for an employee. Review existing previews.')
            x.update(company_id=company.id,employee_key=norm(x['employee_name']),employee_id=matches.id if len(matches)==1 else False,issue='; '.join(issues))
        notes=['Preview only: no journal entry, payment, P&L update or employee creation.','13th month accrual for this cutoff = WD Regular Amount / 12, per the HR basis confirmed by the user. It is not added to Net Pay or treated as already paid.','Employer contributions and EC require monthly SSS basis and second-cutoff data. Half-month pay is not used to estimate EC.','Detailed Gross Pay already reflects attendance deductions; they are not subtracted again. Net Pay also includes allowances and Adjusted Earnings, less employee contributions and other deductions.']
        if not accrual:notes.append('13th month accrual not supplied. Zero does not confirm no obligation.')
        if paid:notes.append('Confirm whether 13th Month Paid is included in Net Pay before posting.')
        if unknown:notes.append('Unmapped columns, excluded from calculations: '+', '.join(unknown))
        summaries=[]
        for cid in sorted(set(x['company_id'] for x in rows)):
            a=[x for x in rows if x['company_id']==cid]
            summaries.append((0,0,dict(company_id=cid,employee_count=len(a),gross=sum(x['gross'] for x in a),net=sum(x['net'] for x in a),difference=sum(x['difference'] for x in a),issue_count=sum(bool(x['issue']) for x in a))))
        self.with_context(_payroll_import=IMPORT_TOKEN).write(dict(source_format='HR Detailed',name='Payroll %s — %s'%(start,end),date_from=start,date_to=end,digest=digest,state='preview',excluded_count=excluded,notice='\n'.join(notes),line_ids=[(0,0,x) for x in rows],summary_ids=summaries))
        return {'type':'ir.actions.act_window','res_model':self._name,'res_id':self.id,'view_mode':'form','target':'current'}
class DetailGuard(models.AbstractModel):
    _name="somot.payroll.detail.guard"
    _description="Immutable payroll detail"
    @api.model_create_multi
    def create(self,vals_list):
        if self.env.context.get('_payroll_import') is not IMPORT_TOKEN:raise UserError('Payroll details are created by file import only.')
        return super().create(vals_list)
    def write(self,vals):
        raise UserError('Payroll source rows are read-only.')
    def unlink(self):
        if self.env.context.get('_payroll_import') is not IMPORT_TOKEN:raise UserError('Delete the payroll preview, not individual source rows.')
        return super().unlink()

class Line(models.Model):
    _inherit="somot.payroll.detail.guard"
    _name='somot.payroll.preview.line'
    _description='Confidential payroll source row'
    _order='source_row,id'
    batch_id=fields.Many2one('somot.payroll.preview',required=True,ondelete='cascade')
    company_id=fields.Many2one('res.company',required=True)
    currency_id=fields.Many2one('res.currency',related='batch_id.currency_id')
    employee_code=fields.Char(index=True)
    raw_details=fields.Text()
    wd_regular_amount=fields.Float(digits=(16,4),string='WD Regular Amount — 13th Month Basis')
    source_gross=fields.Float(digits=(16,4),string='HR Gross Pay (after attendance)')
    sss_er=fields.Float(digits=(16,4))
    philhealth_er=fields.Float(digits=(16,4))
    pagibig_er=fields.Float(digits=(16,4))
    authority_deduct=fields.Float(digits=(16,4))
    unearned_allowance=fields.Float(digits=(16,4))
    cash_advance=fields.Float(digits=(16,4))
    source_row=fields.Integer()
    employee_name=fields.Char()
    employee_key=fields.Char(index=True)
    employee_id=fields.Many2one('hr.employee',ondelete='set null')
    position=fields.Char()
    source_branch=fields.Char()
    issue=fields.Char()
    gross=fields.Float(digits=(16,4))
    deductions=fields.Float(digits=(16,4))
    difference=fields.Float(digits=(16,4))
    for _label,_key in FIELDS.items():
        locals()[_key]=fields.Float(string=_label,digits=(16,4))
    del _label,_key
class Summary(models.Model):
    _inherit="somot.payroll.detail.guard"
    _name='somot.payroll.preview.summary'
    _description='Payroll branch totals'
    thirteenth_accrued=fields.Float(compute='_accrual',digits=(16,4),string='13th Month Accrual')
    @api.depends('batch_id.line_ids.thirteenth_accrued','company_id')
    def _accrual(self):
        for s in self:s.thirteenth_accrued=sum(s.batch_id.line_ids.filtered(lambda l:l.company_id==s.company_id).mapped('thirteenth_accrued'))
    batch_id=fields.Many2one('somot.payroll.preview',required=True,ondelete='cascade')
    company_id=fields.Many2one('res.company',required=True)
    currency_id=fields.Many2one('res.currency',related='batch_id.currency_id')
    employee_count=fields.Integer()
    issue_count=fields.Integer()
    gross=fields.Monetary()
    net=fields.Monetary()
    difference=fields.Monetary()

class EmployeeMap(models.Model):
    _name='somot.payroll.employee.map'
    _description='Payroll employee code and unit mapping'
    _order='source_branch,name'
    employee_code=fields.Char(required=True,index=True)
    name=fields.Char(required=True)
    source_branch=fields.Selection([(k,k) for k in ALIASES]+[('School-Cambridgeshire','School-Cambridgeshire')],required=True)
    excluded=fields.Boolean()
    company_id=fields.Many2one('res.company',compute='_company',store=True)
    _code_unique=models.Constraint('UNIQUE(employee_code)','Employee code must be unique.')
    @api.depends('source_branch','excluded')
    def _company(self):
        for r in self:
            matches=self.env['res.company'].search([]).filtered(lambda c:company_norm(c.name)==company_norm(ALIASES.get(r.source_branch)))
            r.company_id=matches if not r.excluded and len(matches)==1 else False
    @api.constrains('source_branch','excluded','company_id')
    def _valid_mapping(self):
        for r in self:
            if r.excluded != (r.source_branch=='School-Cambridgeshire'):raise UserError('Only School-Cambridgeshire mappings may be excluded.')
            if not r.excluded and not r.company_id:raise UserError('A valid unit is required.')

import base64
import hashlib
import json
from odoo import api, fields, models, Command
from odoo.exceptions import UserError
from ..firebase_sales import normalize, digest, fetch_sales


class FirebaseSource(models.Model):
    _name='somot.revenue.firebase.source'
    _description='Firebase sales source review'
    _order='date desc, branch_id, channel'
    name=fields.Char(required=True,readonly=True)
    company_id=fields.Many2one('res.company',required=True,readonly=True)
    branch_id=fields.Many2one('res.company',required=True,readonly=True)
    analytic_id=fields.Many2one('account.analytic.account',required=True,readonly=True)
    currency_id=fields.Many2one(related='company_id.currency_id')
    date=fields.Date(required=True,readonly=True)
    channel=fields.Char(readonly=True)
    source_branch=fields.Char(readonly=True,index=True)
    document_id=fields.Char(required=True,readonly=True,index=True)
    source_hash=fields.Char(readonly=True)
    source_json=fields.Text(readonly=True)
    incoming_json=fields.Text(readonly=True)
    mapping_json=fields.Text(readonly=True)
    issue_text=fields.Text(readonly=True)
    state=fields.Selection([('preview','Preview'),('imported','Imported Draft'),('changed','Source Changed'),('missing','Missing at Source')],default='preview',readonly=True)
    reviewed=fields.Boolean(readonly=True)
    review_note=fields.Text()
    day_id=fields.Many2one('somot.revenue.day',readonly=True,ondelete='restrict')
    gross=fields.Monetary(readonly=True)
    payout=fields.Monetary(readonly=True,string='Net Settlement')
    commission=fields.Monetary(readonly=True)
    marketing=fields.Monetary(readonly=True)
    sales_expense=fields.Monetary(readonly=True)
    tax_pending=fields.Monetary(readonly=True)
    _unique_source=models.Constraint('unique(company_id,document_id)','Firebase source already exists.')

    @api.model
    def _stage(self,row,mapping):
        if row.get('branchId')!=mapping.source_name:raise UserError('Source branch does not match the selected mapping.')
        key=digest(row)
        record=self.search([('company_id','=',mapping.company_id.id),('document_id','=',row['_document_id'])],limit=1)
        mapped=record._normalized_sales(row) if record else normalize(row)
        payload=json.dumps(row,sort_keys=True,ensure_ascii=False)
        values={'name':'%s / %s / %s' % (mapping.branch_id.name,row['date'],row['channelId']),
            'company_id':mapping.company_id.id,'branch_id':mapping.branch_id.id,'analytic_id':mapping.analytic_id.id,
            'date':row['date'],'channel':row['channelId'],'source_branch':row['branchId'],'document_id':row['_document_id'],'source_hash':key,
            'source_json':payload,'incoming_json':False,'mapping_json':json.dumps(mapped),
            'issue_text':'\n'.join(mapped['issues']),'reviewed':False,
            **{k:mapped[k] for k in ('gross','payout','commission','marketing','sales_expense','tax_pending')}}
        if record:
            if record.source_hash==key:
                if record.state in ('changed','missing'):record.write({'state':'imported' if record.day_id else 'preview','incoming_json':False})
                return record
            if record.day_id:
                record.write({'state':'changed','incoming_json':payload,'reviewed':False})
                return record
            record.write(values|{'state':'preview'})
            return record
        return self.create(values)

    def action_review(self):
        for rec in self:
            if rec.state!='imported' or not rec.review_note:raise UserError('Import the draft and enter a review note first.')
            if rec.issue_text:raise UserError('Unresolved source checks prevent accounting review. Correct the source and preview again; do not force a balance.')
            rec.reviewed=True
        return True

    def action_import(self):
        for rec in self:
            self.env.cr.execute('SELECT id FROM somot_revenue_firebase_source WHERE id=%s FOR UPDATE',[rec.id])
            rec.invalidate_recordset()
            if rec.state=='missing':raise UserError('This record is missing at source; review it without deleting accounting history.')
            if rec.state=='imported':continue
            raw=json.loads(rec.incoming_json or rec.source_json)
            if str(raw.get('date'))!=str(rec.date) or raw.get('channelId')!=rec.channel:
                raise UserError('Source date/channel changed. Review and correct the existing day instead of moving its history.')
            normalized=rec._normalized_sales(raw)
            day=rec.day_id or self.env['somot.revenue.day'].search([('company_id','=',rec.company_id.id),('branch_id','=',rec.branch_id.id),('date','=',rec.date),('is_sample','=',False)],limit=1)
            if day:
                self.env.cr.execute('SELECT id FROM somot_revenue_day WHERE id=%s FOR UPDATE',[day.id])
                if day.account_move_id or day.state!='draft':raise UserError('Reviewed/accounted day cannot be overwritten. Review the changed source and prepare a correction.')
                firebase=self.search([('day_id','=',day.id)])
                if not firebase:raise UserError('A file-imported day already exists. Review it before importing Firebase to avoid duplicate sales.')
                if self.env['somot.revenue.match.line'].search_count(['|',('expectation_id','in',day.expectation_ids.ids),('receipt_id','in',day.receipt_ids.ids)]):
                    raise UserError('This day has bank allocations. Unlink/review them before updating its sales source.')
            else:
                payload=json.dumps({'firebase':rec.document_id,'date':str(rec.date),'branch':rec.branch_id.id}).encode()
                batch=self.env['somot.revenue.import'].create({'name':'Firebase / '+rec.name,'kind':'summary','company_id':rec.company_id.id,
                    'filename':'firebase_'+str(rec.date)+'.json','file_data':base64.b64encode(payload),
                    'file_hash':hashlib.sha256(payload).hexdigest(),'is_sample':False})
                day=self.env['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':rec.branch_id.id,'analytic_id':rec.analytic_id.id,'date':rec.date,
                    'source_json':json.dumps({'source':'firebase','date':str(rec.date)})})
            codes=[e['channel'] for e in normalized['settlements']]
            if rec.channel=='dinein':codes=['cash','bank_transfer','card']
            existing=day.expectation_ids.filtered(lambda e:e.channel in codes)
            other=self.search([('day_id','=',day.id),('id','!=',rec.id),('state','in',['imported','changed','missing'])])
            other_codes={e['channel'] for source in other for e in json.loads(source.mapping_json)['settlements']}
            if other_codes.intersection(codes):raise UserError('This source overlaps a channel already imported for this day. Resolve mapping before import.')
            existing.unlink()
            for entry in normalized['settlements']:
                if entry['net']<0:continue
                self.env['somot.revenue.expectation'].create({'day_id':day.id,'channel':entry['channel'],
                    'gross_amount':entry['gross'],'deduction_amount':entry['deduction'],'expected_amount':entry['net']})
            if rec.channel=='dinein':
                day.write({'dine_gross':normalized['gross'],'dine_deduction':normalized['gross']-normalized['payout'],'dine_net':normalized['payout']})
                self.env['somot.revenue.receipt'].search([('company_id','=',rec.company_id.id),('branch_id','=',rec.branch_id.id),('date','=',rec.date),('is_sample','=',False)]).write({'day_id':day.id})
            rec.write({'day_id':day.id,'state':'imported','source_json':json.dumps(raw,sort_keys=True,ensure_ascii=False),
                'source_hash':digest(raw),'incoming_json':False,'mapping_json':json.dumps(normalized),'issue_text':'\n'.join(normalized['issues']),
                'reviewed':False,**{k:normalized[k] for k in ('gross','payout','commission','marketing','sales_expense','tax_pending')}})
        return {'type':'ir.actions.act_window','res_model':self._name,'view_mode':'list,form','domain':[('id','in',self.ids)]}

    def unlink(self):
        if self.filtered('day_id'):raise UserError('Imported Firebase audit records cannot be deleted.')
        return super().unlink()


class FirebaseDay(models.Model):
    _inherit='somot.revenue.day'
    firebase_source_ids=fields.One2many('somot.revenue.firebase.source','day_id',readonly=True)


class FirebaseSyncWizard(models.TransientModel):
    _name='somot.revenue.firebase.sync'
    _description='Preview Firebase sales sync'
    company_id=fields.Many2one('res.company',required=True,default=lambda self:self._default_sync_company())
    branch_map_id=fields.Many2one('somot.revenue.branch.map',domain="[('company_id','=',company_id)]")
    available_branch_ids=fields.Many2many('res.company',compute='_compute_available_branches')
    branch_id=fields.Many2one('res.company',string='Branch',domain="[('id','in',available_branch_ids)]")
    sync_scope=fields.Selection([('single','One branch'),('all','All configured branches')],required=True,default='single')

    @api.depends('company_id')
    def _compute_available_branches(self):
        for wizard in self:
            wizard.available_branch_ids=self.env['somot.revenue.branch.map'].search([('company_id','=',wizard.company_id.id)]).branch_id
    date_from=fields.Date(required=True,default=fields.Date.context_today)
    date_to=fields.Date(required=True,default=fields.Date.context_today)
    @api.model
    def _default_sync_company(self):
        current=self.env.company.root_id
        permitted=self.env.user.company_ids
        mappings=self.env['somot.revenue.branch.map'].with_context(allowed_company_ids=permitted.ids).search([])
        owners=mappings.company_id
        return current if current in owners or len(owners)!=1 else owners

    def _sync_wizard_context(self):
        self.ensure_one()
        company=self.company_id
        permitted=self.env.user.company_ids
        if company!=company.root_id or (not self.env.su and company not in permitted.root_id):
            raise UserError('Choose a legal root company that your account is allowed to access.')
        # Explicit selection may activate a directly permitted root, never promote branch-only access.
        allowed=list(self.env.companies.ids)
        if company in permitted or self.env.su:
            if company.id not in allowed:allowed.append(company.id)
        return self.with_context(allowed_company_ids=allowed)

    def _sync_mappings(self):
        self.ensure_one()
        self=self._sync_wizard_context()
        domain=[('company_id','=',self.company_id.id)]
        if self.sync_scope=='single':
            branch=self.branch_id or self.branch_map_id.branch_id
            if not branch:raise UserError('Select a configured branch under this legal company.')
            domain.append(('branch_id','=',branch.id))
        mappings=self.env['somot.revenue.branch.map'].search(domain,order='branch_id, id')
        if not mappings or any(m.branch_id.root_id!=self.company_id for m in mappings):
            raise UserError('No accessible configured branches were found under this legal company.')
        return mappings

    def _preview_scope_key(self):
        self.ensure_one()
        if self.sync_scope=='single':
            return '%s:%s:%s' % (self.branch_id.id,self.date_from,self.date_to)
        mappings=self._sync_mappings()
        return 'all:%s:%s:%s:%s' % (self.company_id.id,self.date_from,self.date_to,
            ','.join('%s=%s' % (m.id,m.source_name) for m in mappings))

    def action_preview(self):
        self.ensure_one()
        self=self._sync_wizard_context()
        if self.date_from>self.date_to or (self.date_to-self.date_from).days>31:
            raise UserError('Choose a valid range of up to 32 days.')
        mappings=self._sync_mappings()
        rows=[]
        try:
            for mapping in mappings:
                for row in fetch_sales(mapping.source_name,str(self.date_from),str(self.date_to)):
                    rows.append((row,mapping))
        except Exception as exc:
            raise UserError('Firebase preview could not complete for all selected branches. Check authentication, network and Firestore indexes. No drafts were imported.') from exc
        source=self.env['somot.revenue.firebase.source'];records=source.browse()
        for row,mapping in rows:
            try:records|=source._stage(row,mapping)
            except ValueError as exc:raise UserError(str(exc)) from exc
        old=source.search([('company_id','=',self.company_id.id),('branch_id','in',mappings.branch_id.ids),
            ('source_branch','in',mappings.mapped('source_name')),
            ('date','>=',self.date_from),('date','<=',self.date_to),('id','not in',records.ids)])
        old.write({'state':'missing','reviewed':False})
        records|=old
        return {'type':'ir.actions.act_window','name':'Firebase Sales Preview','res_model':source._name,'view_mode':'list,form','domain':[('id','in',records.ids)]}


class FirebaseBranchLabel(models.Model):
    _inherit='somot.revenue.branch.map'
    _rec_name='source_name'

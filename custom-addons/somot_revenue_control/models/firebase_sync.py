import logging
_logger = logging.getLogger(__name__)
import base64
import hashlib
import json
from datetime import timedelta
from odoo import api, fields, models, Command
from odoo.exceptions import UserError
from ..firebase_sales import normalize, digest, fetch_sales

LOOKBACK_DAYS = 14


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
    late_arrival=fields.Boolean(string='Late arrival', readonly=True, copy=False)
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
    _unique_daily_channel = models.Constraint(
        'unique(company_id,branch_id,date,channel)',
        'This branch already has a Firebase sales summary for that date and channel. Preview again and check the source IDs.',
    )

    @api.model
    def _stage(self,row,mapping, *, late_arrival=False):
        if row.get('branchId')!=mapping.source_name:raise UserError('Source branch does not match the selected mapping.')
        key=digest(row)
        record=self.search([('company_id','=',mapping.company_id.id),('document_id','=',row['_document_id'])],limit=1)
        if record and (record.branch_id != mapping.branch_id or str(record.date) != row['date'] or record.channel != row['channelId']):
            raise UserError('A Firebase ID moved to another branch, date or channel. Review the source identity before syncing.')
        if late_arrival and record:
            raise UserError('A prior-day source was added by another sync. Preview again.')
        if record and record.source_hash == key:
            if record.state in ('changed','missing'):
                record.write({'state':'imported' if record.day_id else 'preview','incoming_json':False})
            return record
        mapped=record._normalized_sales(row) if record else normalize(row)
        payload=json.dumps(row,sort_keys=True,ensure_ascii=False)
        values={'name':'%s / %s / %s' % (mapping.branch_id.name,row['date'],row['channelId']),
            'company_id':mapping.company_id.id,'branch_id':mapping.branch_id.id,'analytic_id':mapping.analytic_id.id,
            'date':row['date'],'channel':row['channelId'],'source_branch':row['branchId'],'document_id':row['_document_id'],'source_hash':key,
            'source_json':payload,'incoming_json':False,'mapping_json':json.dumps(mapped),
            'issue_text':'\n'.join(mapped['issues']),'reviewed':False,
            **{k:mapped[k] for k in ('gross','payout','commission','marketing','sales_expense','tax_pending')}}
        if record:
            if record.day_id:
                record.write({'state':'changed','incoming_json':payload,'reviewed':False})
                return record
            record.write(values|{'state':'preview'})
            return record
        return self.create(dict(values, late_arrival=late_arrival))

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
    lookback_note=fields.Text(readonly=True)

    def _scan_start(self):
        return self.date_from - timedelta(days=LOOKBACK_DAYS)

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

    def _preview_scope_key(self, sources=None):
        self.ensure_one()
        mappings=self._sync_mappings()
        scope = [self.company_id.id, self.sync_scope, str(self.date_from), str(self.date_to),
                 [(m.id, m.branch_id.id, m.analytic_id.id, m.source_name) for m in mappings]]
        if sources is not None:
            scope.append(sorted((s.id, s.source_hash, s.incoming_json or '', s.late_arrival) for s in sources))
        return hashlib.sha256(json.dumps(scope, separators=(',', ':')).encode()).hexdigest()

    def _prior_day_blocked(self, day):
        if not day:
            return False
        return bool(day.state != 'draft' or day.account_move_id or not day.firebase_source_ids
                    or day.expectation_ids.allocation_ids or day.receipt_ids.allocation_ids
                    or any(e.reviewed or e.amount_confirmed for e in day.expectation_ids))

    def _prior_sources(self, rows, mappings):
        """Backfill absent daily summaries only. Never reclassify older sources implicitly."""
        Source = self.env['somot.revenue.firebase.source']
        prior = Source.browse()
        notices = set()
        if rows:
            domain = [('company_id', '=', self.company_id.id), ('branch_id', 'in', mappings.branch_id.ids),
                      ('date', '>=', self._scan_start()), ('date', '<', self.date_from)]
            existing = Source.search(domain)
            by_slot = {(s.branch_id.id, str(s.date), s.channel): s for s in existing}
            by_id = {s.document_id: s for s in existing}
            days = self.env['somot.revenue.day'].search(domain + [('is_sample', '=', False)])
            blocked = {(d.branch_id.id, str(d.date)) for d in days if self._prior_day_blocked(d)}
            for slot, candidates in rows.items():
                row, mapping = candidates[0]
                label = '%s · %s · %s' % (slot[1], mapping.source_name, slot[2])
                match = by_slot.get(slot)
                if len(candidates) != 1 or by_id.get(row['_document_id']) != match:
                    notices.add(label + ' (conflicting IDs)')
                    continue
                if match:
                    if match.source_hash != digest(row) or match.state in ('missing', 'changed'):
                        notices.add(label + ' (source changed)')
                        continue
                    if not match.late_arrival or match.state != 'preview' or match.day_id:
                        continue
                if slot[:2] in blocked:
                    notices.add(label + ' (existing day needs review)')
                    continue
                try:
                    prior |= match or Source._stage(row, mapping, late_arrival=True)
                except ValueError:
                    notices.add(label + ' (invalid source)')
        note = 'Checked %s through %s for late sales. %d earlier source(s) included.' % (
            self._scan_start(), self.date_from - timedelta(days=1), len(prior))
        if notices:
            note += ' Select these dates separately to review skipped records. ' + ' / '.join(sorted(notices))
        self.lookback_note = note
        return prior

    def action_preview(self):
        self.ensure_one()
        self=self._sync_wizard_context()
        if self.date_from>self.date_to or (self.date_to-self.date_from).days>31:
            raise UserError('Choose a valid range of up to 32 days.')
        mappings=self._sync_mappings()
        start = self._scan_start()
        rows=[]
        try:
            for mapping in mappings:
                for row in fetch_sales(mapping.source_name,str(start),str(self.date_to)):
                    rows.append((row,mapping))
        except Exception as exc:
            raise UserError('Firebase preview could not complete for all selected branches. Check authentication, network and Firestore indexes. No drafts were imported.') from exc
        source=self.env['somot.revenue.firebase.source'];records=source.browse()
        previous, current, seen = {}, {}, {}
        for row,mapping in rows:
            doc = row.get('_document_id')
            slot = (mapping.branch_id.id, row.get('date'), row.get('channelId'))
            if (not doc or row.get('branchId') != mapping.source_name or not slot[2]
                    or not isinstance(slot[1], str) or not str(start) <= slot[1] <= str(self.date_to)):
                raise UserError('Firebase returned a row outside the requested branch/date scope or without an ID.')
            if doc in seen:
                if seen[doc] != row:
                    raise UserError('Firebase returned two different rows for one ID. Preview again.')
                continue
            seen[doc] = row
            if slot[1] < str(self.date_from):
                previous.setdefault(slot, []).append((row, mapping))
            elif slot in current:
                raise UserError('Two Firebase documents cover the same branch, day and channel. Review the source before importing.')
            else:
                current[slot] = (row, mapping)
        for row, mapping in current.values():
            try:records|=source._stage(row,mapping)
            except ValueError as exc:raise UserError(str(exc)) from exc
        old=source.search([('company_id','=',self.company_id.id),('branch_id','in',mappings.branch_id.ids),
            ('source_branch','in',mappings.mapped('source_name')),
            ('date','>=',self.date_from),('date','<=',self.date_to),('id','not in',records.ids)])
        old.write({'state':'missing','reviewed':False})
        records|=old
        records |= self._prior_sources(previous, mappings)
        return {'type':'ir.actions.act_window','name':'Firebase Sales Preview','res_model':source._name,'view_mode':'list,form','domain':[('id','in',records.ids)]}

    @api.model
    def _cron_daily_firebase_sync(self):
        """Daily 08:00 Asia/Manila preview sync of yesterday's (T-1) Firebase sales for all configured branches."""
        tz_self = self.with_context(tz='Asia/Manila')
        yesterday = fields.Date.context_today(tz_self) - timedelta(days=1)
        mappings = self.env['somot.revenue.branch.map'].sudo().search([])
        roots = mappings.mapped('company_id').filtered(lambda c: c.active and c == c.root_id)
        for root in roots:
            root_maps = mappings.filtered(lambda m: m.company_id == root)
            allowed = (root | root_maps.mapped('branch_id')).ids
            wiz = self.sudo().with_company(root).with_context(allowed_company_ids=allowed, tz='Asia/Manila').create({
                'company_id': root.id,
                'sync_scope': 'all',
                'date_from': yesterday,
                'date_to': yesterday,
            })
            try:
                wiz.action_preview()
            except Exception as exc:
                _logger.warning('Daily Firebase sync failed for %s (%s): %s', root.name, yesterday, exc)
                continue
            found_branches = set(self.env['somot.revenue.firebase.source'].sudo().search([
                ('company_id', '=', root.id),
                ('date', '=', yesterday),
                ('state', '!=', 'missing'),
            ]).mapped('branch_id').ids)
            missing = root_maps.filtered(lambda m: m.branch_id.id not in found_branches)
            if missing:
                _logger.warning(
                    'Daily Firebase sync (%s) missing T-1 sales for branches: %s',
                    yesterday, ', '.join(missing.mapped('source_name')),
                )
            else:
                _logger.info(
                    'Daily Firebase sync (%s) staged preview cleanly for all %d branches under %s.',
                    yesterday, len(root_maps), root.name,
                )


class FirebaseBranchLabel(models.Model):
    _inherit='somot.revenue.branch.map'
    _rec_name='source_name'

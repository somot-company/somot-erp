import base64
import hashlib
import json
from datetime import datetime
import pytz
from odoo import fields, models
from odoo.exceptions import UserError
from ..parsers import parse_summary, parse_details, cents

class RevenueImportWizard(models.TransientModel):
    _name='somot.revenue.import.wizard'
    _description='Import SO MOT revenue files'
    kind=fields.Selection([('summary','Cash / Card / Delivery Summary'),('kiot','KiotViet Bank Transfer'),('ayala','Ayala GCash / Bank')],required=True,default='summary')
    company_id=fields.Many2one('res.company',required=True,default=lambda s:s.env.company.root_id)
    file_data=fields.Binary(required=True)
    filename=fields.Char(required=True)
    is_sample=fields.Boolean(default=False,string='Sample / test only - no accounting or bank matching')
    bank_transfer_only=fields.Boolean(default=True,string='KiotViet export is pre-filtered to Bank Transfer only')
    preview_ready=fields.Boolean(default=False,readonly=True)
    preview_summary=fields.Text(string='Import Preview',readonly=True)

    def _validate_and_parse(self):
        self.ensure_one()
        if self.company_id.currency_id.name!='PHP':raise UserError('These approved file layouts use PHP only.')
        if self.company_id!=self.company_id.root_id:raise UserError('Import under the legal root company.')
        if self.kind=='kiot' and not self.bank_transfer_only:raise UserError('Export Bank Transfer only. Mixed payment receipts cannot be inferred from Paid.')
        if not self.file_data or not self.filename:raise UserError('Please upload a file first.')
        raw=base64.b64decode(self.file_data)
        digest=hashlib.sha256(raw).hexdigest()
        try:
            parsed=parse_summary(raw,self.filename) if self.kind=='summary' else parse_details(raw,self.filename,self.kind)
        except (ValueError,KeyError,IndexError,TypeError) as exc:
            raise UserError('Import rejected: %s. No rows were imported.' % exc) from exc
        for row in parsed:
            row['mapping']=self.env['somot.revenue.branch.map'].resolve(row['branch'],self.company_id)
        return raw, digest, parsed

    def action_preview(self):
        self.ensure_one()
        _raw, digest, parsed = self._validate_and_parse()
        Batch = self.env['somot.revenue.import']
        existing = Batch.search([('company_id','=',self.company_id.id),('kind','=',self.kind),('file_hash','=',digest),('is_sample','=',self.is_sample)],limit=1)
        branches = sorted({r['mapping'].branch_id.name for r in parsed})
        dates = sorted({(r['date'] if self.kind=='summary' else r['created'].date()) for r in parsed})
        date_range = '%s to %s' % (dates[0], dates[-1]) if dates else 'N/A'
        if self.kind == 'summary':
            total_val = sum(float(cents(r['net'])) for r in parsed)
            metric = 'Total Net Sales: ₱%s' % ('{:,.2f}'.format(total_val))
        else:
            total_val = sum(float(cents(r['amount'])) for r in parsed)
            metric = 'Total Payments: ₱%s' % ('{:,.2f}'.format(total_val))
        mode = 'SAMPLE / TEST' if self.is_sample else 'LIVE REVENUE DATA'
        lines = [
            'Target: %s' % mode,
            'File: %s (%d rows parsed)' % (self.filename, len(parsed)),
            'Branches (%d): %s' % (len(branches), ', '.join(branches) or '-'),
            'Date Range: %s' % date_range,
            metric,
        ]
        if existing:
            lines.append('Notice: Identical file was already imported in batch "%s" (ID %s).' % (existing.name, existing.id))
        self.write({'preview_ready': True, 'preview_summary': '\n'.join(lines)})
        return {
            'type': 'ir.actions.act_window',
            'name': 'Import Revenue File',
            'res_model': self._name,
            'res_id': self.id,
            'view_mode': 'form',
            'target': 'new',
        }

    def action_import(self):
        self.ensure_one()
        if self.company_id.currency_id.name!='PHP':raise UserError('These approved file layouts use PHP only.')
        if self.company_id!=self.company_id.root_id:raise UserError('Import under the legal root company.')
        if self.kind=='kiot' and not self.bank_transfer_only:raise UserError('Export Bank Transfer only. Mixed payment receipts cannot be inferred from Paid.')
        raw=base64.b64decode(self.file_data)
        digest=hashlib.sha256(raw).hexdigest()
        Batch=self.env['somot.revenue.import']
        existing=Batch.search([('company_id','=',self.company_id.id),('kind','=',self.kind),('file_hash','=',digest),('is_sample','=',self.is_sample)],limit=1)
        if existing:return {'type':'ir.actions.act_window','res_model':Batch._name,'res_id':existing.id,'view_mode':'form'}
        try:
            parsed=parse_summary(raw,self.filename) if self.kind=='summary' else parse_details(raw,self.filename,self.kind)
        except (ValueError,KeyError,IndexError,TypeError) as exc:
            raise UserError('Import rejected: %s. No rows were imported.' % exc) from exc
        # Resolve every alias before creating the batch; unknown branches never default.
        for row in parsed:row['mapping']=self.env['somot.revenue.branch.map'].resolve(row['branch'],self.company_id)
        batch=Batch.create({'name':self.filename,'kind':self.kind,'company_id':self.company_id.id,
            'filename':self.filename,'file_data':self.file_data,'file_hash':digest,'is_sample':self.is_sample})
        imported=skipped=0
        days=self.env['somot.revenue.day']
        for row in parsed:
            mapping=row['mapping']
            source_json=json.dumps(row['raw'],default=str,ensure_ascii=False)
            if self.kind=='summary':
                existing_day=days.search([('company_id','=',self.company_id.id),('branch_id','=',mapping.branch_id.id),
                    ('date','=',row['date']),('is_sample','=',self.is_sample)],limit=1)
                if existing_day:
                    if json.loads(existing_day.source_json)==json.loads(source_json):skipped+=1;continue
                    raise UserError('A different summary already exists for %s / %s. Do not overwrite reviewed data; reset/delete the unaccounted draft or make an accounting correction.' % (mapping.branch_id.name,row['date']))
                day=days.create({'batch_id':batch.id,'branch_id':mapping.branch_id.id,'analytic_id':mapping.analytic_id.id,
                    'date':row['date'],'dine_gross':float(cents(row['gross'])),'dine_deduction':float(cents(row['deduction'])),
                    'dine_net':float(cents(row['net'])),'warning':row['warning'],'source_json':source_json})
                for channel,gross,deduction,net in row['amounts']:
                    self.env['somot.revenue.expectation'].create({'day_id':day.id,'channel':channel,
                        'gross_amount':float(cents(gross)),'deduction_amount':float(cents(deduction)),
                        'expected_amount':float(cents(net))})
                self.env['somot.revenue.receipt'].search([('company_id','=',self.company_id.id),('branch_id','=',mapping.branch_id.id),
                    ('date','=',row['date']),('is_sample','=',self.is_sample)]).write({'day_id':day.id})
            else:
                local=row['created']
                dt=pytz.timezone('Asia/Manila').localize(local).astimezone(pytz.utc).replace(tzinfo=None,microsecond=0)
                old=self.env['somot.revenue.receipt'].search([('company_id','=',self.company_id.id),('branch_id','=',mapping.branch_id.id),
                    ('source_kind','=',self.kind),('source_id','=',row['source_id']),('is_sample','=',self.is_sample)],limit=1)
                if old:
                    if old.amount!=float(cents(row['amount'])) or old.created!=dt or old.invoice_ref!=row['invoice']:
                        raise UserError('POS payment %s changed since import; manual correction is required.' % row['source_id'])
                    skipped+=1;continue
                day=days.search([('company_id','=',self.company_id.id),('branch_id','=',mapping.branch_id.id),
                    ('date','=',local.date()),('is_sample','=',self.is_sample)],limit=1)
                if day and day.account_move_id:raise UserError('An accounting document already exists for this day. Review the accounting document before adding new payment details.')
                self.env['somot.revenue.receipt'].create({'batch_id':batch.id,'branch_id':mapping.branch_id.id,
                    'analytic_id':mapping.analytic_id.id,'source_kind':self.kind,'source_id':row['source_id'],
                    'invoice_ref':row['invoice'],'created':dt,'date':local.date(),'amount':float(cents(row['amount'])),
                    'method':row['method'],'source_json':source_json,'day_id':day.id})
            if self.kind!='summary' and day:day._sync_review_state()
            imported+=1
        batch.import_note='%s imported, %s identical rows skipped. Currency PHP; local dates Asia/Manila. This import creates no accounting entries.' % (imported,skipped)
        return {'type':'ir.actions.act_window','res_model':batch._name,'res_id':batch.id,'view_mode':'form'}

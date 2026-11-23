import hashlib
import math
import re
import tempfile
from pathlib import Path
from datetime import timedelta, datetime
from markupsafe import Markup
import pytz
from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError
from ..lib.reader import read_image, normalize_reference
from ..lib.rapid_client import read_image_rapid

_TOKEN = object()

class Channel(models.Model):
    _inherit = 'discuss.channel'
    somot_proof_branch_id = fields.Many2one('res.company', copy=False, groups='base.group_system')

    def write(self, vals):
        if 'somot_proof_branch_id' in vals and not self.env.su and not self.env.user.has_group('base.group_system'):
            raise AccessError('Only administrators configure proof channels.')
        return super().write(vals)

    def _message_post_after_hook(self, message, msg_vals):
        result = super()._message_post_after_hook(message, msg_vals)
        branch = self.sudo().somot_proof_branch_id
        if not branch or self.env.context.get('somot_proof_notice') or message.message_type != 'comment':
            return result
        # Native message_post already checks channel posting/attachment access.
        # No group messages or non-proof channels are scanned.
        for attachment in message.attachment_ids:
            if attachment.mimetype not in ('image/png','image/jpeg','image/webp'):
                continue
            if self.env['somot.payment.proof'].sudo().search_count([('attachment_id','=',attachment.id)]):
                continue
            content = attachment.raw
            digest = hashlib.sha256(content).hexdigest()
            self.env.cr.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))', ['proof-image:%s:%s' % (branch.root_id.id,digest)])
            duplicate = self.env['somot.payment.proof'].sudo().search_count([
                ('company_id','=',branch.root_id.id),('image_hash','=',digest)])
            proof = self.env['somot.payment.proof'].sudo().with_context(somot_proof_token=_TOKEN).create({
                'branch_id':branch.id, 'channel_id':self.id, 'message_id':message.id,
                'attachment_id':attachment.id, 'image_hash':digest,
                'currency_id':self.env['res.currency'].sudo().search([('name','=','PHP')],limit=1).id,
                'payment_date':fields.Datetime.context_timestamp(self.with_context(tz='Asia/Manila'),message.date).date(),
                'submitted_by':self.env.uid, 'state':'duplicate' if duplicate else 'queued',
                'warning':'This image has already been submitted. Check the existing proof.' if duplicate else ''})
            if duplicate:proof._notice('Duplicate image')
        return result

class ReceivingBank(models.Model):
    _name='somot.payment.proof.bank'
    _description='Receiving bank available to payment-proof encoders'
    name=fields.Char(required=True)
    company_id=fields.Many2one('res.company',required=True)
    account_number=fields.Char(string='Receiving Account Number')
    account_holder=fields.Char(string='Account Holder')
    journal_id=fields.Many2one('account.journal',required=True,groups='account.group_account_user')
    currency_id=fields.Many2one(related='journal_id.currency_id',readonly=True)
    active=fields.Boolean(default=True)

class Proof(models.Model):
    _name = 'somot.payment.proof'
    _description = 'Payment proof awaiting bank verification'
    _inherit = ['mail.thread']
    _order = 'id desc'
    name = fields.Char(compute='_name_compute')
    can_delete_proof = fields.Boolean(compute='_compute_can_delete')
    can_edit_proof = fields.Boolean(compute='_compute_can_delete')
    auto_recorded = fields.Boolean(readonly=True,copy=False)
    card_message_id = fields.Many2one('mail.message',readonly=True,copy=False,ondelete='set null')
    bank_label = fields.Char(string='Bank',tracking=True)
    branch_id = fields.Many2one('res.company', required=True, readonly=True, index=True)
    company_id = fields.Many2one(related='branch_id.root_id', store=True, index=True)
    channel_id = fields.Many2one('discuss.channel', required=True, readonly=True, ondelete='restrict')
    message_id = fields.Many2one('mail.message', required=True, readonly=True, ondelete='restrict')
    attachment_id = fields.Many2one('ir.attachment', required=False, readonly=True, ondelete='restrict')
    image_purged_at = fields.Datetime(readonly=True,copy=False)
    image_purged_bank_line_id = fields.Many2one('account.bank.statement.line',readonly=True,copy=False,ondelete='restrict')
    image_hash = fields.Char(readonly=True, index=True)
    image_preview = fields.Binary(related='attachment_id.datas', readonly=True)
    submitted_by = fields.Many2one('res.users', readonly=True)
    state = fields.Selection([(x,{'confirmed':'Saved','review':'Needs Reference'}.get(x,x.title())) for x in ['queued','review','confirmed','rejected','duplicate','error']],default='queued',readonly=True,tracking=True,index=True)
    reference = fields.Char(tracking=True)
    normalized_ref = fields.Char(readonly=True,index=True)
    amount = fields.Monetary(tracking=True)
    currency_id = fields.Many2one('res.currency', tracking=True)
    payment_date = fields.Date(tracking=True)
    transaction_time = fields.Char(string='Transaction Time (24h)',tracking=True)
    transaction_date = fields.Date(string='Receipt Transaction Date',tracking=True)
    date_text = fields.Char(readonly=True)
    sender_name = fields.Char(tracking=True)
    recipient_name = fields.Char(tracking=True)
    sender_account = fields.Char(tracking=True)
    recipient_account = fields.Char(tracking=True)
    bank_mentions = fields.Char(readonly=True)
    receiving_bank_id = fields.Many2one('somot.payment.proof.bank', string='Receiving Bank / Wallet', tracking=True)
    journal_id = fields.Many2one(related='receiving_bank_id.journal_id', store=True, readonly=True, groups='account.group_account_user')
    receipt_id = fields.Many2one('somot.revenue.receipt', string='Transfer Revenue Detail', tracking=True)
    raw_text = fields.Text(readonly=True)
    ocr_data = fields.Json(readonly=True)
    warning = fields.Text(readonly=True)
    confirmed_by = fields.Many2one('res.users',readonly=True)
    confirmed_at = fields.Datetime(readonly=True)
    _attachment_unique = models.Constraint('unique(attachment_id)','This attachment already has a proof record.')

    @api.depends('branch_id','reference','state')
    def _name_compute(self):
        for rec in self:rec.name = '%s · %s' % (rec.branch_id.name,rec.reference or ('Proof #%s'%rec.id))

    @api.model_create_multi
    def create(self, vals_list):
        if self.env.context.get('somot_proof_token') is not _TOKEN:
            raise AccessError('Submit proof images in your branch payment channel.')
        return super().create(vals_list)

    @api.constrains('transaction_time')
    def _check_transaction_time(self):
        for rec in self:
            if rec.transaction_time and not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?',rec.transaction_time):
                raise UserError('Transaction time must use 24-hour HH:MM or HH:MM:SS format.')

    def _lock_proof(self):
        if self:
            self.env.cr.execute('SELECT id FROM somot_payment_proof WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(sorted(self.ids))])
            self.invalidate_recordset()

    def _guard_edit(self):
        self.check_access('write')
        accountant=self.env.su or self.env.user.has_group('account.group_account_user')
        for rec in self:
            if not accountant and rec.submitted_by!=self.env.user:
                raise AccessError('You can edit only the payment proofs you uploaded.')
            if rec.receipt_id:
                raise UserError('This proof is linked to revenue. Accounting must review that link before editing.')
            rec._guard_reconciled()

    def _guard_reconciled(self):
        self.ensure_one()
        if self.state!='confirmed' or not self.normalized_ref or not self.payment_date:return
        routes=self.env['somot.treasury.route'].sudo().search([('source_company_id','=',self.company_id.id)])
        domain=[('company_id','in',(self.company_id|routes.treasury_company_id).ids),
                ('is_reconciled','=',True),('date','>=',self.payment_date-timedelta(days=7)),
                ('date','<=',self.payment_date+timedelta(days=7))]
        if self.sudo().journal_id:domain.append(('journal_id','=',self.sudo().journal_id.id))
        banks=self.env['account.bank.statement.line'].sudo().search(domain)
        if any(self.normalized_ref in re.sub(r'[^A-Z0-9]','',(b.payment_ref or '').upper()) for b in banks):
            raise UserError('This proof matches a reconciled bank transaction. Accounting must preserve its audit trail.')

    def write(self, vals):
        if self.env.context.get('somot_proof_token') is _TOKEN:return super().write(vals)
        allowed={'reference','amount','currency_id','payment_date','transaction_time','transaction_date','sender_name','recipient_name','sender_account','recipient_account','receiving_bank_id','receipt_id','bank_label'}
        if set(vals)-allowed:raise AccessError('Proof history is managed by the payment-proof workflow.')
        self._lock_proof();self._guard_edit()
        if self.filtered(lambda r:r.state=='queued'):raise UserError('OCR is still reading this image. Try Edit after the result appears.')
        if 'receipt_id' in vals and not self.env.user.has_group('account.group_account_user'):
            raise AccessError('Accounting links the transfer revenue detail.')
        result=super().write(vals)
        for rec in self:
            rec._identify_receiving_account()
            rec._auto_record()
            rec._notice()
        return result

    @api.depends('state','submitted_by','receipt_id','auto_recorded')
    @api.depends_context('uid')
    def _compute_can_delete(self):
        accountant=self.env.su or self.env.user.has_group('account.group_account_user')
        for rec in self:
            allowed=accountant or (rec.submitted_by==self.env.user and (rec.state!='confirmed' or rec.auto_recorded))
            rec.can_delete_proof=not rec.receipt_id and allowed
            rec.can_edit_proof=not rec.receipt_id and rec.state not in ('queued','rejected') and (accountant or rec.submitted_by==self.env.user)

    def unlink(self):
        raise UserError('Use Delete Proof to remove an unlinked proof and its image safely.')

    def action_delete_proof(self):
        self.check_access('write')
        if not self:return {'type':'ir.actions.act_window_close'}
        self.env.cr.execute('SELECT id FROM somot_payment_proof WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(sorted(self.ids))])
        self.invalidate_recordset()
        accountant=self.env.su or self.env.user.has_group('account.group_account_user')
        for rec in self:
            if not accountant and (rec.submitted_by!=self.env.user or (rec.state=='confirmed' and not rec.auto_recorded)):
                raise AccessError('You may delete only your own unconfirmed proofs. Accounting manages confirmed proofs.')
            if rec.receipt_id:
                raise UserError('This proof is linked to revenue. Accounting must review/remove that link before deleting it.')
            rec._guard_reconciled()
        attachments=self.sudo().attachment_id
        originals=self.sudo().message_id
        notices=self.env['mail.message'].sudo().browse()
        for rec in self.sudo():
            notices |= self.env['mail.message'].sudo().search([
                ('model','=','discuss.channel'),('res_id','=',rec.channel_id.id),
                ('body','ilike','/odoo/somot.payment.proof/%s"'%rec.id)])
        # An upload can contain multiple proof images. Do not delete a shared
        # original message while another proof still uses it.
        for message in originals:
            survivors=self.sudo().search([('message_id','=',message.id),('id','not in',self.ids)])
            if survivors and message.model=='somot.payment.proof' and message.res_id in self.ids:
                message.write({'res_id':survivors[:1].id})
            elif not survivors and message.model=='somot.payment.proof' and message.res_id in self.ids:
                # mail.thread removes chatter before the proof itself. Detach
                # this protected origin within the same transaction first.
                message.write({'model':False,'res_id':0})
        super(Proof,self.sudo()).unlink()
        disposable=originals.exists().filtered(lambda m:not self.env['somot.payment.proof'].sudo().search_count([('message_id','=',m.id)]))
        (notices.exists() | disposable).unlink()
        for attachment in attachments.exists():
            used=self.env['somot.payment.proof'].sudo().search_count([('attachment_id','=',attachment.id)])
            shared=self.env['mail.message'].sudo().search_count([('attachment_ids','in',attachment.ids)])
            if not used and not shared:attachment.unlink()
        return {'type':'ir.actions.act_window_close'}


    def _internal_write(self, vals):
        return self.with_context(somot_proof_token=_TOKEN).write(vals)

    @api.model
    def _cron_purge_reconciled_images(self):
        """Delete only old images with an unambiguous, reconciled bank match."""
        cutoff=fields.Datetime.now()-timedelta(days=7)
        proofs=self.sudo().search([('state','=','confirmed'),('attachment_id','!=',False),
            ('create_date','<',cutoff)],order='id',limit=200)
        removed=0
        for proof in proofs:
            with self.env.cr.savepoint():
                proof._lock_proof()
                if not proof.attachment_id or proof.amount<=0 or not proof.normalized_ref:continue
                routes=self.env['somot.treasury.route'].sudo().search([('source_company_id','=',proof.company_id.id)])
                domain=[('company_id','in',(proof.company_id|routes.treasury_company_id).ids),
                    ('is_reconciled','=',True),('amount','=',proof.amount),('currency_id','=',proof.currency_id.id),
                    ('date','>=',proof.payment_date-timedelta(days=7)),('date','<=',proof.payment_date+timedelta(days=7))]
                if proof.journal_id:domain.append(('journal_id','=',proof.journal_id.id))
                matches=self.env['account.bank.statement.line'].sudo().search(domain)
                matches=matches.filtered(lambda bank: bank._proof_lookup()[0].ids==[proof.id])
                if len(matches)!=1:continue
                bank=matches[0]
                self.env.cr.execute('SELECT id FROM account_bank_statement_line WHERE id=%s FOR UPDATE',[bank.id])
                bank.invalidate_recordset()
                if not bank.is_reconciled:continue
                attachment=proof.attachment_id
                # Another proof or unrelated document/message still needs this file.
                if self.sudo().search_count([('attachment_id','=',attachment.id),('id','!=',proof.id)]):continue
                messages=self.env['mail.message'].sudo().search([('attachment_ids','in',attachment.ids)])
                if any(m!=proof.message_id and not(m.model==proof._name and m.res_id==proof.id) for m in messages):continue
                if attachment.res_model and not ((attachment.res_model=='discuss.channel' and attachment.res_id==proof.channel_id.id) or (attachment.res_model==proof._name and attachment.res_id==proof.id)):
                    continue
                proof._internal_write({'attachment_id':False,'image_purged_at':fields.Datetime.now(),'image_purged_bank_line_id':bank.id})
                for message in messages:message.write({'attachment_ids':[(3,attachment.id)]})
                attachment.unlink()
                proof.message_post(body='Proof image automatically removed after 7 days; bank reconciliation verified. Reference and payment details retained.',subtype_xmlid='mail.mt_note')
                removed+=1
        return removed

    def _card_body(self):
        self.ensure_one()
        labels={'confirmed':'Saved','review':'Add Reference','duplicate':'Duplicate Image','error':'Could Not Read','rejected':'Rejected','queued':'Reading'}
        tone='success' if self.state=='confirmed' else 'warning'
        amount=('%s%s' % ('₱' if self.currency_id.name=='PHP' else (self.currency_id.name or '')+' ',format(self.amount,',.2f'))) if self.amount else 'Amount Not Read'
        date=str(self.payment_date or '')
        return Markup('<div class="sm-proof-card"><div class="sm-proof-card-top"><span>%s</span><span class="sm-proof-card-status is-%s">%s</span></div><div class="sm-proof-card-amount">%s</div><div class="sm-proof-card-ref"><span>Ref</span><strong>%s</strong></div><div class="sm-proof-card-meta">%s · %s</div><div class="sm-proof-card-actions"><a href="/odoo/somot.payment.proof/%s?proof_edit=1" class="sm-proof-card-edit" title="Edit Proof" aria-label="Edit Proof"><i class="fa fa-pencil" aria-hidden="true"/></a><a href="/odoo/somot.payment.proof/%s" class="sm-proof-card-details" title="View Details" aria-label="View Details"><i class="fa fa-file-text-o" aria-hidden="true"/></a></div></div>') % (
            self.bank_label or self.bank_mentions or 'Transfer',tone,labels.get(self.state,self.state),amount,
            self.reference or 'Not Read — Tap Edit',self.branch_id.name,date,self.id,self.id)

    def _notice(self, text=None):
        for rec in self.sudo():
            body=rec._card_body()
            card=rec.card_message_id.exists()
            channel=rec.channel_id.with_context(somot_proof_notice=True)
            if card and card.model=='discuss.channel' and card.res_id==channel.id:
                channel._message_update_content(card,body=body)
            else:
                card=channel.message_post(body=body,message_type='comment',subtype_xmlid='mail.mt_comment')
                rec._internal_write({'card_message_id':card.id})

    def _identify_receiving_account(self):
        """Exact destination account only; bank mentions may describe the sender."""
        self.ensure_one()
        if self.receiving_bank_id or not self.recipient_account:return
        raw=self.recipient_account.strip()
        digits=re.sub(r'\D','',raw)
        masked=bool(re.search(r'[*xX•●]',raw))
        if (masked and len(digits)<4) or (not masked and len(digits)<8):return
        destinations=self.env['somot.payment.proof.bank'].sudo().search([
            ('company_id','=',self.company_id.id),('active','=',True),('account_number','!=',False)])
        def matches(bank):
            account=re.sub(r'\D','',bank.account_number or '')
            if not masked:return digits==account
            # A masked destination also needs an explicit matching bank mention.
            name=bank.journal_id.name.casefold()
            labels=[label for label in ('gcash','bdo','bpi','pnb','tpbank') if label in name]
            return account.endswith(digits) and any(label in (self.bank_mentions or '').casefold() for label in labels)
        found=destinations.filtered(matches)
        if len(found)==1:self._internal_write({'receiving_bank_id':found.id})

    def _auto_record(self):
        self.ensure_one()
        if self.state in ('duplicate','rejected'):return
        ref=normalize_reference(self.reference or '')
        valid=bool(re.fullmatch(r'[A-Z0-9]{6,40}',ref) and sum(c.isdigit() for c in ref)>=4)
        state='review';warning=''
        if valid:
            # Unknown receiving bank must not prevent reference-first storage.
            self.env.cr.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))',['proof-ref:%s:%s'%(self.company_id.id,ref)])
            domain=[('id','!=',self.id),('company_id','=',self.company_id.id),('normalized_ref','=',ref),('state','=','confirmed')]
            if self.sudo().journal_id:domain.append(('journal_id','in',[False,self.sudo().journal_id.id]))
            if self.sudo().search_count(domain):
                warning='Reference already saved on another proof. Check the duplicate before using it.'
            else:state='confirmed'
        else:warning='Reference was not read reliably. Tap Edit to enter it.'
        if self.receiving_bank_id:
            destination=self.receiving_bank_id;destination.check_access('read')
            journal=destination.sudo().journal_id
            routes=self.env['somot.treasury.route'].sudo().search_count([('source_company_id','=',self.company_id.id),('treasury_company_id','=',journal.company_id.root_id.id)])
            if destination.company_id!=self.company_id or not destination.active or (journal.company_id.root_id!=self.company_id and not routes) or (journal.currency_id or journal.company_id.currency_id)!=self.currency_id:
                raise UserError('Receiving bank must match this proof company and currency.')
        if not math.isfinite(self.amount) or self.amount<0:raise UserError('Enter a valid nonnegative amount.')
        if self.receipt_id:
            receipt=self.receipt_id;receipt.check_access('read')
            if receipt.is_sample or receipt.branch_id!=self.branch_id or receipt.company_id!=self.company_id or receipt.currency_id!=self.currency_id or not self.currency_id.is_zero(receipt.amount-self.amount):
                raise UserError('Revenue detail must match this branch, currency and amount.')
        self._internal_write({'normalized_ref':ref if valid else False,'state':state,'auto_recorded':state=='confirmed',
                              'confirmed_by':False,'confirmed_at':False,'warning':warning})

    def action_confirm(self):
        # Compatibility only; the chat/form UI has no confirmation step.
        self._lock_proof();self._guard_edit()
        for rec in self:rec._auto_record();rec._notice()
        return True

    def action_quick_edit(self):
        self.ensure_one();self._guard_edit()
        wizard=self.env['somot.payment.proof.edit'].create({'proof_id':self.id})
        return {'type':'ir.actions.act_window','name':'Edit Payment Proof','res_model':wizard._name,'res_id':wizard.id,'view_mode':'form','views':[(self.env.ref('somot_payment_proof.proof_quick_form').id,'form')],'target':'new'}

    def action_reject(self):
        self.check_access('write')
        if self.filtered(lambda r:r.state=='confirmed'):raise UserError('Accounting must reopen confirmed proof before rejecting it.')
        self._internal_write({'state':'rejected'})
        return True

    def action_reopen(self):
        self.ensure_one();self.check_access('write')
        if not self.env.user.has_group('account.group_account_user'):raise AccessError('Accounting access required.')
        if self.receipt_id.allocation_ids:raise UserError('Remove/review the revenue allocation before reopening proof.')
        self._internal_write({'state':'review','confirmed_by':False,'confirmed_at':False,'normalized_ref':False})
        return True

    def action_retry(self):
        self.check_access('write')
        if self.filtered(lambda r:r.state!='error'):raise UserError('Retry applies to failed OCR only.')
        self._internal_write({'state':'queued','warning':False})
        return True

    @api.model
    def _cron_process(self):
        jobs=self.sudo().search([('state','=','queued')],order='id',limit=5)
        for rec in jobs:
            self.env.cr.execute('SELECT id FROM somot_payment_proof WHERE id=%s FOR UPDATE SKIP LOCKED',[rec.id])
            if not self.env.cr.fetchone():continue
            rec.invalidate_recordset()
            if rec.state!='queued':continue
            try:
                with self.env.cr.savepoint():
                    ext={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp'}.get(rec.attachment_id.mimetype)
                    if not ext:raise ValueError('Unsupported image format')
                    if rec.attachment_id.file_size>15*1024*1024:raise ValueError('Image exceeds 15MB')
                    with tempfile.TemporaryDirectory(prefix='somot-proof-') as folder:
                        path=Path(folder)/('proof'+ext);path.write_bytes(rec.attachment_id.raw)
                        engine=self.env['ir.config_parameter'].sudo().get_param('somot.proof_ocr_engine','tesseract')
                        data=read_image_rapid(path) if engine=='rapidocr' else read_image(path)
                    currency=self.env['res.currency'].search([('name','=',data['currency'])],limit=1) if data['currency'] else rec.currency_id
                    rec._internal_write({'currency_id':currency.id,'state':'review','reference':data['reference'],'amount':float(data['amount'] or 0),
                        'transaction_time':data.get('transaction_time'),'transaction_date':data.get('transaction_date'),'date_text':data['transaction_date_text'],'sender_name':data['sender_name'],'recipient_name':data['recipient_name'],
                        'sender_account':data['sender_account'],'recipient_account':data['recipient_account'],
                        'bank_mentions':', '.join(data['bank_mentions']),'bank_label':', '.join(data['bank_mentions']),
                        'raw_text':data['raw_text'],'ocr_data':data})
                    rec._identify_receiving_account()
                    rec._auto_record()
                    rec._notice('OCR ready: %s · Amount %s · Ref %s. Check and confirm the extracted information.'%(rec.branch_id.name,data['amount'] or 'Unreadable',data['reference'] or 'Unreadable'))
            except Exception:
                # Do not expose OCR subprocess output or proof contents to server logs.
                rec._internal_write({'state':'error','warning':'OCR could not read this image. Check server OCR installation or image quality, then Retry OCR.'})
                rec._notice('OCR failed. Open Proof to retry or review the image.')
        return len(jobs)

class Bank(models.Model):
    _inherit='account.bank.statement.line'

    def _imported_bank_reference(self):
        """Read explicit importer metadata, never infer a bank reference from a POS ID."""
        self.ensure_one()
        if self.move_id.ref:
            return self.move_id.ref.strip()
        # TPBank's importer retains its reference in narration, not move.ref.
        note=re.sub(r'<[^>]*>', ' ', self.narration or '')
        match=re.search(r'TPBank reference:\s*([^|\n<]+)',note)
        return match.group(1).strip() if match else False

    def _proof_lookup(self):
        """Read only: native ACL/company rules apply to every proof lookup."""
        Proof=self.env['somot.payment.proof']
        if self.amount<=0:return Proof,Proof
        raw=((self.payment_ref or '')+' '+(self._imported_bank_reference() or '')).upper()[:1500]
        tokens=re.findall(r'[A-Z0-9]+',raw)[:120]
        candidates=set()
        for i in range(len(tokens)):
            for length in range(1,min(8,len(tokens)-i)+1):
                ref=''.join(tokens[i:i+length])
                if 6<=len(ref)<=40 and sum(c.isdigit() for c in ref)>=4:candidates.add(ref)
        base=[('state','=','confirmed'),('company_id','in',self._somot_source_company_ids()),
              ('journal_id','in',[False,self.journal_id.id]),('currency_id','=',self.currency_id.id),
              ('payment_date','>=',self.date-timedelta(days=7)),('payment_date','<=',self.date+timedelta(days=7))]
        exact=Proof.search(base+[('normalized_ref','in',sorted(candidates))],limit=201) if candidates else Proof
        exact=exact.filtered(lambda p:re.search(r'(?<![A-Z0-9])'+r'[\s-]*'.join(re.escape(c) for c in p.normalized_ref)+r'(?![A-Z0-9])',raw))
        same=Proof.search(base+[('amount','=',self.amount)],order='payment_date desc,id desc',limit=20) if not exact else Proof
        return exact,same

    def _desk_receipt_priority_domain(self, filters):
        inherited=super()._desk_receipt_priority_domain(filters)
        exact,_=self._proof_lookup()
        strong=exact.filtered(lambda p:p.amount>0 and self.currency_id.is_zero(p.amount-self.amount))
        if not strong:return inherited
        # Search proof-branch exact-amount transfers BEFORE the general200-row
        # scan. A correct older receipt must not disappear behind other branches.
        domain=[('branch_id','in',strong.branch_id.ids),('amount','=',self.amount)]
        return inherited+domain

    def _desk_rank_candidates(self, rows, filters):
        rows=super()._desk_rank_candidates(rows,filters)
        exact,_=self._proof_lookup()
        strong=exact.filtered(lambda p:p.amount>0 and self.currency_id.is_zero(p.amount-self.amount))
        for row in rows:
            if row.get('type')!='receipt':continue
            proofs=strong.filtered(lambda p:p.branch_id.id==row.get('branch_id'))
            if not proofs:continue
            same_amount=self.currency_id.is_zero(row['available']-self.amount)
            directly_linked=proofs.filtered(lambda p:p.receipt_id.id==row['id'])
            row['proof_match']=same_amount
            row['proof_branch_match']=True
            row['proof_ids']=proofs.ids
            row['proof_ref']=' · '.join(proofs.mapped('reference'))
            row['proof_display_ref']=proofs.reference if len(proofs)==1 and same_amount else ('Multiple Proofs' if same_amount else False)
            row['proof_label']='Linked Proof' if directly_linked else ('Proof Match' if same_amount else 'Proof Branch')
            row['score']+=1500 if directly_linked else (1000 if same_amount else 250)
            timed=proofs.filtered(lambda p:p.transaction_time and p.transaction_date)
            receipt=self.env['somot.revenue.receipt'].browse(row['id'])
            if same_amount and len(timed)==1 and receipt.created:
                local=pytz.utc.localize(receipt.created).astimezone(pytz.timezone('Asia/Manila'))
                stamp=datetime.fromisoformat(str(timed.transaction_date)+'T'+timed.transaction_time)
                delta=abs((local.replace(tzinfo=None)-stamp).total_seconds())
                row['proof_time_delta_minutes']=round(delta/60,2)
                row['proof_time_delta_seconds']=round(delta)
                row['pos_time']=local.strftime('%H:%M:%S')
                row['proof_time']=timed.transaction_time
                # Bounded tie-breaker; never substitutes for ref/branch/amount.
                if delta<=900:row['score']+=max(1,100-int(delta/9))
                row['proof_label']+=' · '+(str(round(delta))+' sec' if delta<60 else str(round(delta/60,1))+' min')
            row['reason']=('Proof Reference + Branch + Amount' if same_amount else 'Proof Branch Only · Different Amount')+' · '+row.get('reason','')
        return rows

    def somot_workspace_data(self, filters=None):
        data=super().somot_workspace_data(filters)
        exact,same=self._proof_lookup()
        visible=exact or same
        data['bank_reference']=self._imported_bank_reference() or ' · '.join(dict.fromkeys(exact.mapped('reference'))) or False
        data['payment_proofs']=[{'id':p.id,'branch':p.branch_id.name,'branch_id':p.branch_id.id,'ref':p.reference,'amount':p.amount,
            'exact':p in exact and p.amount>0 and self.currency_id.is_zero(p.amount-self.amount),
            'ref_match':p in exact,'amount_match':p.amount>0 and self.currency_id.is_zero(p.amount-self.amount),
            'linked_source':bool(p.receipt_id),'date':str(p.payment_date),'time':p.transaction_time or False} for p in visible[:5]]
        strong=exact.filtered(lambda p:p.amount>0 and self.currency_id.is_zero(p.amount-self.amount))
        strong_rows=[r for r in data.get('rows',[]) if r.get('proof_match')]
        # Only a single best eligible candidate earns a High indicator.
        # Ranking scores are heuristics, not calibrated probability percentages.
        for row in data.get('rows',[]):row['proof_high_confidence']=False
        high=None
        if len(strong.branch_id)==1 and len(strong)==1 and not data.get('receipt_search_limited',data.get('limited')):
            if len(strong_rows)==1:high=strong_rows[0]
            elif strong_rows:
                timed=[r for r in strong_rows if r.get('proof_time_delta_seconds') is not None and r['proof_time_delta_seconds']<=900]
                if timed:
                    best=min(r['proof_time_delta_seconds'] for r in timed)
                    winners=[r for r in timed if r['proof_time_delta_seconds']==best]
                    if len(winners)==1:high=winners[0]
        if high:
            high['proof_high_confidence']=True
            high['proof_confidence_detail']='Reference '+high['proof_ref']+' · '+strong.branch_id.name+' · Amount matched'
            if high.get('proof_time_delta_seconds') is not None:
                high['proof_confidence_detail']+=' · POS '+high['pos_time']+' / Proof '+high['proof_time']+' · '+str(high['proof_time_delta_seconds'])+' sec apart'
        data['proof_transfer_hint']=False
        if exact and data.get('mode')=='sources':
            unique=len(strong_rows)==1 and len(strong.branch_id)==1 and not data.get('limited')
            data['exact_keys']=[strong_rows[0]['key']] if unique else []
            data['confidence']='Proof Reference + Branch + Amount' if unique else 'Proof Identified · Review Transfer Entries'
        if exact and data.get('mode')=='sources':
            branch_ids=strong.branch_id.ids
            data['proof_transfer_hint']={
                'branch_id':branch_ids[0] if len(branch_ids)==1 else False,
                'branch':' · '.join(strong.branch_id.mapped('name')),
                'matches':len(strong_rows),'limited':data.get('limited',False),
                'amount_mismatch':not bool(strong),'conflicting_branches':len(branch_ids)>1,
                'filtered_out':bool(filters and filters.get('branch') and int(filters['branch']) not in branch_ids),
                'message':('Reference matched, but the proof amount differs. Review the difference.' if not strong else
                           'Proofs identify different branches. Review before choosing a transfer.' if len(branch_ids)>1 else
                           'Multiple transfer entries fit this proof. Choose the correct entry.' if len(strong_rows)>1 else
                           'Transfer from the proof branch is shown first. Review before selecting.' if strong_rows else
                           'No eligible transfer detail found under these filters. Check filters or import the transfer revenue detail.')}
        return data

    def somot_payment_proof_image(self, proof_id):
        self.ensure_one();self._workspace_access()
        proof=self.env['somot.payment.proof'].browse(int(proof_id)).exists()
        if not proof:raise AccessError('Proof is not available.')
        proof.check_access('read')
        if proof.company_id.id not in self._somot_source_company_ids():raise AccessError('Proof belongs to another legal company.')
        # Native image route rechecks proof read access; no public attachment tokens.
        return {'url':'/web/image/somot.payment.proof/%s/image_preview'%proof.id if proof.attachment_id else False}

    def action_somot_payment_proof(self, proof_id):
        self.ensure_one();self._workspace_access()
        proof=self.env['somot.payment.proof'].browse(int(proof_id));proof.check_access('read')
        if proof.company_id.id not in self._somot_source_company_ids():raise AccessError('Proof belongs to another legal company.')
        return {'type':'ir.actions.act_window','name':'Payment Proof','res_model':proof._name,'res_id':proof.id,'view_mode':'form','views':[(self.env.ref('somot_payment_proof.proof_form').id,'form')],'target':'new'}


class ProofQuickEdit(models.TransientModel):
    _name='somot.payment.proof.edit'
    _description='Quick edit a payment proof'
    proof_id=fields.Many2one('somot.payment.proof',required=True,readonly=True,ondelete='cascade')
    reference=fields.Char(string='Reference')
    amount=fields.Monetary()
    currency_id=fields.Many2one('res.currency',required=True)
    payment_date=fields.Date(required=True)
    transaction_time=fields.Char(string='Transaction Time (24h)')
    transaction_date=fields.Date(string='Receipt Transaction Date')
    bank_label=fields.Char(string='Bank')
    receiving_bank_id=fields.Many2one('somot.payment.proof.bank',string='Receiving Account (Optional)')
    image_preview=fields.Binary(related='proof_id.image_preview',readonly=True)

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            proof=self.env['somot.payment.proof'].browse(vals['proof_id'])
            proof._guard_edit()
            for key in ('reference','amount','currency_id','payment_date','transaction_time','transaction_date','bank_label','receiving_bank_id'):
                value=proof[key]
                vals[key]=value.id if key.endswith('_id') else value
        return super().create(vals_list)

    def write(self, vals):
        if 'proof_id' in vals:raise AccessError('The proof cannot be changed in this dialog.')
        return super().write(vals)

    def action_save(self):
        self.ensure_one();self.check_access('read')
        self.proof_id.write({key:(self[key].id if key.endswith('_id') else self[key])
            for key in ('reference','amount','currency_id','payment_date','transaction_time','transaction_date','bank_label','receiving_bank_id')})
        return {'type':'ir.actions.act_window_close'}

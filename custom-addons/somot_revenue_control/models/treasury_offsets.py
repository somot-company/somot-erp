from odoo import api, fields, models, Command
from odoo.exceptions import UserError, ValidationError


class OffsetRoute(models.Model):
    _inherit='somot.treasury.route'
    internal_fiscal_position_id=fields.Many2one('account.fiscal.position',string='Internal operating-unit fiscal position',ondelete='restrict')

    @api.constrains('internal_fiscal_position_id','source_company_id')
    def _check_internal_fiscal_position(self):
        for route in self:
            if route.internal_fiscal_position_id and route.internal_fiscal_position_id.company_id!=route.source_company_id:
                raise ValidationError('The internal fiscal position must belong to the operating root company.')

    treasury_settlement_journal_id=fields.Many2one('account.journal',string='HO: internal settlement journal',ondelete='restrict')

    @api.constrains('treasury_settlement_journal_id','treasury_company_id')
    def _check_settlement_journal(self):
        for route in self:
            j=route.treasury_settlement_journal_id
            if j and (j.type!='general' or j.company_id!=route.treasury_company_id):
                raise ValidationError('Internal settlements require a miscellaneous journal in HO.')

    @api.model
    def _lock_unit_funds(self,companies):
        # Serialize all treasury changes for a unit, including pending bank entries.
        for company_id in sorted(companies.ids):
            self.env.cr.execute('SELECT pg_advisory_xact_lock(%s,%s)',[536670,company_id])


class InternalSettlement(models.Model):
    _name='somot.treasury.offset'
    _description='Internal invoice settlement through HO clearing'
    _inherit=['mail.thread']
    _order='id desc'
    name=fields.Char(default='New',required=True,readonly=True,copy=False)
    invoice_id=fields.Many2one('account.move',string='Selling Unit Invoice',required=True,ondelete='restrict',tracking=True)
    bill_id=fields.Many2one('account.move',string='Buying Unit Bill',required=True,ondelete='restrict',tracking=True)
    buyer_company_id=fields.Many2one(related='bill_id.company_id',store=True,string='Buying Unit')
    seller_company_id=fields.Many2one(related='invoice_id.company_id',store=True,string='Selling Unit')
    treasury_company_id=fields.Many2one('res.company',string='HO (Automatic)',required=True,readonly=True,ondelete='restrict')
    currency_id=fields.Many2one(related='treasury_company_id.currency_id')
    date=fields.Date(required=True,default=fields.Date.context_today,tracking=True)
    amount=fields.Monetary(required=True,tracking=True)
    note=fields.Text(tracking=True)
    state=fields.Selection([('draft','Draft'),('posted','Settled'),('reversed','Reversed')],default='draft',readonly=True,tracking=True)
    available_funds=fields.Monetary(compute='_compute_funds',string='Buyer Net Funds Held by HO')
    funds_note=fields.Char(compute='_compute_funds')
    bill_status=fields.Selection(related='bill_id.state',string='Bill Status')
    invoice_unpaid=fields.Monetary(related='invoice_id.amount_residual',string='Invoice Unpaid')
    bill_unpaid=fields.Monetary(related='bill_id.amount_residual',string='Bill Unpaid')
    ho_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    buyer_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    seller_move_id=fields.Many2one('account.move',readonly=True,copy=False,ondelete='restrict')
    reversal_move_ids=fields.Many2many('account.move',readonly=True,copy=False)
    reversal_reason=fields.Text(tracking=True)
    reversal_date=fields.Date(default=fields.Date.context_today)

    @api.model
    def _balance(self,company,account,partner):
        return self.env['account.move.line']._read_group([
            ('company_id','=',company.id),('account_id','=',account.id),('partner_id','=',partner.id),('parent_state','=','posted')],[],['balance:sum'])[0][0] or 0

    def _net_funds(self,route,unit):
        held=-self._balance(route.treasury_company_id,route.held_funds_account_id,unit.partner_id)
        advanced=self._balance(route.treasury_company_id,route.advanced_funds_account_id,unit.partner_id)
        due_from=self._balance(unit,route.due_from_ho_account_id,route.treasury_company_id.partner_id)
        due_to=-self._balance(unit,route.due_to_ho_account_id,route.treasury_company_id.partner_id)
        return held-advanced,due_from-due_to

    @api.depends('bill_id','bill_id.state','invoice_id.amount_total','bill_id.amount_total','treasury_company_id')
    @api.depends_context('allowed_company_ids')
    def _compute_funds(self):
        for rec in self:
            rec.available_funds=0;rec.funds_note='Select HO, the buying unit and the selling unit in the company switcher.'
            if not rec.bill_id or not rec.treasury_company_id:continue
            routes=self.env['somot.treasury.route'].search([('treasury_company_id','=',rec.treasury_company_id.id),('source_company_id','=',rec.buyer_company_id.root_id.id)],limit=1)
            if not routes or not routes.advanced_funds_account_id or not routes.due_to_ho_account_id:continue
            ho,unit=rec._net_funds(routes,rec.buyer_company_id)
            rec.available_funds=max(0,min(ho,unit))
            rec.funds_note='Informational only. Internal settlement uses HO clearing and does not require buyer income or funds held at HO.'

    @api.onchange('invoice_id')
    def _onchange_invoice(self):
        self.bill_id=False;self.treasury_company_id=False;self.amount=0
        if not self.invoice_id:return
        seller_route=self.env['somot.treasury.route'].search([('source_company_id','=',self.invoice_id.company_id.root_id.id)],limit=1)
        self.treasury_company_id=seller_route.treasury_company_id
        linked=self.env['account.move'].search([('auto_invoice_id','=',self.invoice_id.id),('move_type','=','in_invoice')],limit=1)
        if not linked and self.invoice_id.auto_invoice_id.move_type=='in_invoice':linked=self.invoice_id.auto_invoice_id
        self.bill_id=linked
        if linked:
            route=self.env['somot.treasury.route'].search([('source_company_id','=',linked.company_id.root_id.id)],limit=1)
            self.treasury_company_id=route.treasury_company_id
            self.amount=min(linked.amount_residual,self.invoice_id.amount_residual)

    @api.model_create_multi
    def create(self,vals_list):
        for vals in vals_list:
            vals['state']='draft'
            for field in ['ho_move_id','buyer_move_id','seller_move_id','reversal_move_ids']:vals.pop(field,None)
            vals['name']=self.env['ir.sequence'].next_by_code('somot.treasury.offset') or 'New'
        return super().create(vals_list)

    def write(self,vals):
        if self.ids:self.env.cr.execute('SELECT id FROM somot_treasury_offset WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(sorted(self.ids))])
        self.invalidate_recordset(['state'])
        protected={'state','name','ho_move_id','buyer_move_id','seller_move_id','reversal_move_ids'}
        if set(vals)&protected:raise UserError('Settlement state and journal links are managed by the settlement actions.')
        if any(rec.state!='draft' for rec in self) and set(vals)-{'note','reversal_reason','reversal_date','message_follower_ids','message_ids'}:
            raise UserError('Reverse a settled document before changing its accounting details. Create a new settlement to replace it.')
        return super().write(vals)

    def unlink(self):
        if any(rec.state!='draft' for rec in self):raise UserError('Keep posted and reversed internal settlement history.')
        return super().unlink()

    def _routes_and_checks(self):
        self.ensure_one();self.check_access('write')
        invoice=self.invoice_id;bill=self.bill_id
        (invoice|bill).check_access('read')
        if invoice.state!='posted' or bill.state!='posted' or invoice.move_type!='out_invoice' or bill.move_type!='in_invoice':
            raise UserError('Both the selling invoice and the buying vendor bill must be posted.')
        if invoice.auto_invoice_id!=bill and bill.auto_invoice_id!=invoice:
            raise UserError('Select the matching invoice and bill linked by the OCA intercompany module.')
        buyer=bill.company_id;seller=invoice.company_id
        if buyer.root_id==seller.root_id:raise UserError('This settlement is for different operating companies.')
        if invoice.commercial_partner_id!=buyer.partner_id.commercial_partner_id or bill.commercial_partner_id!=seller.partner_id.commercial_partner_id:
            raise UserError('The invoice and bill partners must represent the buying and selling units.')
        if invoice.currency_id!=self.currency_id or bill.currency_id!=self.currency_id or not self.currency_id.is_zero(invoice.amount_total-bill.amount_total):
            raise UserError('The original intercompany invoice/bill totals and currencies must agree.')
        if self.treasury_company_id.parent_id:raise UserError('HO must be the configured root company, not a restaurant branch.')
        if self.amount<=0:raise UserError('Enter a positive settlement amount.')
        service=self.env['somot.treasury.route']
        buyer_route=service._for_payment(self.treasury_company_id,buyer)
        seller_route=service._for_payment(self.treasury_company_id,seller)
        if not buyer_route.treasury_settlement_journal_id:
            raise UserError('Configure the HO internal settlement journal in the treasury route.')
        buyer_route._check_settlement_journal()
        return buyer_route,seller_route

    def _make_entry(self,company,journal,lines):
        move=self.env['account.move'].with_company(company).create({'move_type':'entry','company_id':company.id,'journal_id':journal.id,'date':self.date,'ref':self.name+' / '+(self.note or 'Internal settlement via HO'),'somot_ho_offset_id':self.id,'line_ids':[Command.create(line) for line in lines]})
        move.action_post();return move

    def action_post(self):
        self.ensure_one();self.check_access('write')
        self.env.cr.execute('SELECT id FROM somot_treasury_offset WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if self.state=='posted':return True
        if self.state!='draft':raise UserError('Create a new document to replace a reversed settlement.')
        br,sr=self._routes_and_checks()
        self.env['somot.treasury.route']._lock_unit_funds(self.buyer_company_id|self.seller_company_id)
        invoices=(self.invoice_id|self.bill_id).sorted('id')
        self.env.cr.execute('SELECT id FROM account_move WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(invoices.ids)])
        lines=invoices.line_ids.filtered(lambda l:l.account_id.account_type in ['asset_receivable','liability_payable'])
        self.env.cr.execute('SELECT id FROM account_move_line WHERE id IN %s ORDER BY id FOR UPDATE',[tuple(sorted(lines.ids))])
        lines.invalidate_recordset(['amount_residual','reconciled']);invoices.invalidate_recordset(['amount_residual'])
        self._routes_and_checks()
        if self.currency_id.compare_amounts(self.amount,min(self.invoice_id.amount_residual,self.bill_id.amount_residual))>0:
            raise UserError('Settlement exceeds the unpaid invoice or bill balance.')
        ar=self.invoice_id.line_ids.filtered(lambda l:l.account_id.account_type=='asset_receivable' and not l.reconciled)
        ap=self.bill_id.line_ids.filtered(lambda l:l.account_id.account_type=='liability_payable' and not l.reconciled)
        if len(ar.account_id)!=1 or len(ap.account_id)!=1:raise UserError('Review the invoice receivable and bill payable accounts.')
        amount=self.currency_id.round(self.amount);buyer=self.buyer_company_id;seller=self.seller_company_id
        ho=self._make_entry(self.treasury_company_id,br.treasury_settlement_journal_id,[
            {'name':'Buyer owes HO for internal settlement','account_id':br.advanced_funds_account_id.id,'partner_id':buyer.partner_id.id,'debit':amount},
            {'name':'Funds now held for selling unit','account_id':sr.held_funds_account_id.id,'partner_id':seller.partner_id.id,'credit':amount}])
        bm=self._make_entry(buyer,br.source_journal_id,[
            {'name':self.bill_id.name,'account_id':ap.account_id.id,'partner_id':self.bill_id.partner_id.id,'debit':amount},
            {'name':'Internal purchase settled through HO payable','account_id':br.due_to_ho_account_id.id,'partner_id':self.treasury_company_id.partner_id.id,'credit':amount}])
        sm=self._make_entry(seller,sr.source_journal_id,[
            {'name':'Internal proceeds held by HO','account_id':sr.due_from_ho_account_id.id,'partner_id':self.treasury_company_id.partner_id.id,'debit':amount},
            {'name':self.invoice_id.name,'account_id':ar.account_id.id,'partner_id':self.invoice_id.partner_id.id,'credit':amount}])
        (ap|bm.line_ids.filtered(lambda l:l.account_id==ap.account_id)).reconcile()
        (ar|sm.line_ids.filtered(lambda l:l.account_id==ar.account_id)).reconcile()
        super(InternalSettlement,self).write({'state':'posted','ho_move_id':ho.id,'buyer_move_id':bm.id,'seller_move_id':sm.id})
        self.message_post(body='Internal invoice and bill settled through HO clearing. Buyer owes HO; seller is owed by HO. No buyer income/bank balance prerequisite and no bank transaction, revenue, expense or tax was created.')
        return True

    def action_reverse_settlement(self):
        self.ensure_one();self.check_access('write')
        self.env.cr.execute('SELECT id FROM somot_treasury_offset WHERE id=%s FOR UPDATE',[self.id]);self.invalidate_recordset()
        if self.state!='posted' or not self.reversal_reason or not self.reversal_date:raise UserError('Enter a reversal date and reason on a settled document.')
        br,sr=self._routes_and_checks()
        self.env['somot.treasury.route']._lock_unit_funds(self.buyer_company_id|self.seller_company_id)
        moves=self.ho_move_id|self.buyer_move_id|self.seller_move_id
        if len(moves)!=3 or any(m.state!='posted' for m in moves):raise UserError('Review all three settlement entries before reversing.')
        reversals=moves._reverse_moves([{'date':self.reversal_date,'ref':'Reverse '+self.name+' / '+self.reversal_reason} for m in moves],cancel=True)
        super(InternalSettlement,self).write({'state':'reversed','reversal_move_ids':[Command.set(reversals.ids)]})
        self.message_post(body='All three settlement entries reversed; invoice, bill and treasury balances reopened.')
        return True

    def action_open_entries(self):
        self.ensure_one()
        moves=self.ho_move_id|self.buyer_move_id|self.seller_move_id|self.reversal_move_ids
        return {'type':'ir.actions.act_window','name':'Internal Settlement Entries','res_model':'account.move','view_mode':'list,form','domain':[('id','in',moves.ids)],'context':{'create':False}}


class OffsetMove(models.Model):
    _inherit='account.move'
    somot_ho_offset_id=fields.Many2one('somot.treasury.offset',readonly=True,copy=False,ondelete='restrict',index=True)
    somot_internal_settlement_available=fields.Boolean(compute='_compute_internal_settlement_available')

    @api.depends('state','move_type','amount_residual','partner_id','auto_invoice_id')
    def _compute_internal_settlement_available(self):
        for rec in self:
            rec.somot_internal_settlement_available=rec.state=='posted' and rec.move_type in ('out_invoice','in_invoice') and rec.amount_residual>0 and bool(rec.auto_invoice_id or rec.commercial_partner_id.ref_company_ids.filtered('active'))

    def _prepare_invoice_data(self,dest_company):
        vals=super()._prepare_invoice_data(dest_company)
        source_root=self.company_id.root_id;dest_root=dest_company.root_id
        if source_root!=dest_root:
            routes=self.env['somot.treasury.route'].search([('source_company_id','in',(source_root|dest_root).ids)])
            src=routes.filtered(lambda r:r.source_company_id==source_root)
            dst=routes.filtered(lambda r:r.source_company_id==dest_root)
            if src and dst and src.treasury_company_id==dst.treasury_company_id and dst.internal_fiscal_position_id:
                vals['fiscal_position_id']=dst.internal_fiscal_position_id.id
        return vals

    def action_somot_settle_via_ho(self):
        self.ensure_one();self.check_access('read')
        source=self.with_context(allowed_company_ids=self.env.user.company_ids.ids)
        invoice=source if source.move_type=='out_invoice' else source.auto_invoice_id
        if invoice.move_type!='out_invoice':invoice=source.search([('auto_invoice_id','=',source.id),('move_type','=','out_invoice')],limit=1)
        if not invoice:raise UserError('This action is only for linked internal CWH/restaurant invoices, not external suppliers.')
        bill=invoice.auto_invoice_id if invoice.auto_invoice_id.move_type=='in_invoice' else source.search([('auto_invoice_id','=',invoice.id),('move_type','=','in_invoice')],limit=1)
        if not bill:raise UserError('No linked intercompany bill is available.')
        route=source.env['somot.treasury.route'].search([('source_company_id','=',bill.company_id.root_id.id)],limit=1)
        settlement=source.env['somot.treasury.offset'].create({'invoice_id':invoice.id,'bill_id':bill.id,'treasury_company_id':route.treasury_company_id.id,'amount':min(invoice.amount_residual,bill.amount_residual),'note':'Internal settlement / '+invoice.name+' / '+bill.name})
        settlement.action_post()
        return {'type':'ir.actions.act_window','name':'Internal Settlement Completed','res_model':'somot.treasury.offset','res_id':settlement.id,'views':[(False,'form')],'target':'current','context':dict(source.env.context)}

from odoo import api, fields, models, _
from odoo.exceptions import UserError, AccessError

class BillReview(models.Model):
    _inherit='account.move'
    somot_bill_branch_label=fields.Char(compute='_compute_somot_bill_context',string='Branch / Business Unit')
    somot_bill_analytic_summary=fields.Char(compute='_compute_somot_bill_context',string='Analytic Allocation')
    somot_bill_ho_managed=fields.Boolean(compute='_compute_somot_bill_context')

    @api.depends('company_id','partner_id','invoice_line_ids.analytic_distribution','move_type')
    def _compute_somot_bill_context(self):
        for bill in self:
            bill.somot_bill_branch_label=bill.company_id.name
            distributions=[l.analytic_distribution or {} for l in bill.invoice_line_ids if l.display_type=='product']
            distinct={tuple(sorted(d.items())) for d in distributions}
            if len(distinct)==1 and distributions and distributions[0]:
                labels=[]
                for key,percent in distributions[0].items():
                    ids=[int(i) for i in key.split(',') if i.isdigit()]
                    names=bill.env['account.analytic.account'].sudo().browse(ids).exists().mapped('name')
                    labels.append('%s: %s%%'%(' / '.join(names),('%g'%percent)))
                bill.somot_bill_analytic_summary='; '.join(labels)
            elif not any(distributions):bill.somot_bill_analytic_summary=_('Not allocated — review before posting')
            else:bill.somot_bill_analytic_summary=_('Multiple line allocations — review invoice lines')
            internal=bool(bill.partner_id.commercial_partner_id.sudo().ref_company_ids.filtered('active'))
            route=bill.env['somot.treasury.route'].sudo().search([('source_company_id','=',bill.company_id.root_id.id)],limit=1)
            bill.somot_bill_ho_managed=bool(bill.move_type=='in_invoice' and route and not internal)

    def action_force_register_payment(self):
        managed=self.filtered('somot_bill_ho_managed')
        if managed:
            if managed!=self:raise UserError(_('Separate HO own bills from operating-unit bills before paying.'))
            return self.action_somot_bill_ho_payment()
        return super().action_force_register_payment()

    def action_somot_bill_ho_payment(self):
        self.check_access('read')
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):raise AccessError(_('Accounting User access is required.'))
        if not self or any(b.move_type!='in_invoice' or b.state!='posted' or b.amount_residual<=0 or b.payment_state=='blocked' for b in self):raise UserError(_('Select posted unpaid vendor bills that are not blocked.'))
        if len(self.commercial_partner_id)!=1 or len(self.currency_id)!=1:raise UserError(_('Select bills for one supplier and one currency per payment.'))
        allowed=self.env.user.company_ids
        Route=self.env['somot.treasury.route'].with_context(allowed_company_ids=allowed.ids)
        routes=Route.search([('source_company_id','in',self.company_id.root_id.ids),('treasury_company_id','in',allowed.ids)])
        if len(routes.source_company_id)!=len(self.company_id.root_id) or len(routes.treasury_company_id)!=1:raise UserError(_('Your user needs access to HO and the operating companies to record their supplier payment.'))
        first=min(self.mapped('invoice_date'));last=max(self.mapped('invoice_date'))
        import calendar
        context=dict(self.env.context,allowed_company_ids=allowed.ids,
            default_company_id=routes.treasury_company_id.id,default_partner_id=self.commercial_partner_id.id,
            default_date_from=str(first.replace(day=1)),default_date_to=str(last.replace(day=calendar.monthrange(last.year,last.month)[1])),
            default_line_ids=[(0,0,{'bill_id':b.id,'amount':b.amount_residual}) for b in self])
        return {'type':'ir.actions.act_window','name':_('Supplier Payment — %s',self.commercial_partner_id.name),'res_model':'somot.supplier.payment.batch','view_mode':'form','target':'current','context':context}

class BillHOPayment(models.TransientModel):
    _name='somot.bill.ho.payment.wizard'
    _description='Link an existing HO bank payment from a vendor bill'
    bill_id=fields.Many2one('account.move',required=True,readonly=True)
    branch=fields.Char(related='bill_id.company_id.name',string='Branch')
    currency_id=fields.Many2one(related='bill_id.currency_id')
    bank_company_ids=fields.Many2many('res.company',compute='_compute_bank_companies')
    bank_line_id=fields.Many2one('account.bank.statement.line',string='Actual HO Bank Payment',required=True)
    amount=fields.Monetary(required=True,string='Amount Paid for This Bill')
    remaining=fields.Monetary(related='bank_line_id.somot_ho_payment_remaining',string='Bank Payment Available')

    @api.depends('bill_id')
    def _compute_bank_companies(self):
        for wizard in self:
            routes=self.env['somot.treasury.route'].search([('source_company_id','=',wizard.bill_id.company_id.root_id.id)])
            wizard.bank_company_ids=routes.treasury_company_id

    @api.onchange('bill_id','bank_line_id')
    def _onchange_amount(self):
        for wizard in self:wizard.amount=max(0,min(wizard.bill_id.amount_residual,wizard.remaining)) if wizard.bank_line_id else wizard.bill_id.amount_residual

    def action_link_payment(self):
        self.ensure_one();bill=self.bill_id;bank=self.bank_line_id
        bill.check_access('read');bank.check_access('write')
        if not self.env.su and not self.env.user.has_group('account.group_account_user'):raise AccessError(_('Accounting User access is required.'))
        if bank.company_id not in self.bank_company_ids:raise UserError(_('Choose the configured Head Office bank payment.'))
        self.env['somot.treasury.route']._for_payment(bank.company_id,bill.company_id)
        wizard=self.env['somot.treasury.pay.wizard'].create({'bank_line_id':bank.id,'bill_id':bill.id,'amount':self.amount})
        wizard.action_allocate()
        # Linking is not payment posting: continue in the existing bank reconciliation form.
        return {'type':'ir.actions.act_window','name':_('Review HO Bank Reconciliation'),'res_model':'account.bank.statement.line','res_id':bank.id,'views':[(False,'form')],'target':'current','context':dict(self.env.context)}

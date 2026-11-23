import json,uuid,base64
from odoo import Command
from odoo.exceptions import UserError,AccessError
C=env['res.company'];ho=C.browse(1);cwh=C.search([('name','=','So Mot — Central Warehouse')]);rest=C.search([('name','=','So Mot — Restaurants')]);ust=C.search([('name','=','UST')]);pio=C.search([('name','=','Pioneer Center')]);roots=ho|cwh|rest
E=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=(roots|ust|pio).ids));D='2026-12-15'
uid=uuid.uuid4().hex
# Seed one confirmed management day, and its optional accounting classification.
batch=E['somot.revenue.import'].create({'name':'PNL TEST','kind':'summary','company_id':rest.id,'filename':'test','file_data':base64.b64encode(b'test'),'file_hash':uid,'is_sample':False})
day=E['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':ust.id,'analytic_id':ust.somot_pnl_analytic_id.id,'date':D})
source=E['somot.revenue.firebase.source'].create({'name':'PNL TEST SALES','company_id':rest.id,'branch_id':ust.id,'analytic_id':ust.somot_pnl_analytic_id.id,'date':D,'document_id':uid,'day_id':day.id,'state':'imported','channel':'dinein'})
E['somot.revenue.management'].create({'name':source.name,'source_id':source.id,'company_id':rest.id,'branch_id':ust.id,'analytic_id':ust.somot_pnl_analytic_id.id,'date':D,'channel':'dinein','gross':1000,'commission':100,'net_sales':900,'marketing':20,'sales_expense':30,'contribution':850,'expected_receipts':850,'state':'confirmed'})
def account(company,kind,category=None):
 a=E['account.account'].with_company(company).create({'name':'PNL TEST '+kind,'code':str(990000+len(E['account.account'].search([]))),'account_type':kind,'company_ids':[Command.set(company.ids)],'reconcile':kind in ('liability_payable','asset_receivable'),'somot_pnl_category':category})
 return a
def entry(company,values,date=D,journal=None):
 journal=journal or E['account.journal'].search([('company_id','=',company.root_id.id),('type','=','general')],limit=1)
 m=E['account.move'].with_company(company).create({'move_type':'entry','company_id':company.id,'journal_id':journal.id,'date':date,'line_ids':[Command.create(v) for v in values]});m.action_post();return m
rest_income=account(rest,'income');rest_fee=account(rest,'expense','sales_expense');rest_mkt=account(rest,'expense','marketing')
clearing=E['somot.revenue.channel'].search([('company_id','=',rest.id),('code','=','bank_transfer')]).clearing_account_id
classification=entry(rest,[{'account_id':rest_income.id,'credit':900},{'account_id':rest_fee.id,'debit':30},{'account_id':rest_mkt.id,'debit':20},{'account_id':clearing.id,'debit':850}]);day.account_move_id=classification
# External CWH cost of 100 and an internal sale of 150 to UST.
cost=account(cwh,'expense_direct_cost');payable=account(cwh,'liability_payable');vendor=E['res.partner'].create({'name':'PNL TEST VENDOR'})
entry(cwh,[{'account_id':cost.id,'debit':100},{'account_id':payable.id,'partner_id':vendor.id,'credit':100}])
product=E['product.product'].create({'name':'PNL TEST GOODS','type':'consu','is_storable':False,'taxes_id':[Command.clear()],'supplier_taxes_id':[Command.clear()]})
def pair(amount,bill_date=D,asset=False):
 journal=E['account.journal'].search([('company_id','=',cwh.id),('type','=','sale')],limit=1)
 i=E['account.move'].with_company(cwh).create({'move_type':'out_invoice','company_id':cwh.id,'journal_id':journal.id,'partner_id':ust.partner_id.id,'invoice_date':D,'date':D,'invoice_line_ids':[Command.create({'product_id':product.id,'quantity':1,'price_unit':amount,'tax_ids':[Command.clear()]})]});i.action_post()
 b=E['account.move'].search([('auto_invoice_id','=',i.id)],limit=1)
 b.write({'date':bill_date})
 if asset:b.invoice_line_ids.account_id=account(rest,'asset_current')
 b.action_post();return i,b
i,b=pair(150)
# HO management cost allocated manually 60% UST / 40% Pioneer.
mgmt=account(ho,'expense','management_fee');ap=account(ho,'liability_payable')
entry(ho,[{'account_id':mgmt.id,'debit':90,'analytic_distribution':{str(ust.somot_pnl_analytic_id.id):60,str(pio.somot_pnl_analytic_id.id):40}},{'account_id':ap.id,'partner_id':vendor.id,'credit':90}])
def report(companies=roots,consolidate=True):
 w=E['somot.pnl.report'].create({'date_from':'2026-12-01','date_to':'2026-12-31','company_ids':[Command.set(companies.ids)],'consolidate':consolidate});w.action_generate();return w,json.loads(w.totals_json)
def check(value,expected):assert abs(value-expected)<.005,(value,expected)
w,data=report();m=data['matrix']
assert w.scope_status=='ready',data['issues']
check(m['sales']['total'],1000);check(m['net_sales']['total'],900);check(m['total_cogs']['total'],-100);check(m['total_opex']['total'],-140);check(m['ebit']['total'],660)
check(m['gross_margin']['total'],800/900);check(m['operating_margin']['total'],660/900);assert m['gross_margin'][str(ho.id)] is None
check(m['sales'][str(cwh.id)],150);check(m['total_cogs'][str(ust.id)],-150);check(m['management_fee'][str(ust.id)],-54);check(m['management_fee'][str(pio.id)],-36)
assert data['matched_internal_pairs']==1 and not w.line_ids.filtered(lambda l:l.move_line_id.move_id==classification)
assert 'table' in w.report_html and 'COGS' in w.report_html
print('PASS confirmed sales + posted ledger; no duplicate Revenue Day entry; internal sales/cost eliminated; HO cost attributed 60/40; group EBIT 660.')
assert w.action_generate()['context']['allowed_company_ids'][0]==E.companies[0].id
count=len(w.line_ids);moves=E['account.move'].search_count([]);w.action_generate();assert len(w.line_ids)==count and E['account.move'].search_count([])==moves
unit,ud=report(ust);check(ud['matrix']['ebit']['total'],646);check(ud['matrix']['sales']['elimination'],0)
raw,rd=report(consolidate=False);check(rd['matrix']['sales']['total'],1150);check(rd['matrix']['total_cogs']['total'],-250)
branch_context=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=ust.ids))
branch_report=branch_context['somot.pnl.report'].create({'date_from':'2026-12-01','date_to':'2026-12-31','company_ids':[Command.set(ust.ids)]})
branch_report.action_generate();bd=json.loads(branch_report.totals_json);check(bd['matrix']['ebit']['total'],700)
print('PASS branch-only report reads its own intercompany bill without foreign invoice access; HO allocations require HO selection.')
print('PASS unit view retains internal purchase, repeat generation is idempotent and no accounting entry is created.')
refund_journal=E['account.journal'].search([('company_id','=',cwh.id),('type','=','sale')],limit=1)
refund=E['account.move'].with_company(cwh).create({'move_type':'out_refund','company_id':cwh.id,'journal_id':refund_journal.id,'partner_id':ust.partner_id.id,'invoice_date':D,'date':D,'invoice_line_ids':[Command.create({'product_id':product.id,'quantity':1,'price_unit':50,'tax_ids':[Command.clear()]})]});refund.action_post()
refund_bill=E['account.move'].search([('auto_invoice_id','=',refund.id)],limit=1);refund_bill.action_post()
rw,rdata=report();assert rdata['matched_internal_pairs']==2
check(rdata['matrix']['ebit']['total'],660);check(rdata['matrix']['sales'][str(cwh.id)],100)
print('PASS internal credit-note/refund pairs reverse signed sales and cost eliminations correctly.')
# Fractional allocations must preserve the cent at the full-group level.
entry(ho,[{'account_id':mgmt.id,'debit':.01,'analytic_distribution':{str(ust.somot_pnl_analytic_id.id):50,str(pio.somot_pnl_analytic_id.id):50}},{'account_id':ap.id,'partner_id':vendor.id,'credit':.01}])
cent,cd=report();check(cd['matrix']['ebit']['total'],659.99)
print('PASS full-group analytic allocation preserves rounding to the cent.')
entry(ho,[{'account_id':mgmt.id,'debit':90,'analytic_distribution':{str(ust.somot_pnl_analytic_id.id):50,str(cwh.somot_pnl_analytic_id.id):50}},{'account_id':ap.id,'partner_id':vendor.id,'credit':90}])
partial_env=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=(ho|rest).ids))
partial=partial_env['somot.pnl.report'].create({'date_from':'2026-12-01','date_to':'2026-12-31','company_ids':[Command.set((ho|rest).ids)]});partial.action_generate();pd=json.loads(partial.totals_json)
check(pd['matrix']['management_fee'][str(ho.id)],0);check(pd['matrix']['management_fee']['total'],-135.01)
print('PASS costs allocated to an unselected unit are not reassigned to HO; no unselected ledger is read.')
w.write({'consolidate':False});assert not w.generated_at and not w.report_html and not w.line_ids
# A late counterpart must not be silently eliminated; inventory assets require separate review.
late,lb=pair(20,'2027-01-15');asset,ab=pair(25,asset=True)
review,reviewdata=report();assert review.scope_status=='review'
assert any('different reporting periods' in msg for msg in reviewdata['issues'])
assert any('inventory/cost/tax review' in msg for msg in reviewdata['issues'])
print('PASS period mismatch and capitalized stock are flagged; no unsupported inventory profit elimination is guessed.')
# Missing management confirmations remain visible.
E['somot.revenue.firebase.source'].create({'name':'PNL PENDING SOURCE','company_id':rest.id,'branch_id':ust.id,'analytic_id':ust.somot_pnl_analytic_id.id,'date':D,'document_id':uuid.uuid4().hex})
review2,d2=report();assert any('no confirmed management contribution' in msg for msg in d2['issues'])
print('PASS unconfirmed sales create an explicit provisional-report warning.')
def rejects(fn,label):
 try:
  with env.cr.savepoint():fn()
 except (UserError,AccessError):print('PASS rejects:',label);return
 raise AssertionError('Expected rejection: '+label)
user=env['res.users'].sudo().create({'name':'PNL TEST READER','login':uuid.uuid4().hex,'company_id':ho.id,'company_ids':[Command.set((roots|ust|pio).ids)],'group_ids':[Command.set((env.ref('base.group_user')|env.ref('account.group_account_user')).ids)]})
other=env(user=user,context=dict(env.context,allowed_company_ids=(roots|ust|pio).ids))
rejects(lambda:other['somot.pnl.report'].browse(review.id).read(['report_html']),'another user reading a private report')
limited=env(user=env.ref('base.user_admin'),context=dict(env.context,allowed_company_ids=ust.ids))
rejects(lambda:limited['somot.pnl.report'].create({'date_from':D,'date_to':D,'company_ids':[Command.set(ho.ids)]}).action_generate(),'HO outside selected company scope')
print('PASS report and detail access stay within user and selected-company permissions.')
env.cr.rollback();print('All test sources and accounting documents rolled back.')

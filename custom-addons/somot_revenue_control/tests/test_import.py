import base64
from unittest.mock import patch
import io
import zipfile
import xml.etree.ElementTree as ET
from odoo.tests import TransactionCase, tagged, Form
from odoo import Command, fields
from odoo.exceptions import UserError
from ..parsers import parse_details, parse_summary

NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
def workbook(rows):
    root=ET.Element('{%s}worksheet'%NS);data=ET.SubElement(root,'{%s}sheetData'%NS)
    for row in rows:
        node=ET.SubElement(data,'{%s}row'%NS)
        for value in row:
            cell=ET.SubElement(node,'{%s}c'%NS)
            inline=ET.SubElement(cell,'{%s}is'%NS)
            ET.SubElement(inline,'{%s}t'%NS).text=str(value)
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:z.writestr('xl/worksheets/sheet.xml',ET.tostring(root))
    return buf.getvalue()

@tagged('post_install','-at_install')
class TestRevenueImport(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.root=cls.env.company.root_id
        cls.branch=cls.env['res.company'].create({'name':'Revenue Test Branch','parent_id':cls.root.id})
        plan=cls.env['account.analytic.plan'].create({'name':'Revenue test operating unit'})
        aa=cls.env['account.analytic.account'].create({'name':'Revenue Test Unit','plan_id':plan.id})
        cls.env['somot.revenue.branch.map'].create({'source_name':'TESTBR','company_id':cls.root.id,'branch_id':cls.branch.id,'analytic_id':aa.id})
        cls.detail_header=['Receipt ID','Created time','Customer','Branch','Subtotal','Discount','Discounted total','Paid']
        cls.detail_row=['R0001','06/11/2026 17:14','Guest','TESTBR','198.00','0','198.00','198.00']
        cls.summary_header=['DATE','BRANCH','DINE-IN','','','','','','','GRABFOOD','','','FOODPANDA','','','SHOPEE','','']
        cls.summary_columns=['','','GROSS SALE','DEDUCTION','CASH','BANK TRANSFER','CARD','CARD FEE','NET SALE','GROSS','DEDUCTION','NET SALE','GROSS','DEDUCTION','NET SALE','GROSS','DEDUCTION','NET SALE']
        cls.summary_row=['2026-11-06','TESTBR',318,2,100,198,20,2,316,100,30,70,80,20,60,90,30,60]

    def upload(self,kind,rows):
        wizard=self.env['somot.revenue.import.wizard'].create({'kind':kind,'company_id':self.root.id,
            'filename':'synthetic.xlsx','file_data':base64.b64encode(workbook(rows)),'is_sample':True,'bank_transfer_only':True})
        result=wizard.action_import()
        return self.env['somot.revenue.import'].browse(result['res_id'])

    def test_kiot_irregular_xlsx(self):
        result=parse_details(workbook([self.detail_header,self.detail_row]),'test.xlsx','kiot')
        self.assertEqual(result[0]['source_id'],'R0001')
        self.assertEqual(float(result[0]['amount']),198)

    def test_duplicate_ids_in_file(self):
        with self.assertRaises(ValueError):parse_details(workbook([self.detail_header,self.detail_row,self.detail_row]),'test.xlsx','kiot')

    def test_summary_six_channels(self):
        row=parse_summary(workbook([self.summary_header,self.summary_columns,self.summary_row]),'test.xlsx')[0]
        self.assertEqual(len(row['amounts']),6)
        self.assertEqual(float(row['amounts'][2][3]),18)

    def test_summary_bad_arithmetic(self):
        row=list(self.summary_row);row[8]=999
        with self.assertRaises(ValueError):parse_summary(workbook([self.summary_header,self.summary_columns,row]),'test.xlsx')

    def test_summary_swapped_platform_headers(self):
        header=list(self.summary_header);header[9],header[12]=header[12],header[9]
        with self.assertRaises(ValueError):parse_summary(workbook([header,self.summary_columns,self.summary_row]),'test.xlsx')

    def test_import_dedup_and_no_ledger(self):
        before=self.env['account.move'].search_count([])
        first=self.upload('kiot',[self.detail_header,self.detail_row])
        second=self.upload('kiot',[self.detail_header,self.detail_row])
        self.assertEqual(first,second)
        self.assertEqual(len(first.receipt_ids),1)
        self.assertEqual(self.env['account.move'].search_count([]),before)
        self.assertEqual(first.receipt_ids.created.hour,9)

    def test_unknown_alias_atomic(self):
        row=list(self.detail_row);row[3]='NO SUCH BRANCH'
        count=self.env['somot.revenue.import'].search_count([])
        with self.assertRaises(UserError):self.upload('kiot',[self.detail_header,row])
        self.assertEqual(self.env['somot.revenue.import'].search_count([]),count)

    def test_link_details_both_orders(self):
        detail=self.upload('kiot',[self.detail_header,self.detail_row])
        summary=self.upload('summary',[self.summary_header,self.summary_columns,self.summary_row])
        self.assertEqual(detail.receipt_ids.day_id,summary.day_ids)
        self.assertEqual(summary.day_ids.transfer_gap,0)
        summary.day_ids.action_approve()
        self.assertEqual(summary.day_ids.state,'approved')
        with self.assertRaises(UserError):summary.day_ids.action_accounting()

    def test_summary_waits_for_details(self):
        summary=self.upload('summary',[self.summary_header,self.summary_columns,self.summary_row])
        summary.day_ids.action_approve()
        self.assertEqual(summary.day_ids.state,'partial')
        transfer=summary.day_ids.expectation_ids.filtered(lambda e:e.channel=='bank_transfer')
        self.assertEqual(transfer.control_state,'waiting_details')
        self.assertTrue(all(e.control_state=='ready' for e in summary.day_ids.expectation_ids-transfer))

    def test_changed_receipt_rejected(self):
        self.upload('kiot',[self.detail_header,self.detail_row])
        row=list(self.detail_row);row[7]='199'
        with self.assertRaises(UserError),self.env.cr.savepoint():self.upload('kiot',[self.detail_header,row])


@tagged('post_install','-at_install')
class TestIndependentRevenueFlow(TransactionCase):
    def setUp(self):
        super().setUp()
        self.root=self.env.company.root_id
        self.branch=self.env['res.company'].create({'name':'Independent flow branch','parent_id':self.root.id})
        plan=self.env['account.analytic.plan'].create({'name':'Flow test unit'})
        self.aa=self.env['account.analytic.account'].create({'name':'Flow test branch','plan_id':plan.id})
        batch=self.env['somot.revenue.import'].create({'name':'Flow test','kind':'summary','company_id':self.root.id,
            'filename':'flow','file_data':base64.b64encode(b'flow'),'file_hash':'independent-flow-fixture','is_sample':False})
        self.day=self.env['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'date':'2026-09-13'})
        self.sources={}
        for channel,amount in [('cash',100),('bank_transfer',1080),('card',200),('grab',1000),('foodpanda',0),('shopee',0)]:
            self.sources[channel]=self.env['somot.revenue.expectation'].create({'day_id':self.day.id,'channel':channel,'expected_amount':amount})
        self.banks=self.env['account.journal'].search([('company_id','=',self.root.id),('type','=','bank')],limit=2)
        self.assertTrue(self.banks)

    def match(self,source,amount,journal=None):
        bank=self.env['account.bank.statement.line'].create({'journal_id':(journal or self.banks[0]).id,
            'date':self.day.date,'payment_ref':'Independent flow validation','amount':amount})
        control=self.env['somot.revenue.match'].create({'name':'Flow control','company_id':self.root.id,
            'bank_line_ids':[Command.set(bank.ids)],'line_ids':[Command.create({'expectation_id':source.id,'amount':amount})]})
        control.action_confirm()
        return control

    def test_missing_transfer_does_not_block_other_channels(self):
        self.day.action_approve()
        self.assertEqual(self.day.state,'partial')
        self.assertEqual(self.sources['bank_transfer'].control_state,'waiting_details')
        self.assertEqual(self.sources['cash'].control_state,'ready')
        control=self.match(self.sources['cash'],60)
        self.assertEqual(control.state,'confirmed')
        self.assertFalse(self.day.account_move_id)
        self.assertFalse(control.bank_line_ids.is_reconciled)

    def test_provisional_receipts_from_multiple_banks(self):
        self.day.action_approve();source=self.sources['grab']
        self.match(source,600,self.banks[0])
        self.match(source,600,self.banks[-1])
        self.assertEqual(source.matched_amount,1200)
        self.assertEqual(source.settlement_status,'waiting_amount')
        self.assertFalse(source.amount_confirmed)
        source.write({'final_amount':1200,'amount_note':'Final platform payout confirmed'})
        source.action_confirm_amount()
        self.assertEqual(source.settlement_status,'accounting_pending')
        self.assertEqual(source.remaining_amount,0)
        with self.assertRaises(UserError),self.env.cr.savepoint():self.match(source,1)

    def test_final_amount_cannot_hide_received_money(self):
        self.day.action_approve();source=self.sources['cash']
        self.match(source,80)
        source.write({'final_amount':70,'amount_note':'Incorrect final value'})
        with self.assertRaises(UserError):source.action_confirm_amount()

    def test_amount_adjustment_needs_note(self):
        source=self.sources['grab'];source.final_amount=900
        with self.assertRaises(UserError):source.action_confirm_amount()

    def test_warning_only_holds_platform_sources(self):
        self.day.warning='Check duplicated platform amounts'
        self.day.action_approve()
        self.assertEqual(self.sources['foodpanda'].control_state,'warning')
        self.assertEqual(self.sources['shopee'].control_state,'warning')
        self.assertEqual(self.sources['cash'].control_state,'ready')
        self.assertEqual(self.sources['grab'].control_state,'ready')

    def test_standalone_detail_can_match_before_summary(self):
        batch=self.env['somot.revenue.import'].create({'name':'Detail only','kind':'kiot','company_id':self.root.id,
            'filename':'detail','file_data':base64.b64encode(b'detail'),'file_hash':'standalone-detail','is_sample':False})
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':batch.id,'company_id':self.root.id,
            'branch_id':self.branch.id,'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'STANDALONE',
            'created':'2026-09-13 05:00:00','date':'2026-09-13','amount':198})
        bank=self.env['account.bank.statement.line'].create({'journal_id':self.banks[0].id,'date':receipt.date,
            'payment_ref':'Standalone receipt','amount':198})
        control=self.env['somot.revenue.match'].create({'name':'Standalone','company_id':self.root.id,
            'bank_line_ids':[Command.set(bank.ids)],'line_ids':[Command.create({'receipt_id':receipt.id,'amount':198})]})
        control.action_confirm()
        self.assertTrue(receipt.matched)
        self.assertFalse(receipt.day_id)

    def test_accounting_is_later_and_requires_final_amounts(self):
        self.sources['bank_transfer'].write({'expected_amount':0,'final_amount':0})
        self.day.action_approve()
        self.assertFalse(self.day.accounting_ready)
        with self.assertRaises(UserError):self.day.action_accounting()
        self.day.expectation_ids.action_confirm_amount()
        self.assertTrue(self.day.accounting_ready)
        self.assertEqual(self.day.action_accounting()['res_model'],'somot.revenue.accounting.wizard')

    def test_confirmed_amount_changes_require_reset(self):
        source=self.sources['cash'];source.action_confirm_amount()
        with self.assertRaises(UserError):source.final_amount=90
        source.action_reset_amount();source.write({'final_amount':90,'amount_note':'Revised deposit expected'})
        source.action_confirm_amount()
        self.assertEqual(source.final_amount,90)


@tagged('post_install','-at_install')
class TestOcaRevenueSourceLink(TransactionCase):
    def setUp(self):
        super().setUp()
        self.root=self.env.company.root_id
        self.branch=self.env['res.company'].search([('parent_id','=',self.root.id)],limit=1)
        self.aa=self.env['account.analytic.account'].search([],limit=1)
        batch=self.env['somot.revenue.import'].create({'name':'OCA source fixture','kind':'summary','company_id':self.root.id,
            'filename':'oca','file_data':base64.b64encode(b'oca'),'file_hash':'oca-source-fixture','is_sample':False})
        self.day=self.env['somot.revenue.day'].create({'batch_id':batch.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'date':'2026-07-04'})
        self.source=self.env['somot.revenue.expectation'].create({'day_id':self.day.id,'channel':'cash','expected_amount':100,
            'reviewed':True,'amount_confirmed':True,'final_amount':100})
        self.journals=self.env['account.journal'].search([('company_id','=',self.root.id),('type','=','bank')],limit=2)
        self.bank=self.make_bank(100)

    def make_bank(self,amount,journal=None):
        return self.env['account.bank.statement.line'].create({'journal_id':(journal or self.journals[0]).id,
            'date':self.day.date,'payment_ref':'OCA source-link test only','amount':amount})

    def allocate(self,bank,source,amount,kind='summary'):
        wizard=self.env['somot.revenue.bank.allocate'].create({'bank_line_id':bank.id,'source_type':kind,
            'expectation_id':source.id if kind=='summary' else False,'receipt_id':source.id if kind=='receipt' else False,'amount':amount})
        return wizard.action_allocate()

    def accounting_reconcile(self,bank,amount):
        channel=self.env['somot.revenue.channel'].search([('company_id','=',self.root.id),('code','=','cash')])
        journal=self.env['account.journal'].search([('company_id','=',self.root.id),('type','=','general')],limit=1)
        # Fictional opening/clearing entry only; no revenue or VAT inference.
        move=self.env['account.move'].create({'journal_id':journal.id,'date':self.day.date,'ref':'Test clearing only',
            'line_ids':[Command.create({'account_id':channel.clearing_account_id.id,'name':'Test source clearing','debit':amount}),
                        Command.create({'account_id':bank.journal_id.suspense_account_id.id,'name':'Test opening counterpart','credit':amount})]})
        move.action_post()
        clearing=move.line_ids.filtered(lambda l:l.account_id==channel.clearing_account_id)
        bank._add_account_move_line(clearing)
        self.assertTrue(bank.can_reconcile)
        bank.reconcile_bank_line()
        self.assertTrue(bank.is_reconciled)

    def test_source_page_inside_oca(self):
        data=self.env['account.bank.statement.line'].with_user(self.env.ref('base.user_admin')).get_view(
            self.env.ref('account_reconcile_oca.bank_statement_line_form_reconcile_view').id,'form')
        self.assertIn('somot_revenue_sources',data['arch'])
        self.assertIn('somot_pending_receipt_ids',data['arch'])
        self.assertIn('somot_pending_expected_ids',data['arch'])
        action=self.source.with_context(somot_bank_line_id=self.bank.id).action_allocate_from_bank()
        self.assertEqual(action['context']['default_bank_line_id'],self.bank.id)
        self.assertEqual(action['context']['default_expectation_id'],self.source.id)

    def test_oca_updates_revenue_and_unreconcile_reopens(self):
        self.allocate(self.bank,self.source,100)
        self.assertEqual(self.source.matched_amount,100)
        self.assertEqual(self.source.receiving_journal_ids,self.bank.journal_id)
        self.assertEqual(self.source.accounting_received_amount,0)
        self.assertEqual(self.source.settlement_status,'accounting_pending')
        self.accounting_reconcile(self.bank,100)
        self.assertEqual(self.source.accounting_received_amount,100)
        self.assertEqual(self.source.settlement_status,'received')
        self.assertIn(self.bank.journal_id.name,self.source.bank_receipt_detail)
        self.bank.unreconcile_bank_line()
        self.assertEqual(self.source.matched_amount,0)
        self.assertEqual(self.source.accounting_received_amount,0)
        self.assertFalse(self.source.receiving_journal_ids)
        self.assertEqual(self.source.settlement_status,'waiting')

    def test_multiple_receiving_banks(self):
        b1=self.make_bank(60,self.journals[0]);b2=self.make_bank(40,self.journals[-1])
        self.allocate(b1,self.source,60);self.allocate(b2,self.source,40)
        self.assertEqual(self.source.receiving_journal_ids,b1.journal_id|b2.journal_id)
        self.accounting_reconcile(b1,60)
        self.assertEqual(self.source.accounting_received_amount,60)
        self.assertEqual(self.source.settlement_status,'accounting_pending')
        self.accounting_reconcile(b2,40)
        self.assertEqual(self.source.accounting_received_amount,100)
        self.assertEqual(self.source.settlement_status,'received')

    def test_individual_receipt_link_and_clear(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'OCA-POS-1','created':'2026-07-04 04:00:00',
            'date':self.day.date,'amount':100})
        self.allocate(self.bank,receipt,100,'receipt')
        self.assertTrue(receipt.matched)
        self.assertFalse(receipt.accounting_reconciled)
        self.accounting_reconcile(self.bank,100)
        self.assertTrue(receipt.accounting_reconciled)
        self.assertEqual(receipt.receiving_journal_ids,self.bank.journal_id)
        self.bank.unreconcile_bank_line()
        self.assertFalse(receipt.matched)
        self.assertFalse(receipt.accounting_reconciled)

    def test_adding_source_never_posts_accounting(self):
        before=self.env['account.move'].search_count([])
        self.allocate(self.bank,self.source,100)
        self.assertEqual(before,self.env['account.move'].search_count([]))
        self.assertFalse(self.bank.is_reconciled)
        with self.assertRaises(UserError):self.allocate(self.bank,self.source,100)

    def test_provisional_source_is_not_falsely_complete(self):
        self.source.action_reset_amount()
        self.allocate(self.bank,self.source,100)
        self.accounting_reconcile(self.bank,100)
        self.assertEqual(self.source.settlement_status,'waiting_amount')
        self.assertEqual(self.source.accounting_received_amount,100)
        self.source.action_confirm_amount()
        self.assertEqual(self.source.settlement_status,'received')


    def test_allocation_wizard_form_defaults(self):
        model=self.env['somot.revenue.bank.allocate'].with_context(default_bank_line_id=self.bank.id,
            default_source_type='summary',default_expectation_id=self.source.id)
        with Form(model) as form:
            self.assertEqual(form.amount,100)
        wizard=form.record
        wizard.action_allocate()
        self.assertEqual(self.source.matched_amount,100)


    def test_partial_card_progress_and_no_duplicate_candidates(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'DRAFT-UI-1','created':'2026-07-04 04:00:00',
            'date':self.day.date,'amount':40})
        self.allocate(self.bank,receipt,40,'receipt')
        self.bank.invalidate_recordset()
        self.assertEqual(self.bank.somot_allocation_state,'draft')
        self.assertEqual(self.bank.somot_allocated_amount,40)
        self.assertEqual(self.bank.somot_unallocated_amount,60)
        self.assertNotIn(receipt,self.bank.somot_pending_receipt_ids)
        self.assertTrue(receipt.has_draft_allocation)
        self.assertIn(self.bank.journal_id.name,receipt.draft_allocation_label)
        other=self.make_bank(100)
        with self.assertRaises(UserError):self.allocate(other,receipt,40,'receipt')
        allocation=self.bank.somot_allocation_ids
        allocation.action_somot_remove()
        self.bank.invalidate_recordset()
        self.assertEqual(self.bank.somot_allocation_state,'empty')
        self.assertIn(receipt,self.bank.somot_pending_receipt_ids)

    def test_card_completed_status_and_badge_view(self):
        self.allocate(self.bank,self.source,100)
        self.bank.invalidate_recordset()
        self.assertEqual(self.bank.somot_allocation_state,'linked')
        self.accounting_reconcile(self.bank,100)
        self.bank.invalidate_recordset()
        self.assertEqual(self.bank.somot_allocation_state,'done')
        self.bank.unreconcile_bank_line();self.bank.invalidate_recordset()
        self.assertEqual(self.bank.somot_allocation_state,'ready')
        kanban=self.env['account.bank.statement.line'].with_user(self.env.ref('base.user_admin')).get_view(
            self.env.ref('account_reconcile_oca.bank_statement_line_reconcile_view').id,'kanban')['arch']
        self.assertIn('somot_allocation_state',kanban)
        self.assertIn('somot_unallocated_amount',kanban)


    def test_direct_reconcile_without_revenue_journal(self):
        self.allocate(self.bank,self.source,100)
        self.bank.reconcile_bank_line()
        self.assertTrue(self.bank.is_reconciled)
        self.assertFalse(self.day.account_move_id)
        channel=self.env['somot.revenue.channel'].search([('company_id','=',self.root.id),('code','=','cash')])
        counterparts=self.bank.move_id.line_ids.filtered(lambda l:l.account_id==channel.clearing_account_id)
        self.assertEqual(sum(counterparts.mapped('credit')),100)
        self.assertFalse(self.bank.move_id.line_ids.filtered(lambda l:l.account_id.account_type in ('income','income_other')))
        self.assertEqual(self.source.settlement_status,'received')
        self.bank.unreconcile_bank_line()
        self.assertEqual(self.source.matched_amount,0)

    def test_direct_reconcile_keep_mode(self):
        self.bank.journal_id.reconcile_mode='keep'
        self.bank.journal_id.suspense_account_id.reconcile=True
        self.allocate(self.bank,self.source,100)
        self.bank.reconcile_bank_line()
        self.assertTrue(self.bank.is_reconciled)
        self.assertFalse(self.day.account_move_id)

    def test_direct_reconcile_matches_posted_source(self):
        channel=self.env['somot.revenue.channel'].search([('company_id','=',self.root.id),('code','=','cash')])
        journal=self.env['account.journal'].search([('company_id','=',self.root.id),('type','=','general')],limit=1)
        move=self.env['account.move'].create({'journal_id':journal.id,'date':self.day.date,'ref':'Posted source test',
            'line_ids':[Command.create({'account_id':channel.clearing_account_id.id,'debit':100,'name':'Source debit'}),
                        Command.create({'account_id':self.bank.journal_id.suspense_account_id.id,'credit':100,'name':'Source counterpart'})]})
        move.action_post();self.day.account_move_id=move
        self.allocate(self.bank,self.source,100)
        self.bank.reconcile_bank_line()
        self.assertTrue(self.bank.is_reconciled)
        source_line=move.line_ids.filtered(lambda l:l.account_id==channel.clearing_account_id)
        self.assertEqual(source_line.amount_residual,0)

    def test_partial_allocation_does_not_enable_direct_reconcile(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'DIRECT-PARTIAL','created':'2026-07-04 04:00:00',
            'date':self.day.date,'amount':40})
        self.allocate(self.bank,receipt,40,'receipt')
        self.bank.invalidate_recordset()
        self.assertFalse(self.bank.somot_sources_reconcile_ready)
        with self.assertRaises(UserError):self.bank._prepare_somot_clearing_reconciliation()


    def test_direct_reconcile_multiple_source_channels(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'DIRECT-MIXED','created':'2026-07-04 04:00:00',
            'date':self.day.date,'amount':40})
        self.allocate(self.bank,receipt,40,'receipt')
        self.allocate(self.bank,self.source,60)
        self.bank.reconcile_bank_line()
        self.assertTrue(self.bank.is_reconciled)
        self.assertTrue(receipt.accounting_reconciled)
        self.assertEqual(self.source.accounting_received_amount,60)
        self.assertEqual(self.source.settlement_status,'partial')
        configs=self.env['somot.revenue.channel'].search([('company_id','=',self.root.id),('code','in',['cash','bank_transfer'])])
        for code,amount in [('cash',60),('bank_transfer',40)]:
            account=configs.filtered(lambda c:c.code==code).clearing_account_id
            self.assertEqual(sum(self.bank.move_id.line_ids.filtered(lambda l:l.account_id==account).mapped('credit')),amount)


    def test_suggested_transfer_link_revalidates_and_does_not_post(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'MATCH-987654','created':'2026-07-04 04:00:00',
            'date':self.day.date,'amount':100})
        self.bank.payment_ref='Transfer MATCH-987654'
        ranked=self.bank._somot_ranked_receipts()
        self.assertIn(receipt.id,[r.id for r,_,_ in ranked])
        self.assertTrue(next(ref for r,ref,_ in ranked if r==receipt))
        contextual=receipt.with_context(somot_bank_line_id=self.bank.id)
        self.assertEqual(contextual.somot_suggestion_level,'Strong match')
        contextual.action_somot_link_suggestion()
        self.assertFalse(self.bank.is_reconciled)
        self.assertTrue(receipt.matched)
        other=self.make_bank(100)
        self.assertNotIn(receipt.id,[r.id for r,_,_ in other._somot_ranked_receipts()])
        with self.assertRaises(UserError):
            receipt.with_context(somot_bank_line_id=other.id).action_somot_link_suggestion()

    def test_suggestions_reject_old_wrong_amount_and_flag_ambiguity(self):
        def receipt(code,amount=100,date='2026-07-04'):
            return self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
                'analytic_id':self.aa.id,'source_kind':'kiot','source_id':code,'created':'2026-07-04 04:00:00','date':date,'amount':amount})
        first=receipt('SUGGEST-12345'); second=receipt('SUGGEST-67890')
        old=receipt('SUGGEST-OLD','100','2026-06-01'); wrong=receipt('SUGGEST-WRONG',99)
        ids=[r.id for r,_,_ in self.bank._somot_ranked_receipts()]
        self.assertIn(first.id,ids); self.assertIn(second.id,ids)
        self.assertNotIn(old.id,ids); self.assertNotIn(wrong.id,ids)
        self.assertEqual(first.with_context(somot_bank_line_id=self.bank.id).somot_suggestion_level,'Possible match')
        self.assertFalse(self.bank.is_reconciled)


    def test_workbench_cross_bank_and_reconcile(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'WB-987654','created':'2026-07-04 04:00:00','date':self.day.date,'amount':100})
        second=self.make_bank(200,self.journals[-1])
        data=receipt.workbench_detail()
        self.assertIn(self.bank.id,[b['id'] for b in data['candidates']])
        self.assertIn(second.id,[b['id'] for b in data['candidates']])
        self.assertFalse(receipt.allocation_ids)
        listing=self.env['somot.revenue.receipt'].workbench_sources({'query':'WB-987654'})
        self.assertEqual(listing['total'],1)
        receipt.workbench_link(self.bank.id)
        detail=receipt.workbench_detail()
        self.assertFalse(detail['can_link'])
        self.assertEqual(detail['source']['state'],'Fully linked')
        self.assertTrue(detail['links'][0]['ready'])
        self.assertFalse(self.bank.is_reconciled)
        receipt.workbench_reconcile(self.bank.id)
        self.assertTrue(self.bank.is_reconciled)
        self.assertEqual(receipt.workbench_detail()['source']['state'],'Reconciled')
        with self.assertRaises(UserError): receipt.workbench_unlink(receipt.allocation_ids.id)

    def test_workbench_combined_bank_and_unlink(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'WB-COMBINED','created':'2026-07-04 04:00:00','date':self.day.date,'amount':40})
        receipt.workbench_link(self.bank.id)
        detail=receipt.workbench_detail()
        self.assertEqual(detail['source']['state'],'In progress')
        self.assertFalse(detail['links'][0]['ready'])
        with self.assertRaises(UserError): receipt.workbench_reconcile(self.bank.id)
        with self.assertRaises(UserError): receipt.workbench_link(self.make_bank(40).id)
        receipt.workbench_unlink(receipt.allocation_ids.id)
        self.assertEqual(receipt.workbench_detail()['source']['state'],'Not received')
        self.assertFalse(self.bank.is_reconciled)

    def test_workbench_date_window_and_foreign_bank_search(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'WB-OLDER','created':'2026-07-04 04:00:00','date':self.day.date,'amount':100})
        old=self.make_bank(100);old.date='2026-06-01';old.payment_ref='WB OLDER BANK UNIQUE'
        self.assertNotIn(old.id,[b['id'] for b in receipt.workbench_detail()['candidates']])
        results=receipt.workbench_detail(query='WB OLDER BANK UNIQUE',all_dates=True)
        self.assertEqual([b['id'] for b in results['candidates']],[old.id])


    def test_workbench_source_filters(self):
        receipt=self.env['somot.revenue.receipt'].create({'batch_id':self.day.batch_id.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_kind':'kiot','source_id':'FILTER-UNIQUE','created':'2026-07-04 04:00:00','date':self.day.date,'amount':100})
        model=self.env['somot.revenue.receipt']
        self.assertEqual(model.workbench_sources({'query':'FILTER-UNIQUE','branch':self.branch.id,'start':'2026-07-04','end':'2026-07-04'})['total'],1)
        self.assertEqual(model.workbench_sources({'query':'FILTER-UNIQUE','start':'2026-07-05'})['total'],0)
        self.assertEqual(model.workbench_sources({'query':'FILTER-UNIQUE','end':'2026-07-03'})['total'],0)

    def test_settlement_workbench_partial_across_banks(self):
        first=self.make_bank(40,self.journals[0]);second=self.make_bank(60,self.journals[-1])
        self.source.workbench_link(first.id)
        data=self.source.workbench_detail()
        self.assertEqual(data['source']['remaining'],60)
        self.assertEqual(data['source']['state'],'Partially received')
        self.assertTrue(data['can_link'])
        self.source.workbench_link(second.id)
        self.assertEqual(self.source.workbench_detail()['source']['remaining'],0)
        self.assertFalse(self.source.workbench_detail()['can_link'])
        self.assertEqual(self.source.matched_amount,100)
        self.assertFalse(first.is_reconciled)
        listing=self.env['somot.revenue.expectation'].workbench_sources({'branch':self.branch.id,'start':'2026-07-04','end':'2026-07-04','status':'linked'})
        self.assertIn(self.source.id,[r['id'] for r in listing['rows']])


    def _firebase_fixture(self,channel='dinein',date='2026-07-05'):
        mapping=self.env['somot.revenue.branch.map'].search([('company_id','=',self.root.id),('branch_id','=',self.branch.id)],limit=1)
        if not mapping:
            mapping=self.env['somot.revenue.branch.map'].create({'company_id':self.root.id,'branch_id':self.branch.id,'analytic_id':self.aa.id,'source_name':'Firebase fixture'})
        row={'_document_id':'TEST_'+channel+'_'+date,'branchId':mapping.source_name,'channelId':channel,'date':date,
            'financials':{'gross':100,'net':100,'totalDeductions':0},'breakdown':{'deductions':{},'incomes':{}},
            'paymentMethods':{'cash':30,'bankTransfer':50,'bankCard':20}}
        return mapping,row

    def test_firebase_draft_idempotence_and_safe_update(self):
        model=self.env['somot.revenue.firebase.source'];mapping,row=self._firebase_fixture()
        source=model._stage(row,mapping);source.action_import()
        day=source.day_id
        self.assertEqual(len(day.expectation_ids),3)
        self.assertEqual(sum(day.expectation_ids.mapped('expected_amount')),100)
        self.assertFalse(day.account_move_id)
        self.assertEqual(model._stage(row,mapping),source)
        row['financials']={'gross':110,'net':110,'totalDeductions':0};row['paymentMethods']['cash']=40
        model._stage(row,mapping)
        self.assertEqual(source.state,'changed')
        self.assertEqual(day.dine_gross,100)
        source.action_import();self.assertEqual(day.dine_gross,110)
        self.assertEqual(sum(day.expectation_ids.mapped('expected_amount')),110)

    def test_firebase_mapping_no_double_commission_and_missing_payments(self):
        from ..firebase_sales import normalize
        mapping,row=self._firebase_fixture('grabfood')
        row['financials']={'gross':100,'net':75,'totalDeductions':25}
        row['breakdown']['deductions']={'commission':15,'channelCommission':10,'marketingSuccessFee':5,'adsFee':4,'merchantDiscount':6,'merchantProductDiscount':6}
        data=normalize(row)
        self.assertEqual(data['commission'],10)
        self.assertEqual(data['marketing'],9)
        self.assertEqual(data['sales_expense'],6)
        self.assertFalse(data['issues'])
        mapping,row=self._firebase_fixture();row.pop('paymentMethods')
        data=normalize(row)
        self.assertEqual(data['settlements'],[])
        self.assertEqual(len([x for x in data['issues'] if 'Missing payment' in x]),3)

    def test_firebase_reviewed_or_linked_day_not_overwritten(self):
        model=self.env['somot.revenue.firebase.source'];mapping,row=self._firebase_fixture()
        source=model._stage(row,mapping);source.action_import();source.review_note='checked';source.action_review()
        source.day_id.state='partial'
        row['financials']['gross']=120
        model._stage(row,mapping)
        self.assertFalse(source.reviewed)
        with self.assertRaises(UserError):source.action_import()
        self.assertEqual(source.day_id.dine_gross,100)

    def test_firebase_unresolved_checks_block_review_and_accounting(self):
        model=self.env['somot.revenue.firebase.source'];mapping,row=self._firebase_fixture('foodpanda')
        row['financials']={'gross':100,'net':90,'totalDeductions':10};row['breakdown']['deductions']={'unmappedFee':10}
        source=model._stage(row,mapping);source.action_import();source.review_note='not yet classified'
        with self.assertRaises(UserError):source.action_review()
        wizard=self.env['somot.revenue.accounting.wizard'].create({'day_id':source.day_id.id,
            'journal_id':self.env['account.journal'].search([('type','=','general'),('company_id','=',self.root.id)],limit=1).id,'review_note':'test'})
        with self.assertRaises(UserError):wizard.action_create()
        self.assertFalse(source.day_id.account_move_id)

    def test_firebase_file_import_day_cannot_be_duplicated(self):
        mapping,row=self._firebase_fixture(date='2026-07-04')
        source=self.env['somot.revenue.firebase.source']._stage(row,mapping)
        with self.assertRaises(UserError):source.action_import()
        self.assertFalse(source.day_id)


    def test_daily_hub_preview_import_opens_day(self):
        mapping,row=self._firebase_fixture()
        source=self.env['somot.revenue.firebase.source']._stage(row,mapping)
        wizard=self.env['somot.revenue.firebase.sync'].create({'company_id':self.root.id,'branch_id':self.branch.id,
            'date_from':row['date'],'date_to':row['date'],'preview_complete':True,'preview_source_ids':[Command.set(source.ids)]})
        wizard.preview_scope=wizard._preview_scope_key(source)
        action=wizard.action_import_preview()
        self.assertEqual(action['res_model'],'somot.revenue.day')
        self.assertEqual(action['res_id'],source.day_id.id)
        self.assertFalse(source.day_id.account_move_id)
        scoped=source.day_id.action_open_matching()
        self.assertEqual(scoped['params']['branch_id'],self.branch.id)
        self.assertEqual(scoped['params']['date'],row['date'])

    def test_daily_hub_changed_selection_requires_preview(self):
        mapping,row=self._firebase_fixture()
        source=self.env['somot.revenue.firebase.source']._stage(row,mapping)
        wizard=self.env['somot.revenue.firebase.sync'].create({'company_id':self.root.id,'branch_id':self.branch.id,
            'date_from':'2026-08-01','date_to':'2026-08-02','preview_complete':True,'preview_scope':'%s:%s:%s' % (self.branch.id,row['date'],row['date']),'preview_source_ids':[Command.set(source.ids)]})
        with self.assertRaises(UserError):wizard.action_import_preview()
        self.assertFalse(source.day_id)

    def test_daily_hub_transfer_import_cannot_import_summary(self):
        action=self.day.action_import_transfer_file()
        self.assertEqual(action['context']['default_revenue_day_id'],self.day.id)
        self.assertTrue(action['context']['default_transfer_only'])
        wizard=self.env['somot.revenue.import.wizard'].create({'company_id':self.root.id,'kind':'summary',
            'filename':'not_allowed.xlsx','file_data':base64.b64encode(b'not an import'),'transfer_only':True,
            'revenue_day_id':self.day.id,'is_sample':self.day.is_sample})
        with self.assertRaises(UserError):wizard.action_import()


    def test_management_confirmation_branch_totals_no_accounting(self):
        mapping,row=self._firebase_fixture()
        source=self.env['somot.revenue.firebase.source']._stage(row,mapping)
        before=self.env['account.move'].search_count([])
        source.action_confirm_management()
        record=source.management_ids
        self.assertEqual(record.branch_id,self.branch)
        self.assertEqual(record.net_sales,100)
        self.assertEqual(record.expected_receipts,100)
        self.assertEqual(record.state,'confirmed')
        self.assertEqual(self.env['account.move'].search_count([]),before)
        self.assertFalse(self.bank.is_reconciled)
        source.action_confirm_management()
        self.assertEqual(len(source.management_ids),1)
        self.assertEqual(sum(source.management_ids.filtered(lambda r:r.state=='confirmed').mapped('net_sales')),100)

    def test_management_foodpanda_tax_is_branch_sales_expense(self):
        mapping,row=self._firebase_fixture('foodpanda')
        row['financials']={'gross':100,'net':70,'totalDeductions':30}
        row['breakdown']['deductions']={'commission':10,'adsFee':5,'discount':7,'tax':8}
        source=self.env['somot.revenue.firebase.source']._stage(row,mapping)
        source.action_confirm_management()
        self.assertEqual(source.management_ids.net_sales,90)
        self.assertEqual(source.management_ids.marketing,5)
        self.assertEqual(source.management_ids.sales_expense,15)
        self.assertEqual(source.management_ids.expected_receipts,70)
        self.assertFalse(source.issue_text)
        self.assertEqual(source.tax_pending,0)

    def test_management_changed_source_preserves_confirmed_snapshot(self):
        mapping,row=self._firebase_fixture()
        model=self.env['somot.revenue.firebase.source'];source=model._stage(row,mapping)
        source.action_confirm_management()
        row['financials']['gross']=120
        model._stage(row,mapping)
        self.assertEqual(source.state,'changed')
        self.assertEqual(source.management_ids.net_sales,100)
        with self.assertRaises(UserError):source.action_confirm_management()
        with self.assertRaises(UserError):source.action_import()
        source.review_note='Correct the changed source';source.action_reopen_management()
        self.assertEqual(source.management_ids.state,'void')
        self.assertFalse(source.reviewed)

    def test_management_day_confirms_eligible_sources_only(self):
        mapping,row=self._firebase_fixture()
        model=self.env['somot.revenue.firebase.source'];good=model._stage(row,mapping);good.action_import()
        mapping,badrow=self._firebase_fixture('grabfood')
        badrow['reconciliation']={'difference':5}
        bad=model._stage(badrow,mapping);bad.action_import()
        good.day_id.action_confirm_management()
        self.assertTrue(good.management_confirmed)
        self.assertFalse(bad.management_confirmed)
        self.assertTrue(bad.issue_text)
        self.assertFalse(good.day_id.account_move_id)


    def test_account_dashboard_card_uses_confirmed_revenue_without_posting(self):
        from odoo import fields
        today=fields.Date.context_today(self.env['account.journal'])
        mapping,row=self._firebase_fixture(date=str(today))
        source=self.env['somot.revenue.firebase.source']._stage(row,mapping)
        journal=self.env['account.journal'].search([('type','=','sale'),('company_id','child_of',self.root.id)],order='sequence,id',limit=1)
        self.assertTrue(journal)
        before=journal.somot_revenue_summary.get('net_sales',0)
        source.action_confirm_management()
        journal.invalidate_recordset(['somot_revenue_summary','somot_revenue_card'])
        summary=journal.somot_revenue_summary
        self.assertTrue(journal.somot_revenue_card)
        self.assertAlmostEqual(summary['net_sales']-before,100)
        self.assertIn('net_sales_display',summary)
        self.assertEqual(summary['posted_net_sales'],0)
        self.assertFalse(source.day_id.account_move_id)
        self.assertFalse(self.bank.is_reconciled)

    def test_account_dashboard_revenue_card_view_preserves_other_journal_cards(self):
        view=self.env['account.journal'].with_user(self.env.ref('base.user_admin')).get_view(
            view_id=self.env.ref('account.account_journal_dashboard_kanban_view').id,view_type='kanban')
        self.assertIn('So Mot Revenue',view['arch'])
        self.assertIn('JournalBodyBank',view['arch'])
        self.assertIn('JournalBodySalePurchase',view['arch'])
        self.assertIn('somot_revenue_card',view['arch'])


    def test_firebase_actual_ayala_unimart_aliases_resolve_to_standard_branches(self):
        self.env['somot.revenue.branch.map'].setup_defaults()
        for alias,canonical in [('Ayala Cloverleaf','Ayala Mall'),('Unimart Capitol','Unimart')]:
            mapping=self.env['somot.revenue.branch.map'].resolve(alias,self.root)
            self.assertEqual(mapping.branch_id.name,canonical)
            self.assertEqual(mapping.source_name,alias)
            self.assertEqual(mapping.company_id,self.root)


@tagged('post_install','-at_install')
class TestFirebaseBatchSync(TransactionCase):
    def setUp(self):
        super().setUp()
        self.root=self.env['res.company'].create({'name':'Firebase batch test root'})
        self.branch=self.env['res.company'].create({'name':'Firebase batch first branch','parent_id':self.root.id})
        self.env=self.env(context=dict(self.env.context,allowed_company_ids=[self.root.id,self.branch.id]))
        plan=self.env['account.analytic.plan'].create({'name':'Firebase test plan'})
        self.aa=self.env['account.analytic.account'].create({'name':'Firebase test unit','plan_id':plan.id,'company_id':self.root.id})

    def _firebase_fixture(self,date):
        mapping=self.env['somot.revenue.branch.map'].create({'company_id':self.root.id,'branch_id':self.branch.id,
            'analytic_id':self.aa.id,'source_name':'Firebase first source'})
        row={'_document_id':'TEST_FIRST_2099','branchId':mapping.source_name,'channelId':'dinein','date':date,
            'financials':{'gross':100,'net':100,'totalDeductions':0},'breakdown':{'deductions':{},'incomes':{}},
            'paymentMethods':{'cash':30,'bankTransfer':50,'bankCard':20}}
        return mapping,row

    def _all_sync_fixture(self):
        mapping,row=self._firebase_fixture(date='2099-01-05')
        branch=self.env['res.company'].create({'name':'Firebase second branch','parent_id':self.root.id})
        other=self.env['somot.revenue.branch.map'].create({'company_id':self.root.id,'branch_id':branch.id,
            'analytic_id':mapping.analytic_id.id,'source_name':'Firebase second source'})
        other_row=dict(row,branchId=other.source_name,_document_id='TEST_SECOND_2099')
        wizard=self.env['somot.revenue.firebase.sync'].create({'company_id':self.root.id,'sync_scope':'all',
            'date_from':row['date'],'date_to':row['date']})
        def fetch(name,*args):
            return [row] if name==mapping.source_name else [other_row] if name==other.source_name else []
        return wizard,mapping,other,fetch

    def test_firebase_all_branches_preview_import_idempotence(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):
            wizard.action_preview()
            self.assertEqual(wizard.preview_source_ids.branch_id,mapping.branch_id|other.branch_id)
            ids=wizard.preview_source_ids.ids
            wizard.action_preview()
            self.assertEqual(wizard.preview_source_ids.ids,ids)
        wizard.action_import_preview()
        days=wizard.preview_source_ids.day_id
        self.assertEqual(len(days),2)
        self.assertFalse(days.account_move_id)
        wizard.action_import_preview()
        self.assertEqual(wizard.preview_source_ids.day_id,days)

    def test_firebase_all_branches_failed_fetch_stages_nothing(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        def failed(name,*args):
            if name==other.source_name:raise RuntimeError('Synthetic connection failure')
            return fetch(name,*args)
        before=self.env['somot.revenue.firebase.source'].search_count([])
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=failed):
            with self.assertRaises(UserError):wizard.action_preview()
        self.assertEqual(self.env['somot.revenue.firebase.source'].search_count([]),before)
        self.assertFalse(wizard.preview_complete)

    def test_firebase_all_branches_scope_change_rejected(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):wizard.action_preview()
        wizard.write({'sync_scope':'single','branch_id':mapping.branch_id.id})
        with self.assertRaises(UserError):wizard.action_import_preview()
        self.assertFalse(wizard.preview_source_ids.day_id)

    def test_firebase_all_branches_mapping_change_rejected(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):wizard.action_preview()
        other.active=False
        with self.assertRaises(UserError):wizard.action_import_preview()
        self.assertFalse(wizard.preview_source_ids.day_id)

    def test_firebase_single_branch_still_supported(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        wizard.write({'sync_scope':'single','branch_id':mapping.branch_id.id})
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):wizard.action_preview()
        self.assertEqual(wizard.preview_source_ids.branch_id,mapping.branch_id)
        wizard.action_import_preview()
        self.assertEqual(len(wizard.preview_source_ids.day_id),1)
        self.assertFalse(wizard.preview_source_ids.day_id.account_move_id)

    def test_firebase_single_date_change_rejected(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        wizard.write({'sync_scope':'single','branch_id':mapping.branch_id.id})
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):wizard.action_preview()
        wizard.date_to='2099-01-06'
        with self.assertRaises(UserError):wizard.action_import_preview()
        self.assertFalse(wizard.preview_source_ids.day_id)

    def test_firebase_all_scope_respects_branch_access(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        user=self.env['res.users'].create({'name':'Firebase limited tester','login':'firebase_batch_limited_test',
            'company_id':mapping.branch_id.id,'company_ids':[Command.set(mapping.branch_id.ids)],
            'group_ids':[Command.link(self.env.ref('account.group_account_user').id)]})
        scoped=self.env['somot.revenue.firebase.sync'].with_user(user).with_context(allowed_company_ids=mapping.branch_id.ids).create({
            'company_id':self.root.id,'sync_scope':'all','date_from':'2099-01-05','date_to':'2099-01-05'})
        self.assertEqual(scoped._sync_mappings(),mapping.with_env(scoped.env))
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):scoped.action_preview()
        self.assertEqual(scoped.preview_source_ids.branch_id,mapping.branch_id.with_env(scoped.env))

    def test_firebase_permitted_root_can_differ_from_active_company(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        head=self.env['res.company'].create({'name':'Firebase separate head office'})
        user=self.env['res.users'].create({'name':'Firebase head office tester','login':'firebase_head_office_test',
            'company_id':head.id,'company_ids':[Command.set([head.id,self.root.id])],
            'group_ids':[Command.link(self.env.ref('account.group_account_user').id)]})
        model=self.env['somot.revenue.firebase.sync'].with_user(user).with_context(allowed_company_ids=[head.id])
        self.assertEqual(model._default_sync_company(),self.root.with_env(model.env))
        scoped=model.create({'company_id':self.root.id,'sync_scope':'all','date_from':'2099-01-05','date_to':'2099-01-05'})
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):scoped.action_preview()
        self.assertEqual(len(scoped._sync_wizard_context().preview_source_ids),2)
        scoped.action_import_preview()
        self.assertEqual(len(scoped._sync_wizard_context().preview_source_ids.day_id),2)

    def test_firebase_unpermitted_root_rejected(self):
        wizard,mapping,other,fetch=self._all_sync_fixture()
        head=self.env['res.company'].create({'name':'Firebase unrelated head office'})
        user=self.env['res.users'].create({'name':'Firebase unauthorized tester','login':'firebase_unauthorized_test',
            'company_id':head.id,'company_ids':[Command.set(head.ids)],
            'group_ids':[Command.link(self.env.ref('account.group_account_user').id)]})
        with self.assertRaises(UserError):wizard.with_user(user).with_context(allowed_company_ids=head.ids)._sync_wizard_context()

    def _single_sync(self):
        wizard, mapping, other, fetch = self._all_sync_fixture()
        wizard.write({'sync_scope':'single', 'branch_id':mapping.branch_id.id})
        today = fetch(mapping.source_name)[0]
        earlier = dict(today, _document_id='EARLIER', date='2098-12-22')
        return wizard, mapping, today, earlier

    def _preview_rows(self, wizard, rows):
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales', return_value=rows) as fetch:
            wizard.action_preview()
            return fetch

    def test_firebase_lookback_boundary_retries_and_new_wizard(self):
        wizard, mapping, today, earlier = self._single_sync()
        rows = [today, earlier, dict(earlier)]
        fetch = self._preview_rows(wizard, rows)
        fetch.assert_called_once_with(mapping.source_name, '2098-12-22', '2099-01-05')
        first = wizard.preview_source_ids
        self.assertEqual(len(first), 2)
        self.assertEqual(first.filtered('late_arrival').document_id, 'EARLIER')
        self.assertIn('1 earlier', wizard.lookback_note)
        self.assertFalse(first.day_id)
        self._preview_rows(wizard, rows)
        self.assertEqual(first, wizard.preview_source_ids)
        reopened = self.env[wizard._name].create(dict(company_id=self.root.id, branch_id=self.branch.id,
                                                      date_from=wizard.date_from, date_to=wizard.date_to))
        self._preview_rows(reopened, rows)
        self.assertEqual(first, reopened.preview_source_ids)
        reopened.action_import_preview()
        original = (first.day_id.ids, first.management_ids.ids, first.day_id.expectation_ids.ids)
        self.assertEqual([len(ids) for ids in original], [2, 2, 6])
        wizard.action_import_preview()
        self._preview_rows(wizard, rows)
        self.assertEqual(wizard.preview_source_ids.document_id, today['_document_id'])
        wizard.action_import_preview()
        self.assertEqual((first.day_id.ids, first.management_ids.ids, first.day_id.expectation_ids.ids), original)
        self.assertFalse(first.day_id.account_move_id)

    def test_firebase_lookback_only_missing_channel_confirms(self):
        wizard, mapping, today, earlier = self._single_sync()
        Source = self.env['somot.revenue.firebase.source']
        sibling_row = dict(earlier, _document_id='SIBLING', channelId='foodpanda')
        sibling = Source._stage(sibling_row, mapping)
        sibling.action_import()
        day = sibling.day_id
        prior_pending = Source._stage(dict(earlier, date='2098-12-23', _document_id='PREV'), mapping)
        self._preview_rows(wizard, [earlier, sibling_row])
        self.assertEqual(wizard.preview_source_ids.document_id, 'EARLIER')
        wizard.action_import_preview()
        self.assertEqual(wizard.preview_source_ids.day_id, day)
        self.assertEqual(len(day.firebase_source_ids), 2)
        self.assertEqual(day.management_ids.source_id, wizard.preview_source_ids)
        self.assertFalse(sibling.reviewed or prior_pending.reviewed)
        self.assertEqual(prior_pending.state, 'preview')
        self.assertFalse(day.account_move_id)

    def test_firebase_lookback_preserves_changed_missing_and_reviewed(self):
        wizard, mapping, today, earlier = self._single_sync()
        Source = self.env['somot.revenue.firebase.source']
        source = Source._stage(earlier, mapping)
        source.action_confirm_management()
        source.day_id.state = 'partial'
        raw = source.source_json
        self._preview_rows(wizard, [today, dict(earlier, financials=dict(earlier['financials'], gross=160)),
                                    dict(earlier, channelId='foodpanda', _document_id='LATE_FP')])
        self.assertIn('source changed', wizard.lookback_note)
        self.assertIn('existing day needs review', wizard.lookback_note)
        self.assertEqual(wizard.preview_source_ids.document_id, today['_document_id'])
        self._preview_rows(wizard, [today])
        self.assertEqual(source.source_json, raw)
        self.assertEqual(source.state, 'imported')
        self.assertTrue(source.reviewed)
        self.assertFalse(source.incoming_json)
        self.assertEqual(source.management_ids.expected_receipts, 100)

    def test_firebase_lookback_ambiguous_ids_and_aliases(self):
        wizard, mapping, today, earlier = self._single_sync()
        alias = self.env['somot.revenue.branch.map'].create(dict(company_id=self.root.id,
            branch_id=mapping.branch_id.id, analytic_id=mapping.analytic_id.id, source_name='Same outlet'))
        duplicate = dict(earlier, _document_id='OTHER_ID', branchId=alias.source_name)
        def fetch(name, *args):
            return [today, earlier] if name == mapping.source_name else [duplicate]
        with patch('odoo.addons.somot_revenue_control.models.firebase_sync.fetch_sales',side_effect=fetch):
            wizard.action_preview()
        self.assertIn('conflicting IDs', wizard.lookback_note)
        self.assertEqual(wizard.preview_source_ids.document_id, today['_document_id'])
        self.assertEqual(self.env['somot.revenue.firebase.source'].search_count([('company_id','=',self.root.id)]),1)

    def test_firebase_lookback_rejects_scope_and_stale_data(self):
        wizard, mapping, today, earlier = self._single_sync()
        with self.assertRaises(UserError):
            self._preview_rows(wizard, [today, dict(earlier, date='2098-12-21')])
        self.assertFalse(wizard.preview_complete)
        self._preview_rows(wizard, [earlier])
        updated = dict(earlier, financials=dict(earlier['financials'], net=110, gross=110),
                       paymentMethods=dict(earlier['paymentMethods'], cash=40))
        self.env['somot.revenue.firebase.source']._stage(updated, mapping)
        with self.assertRaises(UserError):
            wizard.action_import_preview()
        self.assertFalse(wizard.preview_source_ids.day_id)

    def test_firebase_lookback_older_pending_not_confirmed_and_tamper_rejected(self):
        wizard, mapping, today, earlier = self._single_sync()
        source = self.env['somot.revenue.firebase.source']._stage(earlier, mapping)
        self._preview_rows(wizard, [earlier, today])
        self.assertNotIn(source, wizard.preview_source_ids)
        wizard.preview_source_ids |= source
        with self.assertRaises(UserError):
            wizard.action_import_preview()
        self.assertFalse(source.day_id)

    def test_firebase_lookback_does_not_assume_deleted_current_records(self):
        wizard, mapping, today, earlier = self._single_sync()
        self._preview_rows(wizard, [earlier, today])
        late = wizard.preview_source_ids.filtered('late_arrival')
        current = wizard.preview_source_ids - late
        self._preview_rows(wizard, [])
        self.assertEqual(late.state, 'preview')
        self.assertEqual(current.state, 'missing')
        with self.assertRaises(UserError):
            wizard.action_import_preview()
        self.assertFalse(late.day_id)

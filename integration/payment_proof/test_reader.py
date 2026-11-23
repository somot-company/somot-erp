import unittest
from reader import parse_text, strip_copy_icons

class ProofTests(unittest.TestCase):
    def test_reference_leading_zero(self):
        r=parse_text("BPI\nReference Number: 0012-3456-7890\nAmount: PHP 5,600.00")
        self.assertEqual(r['reference'],'001234567890')
        self.assertEqual(r['amount'],'5600.00')
        self.assertTrue(r['requires_confirmation'])
    def test_next_line(self):
        self.assertEqual(parse_text("GCash\nRef. No.\n0123456789012")['reference'],'0123456789012')
    def test_conflicting_ids(self):
        r=parse_text("Reference: 12345678\nTransaction ID: 87654321")
        self.assertIsNone(r['reference'])
        self.assertIn('multiple_reference_candidates',r['warnings'])
    def test_account_not_reference(self):
        self.assertIsNone(parse_text("Account Number: 1234567890\nDate: 2026-11-22")['reference'])
    def test_no_guessing_ocr_characters(self):
        self.assertEqual(parse_text("Ref: O012I3456")['reference'],'O012I3456')
    def test_fee_not_amount(self):
        r=parse_text("Fee: PHP 15.00\nAmount: PHP 1,000.00")
        self.assertEqual(r['amount'],'1000.00')
    def test_multiple_amounts(self):
        self.assertIsNone(parse_text("Amount: PHP 1,000.00\nTotal Amount: PHP 1,015.00")['amount'])
    def test_names(self):
        r=parse_text("From: JUAN DELA CRUZ\nTo: SO MOT RESTAURANTS\nRecipient Account: ****1234")
        self.assertEqual(r['sender_name'],'JUAN DELA CRUZ')
        self.assertEqual(r['recipient_account'],'****1234')
    def test_copy_icon_suffix_is_not_appended(self):
        self.assertIsNone(parse_text("Reference No. 408505842 0")["reference"])
    def test_date_without_colon(self):
        self.assertEqual(parse_text("Date Nov 22, 2026 4:32 AM")["transaction_date_text"],"Nov 22, 2026 4:32 AM")
    def test_reference_ending_in_zero_preserved(self):
        self.assertEqual(parse_text("Reference No. 4085058420")['reference'],'4085058420')
    def test_repeated_copy_column(self):
        def word(text,left,width,height=35):
            return {'text':text,'left':str(left),'top':'100','width':str(width),'height':str(height)}
        rows={1:[word('Reference',100,170),word('No.',290,50),word('408505842',655,206,37),word('0',870,28)],
              2:[word('Invoice',200,120),word('No.',350,50),word('621467',725,136),word('0',870,28)]}
        self.assertEqual(len(strip_copy_icons(rows)),2)
        self.assertEqual(rows[1][-1]['text'],'408505842')
    def test_single_or_digit_width_suffix_not_removed(self):
        def word(text,left,width):
            return {'text':text,'left':str(left),'top':'100','width':str(width),'height':'35'}
        rows={1:[word('Reference',100,170),word('No.',290,50),word('408505842',655,206),word('0',870,20)]}
        self.assertEqual(strip_copy_icons(rows),[])
        self.assertEqual(rows[1][-1]['text'],'0')
    def test_reference_and_unlabelled_date_same_line(self):
        r=parse_text("€ Ref No. 3047405882108 Nov 18, 2026 3:05 pm")
        self.assertEqual(r['reference'],'3047405882108')
        self.assertEqual(r['transaction_date_text'],'Nov 18, 2026 3:05 pm')
    def test_date_without_comma(self):
        r=parse_text("Ref No. 001234567890 November 18 2026 3:05 PM")
        self.assertEqual(r['reference'],'001234567890')
        self.assertEqual(r['transaction_date_text'],'November 18, 2026 3:05 PM')
    def test_invalid_date_not_silently_split(self):
        self.assertIsNone(parse_text("Ref No. 3047405882108 Nov 99, 2026 3:05 pm")['reference'])
    def test_arbitrary_words_not_silently_trimmed(self):
        self.assertIsNone(parse_text("Ref No. 3047405882108 needs review!")['reference'])
    def test_explicit_currency_amount_without_label(self):
        r=parse_text("Sent!\nPHP326.44\nReference no.\nPC-NDBMOB-20261119-71931157")
        self.assertEqual(r['amount'],'326.44')
        self.assertEqual(r['currency'],'PHP')
        self.assertEqual(r['reference'],'PCNDBMOB2026111971931157')
    def test_copy_square_glyph_not_reference_digit(self):
        self.assertEqual(parse_text("Reference No. 408505842口")['reference'],'408505842')
    def test_unlabelled_bare_number_not_payment(self):
        self.assertIsNone(parse_text("620.00\nReference No. 408505842")['amount'])
    def test_plain_p_peso(self):
        r=parse_text('Transferred\nP1,309.72\nAmount P1,309.72\nFee P0.00\nTotal P1,309.72')
        self.assertEqual(r['amount'],'1309.72')
        self.assertEqual(r['currency'],'PHP')
    def test_outgoing_signed_peso_not_fee(self):
        r=parse_text('Sent money via\n– P613.00\nTransfer Fee P10.00')
        self.assertEqual(r['amount'],'613.00')
    def test_fee_only_not_payment(self):
        self.assertIsNone(parse_text('Transfer Fee P10.00')['amount'])
    def test_conflicting_peso_amounts(self):
        self.assertIsNone(parse_text('Amount P100.00\nTotal Amount P110.00')['amount'])
    def test_maya_interbank_reference_preferred(self):
        r=parse_text('Maya\nReference ID ECA6 6BCB 0E03\nInstaPay Ref. No 417239')
        self.assertEqual(r['reference'],'417239')
    def test_gotyme_trace_id(self):
        self.assertEqual(parse_text('GoTyme Bank\nTrace ID 00725012')['reference'],'00725012')
    def test_gotyme_trace_label_ocr_variant(self):
        self.assertEqual(parse_text('GoTyme Bank\nTrace in 725012')['reference'],'725012')
        self.assertIsNone(parse_text('Trace in 725012')['reference'])
    def test_conflicting_instapay_references(self):
        self.assertIsNone(parse_text('Maya\nInstaPay Ref. No 417239\nInstaPay Ref. No 417240')['reference'])
    def test_clock_24h(self):
        for raw,want in [('Nov 22, 2026 8:16PM','20:16'),('Date Nov 22, 2026 12:05 AM','00:05'),('Date Nov 22, 2026 12:05 PM','12:05'),('Date Nov 22, 2026 04:32 AM','04:32'),('Time 23:59:02','23:59:02')]:
            self.assertEqual(parse_text(raw)['transaction_time'],want,raw)
    def test_phone_clock_not_transaction(self):
        self.assertIsNone(parse_text('10:17 5G\nAmount PHP 620.00')['transaction_time'])
    def test_invalid_and_conflicting_time(self):
        for raw in ['Time 25:10','Time 13:00PM','Time 12:99','Time 09:00\nTime 10:00']:
            self.assertIsNone(parse_text(raw)['transaction_time'],raw)
    def test_clock_date_and_next_line(self):
        r=parse_text('Date & Time\nNov 22, 2026 8:16PM')
        self.assertEqual(r['transaction_time'],'20:16')
        self.assertEqual(r['transaction_date'],'2026-11-22')
    def test_empty(self):
        self.assertIsNone(parse_text('')['reference'])

if __name__=='__main__':unittest.main()

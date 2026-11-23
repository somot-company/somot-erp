# HO Supplier Payments and Internal Settlements

## Direct suppliers, including Bánh Mì Sài Gòn
1. Branch receives goods and validates actual quantities. Auto billing prepares received-quantity draft bills; no payment is created.
2. Accountant posts the bills with dates, correct fixed price, tax/accounts and supplier document or authorized missing-document exception.
3. Open Invoicing > Accounting > Supplier Payments. Choose supplier and period (bill dates); Load Unpaid Bills across branches permitted to the accountant. Select all or some bills, adjust payment amounts if partial. Bank can be chosen later. Draft selection is preparation, no approval or accounting posting.
4. Transfer funds in the actual bank OUTSIDE Odoo. Select HO bank, actual date and reference, then Record Actual Payment. Odoo records one outstanding bank payment for the supplier and clears the selected branch bill payables into due-to-HO. HO advances money for branches; no prior sales collection/income/funding required. No bank-statement line is fabricated and no cost is posted twice.
5. Bills fully covered show In Payment, not Paid, until reconciliation. Import the bank statement later. In bank reconciliation > Records, select the SUPPAY outstanding payment entry (100003 Outstanding Payments), then reconcile. One bank debit can cover several bills/branches. Do not allocate the same bills again through HO Pay on Behalf; cross-path duplicate protection applies.
6. Native partial-bank matches leave the payment pending until its outstanding line is fully cleared. Record reversal requires a reason; matched bank reconciliation must be reset first. Use the batch reversal, not direct journal reset. Posted bill evidence controls remain unchanged.

Supplier payments are accounting records, NOT an API to initiate bank transfers. No extra manager approval step. Internal roles/company access still enforced. Currencies must match the configured HO/operating routes (current setup PHP).

## Internal CWH / restaurant settlement
Both posted invoice and bill must be correctly linked by OCA, with matching totals/currency. Settle via HO settles the unpaid balance in one action and opens its posted result. No review note or buyer funds/income precondition. HO records receivable from buyer and payable to seller; buyer owes HO; seller is owed by HO. No bank transfer and no additional revenue/expense/tax. Original posted histories untouched. Reversal reopens original documents and reverses all three clearing entries with an explicit date/reason.

## Permissions and safeguards
Accountant must already have HO and operating-company rights; actions activate only permitted companies. Branch-only users cannot read/pay through HO batches. Same bill cannot be paid twice with stale draft amounts. Posted payment entries and paid bills cannot be reset independently of their batch. Existing statement-first HO allocation remains for bills without a pending recorded payment; reservations are respected.

## Implementation/validation
Models: supplier_payments.py and treasury_offsets.py, bill payment action in bill_review.py. HO outbound methods use existing account 100003 Outstanding Payments. No fake branch bank journals or opening funding created. Invoice payment_state retains native behavior except recorded supplier payments stay In Payment until outstanding clearing is reconciled.

Clone tests in backups/treasury_monthly_20261110 cover zero-fund internal settlement/reversal, same-vendor two-branch monthly payment, no bank statement at recording, one outstanding bank line, no extra P&L charge, native OCA reconciliation with only HO active, partial payment/reversal, duplicate/stale-draft/cross-path guards and branch-only access denial. All test transactions rolled back. Deployment executed no live payment or internal settlement; it only installed UI/models and configured existing HO outbound payment methods.

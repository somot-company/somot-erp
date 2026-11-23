# SO MOT Revenue Control 19.0.2.0.0 — independent source review

## New daily workflow
1. Import summary or POS transfer details under the legal SO MOT company. No destination bank is required at import.
2. Daily Revenue > Review Available Sources. Ready Cash/Card/Grab/Foodpanda/Shopee sources are reviewed independently. Missing transfer detail only holds Bank Transfer; duplicated-platform warnings hold only the affected platform channels.
3. Cash / Card / Delivery > open one source > Review This Source if needed > Allocate Bank Receipt.
   Select actual BPI/BDO/PNB/GCash statement transactions and enter the actual amount allocated.
   A source may receive partial deposits from different banks across multiple controls. Bank transactions cannot be reused by a different confirmed control.
4. Bank Transfer Details > Create Bank Control Match. A validated POS transfer can be matched before its summary arrives. This is control matching only, not extra income recognition.
5. Confirm the final expected amount when known. Until then the source remains Final Amount Unconfirmed even if allocated receipts equal or exceed the original estimate.
6. Accounting - Later is separate. Only when all sources are reviewed and final amounts are confirmed can the optional classification wizard create a draft journal entry. Posting and OCA accounting reconciliation remain separate accountant actions.

## Estimated versus final amounts
Source Estimate is the original imported amount and is retained unchanged.
Final Expected Amount initially displays the source estimate as a proposed value but is NOT confirmed automatically.
Leave it unconfirmed when payout information is incomplete. Actual receipts can still be allocated to a reviewed cash/card/platform source.
When changing the final amount away from the original estimate, enter an explanation in Amount Confirmation / Adjustment Note.
Final amount cannot be below money already allocated. Once confirmed, over-allocation is blocked.
Reopen Final Amount to revise it if no accounting draft/entry exists. Existing accounting documents must be reviewed separately rather than silently changed.
Bank Transfer final confirmation additionally requires same-day POS details and summary totals to agree.
Fully Received is shown only after final confirmation and an exact received balance. It is not inferred from an estimate.
Remaining / Difference is provisional while the final amount is unconfirmed.

## Bulk actions
Daily Revenue list > select branch/days > Actions > Review Available Sources.
Expected Cash / Card / Delivery list > select reviewed final figures > Actions > Confirm Selected Final Amounts.
These are explicit user review/confirmation actions; importing never approves or confirms amounts automatically.
Sample/test-only source protection remains enabled; sample records cannot be linked to actual bank receipts or generate accounting drafts.

## Accounting boundaries
Bank Control Match does not create/post/reconcile accounting and does not require an accounting draft.
Accounting form Account means a revenue/tax/fee/other GL counterpart, not the eventual receiving bank.
Receiving bank is identified from actual statement transactions selected during source-to-bank control matching.
Net receipts are not automatically revenue; unknown VAT, deductions and fees remain pending accountant classification.
Original summary and detail parsers, aliases and duplicate protections are retained.

## Validation and deployment
18 regression tests passed, including independent channels, provisional receipts across banks, amount confirmation, source warnings and standalone transfers before summary.
Database before/after comparison confirmed preservation of existing source amounts, imported payments, bank statements and accounting entries.
No user transaction was posted, reconciled or deleted by the upgrade.
Pre-upgrade database: backups/revenue_independent_review_20261106/live_pre_upgrade.dump.
Previous module source: backups/revenue_independent_review_20261106/module_before.tar.gz.
Logs: regression_tests.log, live_upgrade.log and final_checks.log in that backup directory.

The accounting wizard still uses manually reviewed classification and creates DRAFT only; no auto-tax or fee classification was introduced.


# Version 19.0.3.0.0 — source selection inside OCA
Open the OCA bank statement reconciliation screen and select a bank receipt on the left.
Use the new SO MOT Sources tab: select Individual Bank Transfers or Cash / Card / Delivery, then Select Source.
Add Revenue Source can search beyond the 300 recent suggestions. Select the actual allocated amount.
When all of one bank receipt is allocated, the control source link confirms automatically; otherwise add more sources and Confirm Source Allocation.
This updates Revenue receiving-bank names, transaction references and allocated receipts immediately. It does not create income or perform accounting reconciliation.
Complete OCA's normal Reconcile action against the proper posted accounting counterpart when available.
Revenue then updates Accounting Reconciled Amount / Accounting Reconciled automatically.
For confirmed final amounts, Fully Received appears only when all allocated money has also been reconciled in OCA.
If the final expected amount is unknown, that status remains unconfirmed even when the bank has been reconciled; no unsupported paid-in-full claim is made.
Multiple bank receipts/journals can settle the same source via separate per-bank allocations.
Unreconcile or Reset Reconciliation in OCA releases the corresponding source control and reopens the Revenue amount. The draft source allocation is retained on the bank screen for correction/reconfirmation; no audit record is silently deleted.
Use Remove on a selected source to change an allocation before accounting reconciliation. Already-reconciled banks must first be unreconciled.
Legacy controls containing several bank transactions retain their audit history; their exact per-bank split is not inferred.
25 tests passed (24 regression cases plus the source-allocation form/onchange case), including actual OCA reconcile/unreconcile, multi-bank receipts, provisional final amounts and no accounting created by source selection.
No browser automation suite was run; native view schemas and form behavior were verified.
Backup: backups/revenue_oca_link_20261106/live_pre_upgrade.dump. Existing imports, source amounts, bank transactions and accounting entry states were compared and retained.


# Version 19.0.3.1.0 — visible work in progress
Bank cards on the left now distinguish unassigned, partially allocated, ready for confirmation, source-linked/accounting-pending and accounting-reconciled states.
Cards display the selected source amount and the still-unallocated bank amount. Outgoing transactions without revenue links do not receive irrelevant revenue badges.
The right workspace displays bank total, source total and unallocated amount as labeled panels, with a Draft/Linked badge on each selected source.
Sources already selected on the current bank receipt are removed from its candidate list. Receipts in another draft show the bank/reference, and cannot be allocated again through the wizard until the draft link is removed.
Cash/card/platform sources retain partial/multi-bank behavior; draft provenance is visible without falsely counting drafts as received money.
Left-pane refresh runs after source edits as well as accounting reconciliation while preserving the selected transaction. The badge computation does not load the candidate lists for every bank card.
27 regression tests passed. JavaScript imports and bundled module definitions verified; browser automation was not run.
Pre-upgrade backup and before/after preservation checks: backups/revenue_progress_ui_20261106/.
No existing source amount, allocation, bank transaction or accounting entry was changed by this upgrade.


# Version 19.0.4.0.0 — reconcile at the bank screen
All newly added progress labels are now English: In progress, Ready to reconcile, Reconciled, Allocated, Remaining and Draft allocation at.
Fully allocated sources enable the regular OCA Reconcile button and Reconcile Selected Sources. No additional accounting-approval form is required for receiving money.
When no manual OCA counterpart is already prepared, source-based reconciliation uses the configured channel clearing account. It does not infer income, VAT or fees.
If a linked source-day accounting entry is already posted, the bank credit is matched to the available debit clearing balance instead of duplicating it.
If source accounting is absent or still draft, the bank receipt credits the clearing account; later revenue/tax/fee recognition remains a separate bookkeeping task. When that debit is posted later, clearing items still need to be reconciled in the ledger; no automatic late-post reconciliation was added.
Incomplete manually prepared accounting lines are not overwritten. Clear or complete them first.
The full actual bank receipt must still be allocated; partial source selections remain drafts. Final-amount-unknown source controls retain their provisional status.
Keep/preserve mode requires a reconcilable Bank Suspense account, as required by OCA; the module does not silently change account configuration.
32 tests passed (31 regression tests and the additional mixed-source direct-reconcile case). Existing source values, allocations, bank transaction states and accounting entry states were compared and preserved during deployment.
Backup/logs: backups/revenue_direct_reconcile_20261106/.


## HO collections (2026-11-07)

Select both **So Mot — Head Office** and **So Mot — Restaurants** in the company switcher. Open Daily Revenue, review sources and confirm final expected amounts; import POS transfer detail separately. Open Revenue Matching Workbench: select a source, find a bank receipt across HO journals, link it, then Reconcile once the complete bank receipt is allocated. Linking alone creates no accounting entry.

For a receipt of PHP 100: HO debits its bank and credits Funds held for operating units (219800), with the source branch as partner. The branch debits Due from HO (119800), with HO as partner, and credits its channel clearing account. It uses the existing HOSET general journal. No new bank account or second sales entry is created. If revenue accounting exists, the branch clearing is reconciled; revenue posted later also clears prior collections. A source estimate is not automatically revenue.

**HO Collection Entries** on the bank reconciliation screen opens the operating-unit journal entries. **Reset reconciliation** reverses these entries and returns allocations to draft; a subsequent reconcile creates one new active collection. Do not manually delete the paired entries. Full direct transfers match once; delivery/cash/card summaries support partial receipts across multiple banks. Different branches in one receipt retain separate partner balances. Multiple-bank control batches are not supported for cross-company collections: use one control per actual bank transaction.

Configure the allowed company pair, reconcilable payable/receivable and operating-unit general journal under **Accounting → Configuration → HO Collection Routes** (accounting manager). Both companies must be selected. Posting uses the current user's access rights, not sudo. No fee, VAT or revenue classification is inferred from bank receipts.

This release handles collections only. Supplier payments on behalf of operating units, internal offsets, and consolidated P&L eliminations are separate pending work.

Regression script: `integration/revenue_control/verify_ho_collections.py`, run with Odoo shell on an isolated configured database. Test financial records are rolled back.


## HO supplier payments on behalf (2026-11-07)

Keep vendor bills in their operating company/branch; post the bill before settling it. Import bank statements only at HO. Select HO and the operating company together. On an outgoing bank transaction choose **HO Pay on Behalf**, select the vendor bill and the actual amount. Add more bills if one transfer pays multiple bills/units. In **HO Payments**, click **Reconcile HO Payment** when the full bank amount is allocated. The native bank Reconcile action also uses these allocations.

HO debits Due from operating units (119800), by unit partner, and credits its real bank. The operating unit debits the vendor payable (reconciled to the selected bill) and credits Due to HO (219800), by HO partner. Neither side records the purchase expense again. Linking alone does not mark a bill paid. Partial payments and multiple installments are supported in company currency. Pending allocations reserve bill balances; excess allocation is rejected. An internal-company bill is rejected: use an internal offset/settlement instead.

**Reset reconciliation** reverses the operating-unit entry, reopens the vendor balance and returns the allocation to draft. Remove archives a draft link, preserving history; re-linking can reactivate it. **HO Payment Entries** opens the paired operating-unit journal entries. **Accounting → HO Payments on Behalf** lists allocations and their audit history.

The configured **HO Treasury Routes** contain separate receivable/payable accounts for collection and payment. Existing revenue collections were regression tested with the payment extension. Reconciliation handles existing OCA edit and keep-entry modes. Actual bank fees, refunds, multicurrency and allocations without an underlying posted vendor bill are outside this payment step; do not invent bill amounts to force a match.

Internal CWH–restaurant offsets and consolidated P&L eliminations remain separate pending work.


## Internal CWH–restaurant settlements via HO (2026-11-07)

Select HO, Restaurants and CWH together. Use **Accounting → Internal Settlements via HO → New**, or **Settle via HO** on an internal selling invoice/buying bill. The invoice and vendor bill must both be posted and be the matching OCA-generated pair. Enter the settlement date, actual amount and review note, then **Confirm Internal Settlement**. Partial settlements are supported. This action is a reviewed ledger transfer, not a bank payment.

For PHP 100 owed by UST to CWH: HO debits Funds held for UST and credits Funds held for CWH. UST debits its payable to CWH and credits Due from HO. CWH debits Due from HO and credits its receivable from UST. The invoice/bill are reconciled and the HO/branch funds are reconciled. No bank line, sale, purchase expense or VAT is created by the settlement itself. Existing invoice/bill revenue and expense remain unchanged.

Funds are capped by the lesser of the buyer's HO-held net balance and its corresponding operating-unit balance, after posted supplier advances paid by HO. Both balances must agree. Original intercompany totals/currencies must agree. Overpayment, unrelated pairs, same-root purchases and missing company access are rejected. Funds updates use a shared per-unit transaction lock across collections, payments, offsets and reversals.

Use **Journal Entries** to inspect the three ledgers. Enter reversal date/reason and click **Reverse Settlement** to reverse all three entries. If the selling unit has already spent the funds, reverse its later treasury operations first. A bank receipt funding an active internal settlement cannot be reset until the dependent settlement is reversed. Reversed settlements remain in history; create a new document to replace them.

The HO general journal is **HO Internal Settlements / INSET**, configured in **HO Treasury Routes**. This release does not perform consolidated P&L eliminations. It also does not implement refund/credit-note netting or foreign-currency internal settlements.


### Internal fiscal position and settlement form correction

HO Treasury Routes explicitly store each operating root's reviewed internal fiscal position. OCA-generated counterpart invoices/bills propagate that position to branches; external vendor/customer transactions keep their normal tax configuration. Partner fiscal-position properties are also set per branch because company-dependent properties do not automatically inherit the root-company value. Default product taxes (including 12%) must be covered by the selected internal fiscal position; do not assume testing a tax-free product covers this case.

The settlement form automatically fills HO and the OCA-linked bill from the chosen invoice. HO is readonly. Buying Unit / Selling Unit, bill status, unpaid amounts and a labeled review note clarify the required inputs. A linked draft bill must be reviewed and posted; no funds held by HO means no settlement can be confirmed. Existing posted invoices are not changed by the setup correction.


## Company P&L (management consolidation)

Open **So Mot Revenue → Company P&L** or **Accounting → Reporting → Company P&L**. Select HO, CWH and Restaurants in the company switcher, choose the reporting dates/units and click **Generate / Refresh P&L**. Authorized descendants of selected roots are included for ledger reads; no sudo is used. For a branch view including shared HO analytic costs, keep HO selected but choose that branch as the report unit.

Restaurants use confirmed So Mot Revenue gross sales, commissions, marketing and sales expenses. Other posted P&L ledger items are included. Posted classification entries linked to Firebase Revenue Days are excluded to avoid duplicating those amounts. HO/CWH use posted accounting. Draft accounting and unconfirmed management sources are excluded; unresolved source confirmations produce review warnings. Revenue is independent of bank collection timing. Treasury entries are balance sheet movements and are not profit.

Cost policy approved for this phase: expense internal goods on posted bills. Internal physical goods without a more specific mapping use Other COGS. Product-category COGS mappings and account P&L mappings can be edited under Accounting Configuration. Prepared categories match Processed Products, Bread, Vegetables, Beverages, Groceries, Condiments and Take-out Materials, plus Other COGS. Products were not reassigned automatically. Recognizable existing payroll, marketing, rent, utilities, depreciation and management-allocation accounts have report-only category metadata. Generic Admin Expense remains Other Expenses unless a product COGS group or internal-goods rule applies.

A group view eliminates only included, posted, same-period, matching OCA internal invoice/bill P&L pairs. It removes the selling revenue and corresponding buying expense, retaining the seller's external costs. A unit view keeps its internal sales/purchases. Refund pairs use their signed ledger amounts. Capitalized-stock, cross-period, missing counterpart and unmatched P&L amounts are flagged; no unrealized inventory profit is guessed. **Provisional — Review Required** is not a completed consolidation. Ratios use Net Sales; zero denominators show n.a.

Manual analytic percentages allocate HO expenses to the corresponding unit columns without changing accounting. Amounts with no recognized unit analytic remain at the owning/shared company. Combined analytic keys are read once per unit plan; over-allocation is flagged. Signed source detail links back to management records, ledger items and eliminated internal invoices. Report generation creates only transient report data, never a journal entry. Changing filters clears the previous result; Generate refreshes the snapshot. Reports are not accounting period-close approvals.

No registered-entity statutory statement, actual-consumption inventory costing or automatic management-fee invoice creation is introduced by this report. The temporary expense-on-bill policy must be revisited before moving to inventory/consumption costing.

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


Revenue Matching Workbench
--------------------------
Open Invoicing > SO MOT Revenue > Revenue Matching Workbench. This source-first
workspace handles individual KiotViet and Ayala transfers across all accessible
bank journals. Operational sources only; sample imports remain excluded.

Filter source invoices by branch, receiving status, date and reference. Select a
source to see eligible bank receipts, ranked by reference and available amount.
The default bank window is one day before through seven days after the source;
Search all dates widens it. Results are paginated: 50 sources, at most 50 displayed
bank candidates from the latest 200 eligible bank records. Narrow search when a
limit warning appears. No suggestion is accepted automatically.

Link Source reuses the existing allocation wizard and its duplicate/amount checks.
Each individual source is linked in full once. A bank receipt can contain several
sources; after-link available amount is shown. Unlink is available before bank
reconciliation only. Reconcile calls the existing OCA bank reconciliation when the
whole bank receipt is allocated. Financial posting occurs only on Reconcile.
Source links and accounting states are shared with the standard reconciliation
screen. Access requires accounting-user rights and existing company record rules.


Firebase Sales Sync (manual preview)
-----------------------------------
Invoicing > SO MOT Revenue > Sales Sync — Firebase reads somotwebapp/daily_sales
using local gcloud ADC service-account impersonation. No credential is stored in
Odoo or the repository. Authentication must exist for the Linux service user.
Choose the exact Firebase branch alias and a date range up to 32 days. Preview
creates audit/source staging records only. Firebase Sales Sources > Import Selected
Drafts creates/updates unreviewed Daily Revenue settlement expectations. It does
not post accounting or reconcile banks. Missing payment fields are flagged, not
created as zero; Online Order is a summary channel without requiring tender splits.

Each source retains raw JSON, hash, classification and incoming changes. Unchanged
sources are skipped. Changed sources with an imported day are held as Source
Changed until an explicit safe update. Reviewed/accounted/allocated days cannot be
overwritten. Missing records in the fetched exact branch/date scope are flagged,
never deleted automatically. Offline/auth/query errors do not mark data missing.

Grab commission components exclude Marketing Success Fee (Marketing). Ads are
Marketing; card fees, discounts and identified selling fees belong to the branch.
Unknown fees, tax, negative payouts, missing payment data and source reconciliation
errors require review. Accounting draft creation is blocked while Firebase sources
are unreviewed, changed, missing or unresolved. Existing manual accounting wizard
continues to handle reviewed revenue/VAT classification; no automatic posting is
introduced. Imported summaries are not imported again as transfer receipt details.


Daily Revenue hub
-----------------
The primary SO MOT Revenue menu opens Daily Revenue. Use Sync / Preview Sales
from its list header or from a selected day. The sync dialog shows staging rows
and Import Draft & Open Daily Revenue returns directly to the affected day(s).
Changing branch/date requires a new preview. Sales Preview & Review on the day
opens each source review; Bank Transfers provides a scoped import button.
The scoped import only accepts the selected branch/date and KiotViet/Ayala
transfer details, never daily sales summaries. Revenue Matching opens with the
selected branch/date. Legacy source lists/import history are retained under
History & Controls for accounting managers. No financial data is deleted by
this navigation change.


Confirmed management revenue
----------------------------
Confirm & Import in the daily sales preview now confirms eligible sources into
Revenue P&L (management). Sources with unresolved validation issues remain drafts.
Existing imported sources can be confirmed using Confirm Management Sales on the
day or source. Branch and company reporting aggregate the same confirmed records;
no second head-office revenue entry is created. Gross minus commission is management
Net Sales. Ads and Grab Marketing Success Fees are Marketing. Card fees, discounts,
identified other selling fees and the identified Foodpanda tax field are branch
Sales Expenses. Other VAT/tax fields remain separately reviewed.

Confirmation is idempotent and keeps source hash, mapping version, user, timestamp
and classification snapshot. It does not create ledger entries or change bank
balances. Expected Receipts uses source payout. After Sales / Marketing excludes
COGS and other operating costs and is not final net profit. Reconcile remains the
existing bank flow. Accounting draft creation requires confirmed, reviewed sources
with no source errors. Reopening management confirmation requires a note and is
blocked if an accounting document exists. Reopened history is retained; changed or
missing Firebase sources do not silently rewrite previously confirmed values.


Accounting dashboard revenue card
---------------------------------
The primary sales-journal card is replaced visually with So Mot Revenue for
accounting users. The underlying sales journal and invoices remain unchanged.
Confirmed Net Sales, Marketing, Sales Expenses and Expected Receipts come from
confirmed management records month-to-date. Posted Net Sales identifies the
subset linked to posted daily accounting moves. Bank Reconciled Receipts sums
actual reconciled source allocations only, not imported statement balances.
Changed/missing confirmed sources show a warning without silently changing the
snapshot totals. Daily Revenue and Revenue P&L buttons open the same month/company
scope. Other journal cards keep native behavior. The menu label is So Mot Revenue.

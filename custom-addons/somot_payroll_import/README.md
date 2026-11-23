# So Mot Payroll Preview — HR Detailed

Invoicing > Payroll Preview. Select all included units, then upload HR Detailed XLSX. The sheet title contains the cutoff dates. Compact parser remains for historic QA; new imports use Detailed.

Employee Directory stores HR Employee Code, source full name, branch and explicit School exclusion. Seeded from the approved compact/detailed name crosswalk: 87 So Mot staff and six excluded School/other rows (including one empty-pay row). Unknown future codes block import until mapped. No HR employee records are automatically created. Native hr.employee link is optional; exact duplicate HR names are flagged.

Reconciliation: HR Gross Pay (already net of attendance deductions) + position/responsibility/transport allowances + unused leave credits + Adjusted Earnings - employee statutory contributions - withholding - authority deductions - unearned allowances - cash advances = Net Pay. Attendance columns are retained for audit and never deducted twice. Source precision is four decimals; branch/batch totals display PHP cents. Full source column values are retained in raw_details.

Actual EE/ER values are read from HR. No contribution estimate or EC is generated in preview. 13th Month Accrued — This Period and 13th Month Paid are optional explicit headers. A YTD/generic 13th column is reported unmapped. Paid amounts are not automatically added to Net Pay.

Import remains a source preview: no automatic posting, payment, P&L update or HR employee creation. Authorized payroll/accounting users can explicitly create linked draft journals after import; accounting managers complete the posting review before native Post. Separate Payroll Preview (Confidential) access group; Administrator only initially. Native HR access is still required for optional employee suggestions. Cross-company batches are hidden unless all included units are selected. Source rows are immutable; delete an incorrect preview and reimport a corrected file. Digest and employee/period overlap guards prevent duplicate payroll. Mapping updates affect future previews only.

Verification: all 87 employee Net Pay rows reconcile; 7 unit summaries; total 748136.38 PHP; no ledger changes; six rows excluded; 93 code mappings; duplicate/unknown-code and role/company access checks passed. Original compact preview backed up before replacement under backups/payroll_detailed_20261113.

HR-confirmed 13th month basis (13 November 2026): WD Regular Amount / 12 for each cutoff. Source is identified by heading, not physical column position; source matches column I in current file. No extra accrual column is required. Paid amount stays separate. Existing preview regenerated; Net Pay unchanged. This is the agreed HR calculation basis, not an assertion that other earnings never qualify.

## Labor Breakdown (read-only, 20 November 2026)
Payroll Preview now includes a filter-aware suggested accounting breakdown by unit. HR Gross Pay is split between overtime and remaining salary without adding attendance deductions again. Allowances, unused leave and adjustments remain explicit. Employee deductions and Net Pay are offset against earnings; actual employer amounts and proposed WD Regular Amount / 12 accrual have matching suggested payable rows. Missing payable mappings, leave classification, adjustment nature, contribution completeness/EC and prior accrual/posting checks remain visible. 13th Month Paid is a memo only: no extra debit or addition to Net Pay. Its included source component and previously accrued balance must be reviewed before reclassification. Codes are suggestions, not finalized account assignments. No journal entry, posting, payment or P&L update is performed. Existing payroll access rules apply; no new data model or sudo read introduced.

Approved mappings (20 Nov): net salary payable 210100; accrued 13th payable 210110; employee fault Authority To Deduct 710400 (cash advances remain separate). Both payable accounts created as reconciliable Current Liabilities in all three root charts. These are preview assignments only; no payroll posting/payment automation implemented. Adjustments require separation of extra salary expense vs prior underpayment settlement.

Contribution payables approved 20 Nov: 210120 SSS, 210130 PhilHealth, 210140 Pag-IBIG; both employee and employer shares credit each agency account. Only ER is additional expense. Actual HR ER remains authoritative input; no automatic statutory calculation or EC top-up.

Adjustment policy approved 20 Nov: all Adjusted Earnings allocated to 623000 Salaries & Wages in the proposal, including negative reversals. It is already part of source earnings and must not be added again. No payroll posting yet; review prior-paid/posted amounts before posting.

## Payroll draft accounting workflow — 20 November 2026
- Select every unit included in the batch. Create Draft Entries always uses the complete immutable source batch, never screen filters. Its confirmation names that scope.
- Creates one general entry per unit using its root PAY journal; date is payroll date_to. Maps expense accounts and agency/employee payables using approved allocation. Expense analytic distribution uses the existing unit analytic when configured. Journal lines have aggregated components, not employee names.
- Requires confidential payroll access plus accounting user/manager rights. HR-only users retain their preview but no accounting actions. An accounting manager with payroll access must confirm prior payroll/accruals and employer contribution/EC review before posting. Unrelated account.move posting remains unchanged.
- Source issues, unmatched net pay, missing account/journal mapping, cross-currency batches, unresolved paid-13th or unused-leave classification, and rounded imbalance block draft generation. No automatic balancing line or statutory estimate.
- Row lock and unique batch/unit constraint prevent duplicates. Existing entries are reopened. Audit link is immutable; batch deletion is blocked while entries exist.
- Native Post remains separate and will update Labor/P&L; this implementation creates no payment. The linked native entries remain subject to normal accounting access and lock rules.
- PAY general journals configured for HO/CWH/Restaurants. Existing payroll (87 employees/7 units) generated 7 balanced drafts in a rolled-back check; no real payroll draft/post persisted. Synthetic role, duplicate, blockers, posting-review and audit tests are saved under backups/payroll_draft_entries_20261120.

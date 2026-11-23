# Expense Workspace — phase 2

Existing Invoicing dashboard, no new menu, business model or posting workflow.
Four groups: Purchases & COGS, Operating Expenses, Petty Cash & Reimbursements,
Sales & Marketing. Date and unit scope follow Financial Overview; bank filters
do not affect the workboard. Needs action / All is a separate document filter.

Vendor bills and credits use the existing Company P&L category helper. A bill
appears once: COGS first, then pure Sales/Marketing, otherwise Operating. Mixed
bills are labeled Mixed categories, not reallocated. Header open payables are
posted residual amounts in document currencies, with credits negative. Draft
bills are review items and are excluded from open balances. Canceled bills are
excluded. Posted entries/payroll journal entries are not duplicated as bills.

Petty cards represent batches once, not the payout rows again. Draft/submitted
expenses do not count as replenishment. Approved CWH pending funds include
planned transfers and fund transfers not yet physically received; completed
employee repayments are excluded. Replenishment totals are cash movements,
not new P&L expense. Draft batches open the existing worksheet, other states
open existing Audit. Model and record access are preserved, no sudo.

Sales sources show marketing plus Sales Expenses, never commission. Confirmed
amounts are frozen management values; pending amounts are estimates. Changed,
missing or unreviewed sources are action items. Source-confirmed costs and any
open vendor payables are separately labeled and are never summed as one cost.

Scope is document ownership. Shared HO allocations remain in Company P&L; the
board does not imply that an entire HO bill belongs to one allocated branch.
All values are read-only. Card clicks open original forms. Existing bill list
and New Bill are available to their native accounting roles. Purchase journal
cards are visually suppressed, with their document entry actions in this board.

Client-only Preview Demo includes fictional cards and totals; document actions
are disabled. Exit Demo restores server data. No fixtures were imported live.

2026-11-20 update: runtime Preview/Exit Demo controls and fictional fixture generators have been removed. Dashboard uses server data only; historical demo verification notes above describe the retired implementation. Empty operational List/Kanban views no longer generate native sample rows.

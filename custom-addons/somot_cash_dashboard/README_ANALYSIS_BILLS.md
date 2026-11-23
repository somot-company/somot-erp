# Financial analysis and supplier worklist

Phase one adds selected-period P&L comparison bars, category distribution and unit costs on the left, grouped supplier bills on the right. The top bank/financial hero remains. Treasury and banking panels follow below.

Analysis reuses the matrix of the same generated somot.pnl.report snapshot, including inventory and consolidation rules. It creates only transient report data, not accounting transactions. Unit costs are before eliminations. Missing category amounts stay unavailable; negative cost adjustments are displayed but not positive-share percentages. Zero costs do not establish that payroll and closing are complete. Payroll preview data is not included. There is no synthetic daily trend or division of monthly costs into days.

Supplier bills reuse the workboard's scoped account.move items and grouping, exact native bill IDs and routes. Six groups/documents per page, local search, Needs action/All. Actual posted positive supplier invoice residuals drive Unpaid Bills, Due/Overdue and Overdue by currency; draft bills and vendor credits are not included in those debt statistics. Credits remain separately visible in the table. The statistics cover the selected document period/scope, not all historical payables. Bill confirmation/payment workflows are unchanged.

Demo mode remains client-only, fictional, with actions disabled. Native record rules, current company scope and accounting roles continue to restrict financial data. Source code and previous layout backed up in backups/finance_analysis_bills_20261114.

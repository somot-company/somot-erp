# Table surface audit — 19 November 2026

Jimmy requested removal of legacy gray/sage table colors across the app.

Added final theme asset table_surfaces.scss, after content_canvas.scss. Palette: header and alternate rows #F6F7F8, base rows #FFFFFF, hover #EEF1F3; outer canvas remains #F8F9FA. Native list tables and custom tables in Financial Overview, CWH, Revenue Overview, Revenue Matching Workbench, bank Reconcile, Inventory & Order are covered; Payroll/Petty Cash/Expenses use native list coverage, including expanded payroll/forms. Existing height, borderless styling, field backgrounds, status badges and colored/selected rows are not changed by this asset. Login/Home excluded.

Legacy competing definitions found in theme workspace_white.scss, flat_surfaces.scss, finance_v2.scss, brand_system.scss and module payroll preview.scss, Workbench/reconciliation.scss, Inventory workspace.scss. Final shared rules supersede them instead of recoloring all backgrounds indiscriminately.

Verified: module upgrade; compiled backend assets; seven-context DOM selector tests cover header/alternate rows and exclude warning/selected rows, badges, inputs and Home. No border/row-height declarations added. Full live visual inspection is pending Jimmy.

Check after Ctrl+Shift+R: Financial Overview (Recent Transactions/Bank Accounts/Cash Flow), Warehouse tables, Revenue by Unit, Workbench matching table, bank reconciliation table, Inventory item rows, Payroll Preview, Petty Cash worksheet/batches, standard Sales/Purchase/Inventory lists.

Backup/test: backups/table_neutral_audit_20261119/verify.cjs.

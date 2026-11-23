# SO MOT OCA Accounting Extensions — 2026-11-06

Installed on Odoo Community 19.0, database somot_dev.
Pinned upstream revisions are recorded in sources.json. Upstream source and licenses are retained unchanged.

## Features installed
- account_reconcile_oca: bank and account reconciliation.
- account_statement_import_file_reconcile_oca: opens reconciliation after statement import.
- account_statement_import_sheet_file: configurable CSV/TXT column mappings.
- account_statement_import_sheet_file_xlsx and _xls: Excel statement import.
- account_financial_report: general ledger, trial balance, open items, aged partner balance, journal ledger, VAT report.
- partner_statement: partner activity and outstanding statements.
- Required dependencies: account_statement_base, account_statement_import_base/file, report_xlsx/helper, date_range.

This extends the existing core Accounting/Invoicing app. It is not a replacement accounting engine.
No MIS/P&L custom report, statutory Philippine tax reporting, live bank connection or automatic payment execution was configured.

## Where to start
Log in as Administrator and hard refresh.
- Invoicing > Reporting > OCA accounting reports.
- Invoicing > Configuration > Accounting > Statement Sheet Mappings.
- Invoicing > Dashboard > chosen bank journal > Import Statement, then Reconcile.
Menu captions may vary with interface language.

## BDO, BPI, GCash and PNB
CSV/XLSX import capability is installed. Native bank-specific mappings have NOT been configured or validated.
Obtain one sample export per source and verify date format, debit/credit signs, opening/closing balances, currency and unique transaction references.
Before importing real files, identify the correct legal company/branch and bank journal for each account.
Do not import the same bank statement independently into both a parent company and a branch.
The existing generic Bank journals were not renamed or assigned bank account numbers.

Recommended workflow: select company > select bank journal > choose file and mapping > import > check totals > reconcile with invoices/payments or appropriate accounts.
Statement import may create accounting records; it is not merely a file preview. Use the test database to validate mappings first.
No real statement was imported and no existing transaction was reconciled as part of this installation.
Intercompany invoice automation remains disabled.

## Validation and recovery
141 Python/OCA tests passed, 0 failures/errors, on isolated database somot_accounting_test_20261106.
Browser/HOOT suite excluded; CSS bright/dark and JavaScript bundles compiled successfully.
Odoo HTTP health check returned 200; install log has no ERROR/CRITICAL entries.
Tests: backups/oca-accounting-tests.log.
Install: backups/oca-accounting-install.log.
Pre-install database and configuration backup: backups/pre_accounting_install_20261106_120855/.
Do not remove OCA addon paths while these modules are installed. Test updates on the isolated database before updating the pinned checkouts.

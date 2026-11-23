# SO MOT initial single-entity configuration — 2026-11-06

## Active system
Database: somot_erp. URL: http://localhost:8069/web/login?db=somot_erp
Usernames and password hashes retained from the previous system. Log out/in after switching databases.
One legal Company: SO MOT VIETNAMESE CUISINE, Philippines, PHP, Philippine chart and standard 12% VAT defaults.
Six child Branches: Central Warehouse, Pioneer Center, Catholic Trade, Unimart, Ayala Mall, UST.
HO works at the root Company; no third legal company was invented.
Tax number, legal address, bank account numbers and opening balances still require verified real information.
VAT registration was confirmed by the user. Product-specific exemptions and tax-inclusive pricing must be reviewed by accounting.

## Initial data
536 source product templates transferred, preserving names, SKUs, barcode, units, prices and costs. No source stock quantities or test documents transferred.
530 products had no category in the source; these are marked To Classify / Can phan loai. Do not silently infer food, packaging or expense categories.
Source internal-CWH vendor price records were not copied as third-party vendor records.
One shared operating-unit analytic plan contains HO, CWH and five branches. Company/branch distribution defaults apply only to P&L accounts, not bank or balance-sheet lines.
BPI, BDO, PNB and GCash bank journals are owned by the root Company. No bank account number or opening balance has been invented.
Only BPI has a validated import mapping. Other bank mappings require samples.
Two supply/franchise pricelist references created without invented markups. They do not automatically create CWH internal profit entries.

## Daily bank workflow
Select root SO MOT > Invoicing > Dashboard > BPI > Import Statement. BPI XLS mapping is selected by default.
Review date, signs and totals. Match each transaction to its original branch invoice/payment; do not create the same revenue/expense again.
For direct cost coding, set the correct analytic Operating Unit on the expense counterpart. Split analytic percentages for shared costs as appropriate.
The BPI sample has sparse balances and no unique transaction references. Check actual opening/closing balances and avoid overlapping/duplicate imports.
Import real transactions only after verifying the correct account ownership and opening date.

## Manual HO management-cost allocation
Original bills/expenses: tag Head Office.
At month-end, create a manual journal entry in HO Management Fee Allocation (HOAL) at root SO MOT.
Debit account 699900 HO Management Cost Allocation for the amount being allocated; use Analytic Distribution to enter the selected branch/CWH percentages totaling 100.
Credit the same account and amount, with Head Office analytic 100%. Reference the month and source-cost schedule.
Post after accounting review. This reclassifies management P&L: no extra company expense and no internal VAT invoice is generated.
Change percentages every month as needed. No fixed staff/headcount allocation rule was installed.
Do not repeat the same allocation for a month/source cost. Use reversal entries for corrections after posting.
P&L analytic views show source HO costs and their allocation; GL account 699900 identifies management allocations separately.

## Internal stock workflow
CWH > Inventory > Internal Supply Dispatch: CWH Stock -> SO MOT Internal Transit.
Restaurant > Inventory > Receive from CWH: SO MOT Internal Transit -> branch Stock.
Use the same reference and quantities; each team validates its own physical leg.
These are manual internal stock operations; no automatic request pairing or priced-supply-profit engine is installed.
Old intercompany PO->SO/invoice automation is not installed in the clean database.
Franchise external sales use normal customer SO/invoice workflow when configured.

## Verification
Disposable validation database: somot_erp_validation. All test records rolled back.
Passed: one root/six branches, PH defaults, Dashboard permissions, four central journals, clean zero opening stock/books.
Passed: manual HO split 50/30/20 using the percentage widget; HO net released, branch costs correct, company total unchanged.
Passed: BPI sample import, 9 lines totaling PHP 52533.83, no auto reconciliation.
Passed: central BPI reconciles UST invoice including VAT; branch invoice remains branch-owned; no duplicate revenue.
Passed: CWH dispatch + UST receipt; CWH 100->80, UST 0->20, transit zero.
Live check: old credentials retained, CSS/JS compiled, Windows HTTP 200.

## Recovery
Old database somot_dev was retained unchanged; it is excluded by the active dbfilter to prevent accidental use.
Backup: backups/structure_reset_20261106/somot_dev.dump plus original filestore and odoo.conf.
Final initial database snapshot: backups/structure_reset_20261106/final_initial_setup.dump.
To restore access to the old system, stop user service somot-odoo, restore the backed-up config, then restart. Do not overwrite new real transactions without an agreed restore point.
Setup and validation scripts are retained here; seed_complete.json prevents accidental reseeding.

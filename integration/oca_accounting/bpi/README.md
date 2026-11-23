# BPI BizLink Transaction History XLS mapping

Installed module: somot_bank_import. Mapping: BPI BizLink - Transaction History XLS (check balances).
Validation: original supplied legacy XLS, 9 transactions dated 2026-11-05, credits PHP 52533.83, no debits in the supplied file. Synthetic debit and credit cases checked separately.
Actual import wizard was tested only on somot_accounting_test_20261106 and all transaction changes were rolled back. Live database only received module/mapping configuration and read-only parser verification.

The sample has 12 header/metadata rows, one leading empty column, MM/DD/YYYY dates, comma thousands and dot decimals.
Source Credit maps to positive amounts and Debit to negative. Native OCA mapping fields are intentionally swapped to achieve these bank signs.
Reference combines Check Number and SBA Reference No.; notes retain Branch and Transaction Code.

Limitations:
- Only one source Running Balance cell is populated. No authoritative opening/closing balances are inferred. OCA may populate calculated/default balances after import: verify and correct using the bank's actual balances before treating the statement as reconciled.
- All source transaction IDs/check/SBA references are empty. No guaranteed automatic deduplication is available. Avoid overlapping imports and check already-imported dates/amounts/descriptions.
- Account owner and account number are not identifiable from the supplied sample. No bank journal is assigned this mapping. Confirm with the account holder/accounting team before importing real transactions; choose the legal company that owns the account rather than a branch merely receiving funds.
- This mapping is validated for this BPI XLS layout; a different CSV/XLSX layout needs separate verification.

Usage after ownership is established: select company, select bank journal, Import Statement, choose the BPI mapping and the original XLS file. Verify transaction count, signs, dates and actual balances before reconciliation.
Source workbook remains unchanged.

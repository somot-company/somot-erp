# So Mot bank statement mappings

Existing OCA bank import workflow; no additional screen. Select the HO bank journal and Import Statement, then upload the unchanged native file. Default mappings are assigned to HO BDO / PNB / GCash; BPI remains unchanged.

| Bank | File | Header row | Date | Inflow (+) | Outflow (-) | Reference |
| BDO | XLSX | 1 | Book date | Amount with Credit | Amount with Debit | Transaction reference, Check number |
| PNB | XLS | 12, ignore leading blank column | Date MM/DD/YYYY | Deposits | Withdrawals | Check/Seq. No. plus SBA Reference No. |
| GCash | XLSX | 4 | Date and Time YYYY-MM-DD HH:MM:SS | Credit | Debit | Reference No. |

GCash balance-summary rows are skipped, not imported as transactions. Leading zeros in reference strings are preserved. Full wallet transaction time is retained in notes. Generic counterparty descriptions do not create vendor/customer contacts. Currency is validated as PHP. Wrong journal/default mapping and invalid debit/credit direction fail before import.

The supplied samples have no usable running balances; mappings intentionally leave Balance Column empty. OCA imports transaction movements and may compute provisional statement totals using its normal balance logic. These are NOT source-certified bank opening/closing balances: review/set actual balances from the official statement before relying on journal balances. Do not interpret missing source balances as a verified zero.

Source references plus timestamps use the native journal/account-scoped duplicate mechanism. A blank BDO reference uses an exact-file checksum/row key; exact-file retries (including a renamed file) do not duplicate transactions. Different overlapping exports with an unreferenced row matching an existing date/amount/description require manual review, rather than silent skipping or duplication. Same-reference/different-amount conflicts also require review. Import validation does not automatically reconcile transactions or allocate revenue/expenses/branches.

Profiles cover the supplied layouts, not arbitrary bank export variants. Unsupported headers, invalid dates, unexpected currencies/direction values and ambiguous totals fail for review. Original files are not edited.

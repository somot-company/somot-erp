# CWH custodian funding — 14 December 2026

Owner approved production rollout. Purchaser identity is a selectable partner, never a fixed person.

## Behavior
- Custodian-paid purchases default to Company cash fund; company portion settles supplier payable against fund cash.
- Mixed funding requires the actual personal advance; only this amount becomes employee payable and reimbursement.
- Full personal funding remains explicit. Exceeding cash never automatically creates an employee liability.
- Open PO cash reservations and manual expenses both reduce available cash; approval does not deduct the same supplier payment twice.
- Independent treasury approval, supplier evidence, matching totals/dates, source locks and reconciliation protection remain.
- Legacy reviewed/settled PO sources remain personal as previously recorded; posted entries are unchanged.
- Unsubmitted legacy employee-labelled manual expenses are reclassified to company fund with an audit note. Existing mixed splits retained; actual personal spending must be identified before submission.
- Current open batches remain Draft; no automatic posting, reimbursement, replenishment or fund receipt.

## Example
Actual purchase PHP34,000 financed with PHP30,000 company cash and PHP4,000 personal cash: choose Mixed, Personal Advance 4,000. Supplier liability clears 34,000; company cash decreases 30,000; only 4,000 is reimbursable. Replenishment of 30,000 is separate from reimbursement and increases cash only on confirmed receipt.

## Verification
Source checks and whitespace checks pass. Isolated production-backup database: 8 Odoo workflow tests, 0 failures/errors; migration dry run preserves the ledger and Draft states. GitHub source CI passed commits 2323967 and 0175a0d. Production upgraded to employee module 19.0.1.2.0 and petty cash 19.0.2.1.8; three form views compile, both services active, HTTPS login returns 200. No public staging changes requested for this release.

Production backup: `/var/backups/somot/production/20261214T130015Z-lmkKh7`. Root audit: `/srv/somot/migrations/cwh-funding-20261214`. Before/after fingerprints match for 504 moves, 4,287 journal items, zero claims and Draft states of batches 29/30. Upgrade does not post their four held bills.

Open expenses now reserve PHP70,776 against the existing PHP30,000 posted fund; expected cash is -40,776. This is a funding reconciliation requirement, not an automatically inferred personal advance. Confirm actual historical replenishments and actual personal contributions before submitting. Batch 29 spent 35,800; batch 30 spent 34,976. Draft batch amount-to-replenish includes accepted manual lines only until treasury review, while pending fund cash includes all unrecovered spending.

Release is isolated from other pending develop/staging changes. Production uses only this two-module change and its documentation. Restore was exercised from the earlier production backup for testing; the newest backup was created/validated but has not had a separate restore drill.


## Superseding owner instruction
The later owner-confirmed [company-paid cutover](CWH_COMPANY_CUTOVER_20261214.md) completed PC-00029/30 and resolved their operational reservation gate. The earlier Draft hold and PHP40,776 source-gap requirement above describe the initial rollout only. Current operational batch is PC-00031, empty, with PHP30,000 available.

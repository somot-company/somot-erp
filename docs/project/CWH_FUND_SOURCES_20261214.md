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
Pending isolated Odoo runtime tests and production upgrade; update after completion.

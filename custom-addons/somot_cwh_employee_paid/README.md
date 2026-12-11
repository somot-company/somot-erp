# CWH employee-paid purchases

Install somot_cwh_employee_paid after configuring the CWH fund, employee advances payable and HO treasury route. Only the root company named So Mot - Central Warehouse qualifies. Renaming that company disables the workflow.

Use Employee Paid only when one person has already covered the full supplier bill. Keep the actual vendor on the order. Choose a person from Contacts and record the day they paid. Receive stock normally. Create one linked bill per PO, attach the supplier receipt and check the quantities, amount and accounting date. Review any existing Petty Cash claim and draft supplier payment first.

Accounting selects Confirm & Create Reimbursement on the bill. The payable moves to the employee. This creates no second expense or stock move. Under Petty Cash → Employee Reimbursements the treasurer selects pending purchases for one employee and records the actual disbursement. Use a payment reference. Historical settlement is available during December 2026 in Manila for December purchases and repayments only. Review account 209998 at cutover. Ordinary travel and other non-PO expenses remain in Expense Batches.

## Regression checks on an isolated copy

- With a non-CWH company, verify the PO fields are hidden and setting the paid flag is rejected.
- Link two CWH bills to different POs for one employee. Check missing evidence, pending supplier allocations and mixed orders block submission. Verify supplier residual reaches zero and employee payable credits equal the two totals. Repeated claim creation must fail.
- In separate rollback transactions settle both claims together from funded cash, HO bank and demo clearing. Verify the linked employee entries reconcile, the correct offsets are credited and the P&L remains unchanged by the settlement. Check insufficient fund balance, duplicate payout and removal of the protected matches fail.
- For corrections escalate to accounting. The workflow locks recorded matches and does not provide a self-service reversal.

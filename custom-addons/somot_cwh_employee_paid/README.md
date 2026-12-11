# CWH employee-paid purchases

Install somot_cwh_employee_paid after configuring the CWH fund, employee advances payable and HO treasury route. Only the root company named So Mot - Central Warehouse qualifies. Renaming that company disables the workflow.

Use Employee Paid only when one person has already covered the full supplier bill. Keep the actual vendor on the order. Choose a person from Contacts and record the day they paid. Receive stock normally. Create one linked bill per PO, attach the supplier receipt and check the quantities, amount and accounting date. Review any existing Petty Cash claim and draft supplier payment first.

Confirm Order adds the purchase to the latest editable CWH expense batch or creates one. The draft shows the PO estimate until the linked bill is available. Check the difference and receipt before submission. A different treasurer chooses Approve Settlement. This accepts remaining pending manual expenses, preserves refusals, posts the linked bills and moves each supplier balance to the employee. Return for correction and resubmit if bill details or receipts change.

One reimbursement per employee combines the purchases and accepted personal expenses. Record Transfer after HO pays, then match outstanding payments to the HO statement. For a completed demo repayment choose Mark as Historically Reimbursed on the employee payout line with date and reference. Review 209998 at cutover. Employee Reimbursements retains the history. Batch-linked claims can only settle through their batch. Recorded PO claims require an accounting correction if posted in error.

## Regression checks on an isolated copy

- Confirm and cancel an employee PO. Verify a single draft link is added and removed. Check non-CWH POs do not enter this workflow.
- Block submission without receipt. After submission change a bill and verify approval requires correction and resubmission. Block self-approval.
- Approve a PO plus a manual employee expense. Verify a single payable allocation per person, no cash-sales retention, and no duplicate recognition. Match a simulated HO debit to the outstanding credit and verify the reconciliation flag.
- In a separate transaction, test the December historical settlement against 209998 and check the employee payable clears without a bank move.

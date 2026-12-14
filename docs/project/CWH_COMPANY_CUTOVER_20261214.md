# Owner-confirmed CWH batch cutover — 14 December 2026

## Authorization
Owner superseded the earlier hold: company fully paid all old batches, explicitly including PC-00030, and requested all old batches completed plus a new empty batch with PHP30,000 available.

## Accounting treatment
This is a historical company-paid cutover, not an instruction to execute another bank transfer or infer employee borrowing. Old purchase bills settle against dedicated CWH Historical Payment Clearing 209998. Manual expenses post once to their mapped expense accounts against 209998. Existing fund cash remains PHP30,000; no duplicate opening or invented cash replenishment is posted. Reconciliation of the aggregate historical clearing account remains part of opening-balance review; it is not an employee reimbursement.

The administrative preparation is restricted to untouched editable CWH company-funded December 2026 batches, with owner reference and cutoff date. Normal independent treasury approval, normal operational cash limits and personal-advance behavior remain unchanged. Missing manual receipts are explicitly disclosed as No Receipt. New bills without supporting documents require the existing authorized, documented missing-evidence exception; no supplier-issued invoice/receipt is fabricated.

## Scope and dry run
- PC-00029: PHP35,800, four existing draft bills.
- PC-00030: PHP34,976, four POs needing bills (PHP17,728) plus 18 manual expenses (PHP17,248).
- Total PHP70,776. After settlement: fund posted/available PHP30,000; pending zero; no employee claims or planned payouts; new operational batch empty and Draft.
- Production-backup dry run completed the whole flow and rolled back. Eight vendor bills reached Posted/Paid; existing batch expense values preserved. Four new bills explicitly disclosed missing supporting documents using the native exception workflow.

## Release verification
11 workflow tests passed initial implementation. Final source test and production execution pending; record final batch ID and backup after execution.

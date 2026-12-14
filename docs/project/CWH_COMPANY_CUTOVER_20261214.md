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
12 workflow cases passed (11-case suite plus the native missing-evidence exception guard); GitHub CI passed source commit 5c2db77. Full production-backup dry runs rolled back successfully. Production upgraded to 19.0.1.2.1 and cutover committed atomically.

- PC-00029 and PC-00030 are completed (`retained` / CWH stage `done`), total PHP70,776.
- Eight linked bills are Posted/Paid; four new bills 999–1002, BILL/2026/12/0030–0033, total PHP17,728. Four supplier-document exceptions use the native authorized audit.
- Eighteen manual expenses, PHP17,248, are posted once.
- New batch **PC-00031** (ID31) is empty and Draft; fund posted/available PHP30,000 and pending zero. No reimbursement or replenishment payouts created.
- All 377 previously posted moves and their 2,659 journal items preserved byte-for-byte in JSON row fingerprints.
- Backup `/var/backups/somot/production/20261214T134027Z-N0jzhx`; root-only execution/audit `/srv/somot/migrations/cwh-company-cutover-20261214`.
- Owner-authorized administrative approval executed as Administrator; no other treasurer was impersonated. A new backup restore drill was not performed; an earlier complete backup was restored for this cutover dry run.

The prior PHP40,776 source gap no longer reserves the new operational fund: old costs are explicitly company-paid historical settlement against 209998. Aggregate historical-clearing reconciliation remains an opening-balance task; no fictitious bank transaction was recorded.

# CWH custodian purchases and funding

The payer is any selected individual, never a hard-coded person. Paid by Fund Custodian defaults to Company cash fund. Personal advance only and Company fund + personal advance are explicit choices; mixed funding requires the actual personal amount.

A PO links to an editable CWH batch. One documented bill per PO is reviewed. Approval settles the vendor once: credit cash for the company portion and credit employee advances payable only for a declared personal portion. Only that personal portion creates a reimbursement claim. The fund portion creates a separate replenishment allocation; replenishment is not a second expense.

All open-batch company spending reserves fund cash. Insufficient cash blocks submission/approval until the source is corrected or real funding is recorded; over-budget spending never becomes personal automatically. Normal fund history checks, receipts, independent treasurer approval, supplier payment guards and statement matching remain enforced.

Migration keeps already reviewed/settled legacy records on their old personal-source interpretation; unsubmitted POs default to company funds. Legacy unposted, unsubmitted manual expenses labelled employee-paid default to company fund with an audit note; existing mixed splits remain. Actual personal amounts must be confirmed before submission. It does not post/approve open batches, change claim amounts or rewrite journals. Legacy posted claims need a separate accounting review if their original source was incorrect.

Tests cover fund-only, a 34,000 split into 30,000/4,000, overdraft, another payer, invalid splits, source locks, protected settlement links, combined manual/purchase cash and cross-batch reservations.

## Administrative historical company-paid cutover

December 2026 only: an authorized administrator may prepare untouched CWH drafts through `_prepare_company_history(cutoff, reference)` after explicit owner confirmation. Audit fields cannot be set through normal create/write or RPC. Existing submission/approval posts accepted manual costs and settles documented/exception-approved linked bills against 209998, creates no reimbursement or replenishment, and completes the historical batch. Existing fund cash stays unchanged; a fresh batch uses normal company-fund defaults. Missing supplier documents still require native evidence-exception approval. This is not a bank transfer or a general cash-limit bypass.

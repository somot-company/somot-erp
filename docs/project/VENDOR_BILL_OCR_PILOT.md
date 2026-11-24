# Vendor Bill OCR pilot (local UAT only)

Open a draft vendor bill and use Read Bill with OCR. Upload a PNG/JPEG/WEBP or a text PDF (maximum 15 MB, PDF maximum five pages); scanned PDFs must be exported as an image in this pilot. Read Document fills an editable review form. Only Apply to Draft Bill writes headers and attaches the original file. No posting, payment, bank creation, vendor creation, email or chat submission occurs automatically.

Supported: existing vendor matching, invoice/bill reference, explicit bill date/due date, remittance payment reference, verified existing vendor bank selection, currency and document total preview. Utility account is extracted separately and never treated as a recipient bank. Accounting date is an operator choice defaulted from the draft. Auto-Complete remains native optional purchase-document selection, not OCR-created purchase data. Existing vendor payment terms may be suggested where no due date is read. Invoice lines, taxes, branch mapping and allocation remain manual review.

Unknown/ambiguous dates and currencies are flagged rather than guessed. Document evidence/text is visible in the wizard. Duplicate vendor+reference blocks application. Changing the uploaded file requires a new OCR pass. Only accounting invoice users can use the wizard; normal bill/company ACLs apply and no sudo bypass is used.

The supplied user screenshot is a blank form, not an invoice. A real Miracle bill is still needed for extraction accuracy acceptance. Synthetic image tests are labelled DEMO and must remain in UAT. Neither production nor server staging is deployed by this pilot.

## Verified on 24 November
Local UAT module installed after coherent DB+filestore backup. Six parser unit tests pass; six Odoo transaction tests pass (draft/evidence, changed file, foreign vendor bank, duplicate reference, public-user ACL and company-context guard). A generated image explicitly labelled UAT OCR DEMO passed real private RapidOCR extraction of vendor, invoice/reference/date/due date, recipient bank, customer account, currency, total and remittance reference. The technical duplicate test was rolled back. Exactly one synthetic header-only draft was retained for owner review, account.move 463; no invoice lines, posting or payment. Real Miracle receipt accuracy and actual browser UI acceptance remain pending.


### Canceled by owner — 2026-11-24
Vendor Bill OCR pilot withdrawn. Native module uninstalled from local UAT, current DB backed up, unused demo vendor/bank removed, source quarantined outside live addons. PR30 closed without merge. No staging/production installation occurred. Existing Payment Proof OCR and reconciliation features remain unchanged. Prototype code on this closed branch is historical only.

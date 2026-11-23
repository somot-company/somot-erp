# Supplier bill cards

Dashboard display only; bills, payments and accounting entries remain separate.
Valid posted bills are grouped by workspace category, commercial supplier,
owning company/branch, document currency, due month, bill vs credit type and
payment timing. Overdue, due today, not due, in payment and settled buckets
stay separate, so future installments are never included in today's action.

Needs action: draft review, missing proof, blocked payments or missing due dates
remain individual. Valid open debts appear only when due/overdue; available
credits and payments in progress remain actionable, grouped where appropriate.
All includes not-due groups and settled history. Open-payables headers include
all selected-period residuals, not just the currently visible task filter.
Signed credit balances remain separate from bills, preventing a future credit
from masking an overdue debt. A partial payment reduces the displayed balance.

Cards include bill counts and open the native Vendor Bills list with an exact
ID domain; one-bill cards open the original form. Native ACLs and company scope
are unchanged. Demo contains one fictional 100-bill month-end supplier group;
no financial documents are created and all financial actions are disabled.

Bánh Mì Sài Gòn supplier defaults use End of Month (0 days after end of current
month), as agreed by the user. Existing bills and purchase orders are not
rewritten; accounting must review any older documents with different terms.

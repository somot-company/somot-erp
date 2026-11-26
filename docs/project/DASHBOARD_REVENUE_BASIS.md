# Pantry / CWH dashboard basis

- Central Warehouse = confirmed order commitments, excluding tax, by order date. Includes unfulfilled order quantities until the order itself is amended/cancelled. Not accounting revenue or cash.
- Revenue Overview (CWH) = posted customer invoices less posted credit notes, by invoice date. Draft invoices and undelivered/uninvoiced order balances do not count. Invoiced Value includes tax; Net Posted Sales excludes tax. Detail opens the matching accounting documents.
- Financial Overview = accounting/confirmed-source financial measures according to the selected measure. A sales figure is not a cash-received figure.
- Reconciled Receipts for CWH remains unavailable (—) until a reliable bank-receipt link exists. Invoice residual zero is not used as a proxy for actual bank receipts. Mixed aggregates propagate unavailable rather than claiming a complete total.
- A delivery dispute does not automatically reverse an existing posted invoice. Correct validated stock and accounting documents explicitly when the final agreement requires it.

UAT November example: orders 14400; posted invoices 4000 + 2400 = 6400; uninvoiced order balance 8000. These are different stages, not amounts to add together. Real cash must be verified separately against bank/cash reconciliation.

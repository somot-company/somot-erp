# Sales integration decisions — 2026-11-07

Approved management P&L mapping:
- Ads -> Marketing Expenses, charged to the originating branch.
- Grab Marketing Success Fee -> Marketing Expenses, charged to the originating branch.
- Grab Channel Commission + Order Commission -> Sales Deductions before management Net Sales.
- Do not add the aggregate Grab commission field to its components. For the new schema,
  aggregate commission includes marketing success fees; those are reclassified to Marketing once.
- Card fees, platform discounts, PWD/Senior discounts and identified other selling fees -> Sales Expenses at the originating branch.
- Tax/VAT fields remain separate pending accounting review; do not infer expense from field names.
- Dashboard channel online -> Odoo display Online Order. A dedicated ShopeeFood integration is deferred.
- Existing Odoo technical key shopee remains as a legacy identifier to preserve current records and links;
  it now displays Online Order. Do not infer that historical SHOPEE file amounts are validated Online Order sales.
- The legacy summary parser accepts Online/Online Order/Online Orders and old SHOPEE headers.
- No live sales API or Firestore sync has been activated by these naming changes.

# So Mot manufacturing COGS bridge

Uses native Odoo MRP BOM and Manufacturing Orders. Existing finished products are reused; no duplicate finished-product catalogue is required.

CWH is configured for native two-step production: Pick Components from Stock to Production Staging, then Manufacture into Stock. Delivered-but-unused raw material remains in Staging until consumed or physically returned by an internal transfer. Quantities are managed by native stock moves, not custom inventory rows.

The management historical-cost engine transfers actual raw material value into actual finished output. Raw production issues do not become sales COGS immediately. Finished stock is priced from actual consumed quantities at historical bill/PO-based component cost; only dispatch/consumption becomes operational COGS. Material costs from pending PO receipts stay provisional; missing opening/component prices are never invented. Approved opening/closing snapshots remain authoritative and immutable.

First version supports completed single-output, materials-only MOs within the warehouse. By-products, cross-warehouse component flows, incomplete/cancelled production with consumed stock, negative/cyclic cost chains and overhead capitalization require review. Month-end closing is blocked for identified WIP or unresolved manufacturing valuation. Raw and finished products must both have P&L COGS category mappings and reviewed inventory coverage.

This bridge does not silently change native Odoo costing methods or post additional material expenses. Native Manufacturing Overview/stock valuations still follow product-category Standard/AVCO/FIFO settings. Before real rollout, review these settings on actual material/finished categories and reconcile native valuation against this management report. Pilot testing uses a temporary average-cost category in the isolated QA database only.

Pilot fixture: raw opening10 x200 =2000, BOM10 raw ->100 bags, actual consumption8. Native two-step quantities: raw2 remaining +100 finished. Materials cost1600, native/managment unit cost16 in the QA average-cost setup. Dispatch60 -> COGS960, remaining raw400 + finished640. All pilot products, BOM, MO, opening and transfers are rolled back; no mock vendor bill is added to production.

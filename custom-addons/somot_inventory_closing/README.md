# Unified Inventory & Order: COGS closing

Use Purchase > Inventory & Order. The standalone Monthly COGS Closing menus are hidden; accounting valuation models remain behind the workspace.

Daily Count & Order: blank worksheet, optional counts and supplier orders as before.
Monthly Closing: choose a completed month-end date and either Initial Opening Inventory (once, preceding first reporting month) or Month-end Closing. The full eligible COGS catalogue loads automatically. Search filters the loaded rows, group selection filters only; monthly count rows cannot be removed and no purchase orders are created.

Enter counts on the same spreadsheet. Blank means uncounted, explicit 0 means empty. Submit Monthly Count requires the complete COGS list. Refresh COGS List adds newly eligible products without clearing existing counts. Non-COGS cleaning/stationery/tools are excluded by the P&L category mapping.

Refresh COGS List and Refresh Supplies List sync changed base units on draft worksheets without clearing counts. The worksheet converts quantities for units that share a common reference. When no conversion exists, it carries the entered number into the new unit for review. Changed unit names appear in red and show the previous unit on hover. Blank counts and counted zeros retain their status. Affected costs receive new suggestions for review.

Accountant opens the same worksheet from History. Unit Cost and inventory value appear on the same grid for accounting users. Review company-currency costs per product base unit, excluding recoverable VAT; initial standard costs are references only. Enter valuation/coverage notes and check review, then Close Inventory. Save Review supports unfinished work. Return for Correction restores only unposted count-only monthly worksheets to Draft; no extra orders are generated. Posted closings are immutable.

Opening and month-end COGS and Operating Supplies worksheets prefill missing unit costs on creation, Continue Draft, and product-list refresh. Accountants can also use **Fill Missing Unit Costs** on a draft valuation. Suggestions use the most recent fully billed supplier receipt for the variant and warehouse, with receipt, invoice and accounting dates no later than the worksheet date. The posted bill's net subtotal includes supplier line-total adjustments and is converted to base units and company currency. When no qualifying receipt cost is available, the suggestion uses the company's current Product Cost. A missing or zero Product Cost leaves the row flagged for review. Existing costs are kept on fill. A refreshed base unit still clears the old unit cost and obtains a new suggestion for review.

Initial opening posts inventory against reviewed migration clearing; month-end posts only the inventory change against mapped COGS. Existing purchases are not booked again. The P&L displays beginning inventory, purchases/other COGS movements and ending inventory. Missing valuations and consolidated Pantry margin in stock remain review warnings. No physical stock quantities are adjusted. No opening balances or costs are invented by installation.

One warehouse/date valuation is allowed. Corrections after posting require accountant-led journal review; self-service reversal is outside this version. Native accounting locks apply. Daily consumption/COGS is not automatically calculated.


## Operating supplies

Mark eligible storable consumables with **Include in Operating Supplies Closing**. The supplies worksheet excludes products mapped to COGS. Equipment under fixed asset accounting and immediately expensed items stay outside this worksheet.

On each participating company, select a dedicated current asset account and an expense account mapped to **Operating Supplies** in the management P&L. Use periodic valuation. Map the products to the same expense account and verify that vendor bills actually post there, including any fiscal-position mappings.

For the first count, choose **Operating Supplies — Opening Expense Reclassification** when the goods remaining at cutover were already charged to that expense account and accounting has approved the reclassification. This debits the asset and credits the expense on the date of the count. Use **Operating Supplies — Opening Balance Migration** when importing a reviewed opening balance via migration clearing, after reconciling any existing asset balance.

Then use **Operating Supplies — Month-end**, review costs, and post the closing. The journal debits the asset and credits expense when inventory value increases and does the reverse when it decreases. With purchases posted to the same expense account, the P&L shows beginning value plus purchases less ending value under **Operating Supplies**. Missing month boundaries make the operating expense provisional. A supplies count posts no RFQ and does not apply physical stock. Use **Physical Inventory** for quantity adjustments.

## Historical daily COGS estimates


Accounting users see Avg. Cost and Est. COGS on the existing Inventory & Order grid. Save/Refresh recalculates the draft observation; estimates never post accounting or change stock.quant. Each estimate displays the actual interval between count dates. Missing opening valuation/cost/counts are explicit, never substituted with selling price or current standard cost.

The engine starts at the latest prior reviewed financial inventory valuation and replays company/warehouse receipt quantities, stock issues, and end-of-day count observations (Asia/Manila). Receiving cost allocates currently posted bill quantities to historical receipts of the linked PO line. Bill net subtotals are converted to base UoM and company currency. A late bill can reprice an open operational estimate; no incoming receipt after the requested day is included. Remaining unbilled receipt quantity uses discounted PO price and is marked Pending Bill. Multiple bill prices on the same PO line, credit notes, returns, nonrecoverable-tax allocation, negative stock and unexplained count gains require review instead of a fabricated precise cost. Landed cost/nonrecoverable tax policy requires accountant review.

One-day P&L replaces the COGS ledger contribution with estimated consumption; it does not add purchase expense again. Valid consecutive daily observations are required per product; gaps are not compressed into one day. Incomplete COGS groups and dependent profit totals show Insufficient data. Weekly/monthly reports retain posted ledger costs plus reviewed inventory adjustments and are provisional without boundary valuations. Unit-level daily estimates can be shown across units, but consolidated cost/profit totals are withheld where internal margin review is needed.

Refresh Historical Costs on an unposted Monthly Closing offers bill-based average suggestions and clears accountant review. Missing costs are not overwritten. Initial Opening Inventory still requires reviewed migration costs. Already closed valuation quantities/unit costs remain immutable. The system does not certify a full daily P&L merely because a single date is selected: payroll, rent and other period charges may also require accrual/allocation.

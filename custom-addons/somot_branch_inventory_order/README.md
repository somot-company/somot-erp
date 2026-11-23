# Branch Daily Inventory & Order (Odoo 19)

Purchase > Daily Inventory & Order, action tag `somot_inventory_workspace`.

Choose branch/warehouse, local business date and scope, then Open Worksheet. One worksheet per warehouse/date. Reopening returns existing draft/history; widening scope adds required products without duplicating entered rows. Month-end always forces monthly scope. Weekly dates are selected manually until schedules are agreed.

Scheduled rows require closing counts. Blank is uncounted; explicit zero is counted empty. Add Products supports optional counts and ordering outside the schedule. Quantities use the existing product stock UoM; packaging/unit-price mapping has not been invented or changed. Save Draft persists all edits. Submit freezes the count and creates one native draft RFQ for positive order quantities only. Count-only submissions create no RFQ. Native purchase pricing/taxes apply to RFQ lines; review there. Open RFQ and confirm through the established Purchase/OCA flow to continue CWH processing. Merely creating a draft RFQ does not create a CWH sale order.

No stock adjustment, accounting journal, COGS calculation or automatic order confirmation is generated. Previous Count is a reference count and date, not opening stock or calculated availability. Accounting valuation and monthly closing are a later phase.

Default category schedules: Daily = Processed Products, Bread, Vegetables, Beverages, Condiments; Weekly = Groceries, Take-out Materials; remaining categories Monthly. Purchase managers can edit category count frequency and product frequency override. Company configuration (administrator): Branch Inventory & Order enable + Inventory order supplier. All five restaurant branches are configured with CWH supplier.

Native Purchase User rights are required. Worksheet and row ACLs are restricted to that group, with active-company/branch global record rules. Server checks enforce branch/warehouse ownership, current-state locks, no negative/nonfinite amounts, row ownership and duplicate submission prevention. Submitted counts are immutable. Empty unused drafts only may be deleted.

Implementation: scoped OWL client action and CSS, reused Odoo native product picker, Purchase order/line pricing, Form history, action services and company access. No core changes.

Checks: installation/view validation on clone, actual OWL compiled/mounted in isolated jsdom (not production dependency), zero/blank edits, optional count progress, save payload and dirty indicator; clone-only operational tests covering count-only and ordered RFQ paths, native company/receipt operation, no stock/accounting side effects, locks and per-branch Purchase User access. Test writes rolled back. Visual inspection on the user's desktop remains to be performed.

Backup + verification scripts: backups/branch_inventory_order_20261110. Live configuration created no counts or purchase transactions.

## Optional-count workflow update, 2026-11-10

Supersedes mandatory count/schedule behavior above. New worksheets start empty, including month-end. Daily/Weekly/Monthly are optional suggestion lists, loaded only with Add Suggested Products. Counted is the default tab; actively selected rows remain visible for entry. All Added and To Order expose pending/order-only rows. Search or Add Products selects any accessible goods product.

Submission requires at least one explicit count (including zero) OR one positive order quantity; uncounted products do not block it. No schedule is reloaded during submission. Uncounted is never converted into a zero count. Only positive quantities create RFQ lines. Empty submissions still rejected. Submitted data remains locked.

Left trash removes rows from the local draft; Save Draft/Submit persists removal atomically with other edits. Server checks row ownership, branch rights and draft state. Native line delete ACL is restricted to Purchase User with global company rules. Existing live counts are retained; no automatic deletion or stock/accounting change.

Tests in backups/inventory_optional_20261110: clone-only partial/order-only/count-only/suggestions/row-delete tests and actual OWL render/edit/save/trash tests. No production test transactions.

## Separate New Worksheet and Continue Draft (19.0.1.1.0)

Supersedes the old one-worksheet-per-day restriction. New Worksheet / Create New Worksheet always creates an independent blank record, even on the same branch/warehouse/date. Continue Draft finds the latest draft only; it never reopens submitted history and reports if none exists. Inventory History has a New Worksheet shortcut and retains read-only submitted records. Default branch follows active env.company when it is an enabled branch; HO/CWH/root contexts do not silently choose Pioneer and require an explicit branch choice. Historical records/POs untouched. Product catalog remains shared; old preloaded Pioneer rows are not evidence of different branch catalogs.

Migration removes only the obsolete exact unique(company_id,warehouse_id,date) database constraint. Latest previous-day product count reference sorts by count date, submitted timestamp and row id, not sum of counts. No daily COGS calculation added. Tests and restore point in backups/inventory_new_draft_20261110.

## Product selection and group browsing fix

The supplier addon get_workspace override now explicitly retains @api.model so real Odoo RPC calls pass sheet_id as an argument rather than a record id. Reloading after add returns the actual worksheet rows. Tests exercise odoo.service.model.call_kw, not only direct Python calls.

Group dropdown now derives from all accessible goods categories, not only categories of already-added lines. Choosing a group saves current edits, adds missing accessible group products idempotently (batched up to 100), and shows that group under All Added; no count is mandatory. Search can still select individual products, including existing blank rows. Suggested controls removed from workspace; historical scope fields retained. Actual OWL tests cover a truly NEW search result and group-driven row addition, not just selecting an existing row. Verification/backup: backups/inventory_select_group_20261110. No production data cleanup or transaction changes.

# Modal form structure programme — 19 November 2026

## Scope and evidence
Jimmy authorized review/restructure of all popup forms, in waves where volume requires. This is information architecture, not a global style makeover. Current database inventory: 94 target=new window actions /77 action models;124 active transient base form views;368 active base form views overall. Counts overlap and must not be added. Relational create/edit dialogs choose document forms dynamically, so a base form is a review candidate, not proof of an observed popup.

Complete model/action/view inventory: MODAL_FORM_INVENTORY_20261119.csv. Each row has assigned wave and status. Menu groups/access rights and business workflows must remain unchanged.

## Waves
1. Accounting report filters: Trial Balance, General Ledger, Journal Ledger, Open Items, Aged Partner Balance, VAT Report. IMPLEMENTED; Jimmy visual acceptance pending.
2. Finance operations: register payment, reversals, reconciliation-related tasks, petty cash and settlements.
3. Purchase/Sales/Inventory/Manufacturing: confirmation, returns/backorders, invoicing from orders, product/stock helpers.
4. HR, payroll, import/export/sync and contact/user tasks.
5. Remaining administrative/technical popups and contextual document quick-create/edit forms. Review actual entry routes before changing configuration forms.

## Wave 1 implementation
New isolated module somot_form_structure, depending on somot_theme/account_financial_report. Six inherited views at priority99, no core/OCA edits. Reorganized resolved form fields into Reporting period, Data scope, Account filters, Partner & analytic filters, Presentation options. Every field occurrence retained, including hidden dependencies. Ancestor invisible conditions propagated to moved fields. Field options/domains/context/groups/readonly/required/widgets preserved; checkbox labels grouped inline; wide filters have dedicated rows. Warning messages and footer buttons retained; removed redundant 'or' text between footer buttons. Existing date-range widgets and report-generation methods unchanged.

Validation: installed successfully; all6 combined views compile/get_view; field occurrence counts, field functional attributes and complete button attribute lists match the original snapshots. Backend assets build. Report numerical output/end-to-end export and staff-device screenshots remain pending. Inheritance compiled against current installed architecture; OCA upgrades require rerunning this comparison before release.

## Next work
Jimmy checks six report dialogs, particularly date range, analytic grouping/hierarchy options and partner/account filters. Continue wave2 using the CSV as the durable checklist; keep rollout P0 work visible. Do not claim all popup forms are already fixed.

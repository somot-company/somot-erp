# Content canvas audit — 19 November 2026

Target: #F8F9FA for the light-mode outer working canvas. Jimmy requested a cross-app audit.

## Corrected divergent custom canvases
- Revenue Matching Workbench: #F5F6F0 -> #F8F9FA.
- OCA bank reconciliation workspace: #F5F6F1 -> #F8F9FA.
- Purchase / Inventory & Order: --entry-bg #F5F7F6 -> #F8F9FA.
- Payroll Preview expanded workspace: white outer canvas -> #F8F9FA.
- Expanded form workspace: #F6F7F8 outer canvas -> #F8F9FA.

## Shared standard coverage / user check route
| App | Views to inspect |
|---|---|
| Dashboards | Financial Overview; Central Ware House |
| So Mot Revenue | Overview; Revenue Matching Workbench; Daily Revenue list/form |
| Invoicing | Reconcile Bank Statement Lines; customer invoice/vendor bill list/form |
| Purchase | Inventory & Order; RFQs; purchase orders |
| Sales | Quotations; orders; pivot/graph views |
| Inventory | Products; transfers; kanban/list/form |
| Manufacturing | Manufacturing orders list/form |
| Employees | Employee kanban/form; Payroll Preview expanded |
| Petty Cash / Expenses | Worksheet and batches; expense list/form |
| Discuss / Settings / Apps | Main content canvas |

## Implementation and limits
New final theme asset content_canvas.scss establishes --sm-content-canvas, --somot-workspace-bg and --sm-neutral-page at #F8F9FA. Scoped to internal light-mode shell; outer native/custom workspaces are normalized without changing sheets, cards, table-cell colors, dialogs, login, Workspace Home, sidebar/header glass or KPI palettes. Three custom root source colors were also corrected.

Verified: theme upgrade; backend CSS/JS build; compiled canonical rules load after historical theme overrides; JSDOM selector checks for 21 native/custom/expanded canvas targets and sheet/panel/Home exclusions. No data or permission changes. This is source/compiled-style verification, not a claim that every live app was visually opened. Screenshots and staff-device acceptance remain pending.

Backup and reproducible selector check: backups/content_canvas_audit_20261119/verify.cjs.

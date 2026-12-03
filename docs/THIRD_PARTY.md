# Source and license inventory

Odoo/OCA source is restored from pinned public upstreams in `upstream.lock.json`; consult each upstream license. Do not relicense third-party source.

## Custom addon declarations

| Addon | Version | Declared license |
|---|---|---|
| somot_bank_import | 19.0.2.2.0 | AGPL-3 |
| somot_branch_inventory_order | 19.0.1.3.0 | LGPL-3 |
| somot_cash_dashboard | 19.0.3.2.2 | AGPL-3 |
| somot_cwh_dashboard | 19.0.1.0.0 | AGPL-3 |
| somot_form_structure | 19.0.1.0.0 | LGPL-3 |
| somot_inventory_closing | 19.0.2.0.0 | LGPL-3 |
| somot_mrp_costing | 19.0.1.0.0 | LGPL-3 |
| somot_payment_proof | 19.0.1.0.0 | AGPL-3 |
| somot_payroll_import | 19.0.2.2.0 | AGPL-3 |
| somot_petty_cash | 19.0.2.0.0 | AGPL-3 |
| somot_revenue_control | 19.0.18.1.0 | AGPL-3 |
| somot_supplier_portal | 19.0.1.0.0 | LGPL-3 |
| somot_theme | 19.0.4.5.0 | LGPL-3 |
| somot_workspace_home | 19.0.1.0.0 | LGPL-3 |

## Bundled assets

The movement-chart browser bundle is built from React, ReactDOM, Recharts and clsx; source/package-lock and esbuild license sidecars are retained. Nunito font notices and existing image/icon attributions are retained in the theme. Icons8 and other illustration/image redistribution rights require owner review before any public release; private storage does not grant an asset license. This inventory is not a legal clearance.

## Iconsax navigation SVGs
42 SVGs from the official Vuesax/iconsax assets/icons Twotone and Bold directories, locally hosted in custom-addons/somot_theme/static/src/img/iconsax. Source, aliases and color modification are recorded in SOURCES.json; upstream GPL-3.0 license retained as LICENSE. Only fixed stroke/fill color changed from #292D32 to #00543C; path geometry and TwoTone opacity retained. Reference: https://app.iconsax.io/ and https://github.com/Vuesax/iconsax.

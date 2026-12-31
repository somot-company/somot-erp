# Shared backlog
Updated: 2026-11-17. Status: TODO unless stated otherwise. P0 blocks launch; P1 supports reliable launch; P2 can follow launch.

| ID | Priority | Work | Acceptance / deliverable | Owner / confirmer |
|---|---|---|---|---|
| PR-01 | P0 | Company private Git repository, pinned Odoo/OCA/dependencies | Source reproducible; no credentials, database or filestore in Git | Jimmy + assistant / company admin |
| PR-02 | P0 | test.somot.work and somot.work environments | Isolated databases/filestores, HTTPS, restart, access and deployment procedure verified | Jimmy + assistant / Peter |
| PR-03 | P0 | Backup and recovery | Consistent DB + filestore, off-server copy, successful restore drill | Jimmy + assistant / admin |
| PR-04 | P0 | Server integration authentication | Firestore works without personal local ADC; secrets outside source | Jimmy + assistant / admin |
| PR-05 | P0 | Accounts and branch permissions | Named users; branch isolation and HO oversight tested, second admin | Jimmy + assistant / department leads |
| PR-06 | P1 | Notifications and operational monitoring | SMTP/in-app notifications tested; failed jobs observable; staging cannot notify real users | Jimmy + assistant / treasurer |
| DA-01 | P0 | Pantry master data | Lorie/Louis approve products, units, packaging, prices, suppliers and priority BOMs | Lorie/Louis/Ronalyn + Jimmy |
| DA-02 | P0 | Accounting mappings and P&L | Accountant validates revenue, deductions, COGS, labor, expenses and internal elimination | Accounting + Jimmy / chief accountant |
| DA-03 | P0 | Opening balances and cutover | Inventory quantity/value, AP, internal balances, bank/cash, outstanding receipts and actual petty cash signed | Accounting + unit leads / chief accountant |
| DA-06 | P0 | CWH inventory opening and monthly closing | In UAT, open a supplier-free CWH worksheet, post the reviewed opening value, verify the next month's beginning inventory in P&L, and verify same-day and historical stock behavior | CWH + accounting |
| DA-07 | P1 | Periodic operating supplies | Review eligible products and company accounts. Verify opening reclassification and month-end expense under Operating Supplies before release. | CWH + accounting |
| DA-08 | P1 | Refresh product units on monthly counts | Refresh draft COGS and supplies worksheets after a base unit change. Convert compatible counts, retain entered numbers for nonconvertible units, and review rows flagged in red and refreshed costs. | CWH + accounting |
| DA-09 | P1 | Suggest unit costs on monthly counts | Review both COGS and Operating Supplies with a mix of billed receipts, Product Cost fallbacks and missing costs. Verify date cutoff and retained manual entries. | CWH + accounting |
| DA-10 | P1 | Monthly count grid controls | Review icon tooltips and column alignment. Combine missing-cost and count filters, and sort quantity, value and product name from the grid. | CWH + accounting |
| DA-11 | P1 | Refresh monthly units and suggested costs together | Verify refreshed default and billed costs on existing rows, preservation of manual costs, and red unit markers. | CWH + accounting |
| UAT-03 | P1 | CWH approval of branch requests | Verify branch submission, CWH quantity review, native intercompany order creation, and the direct supplier workflow on staging before release. | CWH + branch leads |
| UAT-04 | P1 | Shared CWH intercompany price | Verify the approved quantity uses the warehouse pricelist on both linked orders, including tax-included prices and approval after a price change. | CWH + accounting |
| UAT-05 | P1 | Supplier line rounding on CWH bills | Verify positive and negative differences against the supplier invoice, unchanged source quantity and unit price, and the posted payable balance. | CWH + accounting |
| UAT-06 | P1 | Supplier line rounding on CWH purchases | Verify purchase totals before approval and that multiple receipts and bills allocate the same total without changing quantities or the original unit price. | CWH + accounting |
| DA-04 | P0 | Payroll phase-one method | Preview reconciles HR; agreed posting procedure includes employer contributions and 13th month | HR + accounting |
| DA-05 | P1 | Asset register | Owners/location/cost/date recorded; useful lives approved or limitation documented | Unit leads + accounting |
| UAT-01 | P0 | Pantry + pilot branch + Ayala tests | Purchase/receipt/bill/payment, sales/bank, petty, production, counts and P&L pass | Jimmy + department leads |
| UAT-02 | P0 | Exceptions | Partial delivery, cancellation, return, duplicate import, mismatches and correction tested | Jimmy + assistant / accounting |
| TR-01 | P0 | Training and SOP | Each role completes a practical exercise; concise guides and issue log available | Jimmy / department leads |
| UX-01 | P1 | Usability blockers only | Navigation, text, scrolling and save/submit readable and usable on staff devices | Jimmy + assistant / pilot users |
| UX-02 | P2 | Login and visual polish | Review current login animation/layout and submit concrete screenshots; preserve native authentication | Jimmy + assistant / Jimmy |
| UX-03 | P2 | Remaining UI requests | Capture each new request with screen, expected result and acceptance before implementation | Jimmy + assistant |
| GO-01 | P0 | Go/no-go and first-week support | No blocking errors; restore, permissions, training and opening-data approvals recorded | Jimmy / Peter + chief accountant |

## Completed in this preparation task
- DOC-01: Created persistent project status, rollout, backlog and handoff documents.
- DOC-02: Added root AGENTS.md continuity instructions.
- BK-01: Baseline backup: see BACKUP.md for actual result; do not mark restore-tested until a restore drill passes.

## Change log
- 2026-11-17: Initial backlog captured from working history; no implementation items above marked accepted without evidence.

- 2026-11-17 UX-02: Login form contrast correction implemented (light surface, dark labels/inputs, green primary action). Native authentication unchanged. Frontend CSS compiled successfully; HTTP 200 and native CSRF/password fields verified. Visual acceptance pending Jimmy.

- 2026-11-17 UX-02: Replaced login GIF with supplied Isometric data analysis Lottie JSON; locally hosted lottie-web 5.13.0 + MIT license. HTTP checks confirm JSON, new markup and initializer served; reduced-motion supported. Visual acceptance pending Jimmy.

- 2026-11-17 UX-02: Login now flips into illustration area on right; welcome copy stays left. More opaque 97% white surface with 56px backdrop blur. Keyboard Escape/back, inert hidden side and reduced motion supported. HTTP markup/assets checked; visual acceptance pending Jimmy.

- 2026-11-17 UX-02: Further reduced login form transparency at user request: 97% opacity -> 100% (opaque white); blur retained. Visual acceptance pending.

- 2026-11-17 UX-02 clarification: Login surface 10% transparent (90% opacity), backdrop blur 50px (CSS blur uses length, not percent). Supersedes previous 100% opacity setting.

- 2026-11-17 UX-02 visual correction: 60% white login glass with 50px blur; illustration retained behind form at 65% opacity so frosted transparency is visible. Overrides prior 90% surface setting; visual acceptance pending.

- 2026-11-17 UX-02: Removed welcome paragraph; Login pill now beside tagline with frosted surface. Illustration hides on flip. Workspace title types once at 150ms/character then blinking caret; reduced-motion fallback. HTTP markup/CSS checks passed; visual acceptance pending.

- 2026-11-17 UX-04: Finance dashboard v2 implemented on user approval for major interface experiment. Scoped theme SCSS, neutral sage workspace, forest bank card, five tinted KPI cards, revised bank/chart/table/attention/expense surfaces. All six metrics and XML data/action bindings preserved; OWL/action tests and backend asset compilation passed; HTTP 200. Visual/responsive acceptance pending user screenshots. Rollback: backups/finance_interface_v2_20261117. Production backlog unchanged.

- 2026-11-17 UX-04: User-approved sage monochrome trial: sidebar #173C1A, dashboard workspace #A6CDA8, light gradient cards #EBF5EC/#D6E9D7, highlighted bank #397F3D. Table surfaces remain opaque near-white; bank logos and semantic warnings preserved. Chart secondary series distinguished by lighter dashed stroke. No data/action/binding changes. Asset compilation passed; visual acceptance pending. Rollback manifest: backups/finance_sage_20261117.

- 2026-11-17 UX-04: User reverted color experiment: sage stylesheet removed from assets, original dark forest sidebar restored; finance v2 retains layout but uses light grey workspace and white KPI cards, forest bank highlight. Pastel expense categories neutralized. No data changes.

- 2026-11-17 UX-04 correction: True neutral workspace #F4F5F7 applied to dashboard and surrounding kanban canvas; grey table headers, white cards. Module upgraded to refresh asset manifest. Compiled bundle verified: neutral grey present and sage background absent.

- 2026-11-17 UX-04 clarification: Removed custom dashboard background color; dashboard and surrounding kanban now use shared --somot-workspace-bg token, matching other application pages. No independent grey/sage background. CSS compilation passed.

- 2026-11-17 UX-04: Financial Overview header + six KPIs + Bank Accounts/Daily Movement now share one outer white container. Cash Flow/Needs Attention and Expenses remain below. Data/action bindings preserved; OWL and asset compilation passed. Backup finance_unified_container_20261117; visual acceptance pending.

- 2026-11-17 UX-04: Reload kept in compact control grid; demo banner visually hidden (Exit Demo and tooltip retained); all six KPI icons moved to title row, amounts aligned right. OWL and asset checks passed; visual review pending.

- 2026-11-17 UX-04: Removed bank-row logos; bank name/currency single-line with 48px divided rows. Bank and movement frames borderless; long rounded section/table headers. Shared --sf-pill-bg #F0F2F1 for dropdowns, switches and headers; active switch white. Existing actions preserved, OWL/assets passed. Visual acceptance pending. Backup finance_bank_compact_20261117.

- 2026-11-17 UX-04 clarification: Removed pill fills from Bank Accounts/Daily Movement titles and bank table header. Stronger table separators and header weight. Controls share sage #EDF3EF; active segment white. CSS compilation passed; visual acceptance pending.

- 2026-11-17 UX-04: Bank Accounts and Daily Movement wrapped in separate borderless sage-grey #EDF3EF inset panels, radius18/padding16; no data changes. CSS passed; visual review pending.

- 2026-11-17 UX-04: Small layered-reference trial limited to Financial Overview heading + six KPIs: grey backing, white-rimmed light cards and soft lifted shadows; bank highlight retained. Banking/chart panels unchanged. CSS passed; user visual acceptance pending. Rollback finance_layer_trial_20261117.

- 2026-11-17 UX-04: Layer refinement: white content canvas; full unified Financial Overview container grey #F1F2F1 including banking/chart area; inner panels near-white. CSS passed; visual acceptance pending.

- 2026-11-17 UX-04: Grey container lightened to #F5F6F5; KPI surfaces slightly darker, white rim 1.5px, balanced low-opacity 0/0/12px shadow. CSS passed; visual review pending.

- 2026-11-17 UX-04 correction: Removed green tint from layer surfaces: container #F5F5F5, KPI #F8F8F8 -> #F2F2F2, inner bank/chart #FCFCFC; neutral black shadows. White rim unchanged. CSS passed.

- 2026-11-17 UX-04: Bank balance white rim opacity95%, 1.5px; six KPI shadows shifted to tight darker bottom contact shadow (0 5px 7px -4px). CSS passed; visual review pending.

- 2026-11-17 UX-04: Five light KPI surfaces brightened to #FFFFFF -> #FCFCFC; bank highlight, rim and contact shadows retained. CSS passed.

- 2026-11-17 UX-04: Trial concentric radial gradient on five light KPI cards: white center fading to neutral #F0F0F0 inner perimeter; existing rim/shadow retained. CSS passed; visual acceptance pending.

- 2026-11-17 UX-04: Restored exact small layered trial requested by user: grey backing only on Financial Overview header + six KPIs, light white-rim cards and original lifted shadow, green bank. All subsequent full-container/surface/rim/shadow/radial trials removed. CSS passed; latest pre-restore source retained in finance_restore_layer_trial_20261117.

- 2026-11-17 UX-04: Bank Accounts/Daily Movement now grey outer sections with rounded light inset table/chart cards; existing title placement, compact bank rows and actions preserved. CSS passed; visual acceptance pending. Backup bank_movement_layer_20261117.

- 2026-11-17 UX-04: Movement SVG gradient strokes (income green/teal, outflow rose/lilac) and masked gradient areas fading 16% to 0. Data/path calculations unchanged. OWL/action and asset checks passed; visual acceptance pending. Backup movement_gradient_20261117.

- 2026-11-17 UX-05: Implemented actual React/Recharts Area Chart with adapted MIT shadcn/ui Chart primitives in Daily Movement. Lazy local bundle, OWL lifecycle adapter, Shadow DOM styling, shared tooltip, green/rose gradient areas, series toggles, 7/30/all windows within selected global period; full selected days replace previous 14-active-day truncation. Currency/date/company RPCs unchanged. Real React SVG, mouse tooltip, presets, legend, empty/single-day, currency update and unmount tested in JSDOM; OWL adapter/asset upgrade and HTTP checks passed. Browser visual acceptance pending Jimmy. Backup movement_recharts_20261117.

- 2026-11-17 UX-04: User-approved flattening: single neutral #F3F3F3 dashboard canvas, nested financial/bank/chart/expense surfaces transparent, white rims and card shadows removed, green Bank Balances preserved. Recharts and chart gradients unchanged; build/CSS passed. Backup finance_flat_20261117; visual acceptance pending.

- 2026-11-17 UX-04 correction: Reversed transparent/flat-all experiment. Restored white KPI/table/chart/card surfaces; neutral #F5F5F5 financial backing, shared page background token; card shadows removed only. Bank highlight and Recharts preserved. CSS passed; visual acceptance pending.

- 2026-11-17 UX-04: Split shared wrapper into three groups: financial header/KPIs, bank accounts, daily movement. Removed enclosing border; neutral backing and white inset data surfaces, no shadows. OWL/assets passed; visual acceptance pending. Backup finance_three_groups_20261117.

- 2026-11-17 UX-04: Three group surfaces (Financial Overview, Bank Accounts, Daily Movement) changed to white; layout/content unchanged. CSS passed.

- 2026-11-17 UX-04: Five KPI cards use neutral #F7F7F7 fill, 1px #E8E8E8 border, radius20 and no shadow; bank highlight unchanged. CSS passed.

- 2026-11-17 UX-04: Removed border from five KPI cards; #F7F7F7 fill, radius20 and no shadow retained. CSS passed.

- 2026-11-17 UX-05: Unified Movement controls inside React header: row1 currency switch left / date-window switch right; row2 plotted range left / full-period net amount right. Currency callback retains OWL state; net label explicitly selected-period. React tooltip/filter/currency/bridge tests and asset build passed; visual acceptance pending. Backup movement_header_20261117.

- 2026-11-17 UX-05: Fixed lazy chart version mismatch risk: build now fingerprints runtime URL from bundle SHA256, forcing matching chart/header assets after changes. Real currency callback/render test passed; fingerprinted HTTP payload verified. User visual check pending.

- 2026-11-18 UX-04: Added compact dark contact shadows to major Invoicing dashboard cards only (Financial Overview, Bank Accounts, Daily Movement, Cash Flow, Needs Attention, Expenses). Inner KPIs remain flat; colors/layout unchanged. CSS passed; visual acceptance pending. Backup dashboard_major_shadow_20261118.

- 2026-11-18 UX-04: Unified Bank Accounts and Cash Flow inner table styling: transparent bold headers, outer 1px frame and single header divider; body row borders removed. CSS passed; visual acceptance pending. Backup dashboard_table_style_20261118.

- 2026-11-18 UX-04: Replaced table outlines/header divider with shared #EDF3EF header and alternating white/#F6F8F6 body rows for Bank Accounts/Cash Flow. No borders; bold header retained. CSS passed.

- 2026-11-18 UX-06: Standardized supplied brand palette (#163917/#3B7D3B/#FFFFFF, #FED350/#AD1F25), shared tokens/backend/login roles and exact legacy brand literals in 17 SCSS files. Neutral surfaces/layout retained; chart income aligned with green, outflow semantic contrast preserved. BRAND_COLORS.md records source inconsistency and usage rules. Backend/frontend compilation, contrast >=4.5, React/chart/OWL and HTTP tests passed; visual acceptance pending. Backup brand_system_20261118.

- 2026-11-18 UX-06: User-requested emerald trial sampled from image #01613B with derived dark #034B30 and pale control #EDF5F1, replacing leaf-green UI roles. Neutral surfaces/layout retained; yellow/red unchanged. Backend/frontend builds passed, chart rebuilt with cache fingerprint. Official brand reference retained in BRAND_COLORS.md; trial visual acceptance pending. Backup emerald_trial_20261118.

- 2026-11-18 UX-06: Applied reviewed finance palette: uniform dark KPI totals, emerald-tinted financial icons, consistent page/panel/KPI/mint roles, stronger enabled Actions and active-segment borders. Recharts uses fixed emerald and muted-purple series (no hue shift). All React/tooltip/legend/currency/OWL and backend asset checks passed. Source backup finance_color_refinement_20261118; visual acceptance pending.

- 2026-11-18 UX-06: Dashboard decorative icons replaced with 9 actual Icons8 Pulsar Line local PNGs in #3B7D3B; tint filters disabled. Small light backing on Bank Balances icon for contrast. Bank logos/actions/sidebar unchanged. Source metadata/attribution retained. PNG color, OWL/assets and HTTP checks passed; visual review pending. Backup dashboard_line_icons_20261118.

- 2026-11-18 UX-06: Bank Balances icon white, no pale backing; other dashboard icons remain Pulsar Line #3B7D3B. CSS passed.

- 2026-11-18 UX-06: Applied user-approved three-level shared CSS hierarchy to sidebar/primary buttons/hero, secondary controls/table headers, and alternating rows/subtle surfaces. Native table selection excluded from stripe rules; chart controls consume inherited tokens. Theme upgrade, chart build, backend assets and HTTP passed; visual acceptance pending. Backup color_hierarchy_20261118.

- 2026-11-18 UX-06 TEMPORARY: Grey hierarchy preview active via gray_preview.scss (charcoal #353535, secondary #E9E9E9, subtle #F5F5F5). Emerald source untouched. User intends immediate undo: remove gray_preview asset or restore manifest from backups/gray_preview_20261118, upgrade theme/rebuild assets. Chart series/semantic alerts retain meaning; CSS passed.

- 2026-11-18 UX-06: Grey preview undone at user request. gray_preview.scss removed from asset list; compiled bundle confirms emerald #01613B hierarchy restored. Original source preserved.

- 2026-11-18 UX-06 TEMPORARY: Fresh-green preview: sidebar/hero #00543C, primary controls/tabs/icons #008A45, chart income #00B14F. Neutral/mint/background/layout unchanged. Reversible CSS asset fresh_green_preview.scss and backup fresh_green_preview_20261118 (manifest, XML icon filter, chart sources/bridge). React chart tests and asset compile passed; visual acceptance pending. To undo restore backed-up files, rebuild chart and upgrade theme.

- 2026-11-18 UX-06 TEMPORARY comparison: Swapped preview groups: sidebar/hero #008A45; primary buttons/tabs/icons #00543C. Chart income #00B14F unchanged. Previous trial saved in fresh_green_preview_20261118/fresh_green_before_swap.scss + dashboard_before_swap.xml. Assets passed.

- 2026-11-18 UX-06: Reverted color-swap comparison only; fresh-green preview remains active with sidebar/hero #00543C, primary controls/icons #008A45 and chart income #00B14F. Assets passed.

- 2026-11-18 UX-06: Buttons/tabs now #00543C like sidebar/hero; icon preview remains #008A45. Fixed legacy Net Flow header override so Cash Flow mint header spans all columns. CSS passed; visual acceptance pending.

- 2026-11-18 UX-06: Mint secondary surfaces replaced with Odoo-like light grey #F1F2F3; subtle rows #F7F7F7, selected-control border #C8CDD0. Primary greens unchanged. Chart switch rails inherit shared token. CSS passed.

- 2026-11-18 UX-06: Extended #F1F2F3 neutral grey to standard content canvases and dashboard; white document sheets/cards preserved. CSS passed.

- 2026-11-18 UX-06 correction: Replaced guessed #F1F2F3 with actual installed Odoo $o-webclient-background-color ($o-gray-100 = #F8F9FA) for preview content canvases/neutral control surfaces. Native view background is white, workspace background grey. Uses Sass variable rather than guessed literal. CSS passed.

- 2026-11-18 UX-04: Major card contact shadow minimized to 0 2px 3px -2px rgba(0,0,0,.16), replacing darker two-layer shadow. CSS passed.

- 2026-11-18 UX-06: Slightly deeper neutral #F1F2F3 trial on light KPI cards, controls/switch rails and shared secondary roles; page canvas stays native #F8F9FA. Source backup subtle_gray_contrast_20261118. CSS passed; visual comparison pending.

- 2026-11-18 UX-06: Lightened last neutral secondary-surface trial from #F1F2F3 to user-selected #F6F7F8; native page #F8F9FA unchanged. CSS passed.

- 2026-11-18 UX-07 TEMPORARY: KPI-only neutral pastel gradients with top-right diffuse light (sales blue-grey, costs dusty peach, result sage, payables sand, collections lavender-grey; bank emerald). No layout/data/typography changes; dark totals retained, subtle inset highlight only. Scoped kpi_pastel_preview.scss appended to theme assets. Remove asset to undo; manifest backup kpi_pastel_light_20261118. CSS passed; visual acceptance pending.

- 2026-11-18 UX-07: Removed radial spotlight/inset bevel; all six KPI cards use a slightly deeper lower-left to light upper-right linear gradient, including emerald bank. No shadow/border. CSS passed; visual acceptance pending.

- 2026-11-18 UX-07: Increased saturation/brightness of KPI diagonal gradients: cyan, peach-orange, fresh sage, golden cream, lavender; brighter emerald bank. Direction and no-bevel treatment retained. Previous palette saved before_vivid.scss; CSS passed, visual acceptance pending.

- 2026-11-18 UX-07: Six KPI icons moved to 96px thicker white 48%-opacity watermarks, lower-left partially cropped, with content above and pointer events disabled. Current gradient palette retained. Previous style before_watermark.scss; CSS passed, visual acceptance pending.

- 2026-11-18 UX-07: User requested white KPI titles and monochromatic values: deep blue/orange/green/ochre/purple for five colored cards, pale mint bank value. Warning details retained. CSS passed; visual/readability review pending; previous before_white_titles.scss.

- 2026-11-18 UX-07: Six KPI gradients changed to vertical, dark top -> light bottom; colors and text unchanged. CSS passed.

- 2026-11-18 UX-07: Added 1px translucent white inset rim to six KPI cards, strongest on top (70%), faint sides/bottom. No layout change/external shadow. CSS passed.

- 2026-11-18 UX-07: Upper KPI light rim increased to 2px (sides1.5px); watermark images tilted 10deg clockwise. CSS passed.

- 2026-11-18 UX-07: Bank currency dropdown moved to footer replacing View accounts; new top-right diagonal arrow invokes existing reviewBanks navigation. Currency menu opens upward to remain in view; keyboard handlers retained. OWL/assets passed. Backup bank_card_currency_footer_20261118.

- 2026-11-18 UX-07: Currency trigger transparent with white border; all six KPI detail buttons use consistent thicker 2.6px diagonal SVG arrows, native actions/demo disabled state retained. OWL/assets passed.

- 2026-11-18 UX-07: Desktop KPI grid bank hero 1.5fr vs peers1fr; bank value approx15% larger. Approved palette/equal heights retained; smaller-screen grid unchanged. CSS passed; visual acceptance pending. Backup kpi_hero_proportion_20261118.

- 2026-11-18 UX-08: Added Recent Transactions beside Movement, 4 single-line columns, latest8 posted/reconciled bank statement lines only; selected company/journal/currency/date scope reused without sudo. Opens linked journal entry; View all opens filtered reconciled list. Bank Accounts preserved below (same anchor from bank KPI). Demo uses fictional records and disables navigation. Real ORM tests verify pending exclusion, latest8 ordering/date/journal filters and signs; fixtures rolled back. OWL/assets passed. Backup recent_reconciled_20261118; visual acceptance pending.

- 2026-11-18 UX-05: Money Out chart series/area/legend/tooltip changed to Costs card orange #FFAD79; Money In unchanged. Rebuilt local chart with new cache fingerprint and Odoo JS. Backup chart_outflow_orange_20261118.

- 2026-11-18 UX-08: Recent Transactions adds Partner column (blank as dash), muted bank badges, in/out direction icons, emerald/orange signed values and hover detail arrow; single-line truncation preserved. TPBank suffix removed from dashboard display only, journal record unchanged. OWL/assets passed. Backup recent_table_enrichment_20261118.

- 2026-11-18 UX-08: Bank Accounts adds per-bank Money In/Out using existing selected-period totals, no new accounting computation. Bank name font/color matches Recent Transactions. Bank badges uniformly 66x26px pills with centered labels. OWL/assets passed; visual acceptance pending. Backup bank_in_out_columns_20261118.

- 2026-11-18 UX-08 correction: Removed bank-label badge fills in Recent Transactions; labels keep plain colored text. Bank Accounts name text matched recent table 14px/#18352C; disabled demo name opacity reset to1 (action remains disabled). CSS passed.

- 2026-11-18 UX-08: Verified original Recent Transactions size15px in pre-enrichment backup; restored 15px across recent/bank tables, name/currency and plain bank labels. CSS passed.

- 2026-11-18 UX-08: Bank Accounts name links use same bank identity colors as Recent Transactions labels (BPI burgundy, BDO/GCash/PNB blues, TPBank purple); 15px/no background retained, demo opacity remains1. OWL/assets passed.

- 2026-11-18 UX-08: Bank Accounts bank-name weight increased to750, existing15px/brand colors retained. CSS passed. Per-bank chart ideas discussed only, not implemented.

- 2026-11-18 UX-07: Six KPI values now count up smoothly over850ms on value change/mount; presentation-only formatter preserves currency signs/grouping/decimals and exact final string, supports multi-currency/negative/no-value. Reduced motion shows final immediately; frame cleanup on unmount/update and accessible fixed final label. Formatting, real OWL animation/reduced-motion and template/action tests passed; module/JS built. Backup kpi_countup_20261118; visual acceptance pending.

- 2026-11-18: Applied the existing six-KPI gradients, bright inset rim, white headings and tilted white watermark icons to the four Expenses groups. Inner document cards and actions preserved. Backup: `backups/expense_kpi_style_20261118`.

- 2026-11-18: Undid the Expenses KPI style preview at user request; restored the previous Expenses appearance.

- 2026-11-18: Unified Recent Transactions, Bank Accounts and Cash Flow: 15px headers/body, dark-green bold headings, 44px table headers, 48px rows, white/gray stripes without borders. Cash Flow reduced cell padding without resizing currency flags. Backend assets compiled; visual acceptance pending. Backup: `backups/dashboard_table_unification_20261118`.

- 2026-11-18: Revenue Overview now uses a client workspace with four currency-separated KPI totals, a permitted-unit selector, and one comparison table. Exact-unit summaries prevent parent/branch double counting; scoped server actions retain access checks. Prior kanban remains in source for rollback. Verified module upgrade, backend RPC and action domains, OWL template compilation, currency grouping/filter tests, asset build. User screenshot/visual acceptance pending. Current period remains month-to-date; chart deferred to next step. Backup: `backups/revenue_overview_workspace_20261118`.

- 2026-11-18: Revenue Overview header and KPI row grouped into white summary container. Gross uses Bank Balances green, followed by blue, gold and purple; added tilted white watermark icons. Scoped toolbar sizing prevents wide-screen button wrapping; Overview menu sequence 0 verified first in both menu locations. OWL template and assets verified; screenshot acceptance pending. Backup: `backups/revenue_overview_header_20261118`.

- 2026-11-18: Added Total Deduction KPI (Gross Sales minus Net Settlement, explanatory tooltip); restaurant parent filter labeled Restaurant All Branches and includes descendants, parent hidden from comparison rows. Normalized long dashes to short hyphens in 3 company names, preserving IDs and hierarchy; old names saved in `backups/revenue_deduction_names_20261118/company_names.json`. Verified backend KPI data/action domains, assets and OWL template/filter logic.

- 2026-11-18: Added inclusive from/to date range and Apply to Revenue Overview; KPI/table queries and drill-down actions use applied dates, reversed ranges rejected. Unit dropdown ordered All Permitted Units, Restaurant All Branches, CWH, then branches; detail icon changed to chevron. Backend date/action tests and assets passed; visual review pending. Backup: `backups/revenue_date_picker_20261118`.

- 2026-11-18: Replaced Revenue Overview native date inputs with Odoo useDateTimePicker range popover, matching Financial Overview calendar pill and explicit Apply behavior. Template and assets compiled; visual acceptance pending. Backup: `backups/revenue_native_date_picker_20261118`.

- 2026-11-18: Added React/Recharts daily revenue bar chart to the left of Revenue by Unit (40/60 desktop, stacked narrow screens). Bars use Gross Sales green gradient #006B47 to #28AA76. Default 15 Days; 30/15/7 presets anchored to applied end date and Odoo Custom range. Gross/Net selector, unit filtering, separate currency selection, zero-filled dates and explicit empty/error states. Existing shared runtime extended without replacing Daily Movement area chart; cache fingerprints updated for both adapters. Verified OWL compile, React SVG/gradient/empty/unmount checks, daily aggregate/date scope, backend assets and module upgrade. Visual acceptance pending. Backup: `backups/revenue_bar_chart_20261118`.

- 2026-11-18: Added Revenue Overview Preview Demo/Exit Demo with deterministic fictional daily sales, synchronized KPI and unit totals, range/unit filtering and demo banner. Demo generates display data only and blocks record drill-downs; no financial records are created. Backup: `backups/revenue_mock_preview_20261118`.

- 2026-11-18: Moved Revenue Preview Demo beside the Revenue Overview title and allowed control-row wrapping to prevent clipping; restarted Odoo and rebuilt assets. Visual confirmation pending.

- 2026-11-18: Revenue toolbar restored to one row on wide screens; removed demo warning strip while retaining Exit Demo. CWH overview now reads confirmed Sales Orders sold to company-branch partners, excluding tax, with Gross=Net and zero deductions (also in mock). CWH drill-down opens matching Sales Orders; bank receipts are not inferred from orders. Sales use existing access rules and selected date range/time zone; no source records changed. Verified CWH access/domain, totals identity, assets and mock tests; visual acceptance pending. Backup: `backups/revenue_cwh_sales_20261118`.

- 2026-11-18: Created native spreadsheet dashboard 9, CWH Sales Overview, by copying Sales dashboard 3 (original preserved byte-for-byte). Scoped all pivots/lists/chart sources and linked views to CWH and branch customer partners; limited publication to CWH company. Kept native KPI formulas, previous-period comparisons and drill-downs; simplified filters to Period/Branch/Product/Category (30 days default), green bar sales trend, Sales by Branch horizontal chart, green category chart palette, enlarged spreadsheet table fonts and row spacing, removed lower marketing table cells. No transactional data written. Native data-source domains and readonly serialization verified; screenshot acceptance pending. Source snapshot and recreation script: `backups/native_cwh_dashboard_20261118`. New URL `/odoo/dashboards?dashboard_id=9`.

- 2026-11-18: Installed somot_cwh_dashboard, replacing the existing Dashboards client action/menu and old `/odoo/dashboards` route content with an OWL CWH Sales workspace. Native Sales dashboards 3 and 9 unpublished, retained for rollback. Six KPIs: confirmed sales, open quotes, confirmed orders, average order, awaiting delivery (pending/started/partial), ready-to-invoice orders. React revenue bars, top branches/products/categories, recent orders, date/branch filters and scoped drill-downs. Preview Demo is display-only with blocked record links. All amounts exclude tax, converted into CWH currency at order date; confirmed sales include internal sales (not consolidated retail revenue). Tested actual OWL mount/demo toggle, backend rollback fixtures for amounts/quantities/prior comparison/quote-cancel-external exclusion and drill-down isolation, invalid dates/scope, module upgrade, native route and asset build. Visual acceptance pending. Backup/tests: `backups/cwh_custom_dashboard_20261118`. Production readiness plan unchanged.

- 2026-11-18: CWH dashboard six KPI cards now match Invoicing gradients, white titles, monochromatic values, inset bright rim, tilted white watermark icons and arrow links. Added standard Icons8 Pulsar Line icons left of five panel titles and removed unrelated Font Awesome section icons. Actual OWL mount/demo rendering and asset build passed; visual acceptance pending. Backup: `backups/cwh_invoicing_style_20261118`.

- 2026-11-18: Fixed CWH dashboard KPI/ranking drill-down TypeError: window action lacked views required by Odoo action preprocessing. Added explicit list/form views, awaited frontend doAction errors, fixed same custom action in Revenue CWH link. Verified all six KPI and three ranking actions against native get_views list/form loader and scoped domain queries; assets rebuilt and service restarted. Backup: `backups/cwh_action_views_fix_20261118`.

- 2026-11-19: Fixed refresh routing for Central Ware House: canonical cwh-sales path on action 338 and component, legacy dashboards URL/tag aliases to same CWH component. Tab/action/heading renamed Central Ware House. Native noupdate records updated explicitly; unused auxiliary action path cleared to respect unique path constraint. Backend route/title/assets checks and legacy/canonical OWL registry/mount tests passed. Backup: `backups/cwh_reload_route_20261119`.

- 2026-11-19: Added Revenue-only secondary navigation pilot in somot_theme: 64px app rail + collapsible 224px white app menu, grouped menu sections/search/current-page state, local remembered group/open preferences, mobile drawer, header submenu row hidden only in standalone So Mot Revenue. App rail labels/tooltips adapt without changing global collapse preference; exiting Revenue restores existing layout. All entries come from permission-filtered native menu service and use selectMenu actions; no access changes. Verified actual permitted-menu completeness, OWL mount/search/selection/collapse/mobile/app-exit cleanup and module/assets build. User screenshot acceptance pending. Backup: `backups/revenue_secondary_nav_20261119`.

- 2026-11-19: Revenue navigation pilot v2 moves app shortcuts into a full-width #00543C header (white Pulsar icons, eight shortcuts, active indicator, All Apps searchable picker), removes vertical app rail, and positions 224px white secondary menu below header at left. Desktop content gains 64px; mobile uses All Apps + menu drawer. Scoped only to So Mot Revenue; other apps keep existing shell. Verified OWL mount, permitted-menu completeness, search/collapse/app-exit cleanup, header shortcut/All Apps selection and backend asset compilation. Browser screenshot acceptance pending. Backup: `backups/revenue_header_apps_20261119`.

- 2026-11-19: Refined Revenue secondary navigation: links 15px/23px, group labels 12px, app title 18px; active item uses bold green text without background; removed right divider. Group toggles now accordion with one open at a time, normalized legacy preferences and preserved search access. Verified mounted menu/search/app-switch regressions plus accordion open/close assertions and assets. Backup: `backups/revenue_nav_refinement_20261119`.

- 2026-11-19: Strengthened Revenue secondary-menu hierarchy: heavier/darker uppercase group headings, indented regular-weight child links, subtle guide line inside expanded group, quiet bold-green active item without fill. Right sidebar divider remains removed. CSS compilation passed; screenshot acceptance pending. Backup: `backups/revenue_nav_hierarchy_20261119`.

- 2026-11-19: Increased Revenue secondary nav to 248px (content offset synchronized), group titles explicitly 15px/23px, weight 850, dark #202723 with override specificity. Restarted service and rebuilt assets after prior screenshot showed old styling. Backup: `backups/revenue_nav_group_size_20261119`.

- 2026-11-19: Secondary menu child links enlarged to 17px/26px green #00543C, moderate 500 weight (700 current), 48px minimum row spacing; group spacing increased. CSS compiled. Backup: `backups/revenue_nav_child_readability_20261119`.

- 2026-11-19: Revenue desktop secondary sidebar now spans full viewport height; green header starts at same left offset as content (248px open, 0 collapsed). App picker anchor follows content offset. Mobile drawer behavior retained. CSS compiled; visual confirmation pending. Backup: `backups/revenue_content_header_20261119`.

- 2026-11-19: Restored Revenue pilot header to white with dark-green app icons/text and pale active/hover controls, preserving full-height secondary sidebar and content-width header. CSS compiled. Backup: `backups/revenue_white_header_20261119`.

- 2026-11-19: Restored existing dark-green/gold logo.png at top of Revenue secondary sidebar (164px, original proportions). Existing app name/menu/search retained. Asset compilation passed; visual acceptance pending. Backup: `backups/revenue_sidebar_logo_20261119`.

- 2026-11-19: Sidebar app title now opens searchable app picker with right chevron; Workspace subtitle moved below title. Removed desktop SM mark and left header toggle, kept mobile navigation access. Default desktop menu open to prevent saved collapsed preference hiding the only title switcher. Tested switcher bus/outside-click behavior, menu/app selection and asset build. Backup: `backups/revenue_app_switcher_20261119`.

- 2026-11-19: Increased Revenue desktop sidebar from 248px to 372px (1.5x); header/content offsets inherit same width. Mobile width unchanged. CSS compiled. Backup: `backups/revenue_sidebar_372_20261119`.

- 2026-11-19: Revenue desktop sidebar narrowed to 320px, synchronized header/content offsets. App-title switch fills header width and title stays on one line; Workspace subtitle remains below. CSS compiled. Backup: `backups/revenue_sidebar_320_20261119`.

- 2026-11-19: Applied approved navigation style to all apps: white content-width header with app shortcuts/All Apps, full-height 320px sidebar with dark logo, one-line app-title switcher and Workspace subtitle, 17px green child menus and dark group headings, text-only active item, accordion groups. Preferences isolated per app in somot.workspace.navigation. Root-only actions included without duplicate action links; all menus sourced exclusively from native permitted menu tree. Verified actual OWL mounts for 13 permitted apps, complete native action coverage/no foreign menus, per-app group preferences, mobile drawer, header search/selection and assets. No accounting/access changes. Visual acceptance pending. Backup: `backups/global_workspace_navigation_20261119`. Production plan remains active.

- 2026-11-19: Replaced header Chat and Activity glyphs with Icons8 Pulsar Line chat/clock at 24px, green #00543C, using alpha masks. Native buttons, labels, counters and behavior preserved. Verified transparent assets and CSS build. Backup: `backups/header_icons8_20261119`.

- 2026-11-19: Compacted shared sidebar: logo 164→144px, reduced branding/header/search/group padding and spacing, child minimum row 48→40px with unchanged 17px type. Menu scrollbar hidden with scrolling retained. CSS compiled. Backup: `backups/sidebar_compact_spacing_20261119`.

- 2026-11-19: Added 44px app icon beside sidebar title + Workspace subtitle; removed app shortcut strip and All Apps button from header. Sidebar title/chevron still opens permission-filtered searchable app picker, now anchored below title. All 13 permitted apps, menu completeness, picker search/selection/anchoring and assets tested. Header future-content proposal pending; no new header features added. Backup: `backups/sidebar_app_identity_20261119`.

- 2026-11-19: Moved app icon/title/Workspace switcher from sidebar to left of content header; native desktop breadcrumbs follow it through an OWL portal with working native back callbacks, avoiding duplicate breadcrumb below. Create/search/filter controls retained; dialogs keep breadcrumbs inside their own control panels, mobile native breadcrumbs retained. Client dashboards without control panels use action-name fallback. Header 56px, sidebar retains logo/search/groups. Verified all 13 permitted app menus/header picker and actual native breadcrumb portal mount/back/duplicate/dialog tests, plus assets. Visual acceptance pending. Backup: `backups/header_app_breadcrumb_20261119`.

- 2026-11-19: Returned app icon/title/Workspace switcher to sidebar at user request; kept native Odoo breadcrumbs in header. Assets compiled. Backup: `backups/sidebar_identity_return_20261119`.

- 2026-11-19: Header breadcrumb prefixed by actual native menu-group ancestry (e.g. Orders › Quotations). Selected-menu origin retained through its native controller breadcrumb stack; direct action IDs resolve only unambiguous group paths. No fabricated prefix when missing/ambiguous. Native breadcrumb back callbacks preserved. All-app menu, group resolver/ambiguity and native portal/dialog regressions passed; assets compiled. Backup: `backups/breadcrumb_menu_group_20261119`.

- 2026-11-19: Breadcrumb prefix now includes synthetic Workspace/Reports groups used by the sidebar for top-level actions, including root-only apps. Previously only native menu ancestry was shown. Resolver and 13-app regressions passed; JS rebuilt. Backup: `backups/workspace_breadcrumb_prefix_20261119`.

- 2026-11-19: Trial dark green #00543C secondary sidebar across apps; gold logo, white app identity/links, pale group labels and gold text-only active link. White header and content unchanged. Source saved for undo in `backups/green_secondary_sidebar_20261119`; CSS compiled, visual acceptance pending.

- 2026-11-19: Undid green secondary-sidebar trial at user request; restored exact preceding white-sidebar stylesheet, preserving layout/typography and native breadcrumbs. CSS compiled.

- 2026-11-19: Trial header background #F8F9FA to match content canvas; sidebar remains white. CSS compiled. Undo source: `backups/header_f8f9fa_20261119`.

- 2026-11-19: Native second-level control-panel toolbar background now #F8F9FA, matching header and content canvas across apps. CSS compiled. Backup: `backups/toolbar_f8f9fa_20261119`.

- 2026-11-19: Removed sidebar logo placement (asset retained), moved app identity to top in 56px row matching primary header; search 38px with 10px vertical margins matching native control-row rhythm. Source backup: `backups/sidebar_top_alignment_20261119`. Assets compiled; exact visual alignment pending screenshot.

- 2026-11-19: Wrapped sidebar app identity + menu search in one green gradient card (#006B47 → #28AA76), matching Gross Sales/Bank Balances inset rim, with white text/icons and translucent search. Assets compiled; visual acceptance pending. Backup: `backups/sidebar_identity_gradient_20261119`.

- 2026-11-19: Undid gradient identity container; only menu search now uses green gradient. App title/icon return to white sidebar; 20px top padding and natural header/search heights replace two-header alignment rule. Assets compiled. Backup: `backups/sidebar_search_gradient_20261119`.

- 2026-11-19: Restored sidebar XML/styles from immediately before logo removal (`backups/sidebar_top_alignment_20261119`): dark logo, app identity, gray menu search and compact spacing. Existing breadcrumb JS logic retained; gradient experiments removed. Assets compiled. Pre-restore backup: `backups/sidebar_restore_logo_20261119`.

- 2026-11-19: Trial predominantly white sidebar with low-opacity green radial washes at top-left/bottom-right; menu typography/layout retained. CSS compiled. Backup: `backups/sidebar_soft_green_20261119`.

- 2026-11-19: Increased sidebar gradient trial toward roughly 50/50 green/white visual coverage using three asymmetric, fixed color washes. Menu contrast retained; CSS compiled. Backup: `backups/sidebar_green_half_20261119`.

- 2026-11-19: Removed both green sidebar wash previews; restored exact preceding white sidebar stylesheet. CSS compiled.

- 2026-11-19: Trial swapped shell surfaces: sidebar #F8F9FA, content/header/control-panel canvas white. KPI/card/table colors untouched. CSS compiled; visual comparison pending. Undo source: `backups/sidebar_canvas_swap_20261119`.

- 2026-11-19: Added consistent sidebar group icons across apps: Icons8 Pulsar Line glyphs #FED350 (18px) inside #00543C 28px tiles with 8px radius. Group-specific symbols and right-aligned accordion arrows; existing typography/surface preserved. Current all-app/breadcrumb regression and assets passed. Backup: `backups/sidebar_group_icons_20261119`.

- 2026-11-19: Sidebar group icons only changed to Icons8 Puffy green #00543C, 26px on transparent 28px slot; removed gold-on-green tiles. Other application/financial/header icons unchanged. Nine assets locally downloaded with sources; current regression and assets passed. Backup: `backups/sidebar_puffy_icons_20261119`.

- 2026-11-19: Applications picker-only 3D Stickle icon preview: 11 original-color Icons8 assets mapped to app types, 50px display in existing 3-column grid, no color filter and visible Icons8 attribution. Sidebar app identity and Puffy group icons unchanged. Source IDs/URLs recorded alongside assets. All-app/menu regression, PNG validation and asset compilation passed; user visual comparison pending. Backup: `backups/app_picker_stickle_20261119`.

- 2026-11-19: Enlarged 3D app picker icons 50→80px, tiles 136px and popup 510px; two-column layout on narrow mobile. CSS compiled. Backup: `backups/app_picker_large_icons_20261119`.

- 2026-11-19: Downloaded true 200x200 Icons8 3D Stickle PNG originals for all 11 app assets. Existing Applications popup expanded rightward to 800px with 200px display icons/244px tiles and responsive 2-column fallback. Original 100px assets retained. Validated all pixel dimensions and compiled assets. Backup: `backups/app_picker_200_20261119`.

- 2026-11-19: Fixed oversized app-picker artwork still rendering tiny: legacy body+header img selector had greater specificity than previous 50/80/200px overrides and forced 23px. Added explicitly scoped picker img/tile overrides (200px/244px), preserving original colors and mobile sizing. CSS compiled. Backup: `backups/app_icon_size_override_20261119`.

- 2026-11-19: Applications picker changed to centered 1120px responsive modal via OWL body portal, 4-column desktop app grid and 200px original-color icons. Soft blurred backdrop, native-permission app list/search, outside click/Escape close, focus entry/return and Tab boundary handling. Verified all-app menu regression and mounted dialog/search/inside-click/Escape/backdrop/selection; assets compiled. Backup: `backups/app_launcher_modal_20261119`.

- 2026-11-19: Installed somot_workspace_home, a standalone /odoo/workspace landing based on existing login gradient, Nunito, gold logo and login-analysis Lottie. Two-column welcome/date/animation + original-color 3D app grid/search, native company/user menus; responsive single column on small screens. Apps use native permission-filtered menu service/selectMenu; sidebar Workspace Home link returns here. Default completed internal logins and default webclient opening target Workspace; explicit document redirects, MFA, portal and scoped PWA fallback preserved. Existing modal remains available. Tested actual OWL mount, permitted app count/search/empty/launch/double-click/PWA/animation cleanup, mocked controller redirect cases, action route/asset build and unauthenticated HTTP redirect. Browser screenshot and real credential login acceptance pending. No production hosting/data changes. Tests: `backups/workspace_home_20261119`.

- 2026-11-19: Workspace Home visual refinement: explicit white greeting/mint name, native avatar constrained to 40px, compact 80px header, viewport-bounded desktop flex/grid layout with only app list scrolling and fixed panel heading/search/footer. App names 16px (15px mobile), reduced row gaps, short-screen welcome adjustments; mobile uses one page scroll. Existing OWL home app/search/launch/PWA/cleanup tests and backend assets passed; browser layout acceptance pending. Backup: `backups/workspace_home_refinement_20261119`.

- 2026-11-19: Workspace Home removed date and visible So Mot Workspace labels; app gallery changed to horizontal cards with original-color icon, app title, short purpose description and enter arrow. Desktop uses viewport-filling rows based on permitted/filtered app count (3 columns, 2 on narrower desktop), no inner app scrolling; mobile retains natural page flow. Existing native app launch/search/PWA/cleanup regression and asset build passed. Screenshot fit/readability acceptance pending. Backup: `backups/workspace_app_cards_20261119`.

- 2026-11-19: Removed per-app card fill/border and enter arrows; increased icons and copy spacing. Main app panel changed to white opacity 70% with 40px backdrop blur. Responsive sizing and all-app desktop grid retained. Assets compiled. Backup: `backups/workspace_glass_apps_20261119`.

- 2026-11-19: Applied six exact user-selected Icons8 IDs for Settings/Discuss/Petty Cash/Invoicing/Apps/Employees in shared app-picker/home icon map; downloaded true 200px PNGs with source records. Workspace Find an application field now transparent with subtle bottom rule. Home regression and asset validation/build passed. Backup: `backups/workspace_selected_icons_20261119`.

- 2026-11-19: Workspace glass panel white opacity increased to 80%, existing blur retained. Darkened app descriptions, search placeholder and secondary labels for readability. CSS compiled. Backup: `backups/workspace_contrast_80_20261119`.

- 2026-11-19: Workspace app hover: icon rotates -5deg/scales 1.08 with 220ms transition, white 28% hover fill; no layout shift, disabled/touch/reduced-motion respected and keyboard focus highlight retained. CSS compiled. Backup: `backups/workspace_hover_20261119`.

- 2026-11-19: In-app switcher below sidebar logo now uses compact Workspace Home layout/settings: 860px centered modal, 3-column horizontal icon/title/description items, 64px original-color icons, transparent app tiles/search, white 80% glass with 40px blur and identical rotate/scale/white hover. Descriptions shared via theme helper to prevent divergence; Home itself preserved. Reduced-motion and existing modal focus/Escape/backdrop behavior retained. Home and modal/all-app regression plus assets passed. Backup: `backups/compact_app_switcher_20261119`.

- 2026-11-19: In-app switcher restored to anchored popover immediately right of sidebar app button; left edge follows sidebar boundary +8px, so desktop sidebar stays uncovered. Removed full-screen backdrop, modal focus trap and page scroll lock; retained compact glass/descriptions/hover, search focus, Escape/outside-click close. Width/columns adapt to available content and resize; mobile closes nav drawer before opening compact viewport popover. Verified actual mounted positioning/non-modal/outside-click/all-app selection plus Workspace Home regression and assets. Backup: `backups/app_switcher_content_popover_20261119`.

- 2026-11-19: In-app app popover contrast increased: gray-green #DCE7E0 at 96% opacity, subtle green border and stronger short shadow to separate it from white pages. Workspace Home unchanged. CSS compiled. Backup: `backups/app_popover_contrast_20261119`.

- 2026-11-19: App popover changed from opaque tint to 62% gray-green glass with 12px backdrop blur, preserving visible page shapes behind it and prior separation shadow. CSS compiled. Backup: `backups/app_popover_translucent_20261119`.

- 2026-11-19: App popover tint opacity adjusted to 75%, retaining 12px blur. CSS compiled.

- 2026-11-19: Applications popover polish implemented: rows 78px (72px on short desktop), descriptions 12px/darker, current-app green dot; Link Tracker uses distinct existing Icons8 Stickle clipboard asset. Glass remains 75%/12px blur. OWL popover/Home checks and backend asset build pass; visual acceptance pending Jimmy. Backup: backups/app_popover_polish_20261119.

- 2026-11-19: Removed search field and Icons8 footer from in-app Applications popover per Jimmy; keyboard opening focus moves to Close. Home launcher unchanged. XML/assets pass; visual acceptance pending. Backup backups/app_popover_no_search_20261119.

- 2026-11-19: Invoicing sidebar groups now have distinct Puffy green icons: customers/users, vendors/supplier, accounting/ledger, review/check, assets/safe, revenue/sales performance. Local PNGs and source metadata verified, backend assets built. Visual acceptance pending. Backup backups/invoicing_group_icons_20261119.

- 2026-11-19: Login and Workspace share --sm-entry-background (150deg #01613B to #034B30), isolated from backend button overrides. Workspace mount animates header, welcome, panel and staggered apps in under 1.3s, with reduced-motion override and no interaction lock. Existing successful-login redirect preserved. Frontend/backend asset builds pass. Visual/login acceptance pending Jimmy; backup backups/workspace_login_entry_20261119.

- 2026-11-19: Restored original Warehouse Metrics as dedicated Dashboard sidebar action at /odoo/warehouse-metrics, with native stock-manager permissions and separate lazy-loaded spreadsheet class. CWH sales unchanged. Module upgrade and report/action/menu/asset checks pass; browser acceptance pending. Backup backups/warehouse_metrics_access_20261119.

- 2026-11-19 correction: Warehouse Metrics embedded in custom CWH dashboard: 4 matching gradient KPI cards, product available/reserved quantity table with share bars, location value table, negative-stock table. Native menu hidden. Current CWH internal-stock snapshot is independent of sales filters; mixed-unit share labeled and reserved value prorated per quant. Stock-manager permission enforced without sudo. Demo stock fixtures do not write records. Native totals/counts, sales-only privacy, CWH scope, XML/assets verified. Live CWH currently has zero quants; visual acceptance pending Jimmy. Backup backups/warehouse_metrics_custom_20261119.

- 2026-11-19: Warehouse Metrics moved after Recent Orders at page bottom. Removed warehouse hero cards; compact statistic strip plus two stacked column charts (available/reserved quantity with unit selector, stock value by location). Negative-stock detail remains below. Existing sales sections unchanged. Actual OWL mount checks passed for final position, zero warehouse hero cards, both SVG charts, unit switching and numeric bars; assets build passed. Visual acceptance pending Jimmy. Backup/test backups/warehouse_charts_bottom_20261119.

- 2026-11-19: Dashboard app now links to existing Invoicing Dashboard and So Mot Revenue Overview alongside Central Ware House. Reuses exact source actions and matching menu groups; original locations unchanged, no UI/data duplication. Module upgrade and action/group/parent assertions pass. User navigation acceptance pending. Backup backups/dashboard_shared_links_20261119.

- 2026-11-19: Consolidated Dashboard opens Financial Overview first (sequence 0; root delegates to first permitted child), with named action/path financial-overview reusing native journal renderer/context plus scoped somot_financial_workspace marker. Secondary control panel hidden only for this consolidated screen; original Invoicing action unchanged. Native permissions retained; upgrade/default ordering/shared view/context/XML/assets checks pass; browser acceptance pending. Backup backups/financial_dashboard_default_20261119.

- 2026-11-19: Header chat/activity triggers use 36px deep-green circles with white Icons8 masks; company selector uses matching green pill/white text. Dropdown content untouched; native notification badges preserved above triggers. CSS assets pass; visual acceptance pending. Backup backups/header_green_controls_20261119.

- 2026-11-19: Reversible content-canvas gray preview #F8F9FA matching sidebar; existing dashboard panels/cards retained. CSS build passes; user comparison pending. Backup backups/content_gray_preview_20261119.

- 2026-11-19: Scoped green/glass experiment on consolidated Financial Overview only: shared login gradient canvas, major panels white 80%/24px blur, translucent table layers; existing KPI colors and navigation retained. CSS compilation passed, screenshot acceptance pending. Undo: remove marked experiment block or backup backups/financial_green_glass_preview_20261119 (snapshot includes earlier header controls and gray-canvas preview).

- 2026-11-19: Jimmy requested undo of Financial Overview green/glass experiment. Removed only marked experiment block; gray content canvas, white panels and previous header controls retained. CSS build passed.

- 2026-11-19: Sidebar green gradient #08734F → #00543C → #03452F, white headings/icons, mint links and gold active text; gold logo variant and translucent search. Content remains gray and panels white. CSS assets pass; visual acceptance pending. Backup backups/sidebar_green_gradient_20261119.

- 2026-11-19: Undid sidebar green-gradient experiment at Jimmy request; restored preceding gray sidebar/text/logo styles. Other changes retained. CSS assets passed.

- 2026-11-19: Structural-border preview: sidebar right divider #DDE2DF, header bottom #E2E6E4; CWH large panels 1px #E3E7E5 and subtle heading separators, no KPI outlines. Panel shadows replaced by borders in CWH preview. CSS passes; visual acceptance pending. Backup backups/interface_border_preview_20261119.

- 2026-11-19: Jimmy accepted structural dividers, requested removal of CWH outer panel outlines. Removed panel/summary borders only; sidebar/header and panel-heading separators retained. CSS build passed.

- 2026-11-19: Removed header bottom divider at Jimmy request. Other accepted separators retained. CSS build passed.

- 2026-11-19: Sidebar adopts Applications popover surface rgba(211,226,217,.75), blur12, white translucent right divider, small shadow and matching green typography/hover. Content unchanged. CSS build passes; user visual acceptance pending. Backup backups/sidebar_app_glass_20261119.

- 2026-11-19: Floating menu-card experiment per Jimmy clarification: logo hidden, app identity/switch trigger moved to full-width header before native breadcrumbs; sidebar groups retained in long glass card (desktop left16/top72/bottom16/width288, radius22). Mobile drawer retained with inset card. Popup positioned below header trigger while staying over content. Real OWL tests passed 13-app menus/accordion/native switching, header trigger placement, breadcrumb helpers and popup outside click; CSS/JS assets pass. Visual acceptance pending; backup backups/floating_menu_header_app_20261119.

- 2026-11-19: Jimmy requested undo of floating menu/header app experiment. Restored pre-experiment XML/JS/SCSS from backups/floating_menu_header_app_20261119: logo/app trigger back in full-height sidebar, previous glass surface and content styles retained. Backend CSS/JS build passed.

- 2026-11-19: Applications popover and sidebar glass tint switched from green #D3E2D9 to neutral gray #E8EAEC at75%; blur12, white translucent borders, layout and green typography retained. Shadows neutralized. CSS compilation passed; visual acceptance pending. Backup backups/neutral_gray_glass_20261119.

- 2026-11-19: Corrected sidebar/Applications glass base tint to requested #F8F9FA at75%, preserving blur and layout. CSS build passed.

- 2026-11-19: Main content action-manager surface rounded22px (mobile14), white1px rim/inset highlight and subtle short shadow. Workspace Home excluded; content colors preserved. CSS build passed, visual/scrolling acceptance pending. Backup backups/content_rounded_surface_20261119.

- 2026-11-19: Header now matches sidebar glass tint #F8F9FA at75%, blur12; existing controls and no-bottom-line retained. CSS build passed.

- 2026-11-19: Removed large current-app icon from sidebar title switch, retained its click behavior. Header breadcrumb now starts with shared app icon25px/name, then group and native page breadcrumbs. Existing glass/header/content styling unchanged. XML/assets build pass; visual acceptance pending. Backup backups/header_breadcrumb_app_identity_20261119.

- 2026-11-19: Fixed white breadcrumb app glyph inherited from old green-header image filter by rendering icon as exact #00543C CSS mask. Hierarchy: app15px/750 green, group/prior links15px/500 gray, current page16px/750 dark ink, quiet gray separators. CSS/assets pass; visual acceptance pending. Backup backups/breadcrumb_color_hierarchy_20261119.

- 2026-11-19: Header breadcrumb size hierarchy revised: app19px/850 strongest, group/prior14px/500, current page15px/650. CSS build passed.

- 2026-11-19: Breadcrumb alignment changed to common text baseline/26px line-height; app icon positioned separately to avoid shifting app text baseline. Preserved type sizes and weights. CSS compilation passed; screenshot acceptance pending.

- 2026-11-19: Breadcrumb middle group label increased to15px per Jimmy; baseline alignment retained. CSS build passed.

- 2026-11-19: Sidebar Find a menu field now white with subtle #E0E5E2 border and short shadow; restrained green focus retained. CSS build passed.

- 2026-11-19: Sidebar search changed to plain white fully-rounded pill; border/shadow removed per Jimmy. CSS build passed.

- 2026-11-19: Added subtle1px #E1E5E8 outline to white sidebar search pill per Jimmy, with slightly stronger focus border. CSS build passed.

- 2026-11-19: Main content container outline changed to subtle1px #E1E5E8 matching sidebar search; radius, inset white highlight and short shadow retained. CSS build passed.

- 2026-11-19: Cross-app content canvas audit standardized outer light-mode workspaces to #F8F9FA via final content_canvas.scss; corrected custom Workbench/Reconcile/Inventory & Order source colors and expanded payroll/form canvases. White inner sheets/cards and login/Home excluded. Theme upgrade, compiled asset ordering and21-target selector/exclusion checks pass. Visual acceptance pending; check routes documented in CONTENT_CANVAS_AUDIT_20261119.md. Backup backups/content_canvas_audit_20261119.

- 2026-11-19: Small workspace polish: Workbench/Reconcile internal frames neutral #E1E5E8, rounded panels/tables and gray neutral table headers; Open Worksheet fields12px rounded40px min-height, initial Create Worksheet/Continue Draft buttons stacked equally with compact15px labels. Changes scoped to these workspaces and initial footer only; existing action/disabled bindings verified unchanged. XML/backend assets pass; visual acceptance pending. Backup backups/workspace_small_polish_20261119.

- 2026-11-19: Corrected reconciliation polish to Jimmy minimal borderless preference: removed Workbench page title/subtitle header; refresh moved as compact icon beside source heading with binding preserved. Removed panel/table/row borders in both Workbench and bank Reconcile; field outlines retained. XML/bindings/assets verified. Backup backups/reconcile_borderless_20261119.

- 2026-11-19: Open Worksheet select/date fields changed from12px rounding to full pill999px after screenshot clarification; consistent with footer buttons. CSS build passed.

- 2026-11-19: Inventory & Order duplicate toolbar title removed. Right details use2-column labeled facts and compact count/order summaries; daily explanatory copy collapses under Count & cost guidance, finance review controls stay visible. Draft action labels shortened Submit Order/Submit Count, equal40px action row; click/disabled bindings unchanged. Daily and monthly actual-OWL suites, XML and assets pass. Visual acceptance pending. Backup backups/inventory_panel_layout_20261119.

- 2026-11-19: Inventory & Order header changed mint to neutral #F6F7F8; dense rows with4px vertical padding,30px numeric inputs,36px header,15px body retained. Removed forced table/row height; cost metadata kept compact. CSS build passed; visual acceptance pending. Backup backups/inventory_compact_rows_20261119.

- 2026-11-19: Worksheet facts changed to vertical icon-led rows, opening form labels also have icons; short divider under INV heading. Removed table-cell small metadata and daily/opening helper copy, simplified count caption. Monthly accounting-review controls retained. Actual OWL daily/monthly suites and backend assets passed. Backup backups/inventory_vertical_facts_20261119.

- 2026-11-19: Inventory facts/opening form icons use local Icons8 Pulsar Line masks; short INV underline removed. Item table borderless white/gray stripes, one-line ellipsis cells, Unit immediately before Closing Count. Added scoped colgroup widths with pointer/keyboard resizing,64px minimum,1200px maximum and unmount listener cleanup; no persistence/business changes. Actual OWL daily/monthly suites and pointer/keyboard/order tests passed, assets built. Visual acceptance pending. Backup/tests backups/inventory_icons_columns_20261119.

- 2026-11-19: Inventory item Code column removed from template and resizable-column configuration. Table/detail/filter scrollbars hidden with overflow functionality retained. Icons8 fact icons get32px rounded neutral tiles. Assets/XML checks passed; backup backups/inventory_no_code_icon_tiles_20261119.

- 2026-11-19: Inventory information icon wrappers now transparent with1px #DCE3DF border and10px rounded corners; removed tile fill per Jimmy. CSS build passed.

- 2026-11-19: Per Jimmy clarification, icons hidden in Open Worksheet creation fields; retained on INV facts with transparent circular1.5px #CBD6CF border. CSS build passed.

- 2026-11-19: Table surface audit standardized legacy gray/sage headers/alternate rows to #F6F7F8, white base and #EEF1F3 hover via final table_surfaces.scss. Native lists/expanded payroll and six custom workspace contexts covered. Status/selected rows, badges, inputs, Home and border/height settings excluded. Upgrade/assets and seven-context selector tests pass; live visual acceptance pending. Check routes in TABLE_COLOR_AUDIT_20261119.md. Backup backups/table_neutral_audit_20261119.

- 2026-11-19: Fixed auto-fullscreen report wizard dialogs (Trial Balance screenshot): model classifier now recognizes wizard/import/upload tokens separated by dot/underscore and nested action model fallback. Report wizards open compact/native-sized by default, manual expansion preserved, actual document workspaces unchanged. Tests cover7 OCA wizard model names, import/payment exceptions, document defaults, toggling/input identity, native escape/dismiss; assets pass. Visual acceptance pending. Backup/tests backups/report_wizard_compact_20261119.

- 2026-11-19: Unified internal modals with Applications-style #F8F9FA75% glass, blur12 on content only,22px rounding, white edge and short neutral shadow. Removed page/backdrop blur/tint; compact dialogs anchored8px after sidebar under header, widths900/760/480 bounded by content viewport, mobile8px inset. All dialogs now default compact; manual workspace expansion retained. Native stack/focus/close behavior unchanged.14 state/toggle/input regression cases, theme upgrade/assets pass; visual acceptance pending. Backup/tests backups/modal_app_surface_20261119.

- 2026-11-19: Authorized full popup-form structure programme inventoried94 popup actions/77 models,124 transient base forms,368 base form views total (overlapping). Model-level CSV assigns5 waves: MODAL_FORM_INVENTORY_20261119.csv; plan MODAL_FORM_STRUCTURE_PLAN.md. Wave1 six accounting-report forms restructured in isolated somot_form_structure module, not core edits; all original field occurrences/function attributes/buttons and combined view compilation verified, assets pass. Visual/report-output acceptance pending. Waves2–5 remain to review; production-readiness plan still active. Originals backups/modal_form_structure_wave1_20261119.

- 2026-11-19: Jimmy approved step-by-step long forms, green headings, fewer nested surfaces/borders, rounded inputs and Icons8 circular-outline section icons. Standard saved FORM_STRUCTURE_STANDARD.md. Trial Balance only now3 stages (Period & Scope/Filters/Presentation), Next/Back retain values, native validity checks, original exports final-only.5 section icons, single-layer input styling. Field/button/view/assets tests, template-target checks and isolated actual-OWL navigation tests pass; real UI/report export acceptance pending. Other forms not yet stepped. Backup backups/trial_balance_steps_20261119.

- 2026-11-20: Discuss-only flat/rounded pass via final theme discuss_flat.scss: neutral sidebar, pill search, rounded meeting/action controls and conversation rows, white rounded thread panel, single-outline20px composer, borderless16px pinned-message cards. Active/unread distinctions retained; call/message logic and non-Discuss Chatter unchanged. Theme upgrade/backend assets and JSDOM computed-style/state/exclusion checks pass; live conversation/mobile visual acceptance pending. Backup/test backups/discuss_flat_rounded_20261120.

- 2026-11-20: Discuss right chat panel now full-size with zero margin/radius per Jimmy; rounded controls/composer retained. CSS build passed.

- 2026-11-20: Discuss active-row correction: neutral #EDF0F2 fill, fixed12px radius on .item.btn (global pill button rule conflicted), transparent inner name/action/avatar wrappers prevent square inherited background corners. Unread indicators not clipped. CSS build passes; screenshot acceptance pending.

- 2026-11-20: Discuss active conversation changed to white pill. Excluded simulated-dark call buttons from light neutral fills; call action groups use dark secondary backgrounds/white icons and joined rounded split controls with36px height, preserving native danger/success/primary colors. CSS build passes, live call visual acceptance pending. Backup backups/discuss_active_call_controls_20261120.

- 2026-11-20: Discuss call fixes extended to global .o-discuss-CallActionList so fullscreen/portalled meeting controls receive same dark styling. Simulated-dark portalled call menus get dark backgrounds/white labels. New-meeting search button fixed36px circle with nonshrinking17x13 SVG. CSS build passes; fullscreen call and search-button screenshot acceptance pending. Backup backups/discuss_fullscreen_call_20261120.

- 2026-11-20: App picker/Workspace app-grid hover changed from white28% to dark ink10% for stronger contrast; keyboard focus fill matches, icon motion retained. CSS build passed.

- 2026-11-20: App-grid hover fill lightened10% ->5.5% ink in picker/Home. Workspace tiles stretch to allocated grid rows with bounded icon height and10px inner padding so artwork/hover share bounds; mobile90px minimum retained. CSS compilation passed; screenshot alignment acceptance pending. Backup backups/workspace_hover_alignment_20261120.

- 2026-11-20: Modal scaffold backgrounds (action/form/sheet/notebook layers) cleared so outer glass is visible. Many2many tag fields now have one rounded18px tag-container boundary only; widget/autocomplete/input inner borders/fills removed, outer focus indication retained. Scoped to internal modal content, dropdown menus/status fills untouched. CSS build passes; screenshot acceptance pending. Backup backups/modal_layer_cleanup_20261120.

- 2026-11-20: Applications popover exact CSS experiment per Jimmy: transparent rgba(248,249,250,0), no border, shadow0 1px 8px black16%, blur60px, radius21px. Scoped to app popover only; backup backups/app_picker_blur60_20261120. CSS build passed; visual acceptance pending.

- 2026-11-20: Unified internal Odoo modal-content and Applications popover to #F8F9FA50% opacity with20px backdrop blur; page backdrop remains unblurred. Existing shapes/borders/positions retained. CSS build passed; backup backups/modal_glass50_blur20_20261120.

- 2026-11-20: Modal and Applications popover glass updated to #F8F9FA80% opacity/50px blur, replacing50%/20px; positions and remaining styles retained. CSS build passed.

- 2026-11-20: All internal modal variants now share Applications surface tokens: #F8F9FA80%,50px blur,21px radius,no border,shadow0 1px 8px black16%. Final high-specificity rules cover compact/normal/small/expanded and non-Odoo Bootstrap modal-content; modal header/body/footer surfaces clear. Sizing/position/native modal behavior retained. CSS build passed; screenshot acceptance pending. Backup backups/all_modal_application_surface_20261120.

- 2026-11-20: Shared modal/Applications blur reduced50px ->20px, retaining80% opacity,21px radius,no border and existing shadow. CSS build passed.

- 2026-11-20: Continued authorized Invoicing stepper work: GL/Aged Partner/Open Items3 stages, VAT/Journal Ledger2, Register Payment3 (method/amount-date/review). Trial Balance remains3. Shared controller supports variable stage count, current-stage validity, final error-step focus and readonly payment summary. Payment fields/buttons/warnings unchanged; seven server views/assets and actual-OWL step/value/error regressions pass. No posted-payment/send/report end-to-end claim; visual acceptance pending. Invoice Send custom controllers and remaining wave2 items still to review. Inventory CSV updated. Backup backups/invoicing_steps_wave2_20261120.

- 2026-11-20: Shared popup shadow updated to black19%, vertical2px, blur5px (0 2px 5px rgba(0,0,0,.19)). Default compact modals now viewport-centered,24px desktop/8px mobile safety inset; Applications retains sidebar anchor. Manual expanded workspaces retain explicit expansion geometry. CSS build passed; visual acceptance pending. Backup backups/modal_center_shadow_20261120.

- 2026-11-20: Main content outer border/inset rim removed, shadow matched modal0 2px 5px black19%; existing radius retained. CSS build passed.

- 2026-11-20: Added content outer gutters8px top/sidebar and10px right/bottom, width recalculated from sidebar variable, to expose existing shadow otherwise at viewport/sidebar edge. Mobile6/8px insets; Home and print excluded. CSS build passes; live layout/shadow acceptance pending. Backup backups/content_shadow_gutter_20261120.

- 2026-11-20: Backing shell surface visible around content gutters changed to #FAFBFB, leaving #F8F9FA content and Home unchanged. CSS build passed.

- 2026-11-20: Search Filters/Group By/Favorites, Chat systray, Activities systray and company dropdown now share Applications surface tokens (#F8F9FA80%,blur20,radius21,border0,shadow0 2px 5px black19%). Cleared internal white menu layers; light hover/rounded items, activity empty text contrast improved. Native dropdown anchors/actions/selection preserved. CSS build passes; screenshot acceptance pending. Backup backups/header_popovers_app_style_20261120.

- 2026-11-20: Hidden company dropdown and content-area descendant scrollbars using Firefox/WebKit rules, leaving overflow/scroll interaction unchanged. CSS build passed.

- 2026-11-20: Native UserMenu redesigned with avatar/name/current login identity header, local Icons8 line glyphs for common native actions, rounded hover rows and restrained red logout styling. Uses existing Applications material; presence submenu matched. Registry ordering/visibility/actions unchanged; no invented upgrade/dark-mode features. Native-template inheritance targets, actual OWL identity/item/callback test, theme upgrade and assets passed. Live visual acceptance pending. Backup/tests backups/user_profile_menu_20261120.

- 2026-11-20: Firebase batch sync implemented and seven transactional checks passed. User UAT: Daily Revenue > Sync / Preview Sales > All configured branches > date range > Preview > review per-branch rows > Confirm & Import. Live Firebase credentials and business acceptance remain pending; source authentication rollout blocker unchanged.

- 2026-11-20 DA-04: Labor Breakdown implemented as read-only accounting proposal in Payroll Preview. Payroll remains unposted. Acceptance requires mapping unresolved deductions/payables, source location of 13th paid/adjustments, prior accrual balances and employer contribution completeness before creating draft journal entries.

- 2026-11-20 DA-04: Payroll draft-generation and reviewed-posting gate implemented/tested. Remaining acceptance: confirm actual ER/EC completeness and prior accrued/posted payroll balances, inspect 7 unit drafts, then authorize Post; grouped payroll payment and bank reconciliation workflow still to implement/UAT. No real payroll posted.

- 2026-11-20 UX: Removed runtime dashboard demo modes and native operational empty-view sample rows per user. Verify Financial Overview, CWH and Revenue Overview with live/empty data; no synthetic production records found/deleted. Historical test fixtures/backups remain available for developer QA, not exposed as runtime mock controls.


### 2026-11-20 — isolated local UAT
Created neutralized somot_uat_20261120 on port 8070, full five-branch UAT batch; see UAT_20261120.md. 29 exact bank/source pairs verified, 21 tagged posted entries balanced; cron/mail disabled. Local UAT only, no production/public rollout gate changed. Payroll import canonicalizes hyphen variants in Office/Pantry company mapping; verified by seven-unit synthetic imports.

- 2026-11-20: Workbench badge class `progress` collided with Bootstrap progress-bar fixed height/overflow. Renamed to scoped `sw-in-progress` in both template branches and SCSS; set natural badge height and line-height. XML valid. Visual acceptance pending reload; no accounting changes.

- 2026-11-21: Sidebar desktop width 320→296px, links 17→16px, groups 15→14px, app title 18→17px. Shared theme; compiled SCSS; visual acceptance pending. Mobile width and navigation behavior preserved.

- 2026-11-21: Unified focus on visible rounded search/tag surfaces; secondary sidebar search now included. Nested editors lose duplicate rings, standalone controls retain focus and keyboard focus-visible remains. Emerald #008A45 / 2px 10% halo; invalid surfaces retain red. Focus asset moved after theme overrides. SCSS compiled; visual acceptance pending.

- 2026-11-21: Reconcile Discuss-style split: hide outer control panel only; contiguous 360px neutral left selector and white right detail, single divider, no nested pane rounding. Inner matching search/Add all preserved. Responsive 300px/tablet and stacked/mobile retained. Both DB CSS bundles compiled; visual acceptance pending. No reconciliation/data changes.

- 2026-11-21: Refined reconciliation sidebar to title + metadata/amount row; compact contiguous heading/actions (hide subtitle), reduced shortcuts/notebook gaps, removed inner table frames. CSS-only; native buttons/domains/accounting untouched. Compiled both DB bundles; user visual acceptance pending.

- 2026-11-21: UAT-only reconciliation desk pilot via inherited view 3128 (key somot.reconcile.uat.pilot.20261121). Transaction summary, visible positive-receipt revenue-source tab, collapsed accounting, secondary actions, sticky source totals and guarded native Reconcile action. Shared CSS scoped to UAT-only class; production layout unchanged. Native get_view admin2 and CSS compilation passed. No transaction writes; multi-select bulk allocation/ranking changes deferred, existing Select Source/Link actions retained. User acceptance pending. Disable that view to undo.

- 2026-11-21: UAT revenue reconciliation desk implemented. Bank-first source finder with branch/channel/date/reference filters, bounded 200-per-type scan and top 20 ranked candidates; explanatory reference/branch/amount/day reasons. Multi-select review with editable summary amounts/full POS amounts, apply via existing allocation wizard atomically, remove existing allocation via native method. Explicit company/ACL/UAT-only guards and row locks; no sudo on business data. Accounting entries/manual adjustment remain advanced tabs; native guarded Confirm & next retained. UI selectable Foodpanda 5,200 demonstrated with total and zero remainder, then deselected without writes. Backend 21 remaining UAT source/bank pairs + multi-source reconciliation, over-allocation atomic rollback, public-user rejection passed in savepoints. Fixed OWL String expression during live check. Full JS/CSS bundles compiled, UAT service restarted only. Outgoing/FX workflow redesign deferred; production view not activated. Final scroll containment CSS compiled; visual business acceptance pending. Backup and scripts: backups/reconcile_desk_20261121. Rollout P0 gates unchanged.

- 2026-11-21: Shared-workflow UAT workspace now supports native accounting-entry allocations, source/entry outstanding balances separate from bank difference, one atomic Confirm & next, explicit checked/investigate gate and internal audit notes/history. Test suite: 21 remaining revenue pairs, 10,000 receivable matched to 8,000 bank leaves 2,000 open, 6,000+4,000 multi-entry, stale/no-match/unreviewed rejection; all business writes rolled back. UI blank regression traced to zero-height embedded flex desk: explicit bounded matching scrollport, compact top summary, reserved footer. Browser verified desk content returned; final candidate viewport acceptance pending. Import and bank statements use existing menus; period certification/approval remains deferred (not implied by completed transaction count). Production view not activated.

- 2026-11-21: UAT reconciliation compact/readable pass: bank selector 35%→320px (280px tablet); main table/input/body 16px, secondary/labels 14px, transaction title 18px. Removed duplicate top amount-summary row, moved selected total to footer and company/account progress into collapsible Details, removed redundant finder heading; inline collapsed date filter. Native controls/accounting unchanged; full CSS compiled, visual acceptance pending. Backup backups/reconcile_compact_readable_20261121.

- 2026-11-21: UAT reconciliation totals moved into top white bordered/shadowed stats cluster. Difference red while unmatched; both totals green when valid selection balances. Footer numbers removed. Details now anchored popover; allocation-type/company/progress inside, stable status/currency row. State tests default/partial/balanced/excess and full asset compilation passed; visual acceptance pending. No accounting changes. Backup backups/reconcile_stats_20261121.

- 2026-11-21: UAT header now owns live bank/selected/difference metrics in one row beside transaction title; value above label, rounded soft fills without border/shadow. Original duplicated native header suppressed only when desk is present. Pending difference red and balanced pair green retained. Responsive wrap and full asset compilation verified; visual acceptance pending. Backup backups/reconcile_header_stats_20261121.


### 2026-11-22 — Closing Count quantity application (UAT)

Implemented manager-only Apply Count to Stock after submission, with reviewed native stock movements and before/after history. Enabled only in UAT branches; main database has not been upgraded or activated. Shared addon source changed. Supports same-day, untracked goods using periodic valuation and standard cost; stale counts, reserved stock conflicts and repeated application are blocked. Monthly Closing remains the official periodic COGS process; daily EST COGS remains preview.

Verified in rollback tests: 100→80, 80→90, 90→0; no additional journal/analytic entries or standard-price change; duplicate application, stale preview, historical date, real-time valuation and insufficient unreserved quantity rejected. UAT views/assets validated. Persistent review fixture: sheet 36 / INV-20261122-00036, Pioneer Center, 100 current versus 80 counted, not applied. Business acceptance pending.


### 2026-11-22 — Submit applies counted stock automatically (UAT)
User removed separate manager approval. Submit now applies counted quantities atomically with count/order submission for enabled branches. Purchase-user sheet ACL and allowed-company checks precede narrowly elevated internal stock movement creation; no general stock-manager grant. Blank/order-only rows do not update stock. Existing safety guards retained. Verified with temporary purchase-only user (no stock-manager group): Submit 100→80, actor preserved, no journal; rolled back. UAT fixture36 now applied to80 without journal. Legacy submitted counts expose Update Stock recovery action, no review wizard. Main database not upgraded/activated; shared source changed. Business acceptance pending.


### 2026-11-22 — Count/receipt/warehouse visibility (UAT)
Legacy sheet22 Nov20 counts3 each were never stock-applied. Bread/noodles CWH184 and broth CWH64 differ from Pioneer warehouse10 each. Added warehouse-scoped On Hand Now and Received columns; receipts are completed inbound boundary moves on count date in Asia/Manila, cutoff at application/submission, excluding inventory adjustments and PO quantities. Historical unapplied counts flagged; no retroactive stock writes. Verified sheets22/36/39 and receipt10/local stock20 in rollback; assets compiled. Visual acceptance pending.


### 2026-11-22 — Payment proof local OCR foundation
Implemented integration/payment_proof Python reader, local Tesseract preprocessing/TSV OCR, labelled reference/amount/sender/recipient/date extraction, ambiguity warnings, leading-zero preservation, SHA256 image fingerprint and mandatory confirmation output. No chat capture, database proof records, bank matching or accounting writes yet. Ubuntu Tesseract+English installed locally; deployment README lists host/container dependencies and runtime check (Git push alone is insufficient). Nine parser tests passed plus actual Tesseract synthetic image extraction (reference001234567890, PHP5600, recipient). Real bank proof samples and UAT workflow integration remain pending.

- Payment proof actual GCash sample tested: preprocessing grayscale produced phantom0 from copy icon; preserve RGB and avoid unnecessary resize, reject detached single-character ref suffix. Actual image now extracts ref408505842, amount620, dateNov22 2026 4:32AM. Currency and recipient remain manual confirmation; QRPH invoice must not replace bank reference. No proof DB record or branch assignment created.

- 2026-11-22: Unimart proof7 resized1000px retained copy-icon phantom0 despite RGB. Added conservative TSV geometry filter requiring at least two aligned identifier rows with oversized square trailing0/O glyphs; lone/normal-width suffix remains unmodified. Raw OCR retained, icon bounding boxes/warning audited.14 parser/geometry tests pass incl genuine trailing0; actual attachment extracts408505842 /620. Repaired missing reference on review proof7 only, preserving user edits and status; correction notice posted to its original channel. No accounting/allocation change.

- 2026-11-22: Payment Proofs moved from standalone root app into Invoicing/Accounting/Payment Proofs (direct inbox action, accounting users). Redundant Proof Inbox submenu inactive; receiving-bank setup under Invoicing/Configuration. Discuss upload/proof-review ACL and data unchanged. UAT module upgraded/menu path verified and service restarted; main not activated.

- 2026-11-22: Fixed GCash Express Send inline footer parser: labelled ref followed by unlabelled Nov18 2026 time is split only on validated calendar date. Original OCR evidence retained; invalid dates/free text still rejected.18 parser tests pass; actual Catholic Trade attachment11 extracts3047405882108 /1087.00 /Nov18 2026. Missing reference/date repaired only while still review; user edits preserved, correction notice posted to originating chat. Worker reads new code each cycle; no financial allocations/postings changed.


### 2026-11-22 — RapidOCR UAT trial and requested proof-chat cleanup
User authorized clearing old proof chat and trying RapidOCR. Backup DB+filestore+chat snapshot in backups/proof_rapid_20261122. Scope five configured channels16–20 only: removed20 OCR notices, moved8 original message/image evidence into corresponding proof chatter; all8 proof records/images retained. No other chats or accounting changed. Four review proofs had OCR metadata refreshed; only untouched automatic/missing fields replaced, confirmed/manual edits preserved.

Installed rapidocr3.10.0/onnxruntime1.32.0 in isolated venv-proof-ocr. Private mode0600 Unix socket service keeps model loaded; persistent UAT-only Odoo queue polls2s, replacing disabled20s timer. No generic UAT cron enabled. Set somot.proof_ocr_engine=rapidocr; main DB untouched. Seven real local samples returned ref+amount, inference0.7–2s; known references408505842 and3047405882108 match user images. Coverage is not independently established accuracy.21 parser tests and full rollback chat->RapidOCR->employee confirm->bank proof suggestion/ACL/duplicate checks passed. Services verified active. Deployment units/requirements/README included; worker/model installation is separate from code push. Business acceptance and wider blurry-image sample set remain pending.


### 2026-11-22 — Guarded proof/image deletion and UAT retry reset
User requested removing old images to release duplicate checks plus delete button. Added Delete Proof on form/list: owner may delete own unconfirmed proof; accounting may delete unlinked confirmed proof. Sheet/company ACL and row locks first. Blocks revenue links and confirmed proofs matching reconciled bank transactions. Removes exact proof notices/original image if unshared; shared origin messages preserved. Archived origin temporarily detached within transaction before native mail.thread unlink to respect proof message FK. Direct generic unlink still denied. Full rollback integration passed cross-branch/confirmed-owner/linked-source rejection, safe image deletion including archived proof chatter, and same-image reupload queued. UAT views validated. Backup DB+filestore backups/proof_delete_20261122. Removed explicitly scoped old IDs7–14/17 (9proofs/9images); no accounting changes. UAT services restarted; main DB untouched. UI acceptance pending.


### 2026-11-22 — Reference-first auto-save and compact proof cards (UAT)
User removed chat confirmation step. New uploads default PHP and Asia/Manila upload date; image date remains OCR evidence and editable date is explicit. Explicit OCR foreign currency is retained. Valid unique reference auto-saves (state confirmed displayed Saved, auto_recorded true, no human confirmer). Missing ref/duplicate remain needs-edit; no receiving-bank selection or amount required merely to store ref. No bank/revenue accounting posted. Bank mention is shown/editable as Bank label; never auto-assigned to receiving journal.

Removed queued message; one styled Nunito card shows bank/status, amount, reference, branch/date and Edit/Details. Edit opens a native modal via scoped in-app link, saves metadata and updates the same message through native mail bus. Owner/accounting edits permitted only with native proof ACL; linked/reconciled history guarded. Reference-first bank suggestions now find unknown-journal proofs by ref, and distinguish reference/amount mismatch. Default financial reconciliation guards unchanged. Current queued proof33 processed into one card and old queued notice removed. Backup backups/proof_auto_card_20261122. Regression savepoint passed real RapidOCR -> auto-save/defaults -> modal owner edit/live message update without spam -> missing/duplicate guards -> cross-branch/other-owner denial -> unknown-bank ref hints/amount mismatch -> linked source edit/delete guard and delete/reupload. Forms/assets/JS syntax validated. UAT only, services restarted; browser visual/click acceptance pending.

- 2026-11-22: Fixed Quick Edit direct ORM action missing views array (Odoo19 action_service _preprocessAction calls action.views.map). Explicit native view tuples now returned by action_quick_edit and Reconcile action_somot_payment_proof. Regression validates both descriptors and loads corresponding native views under encoder/account permissions; complete proof workflow rollback test passed. UAT web/queue restarted, no proof data edited. Browser click acceptance pending.

- 2026-11-22: Proof card receipt styling per user: transparent card/containing bubble, dashed separators between content tiers, Saved Nunito700/14px, pencil/details icons only with accessible labels/tooltips. Employee Discuss/chat-window bubble fill retained, outline/tail outline removed. Current bot card bodies refreshed without proof metadata changes. Assets compiled; UAT services restarted. Visual acceptance pending.

- 2026-11-22: Chat layout request: Discuss/chat-window avatar sidebar aligns to message bottom; sender header stays above bubble. Payment-proof bot bubble #F9F9FA, inner receipt card transparent; no-outline user styling retained. CSS compiled and UAT web restarted; visual acceptance pending. No data/workflow changes.

- 2026-11-22: Proof amount centered green#008A45, icon actions aligned right. Discuss/chat-window rounded20px bubbles and circular avatars; existing native tail moved from top to bottom3px, flipped vertically while preserving native left/right positioning. Bot tail inherits#F9F9FA. Names stay above; no outlines restored. Assets compiled and UAT web restarted. Visual acceptance pending; no workflow/data changes.

- 2026-11-22: IG-style consecutive bubble grouping: native author/thread/5minute squash criterion plus same-day boundary, explicit next-message prop; first lower-left5px, middle both-left5px, last upper-left5px (outer corners20px), mirrored right-side corners. Avatar/tail now rendered on final message only; author header remains first. Tight2px continuation gap, circular avatar preserved. No DOM measuring/mutation observers. Four grouping positions/append transition and exact native XML inheritance targets checked; JS syntax/assets compiled; UAT restarted. Browser visual acceptance pending. No proof/accounting changes.

- 2026-11-22: Own messages now right-aligned in full Discuss as in floating chat: native isAlignedRight extended only for discuss.channel messages using current-user isSelfAuthored, core/avatar/text actions mirrored, author header aligned right. Existing right-side first/middle/last corner variables now apply. Other senders/bot remain left; email/chatter unchanged. JS syntax/assets compiled; UAT web restarted. Visual acceptance pending; no data changes.

- 2026-11-22: Message action popup visual fix: scoped portalled menus containing pin/delete,6px outer inset,14px menu rounding, reset horizontal btn-group negative margins/corners,9px uniformly rounded36px action rows. Danger action transparent red normally, soft pink hover/focus; icon/text aligned16px Nunito500. Native action callbacks and delete confirmation untouched. CSS compiled and UAT web restarted; visual acceptance pending.

- 2026-11-22: Fixed reactions remaining left after own-message right alignment. IG message core now uses separate header/bubble/reaction grid rows; avatar sits at bubble-row bottom regardless of reactions. Own-message reaction row aligns right, incoming left; native row-reverse/margins reset only within IG messages. Reaction pills24px/emoji16px/count12px, no border; add-reaction control24px. Native reaction handlers unchanged. CSS compiled and UAT web restarted; visual acceptance pending.

- 2026-11-22: Petty Cash entry worksheet compact table pass: fixed layout within renderer viewport, bounded date/category/amount/receipt widths and flexible description, rows42px, reduced padding, one-line ellipsis. Empty native filler rows hidden only in this worksheet; edit row permits overflow for dropdowns, horizontal scroll retained on small screens. Metrics/actions/audit/financial workflow unchanged. Assets compiled and UAT web restarted; visual acceptance pending.

- 2026-11-22: Reconcile sidebar empty state no longer passes raw action-help HTML into generic ActionHelper. Scoped native renderer extension displays plain status-specific title (Partial: No Partially Allocated Transactions) and filter guidance. No unescaped HTML rendering added; core/OCA unchanged. Exact ActionHelper inheritance target/XML validated and assets compiled; UAT web restarted. No reconciliation records changed; visual acceptance pending.


### 2026-11-22 — Proof reference drives Transfer candidate ranking (UAT)
Implemented approved step4. Reference lookup uses normalized bank-label/move ref token candidates plus full alphanumeric boundaries (spaces/hyphens supported), currency/route/company/proof ACL and±7day range. Ref+amount proofs identify branch; matching POS Transfer details are searched first before the general200row scan, then ranked above other branches and summaries with Proof Match/Proof Branch badges. Explicit branch/type/date/query filters retained; filter button narrows to proof branch+Transfers without selecting or writing allocations. Ref amount mismatch/conflicting branches/multiple source candidates are explained; no fast suggestion when ambiguous/limited. Unknown receiving journal allowed as existing reference-first workflow, never inferred from bank mention.

Meaningful rollback regression: correct older receipt survives205newer wrong-branch receipts; two matches require choice; filters honored; amount/currency/ref substring guards; no new source link, journal or allocation from suggestion. Existing upload/auto-save/quick-edit/ACL/delete workflow regression passed. XML inheritance targets/JS syntax/assets validated, UAT web+queue restarted. No main activation or test transaction persistence. Browser business acceptance pending.

- 2026-11-22: Reconcile reference clarity: header Bank Ref explicitly shows saved proof refs actually found in bank text, otherwise Not Identified (no guessed POS/import identifier). Candidate Source/Reference renamed Source/POS ID; separate Proof Ref column shows exact-amount proof branch candidate ref, clickable to open proof, dash when absent; ambiguous multiple-proof values labelled. Journal Entry mode retains its column layout.205row ranking/ref-field regression, XML targets and assets validated; UAT services restarted; visual acceptance pending.

- 2026-11-23:7day reconciled payment-proof image retention implemented/tested UAT; weekly Sunday03:00Manila timer enabled. Keep production rollout separate; verify first scheduled purge and native filestore GC.

- 2026-11-23: OCR24h receipt time and receiptdate implemented in Proof Inbox/QuickEdit; bounded POS time tie-breaker afterref/branch/amount tested UAT. Business acceptance of15minute suggestion window pending; never auto-confirm ontime.

- 2026-11-23: Six receiving journals/ledgers,3distinctGCashwallets,OCR/import/reconcile/dashboardmappingimplementedandtestedUAT. Review historicalGCash17walletownership; obtain2newwalletopeningstatements. Browseracceptanceandcontrolledproductionmasterdatamigrationpending; donotcopymockbalancesorUATtransactions.

- 2026-11-23: Mainmoduleupgrade/Proofinstallation/6bankconfigurationcompletewithoutUATtransactions. MainOCRworkeractive; weeklyretentionenabled; explicitproductionworkspaceflagretainsACLs. Remaining:staffProofchannelmembership,approvedopenings,visual/businessacceptanceandrestorevalidation.

- 2026-11-23: P&LFinancialWorkspacelayoutimplementedmain/UAT;calculationASTandgroupreportrollbackregressionspassed. Visualacceptanceandperiodclosing/opening/COGSmasterdatarequirementsremainpending.

- 2026-11-23: Activity systray counter now shares messaging badge red #D93645 / white numeral / pale border, fixing dark numeral on green. CSS-only; counts/actions unchanged. Main/UAT CSS bundles compiled successfully; web services active after refresh. Browser visual acceptance pending.

### 2026-11-23 — First GitHub source preparation
Private target somot-company/somot-erp approved. Initialized independent ERP Git root; excluded runtime/secrets/upstreams/UAT exports, pinned clean Odoo+7OCA revisions, added safe config/deployment/license inventory and isolated CI. Static checks152Python/71XML/14modules,35Python tests in fresh venv and2JS regressions pass. Limited candidate secret scan found no matches. See GITHUB_INITIAL_AUDIT.md. Remote publication and fresh-host Odoo acceptance pending;643browserfailures and rollout gates remain. No runtime/businessdata modified.

### 2026-11-23 — GitHub publication and environment branches
User authorized private repo creation/push and production/staging/develop separation. Prepared promotion policy, CI, CODEOWNERS and runtime separation guidance. Branches start from same baseline; live8069/8070 still share originalsource, no service/deployment changes. Private repo published, develop default; matching GitHub Environment branch policies verified. Branch protections denied403 by GitHub plan; not enforced. Independent source worktrees prepared; live services unchanged. GitHub manual CI run45141477703 completed success: static source checks,35Python and2JS regressions. PR promotion-policy job correctly skipped for manual event; PR execution not yet observed.

### 2026-11-23 — Contabo / somot.work deployment preparation
User confirmed Tokyo VPS8vCPU/24GB/300GB,IPv4 5.104.86.186,Ubuntu24.04LTS/root/SSH22. Proposed erp.somot.work + staging-erp.somot.work. DNS NS verified Cloudflare(daphne/agustin),not GoDaddy DNS; both ERP hosts lack IPv4 answer. Added isolated config renderer, loopback/DB filters, separateusers/datadirs/OCR, stagingauth/cronoff, HTTPACMEbootstrap/HTTPSwebsocket, strongmasterpreflight and quiescedDB+filestorebackups.3deploymenttests/staticchecks/bashsyntax pass; isolatednginx1.28configtest passedwithtemporarycert/highports. DedicatedSSHkeyoutsideGit;awaitingauthorizedpublickeyinstall+consolehostfingerprint. NoDNS/VPS/runtimechanges. Targetinstall/backuprestore/TLS/businessacceptance remainpending.

### 2026-11-23 — Contabo clean staging installed
See CONTABO_STAGING_20261123.md. HTTPS/basic-auth/native login/assets,14custommodules,PDF/OCR synthetic smoke tests, cross-environment isolation and coherent backup/restore passed. Staging source2f62898;0moves/0proofs/allcronoff, no local data migrated. Production staysHTTPS503maintenance/appdisabled. GitHubdeploykeysblocked; verifiedbundletransport used. Dailybackup/renewaltimers enabled; manualoffVPScopyverified; automatedencryptedoffsite/monitoring pending. Rebootedkernel6.8.0-149; freshSSH/HTTPSlogin/websocket/services/timerpersistence passed. Sourcecodefixes landed through PR3-8; no productionbusinessdata imported.

### 2026-11-23 — Configured main now on production
User-approved main somot_erp/filestore migrated (not UAT),56table parity before host/security changes. Production18port5433 sourcec2130a7; HTTPS/nativeadminlogin/assets/websocket/authenticatedbank/proof-channelRPC/OCR passed. Adminpasswordstrengthened;2testusersarchived; onlytheir3membershipsremoved. Actualproductionbackuprestore passed and offVPScopyverified. Localmainstopped/autostartdisabled, UATuntouched. Temporaryaccessgateway on erp.somot.work. SMTPauthnotverified(SMTPServerDisconnected); nativeemail/financialcronexecutorpaused; proofworker/backup/renewalactive. See PRODUCTION_MIGRATION_20261123.md for remaining rollout gates.


### 2026-11-23 — Browser branding (local UAT)
SO MOT favicon, tab fallback, app name and green #005640 browser/PWA chrome implemented in somot_theme through inherited QWeb/controllers and native title-service wrapper. Action titles/unread counters preserved. Local UAT DB+filestore backed up; theme upgrade and web/proof service restart passed. Live login title/favicon, manifest name/colors and icon HTTP checks passed; JS action/counter regression passed. Installed browser apps may cache previous identity until reopened/updated. Production/staging deployment and visual acceptance remain pending; no business data or SMTP changed.


### 2026-11-23 — Owner-edited invitation template
Captured local UAT auth_signup.set_password_email body into somot_theme/data/new_user_invite.xml, retaining user-specific signup URL, native validity, company logo, workspace URL and login fields. Theme declares auth_signup dependency; explicit template write updates the existing native noupdate template on module upgrade. Subject and sender left as configured. No invitation/test user created or mail sent by deployment. Production record backup and rendering acceptance required.

- Invitation v2: refreshed from owner local UAT edits, preserving inviter/company, signup validity, dynamic accept link, workspace and login links. Template-only update; no sender/subject, user or financial data changes.


### 2026-11-24 — In-place reconcile bank switching
Replaced full action.doAction bank navigation and cosmetic fade with native WithSearch context/domain update and one awaited model load. Server journal validation and company access retained; dirty accounting forms save through native guard; failed save cancels switch. Existing shell/filter DOM remains mounted, query/date/status filters retained, prior-bank interaction blocked while pending, failure restores prior search and bank label. Regression covers single load, preserved context/filters, failure and unsaved-form guards. Browser staging acceptance pending; production unchanged.


### 2026-11-24 — Mobile menu staging pilot
Owner requested staging for phone review, superseding local-UAT-first for this UI change. Below768px only: omit native Odoo AppsMenu, hide duplicate top custom toggles and render one SO MOT bottom-right Menu button outside navbar containing blocks. It dispatches existing app/sidebar toggle events with safe-area offsets and correct expanded/controls labels. Desktop DOM/styles unchanged except an inactive component registration; no mobile stylesheet rules outside the breakpoint. Production/local UAT deployment not authorized for this change. Staging visual review pending.


### 2026-11-24 — Mobile bottom navigation staging pilot
Owner accepted replacing floating Menu with fixed four-item bottom navigation: Menu, native Messages, native Activities/Tasks and Account. Mobile header omits those duplicated native systray entries, retains other native items (e.g. active calls), and adds native action-history Back. Account sheet hosts native company/user menus; no permission or data model changes. Native unread/activity counters preserved. All styles below768px; action content reserves dock+safe-area height. VisualViewport/focus hides dock for software keyboard; desktop DOM excludes dock and native desktop items remain. Component routing/keyboard/desktop tests and SCSS compile pass; staging phone acceptance pending.

- 2026-11-24: Mobile chat inset fix: dock reserves 10px extra bottom padding plus iOS safe area; portalled mobile ChatWindow explicitly ends above dock with a shrinkable scroll area and non-shrinking composer. Local UAT only; phone visual/keyboard acceptance pending. Desktop and production/staging unchanged.

- 2026-11-24: Follow-up iOS status-color fix on local UAT only: Apple install metadata now inherited by login and scoped installer, all three viewports include cover. Standalone root/header and manifest launch background use #005640, content remains white. Combined views, Sass and navigation regression pass; iPhone visual acceptance pending. Staging not yet updated.

- 2026-11-24: Owner revised mobile treatment: removed fixed green status overlay/root/header overrides, preserving translucent Apple status mode and safe-top spacing. Green bottom dock with white existing Icons8 Pulsar Line assets, 64px plus safe inset (extra bottom gap reduced); mobile client bounded to dynamic viewport. Native messages/tasks controls and counters retained. Local only; Sass/XML/navigation checks pass; real iPhone bottom-gap/keyboard acceptance pending.

- 2026-11-24: Owner clarified duplicate footer: mobile MessagingMenu sub-tabs moved to top via flex order, icons hidden, active green underline/text, removed native iOS pb-4 footer padding. App notebook sub-tabs share text-only green-underlined style; global bottom dock retained. Mobile-only local UAT; CSS compile/navigation regression pass. Staging and actual phone acceptance pending.

- 2026-11-24: Mobile Menu replaced by Apps floating text-only two-column grid. Uses native authorized menu list/scoped-PWA restriction and first native action selection, closes after navigation/outside click/Escape, single busy guard. No desktop changes. Local XML/Sass and updated scoped-grid/native-navigation regression pass. Staging and real-device acceptance pending.

- 2026-11-24: Apps mobile now uses single horizontal scroll-snap rail in rising glass panel. Current app centers on open; distance-to-center scales icons continuously via one animation frame per scroll; center focus does not navigate, tap selects native app. Native permissions/scoped app handling retained. Reduced-motion disables transitions/entrance. Local XML/Sass plus center-emphasis/no-autonavigation/native-selection regression pass. Device visual acceptance and staging deployment pending.

- 2026-11-24: Mobile dock now five equal slots Messages/Tasks/Apps/Company/Profile. Apps centered, native company and profile components in independent sheets. Apps panel title/close header removed; backdrop/Escape/toggle close retained. Circular rail uses five bounded copies and equivalent-position recentering; single scoped app does not repeat. Regression verifies both recenter directions, unique keys, no auto-navigation and split sheets; real bundled Owl compile + XML/Sass pass. Local UAT only; real-device momentum/visual acceptance pending.

- 2026-11-24: Mobile stability follow-up local only: Apps closes on actual controller identity change rather than every UI-UPDATED event; touch-focus no longer triggers smooth recenter (keyboard arrows remain). Dock and overlay bottom offsets measured against VisualViewport on resize/scroll/pageshow/focus/UI updates; viewport height CSS synced; zoom ignored and cleanup included. Regression simulates same-page update retaining rail, actual navigation closing it, and changing 44px viewport gap; native rail tests, bundled Owl compile and Sass pass. Actual iPhone acceptance pending; staging unchanged.

- 2026-11-24: Owner screenshots show previous viewport compensation failed on iPhone. Local revision removes measured dock-bottom feedback; root background paints lower safe area green and Home root green; installed app uses same-width unzoomed physical screen height only without keyboard, absolute dock in that canvas; Safari retains visible viewport. Home logo gains safe-top padding. Tests distinguish browser/standalone/keyboard canvas sizes; Owl/Sass checks pass. This remains a candidate fix, not verified on iPhone; iOS version requested. Staging unchanged.

- 2026-11-24: iOS26.5 Apps rail jitter local revision: do not recenter while finger/momentum scrolls; normalize equivalent copy after 180ms scroll-idle, cancel timer during gesture/close. Center emphasis is non-reactive DOM updates in RAF with all geometry reads batched before style writes. Removed lagging CSS scale transition. Regression verifies no scroll offset/state mutation during scroll and no recenter during touch, then correct wrap at idle. Owl/Sass/nav checks pass; iPhone smoothness acceptance pending, staging unchanged.

- 2026-11-24: iOS-only resting rail flicker reported while Android stable. Local candidate removes native mandatory scroll-snap and persistent will-change/opacity layers across duplicate icons. Icon scales quantized/cached in WeakMap: repeated stationary calls perform zero style writes; emphasis remains non-reactive. Circular recenter limited to outer guard copies0/4 after idle, avoiding normal1/3 travel resets. Regression verifies stationary no-write behavior and both edge wraps; Owl/Sass pass. No real iPhone verification or staging deployment yet.

- 2026-11-24: Owner approved unified Messages mobile behavior. Dock button navigates native Discuss menu instead of rendering MessagingMenu dropdown; existing unread mail.store counter retained. Inside Discuss, close open mobile chat windows and return to chat list; already at list no navigation/reload. Async guard, desktop early return. Regression covers outside-app route, conversation return, repeated-list tap, unread count and desktop guard; real Owl template compile passes. Local UAT only; phone acceptance/staging pending.

- 2026-11-24: Mobile app header shows current app icon/name after left Back, hides duplicate right-side breadcrumb. Authorized native app sections rendered as text-only horizontal top row when >1 leaf; native menu selection reused, active green color only. Mobile content/chat offsets reserve row; Home hides it. Desktop aside remains unchanged. Bundled Owl header/subnav compile, mobile regressions and Sass pass. Local only; real iPhone acceptance/staging pending.

- 2026-11-24: Mobile Messages highlight no longer follows Discuss underlying page while another dock destination is selected. Tests cover Profile/Apps/Tasks suppressing Messages active and tapping Messages restoring it. Mobile header now structurally renders only app identity icon/name; desktop breadcrumb template and portal omitted on mobile rather than CSS hiding, desktop unchanged. No 145px title cap in new mobile class. Native Owl mobile/header compile, nav regressions and Sass pass. Local UAT only, phone acceptance pending.

- 2026-11-24: Owner reports mobile subnav overlaps app header. Replaced fixed subnav with non-shrinking normal-flow row below navbar, removed duplicate action padding; explicitly reserves56px+safe-top navbar height and overrides legacy revenue header height. Bundled with restored no-zoom viewport for owner-authorized staging deployment.

- 2026-11-24: Discuss mobile duplicated generic app sections and native messaging tabs. Generic top sections now omitted for mail.action_discuss; native Notifications/Chats/Channels/Starred retained. Other actions (including administration views) and desktop retain app navigation. Native Owl/header and mobile regression pass; local only, staging pending.

- 2026-11-24: Added native Dropdown/DropdownItem overflow next to Discuss title on mobile chat action. Populates from existing authorized current-app menu tree, native selectMenu routing, no hardcoded permission expansion. Nunito700/16 system popup style and native outside-click/Escape dismissal; generic duplicate app row stays hidden only on Discuss action, administration pages retain normal navigation. Local Owl/mobile/Sass checks pass; staging and phone acceptance pending.

- 2026-11-24: Owner approved mobile spacious canvas/header green treatment and staging trial. Header through section/messaging tabs #005640, white icons/text and yellow active labels. Outer action/controller/content/control-panel/form sheet frames lose mobile margins/radius/shadow; form keeps12px readable inset. Desktop/card/dialog styles retained. Includes Discuss single-row/options overflow. Owl/mobile/Sass checks pass; phone acceptance pending.

- 2026-11-24: Owner approved breadcrumb/app/message tabs on white with green text and active full-round green pill/white text, together with separated tab row, rounded green header/dock, subtle shadows and14px dock top padding. Mobile-only local checks pass; staging deployment authorized, desktop unchanged.

- 2026-11-25: Mobile navigation revised to floating green pill with10px side inset,74px pill height,10px+bottom-safe-area external gap, full999px corners and subtle shadow. Safe-area padding moved outside pill, with reservation variable shared by overlays/content; no navigation backing plate. Home canvas extends under pill instead of action-manager bottom band. Header returns light #f8f9fa with dark text/native-color app icon; white section tabs/active pills retained. Local Sass/mobile regressions pass, phone acceptance/staging pending; desktop unchanged.

- 2026-11-25: Final owner-approved mobile pill trial:54px height,14px side inset,8px+bottom safe area gap,fully transparent fill,9px backdrop blur,1px directional white rim brightest lower-left; dark-green icons/labels and bold active. Native navigation and Sass checks pass. Staging deployment authorized, desktop/production unchanged; physical-phone contrast/smoothness pending.

- 2026-11-25: Owner requests mobile conversations fullscreen. Native ChatWindow/DiscussContent gain mobile-only left Back to native chat list and left-edge swipe (<=24px start,>=80px horizontal,vertical/time guards,ignore text editors). CSS hides global app header/subnav/dock only when conversation visible, fills mobile canvas and preserves safe-top/composer bottom/keyboard spacing. Desktop early return retained. Regression covers edge vs middle/vertical gestures, native close/list return and desktop guard; Owl/XML/Sass checks pass. Local preview only; real device gesture/keyboard acceptance and staging pending.

2026-11-25: Local UAT delivery quantity review added to somot_supplier_portal. Branch PO reports shortage; supplying SO accepts/disputes via authorized OCA link; external portal owner accepts/disputes through CSRF POST. Dispute requires evidence. Acceptance gates agreement/backorder/closure; completed actual receipt gates resolution. Protected state writes, row lock, audit notes/evidence, no stock/payment/invoice mutation. CWH view discrepancy fixed using stored sale.auto_purchase_order_id relation (PO computed counterpart is not searchable). Regression covers internal/external and real non-sudo company roles, invalid links/transitions, unchanged quantities/accounting; all regression mutations rolled back. UAT backup before migration in ~/.local/share/somot-uat-backups/before-receipt-review-20261125.dump. User guide DELIVERY_QUANTITY_REVIEW.md. Close Case is case-only: native backorder/order/invoice changes remain explicit. UI/business acceptance and staging/production deployment pending.

2026-11-25: Sales list All/My statistics strip added, matching Purchase hierarchy. Native sale upload/onboarding renderers retain controllers/upload/helper, conditional component only for sale.order. Seven counters: draft, sent, confirmed, awaiting delivery, not fully invoiced, fully invoiced, receipt disputes; My=user_id. Native search ACL/record rules/active companies; no sudo sales totals. Linked-PO dispute lookup restricted to already-accessible SO counterparts. Click replaces search facets like Purchase, preserves action domain/security. Counts cover active companies rather than current list facets, documented tooltip. Failure leaves list usable with Retry. CWH depends supplier portal; portal explicitly depends OCA purchase_sale_inter_company used by existing/new receipt workflow. Counter/domain checks on UAT CWH:3 confirmed/2 awaiting/2 uninvoiced/1 invoiced; JS component/filter/context/failure regression, bundled Owl compile, SCSS/XML/Python checks pass. Local UAT only; owner desktop visual/click acceptance pending.

2026-11-25: Pantry dashboard basis correction, local UAT only. Reproduced CWH zeros with active company20: _scope used overview units (CWH only) as customer branches. Shared counterpart metadata helper now uses permitted branch metadata plus partners from native-visible CWH SO/invoices; metadata-only sudo bounded by those partners, never financial sudo. CWH hero/chart explicitly Confirmed Order Value (14400/3 orders); Revenue CWH now posted invoices minus posted credit notes by invoice date (6400), separate gross/credits/net/total receivables; drilldown opens the exact posted invoices/credits. Unlinked CWH bank receipts are unavailable (—), not zero; mixed currency totals also propagate unavailable rather than silently undercount. CWH-only labels differ from restaurant confirmed-source metrics; no wholesale accounting-basis change to restaurants. Tested scope, actual user2, restricted CWH-only salesperson, dispute preserving posted partial invoice, draft vs posted refund and date cutoff, matching drilldown; test changes rolled back. Bundled Owl and frontend labels/unavailable aggregation pass. Financial posted revenue is not proof of cash received. Owner dashboard acceptance and staging pending; CWH cash-receipt matching remains outstanding.

2026-11-26: Pioneer Excel (4) import partly completed, awaiting two owner answers. Source267 rows (65 Asset rows=>182 units,617353.74 PHP;202 Count Only rows=>1033units,227690.994). Imported unambiguous64 Asset rows as166 individual Draft assets, unit cost per item and ordinal names/codes; total593353.74/opening343919.81/residual249433.93 using2026-12-01 cutoff. GroupTOOLS Asset Monobloc chairs mapped FUR; all other asset groups retained. Structured prices/dates used despite stale Missing... notes, original notes retained for review, no auto-confirm. Imported189 unambiguous Count Only rows as189 company22-only Kitchen Tools products, blank internal ref,958 units at PION/Stock235, knownvalue217265.994;2 missing costs remain0 with provenance. No journal entries created. Held16 black chairs source25/sheet3 marked Fr.Catholic pending duplication/transfer check against existing27 Catholic chairs; held13 tool rows with repeated names pending whether separate lots vs duplicated snapshots. Async questions pending; do not assume answers. No changes to Catholic holdings. Private source/plan/importjob/result at ~/.local/share/somot-uat-imports/pioneer-*-20261126.json and import_pioneer_20261126.py. Atomic native imports, schedule/cost/stock validation, separate-shell persistence/company isolation checked. Backup before-pioneer-import-20261126.dump. UAT only; no staging/production.

2026-11-26: Owner resolved Pioneer duplicate tools: keep greatest quantity per identical name, then highest unit price; exact ties keep earliest row. Of13 held rows kept Excel70/173/240/137/210/235 and omitted71/119/125/196/208/209/215 (never imported; no database deletion). Added6 products/50units. Pioneer import complete:182 Draft individual assets,195 company22-only Kitchen Tools products/1008units; tool source-cost total224113.994 PHP; no journal entries. Unique names/quantity/omitted external IDs checked after commit; assets unchanged. Source workbook untouched. Private before/after source audit pioneer-tools-deduplication-20261126.json. Local UAT only.

2026-11-26: Owner clarified Kitchen Tools is count/value-only, no buying/selling. Added persistent category.somot_count_only flag, template computed/searchable flag with inherited-category detection, create/write enforcement (including default category) of sale_ok=False/purchase_ok=False/list_price=0. Applied to Kitchen Tools21/all344 products (195 Pioneer,121 Catholic,28 shared); every company-specific reference cost and stock/reservation snapshot unchanged, no GL. Product form hides sales price, labels cost Reference Unit Value; kanban shows reference value instead of sale price; list sale-price cells hidden for count-only. Four branch inventory product domains include count-only despite flagsFalse; workspace order input disabled and server constraint/submission guard rejects order quantity. Native regression creates/counts/submits a count-only item without PO/GL, checks auto-defaults/reenable protection/search inclusion/form; all test changes rolled back. New module files count_only.py/count_only_views.xml, branch_inventory_order targeted upgrade applied; UAT services restored; no staging/production. Backup before-count-only-fix-20261126.dump. UI/business acceptance pending.

2026-11-26: Owner asked audit/reclassify Pioneer tools misplaced durable assets and confirmed all4 gas cylinders are owned shells. Reclassified7 source rows107/299/305/18/21/65/66:12 digital scales,1 hand mixer,2 cashier chairs,1 chiller17500,4 cylinders=>20 individual Draft assets, cost35970. Original dates/profile60months/cutover2026-12-01 retained, no depreciation moves. Removed20 current units from tools via native periodic inventory adjustment (no GL), archived7 product masters rather than deleting count history; notes link new asset refs. Pioneer now202 Draft assets/cost653323.74/opening385264.83/residual268058.91;188 active imported tools/988units, reference value188143.994. Selected matched on stable source external IDs; no duplicate assets or Catholic/shared master changes. Independent persistence check passed. Backup before-pioneer-tools-to-assets-20261126.dump; private reclassification plan/job/report in ~/.local/share/somot-uat-imports. Local UAT only; source workbook was classified Count Only for these items, so original import followed file before this owner-directed override.

2026-11-27 Iconsax navigation UAT trial: official Vuesax/iconsax42 local SVGs,21semantic shapes xTwotone/Bold, license/source manifest retained. Shared iconsaxIcon maps existing app/group semantics; selected app/header and group containing current action useBold, inactive groups useTwotone. Native desktop Messages/Activities glyphs useTwotone andBold when dropdown aria-expanded, actions/unread counters preserved; sidebar search/chevrons switched, breadcrumb uses same app helper. Existing CSS alpha masks preserve Twotone opacity. Card Puffy Filled and3D launcher/mobile dock unchanged. New CI test verifies mappings/both variants/SVG safety/alpha; sidebar+mobile regressions/source167Python78XML14modules pass. Native CSSdb131ba/JS86eb10e compile, SVG/CSS/JS endpoints200. UAT only; visual/business acceptance pending, no staging/production deployment.

2026-11-27 UAT page motion trial approved by owner, inspired by Reconcile FLIP easing(.22,.75,.25,1). New WebClient component listens native controller identity changes, bounds WAAPI transforms/opacity to10major groups,6px translate/180ms plus22ms stagger capped88ms(total268ms). Notebook/aria-controls tabs supported via passive click +2rAF; same-controller reload/filter/save ignored. Excludes Reconcile own animation and modal tabs, respects Reduce Motion, chat root opacity-only, cancels on new navigation/unmount/finish. Native table viewport animated once rather than rows, no persistent MutationObserver/timer/layout height animations. Tests cover2000fake targets capped10, timings/properties/cleanup/reduced-motion/reconcile/same-key guard; source167Python79XML14modules and native CSS/JS compile pass. UAT only; actual device smoothness/user visual acceptance pending, no staging/production deployment.

2026-11-27 owner rejected initial page-motion trial as jerky. Replaced2rAF delayed viewport fade with immediate native action onMounted reveal, no whole-root/viewport transform. Visible table rows/kanban records/notification cards unfold individually(up to16visible,inspect100max);340ms transformY6..26px/opacity.78..1,14ms stagger capped140ms, same Reconcile easing. Up to8major groups240ms, any panel containing animated rows stays stationary; no parent-child transforms. Native Notebook page-change hook replaces click-delay, no global observer/rAF. Native list placeholder rows excluded; nested cards deduplicated. Reconcile own animation untouched, ReduceMotion/same-controller guard/cancel retained. Regression covers16of2000visible rows, stationary parent,no deferred frame replay andguards; native bundle compiled. UAT only; real device/visual acceptance pending.

2026-11-27 UAT page-motion third tuning after owner found prior version too fast/subtle: unified visual top/left timeline instead of independent group/row delays. Header first, containers clip-wipe top-down440ms(no transform on parent), individual rows opacity0/Y-14px to1/Y0 over520ms, same Reconcile easing,48ms stagger capped720ms total<=1240ms. Up to16visible rows/8groups+native viewport; reads geometry before writes, immediate native mount and Notebook hooks retained, no two-frame flash/reload replay, ReduceMotion/Reconcile guards. Regression now verifies ordered header/frame/rows, clip-only parent and520ms reveal; native asset build passed. Local UAT only, device/visual acceptance pending.

2026-11-27 UAT Discuss motion added after owner accepted general page drawing but found Discuss weak: major groups now include Discuss sidebar/chat header/thread viewport, visible rows include up to8sidebar channels and8message blocks with existing bounded16total/visual timeline. DiscussContent thread.localId change hook handles conversation switches without native action remount; skips initial effect duplicate and incoming-message/typing/keyboard updates. Composer/root app frame excluded from transform. Regression and native CSS/JS dependencies compile pass; device/visual acceptance pending, UAT only.

2026-11-27 UAT animation reliability fix: one-shot onMounted scan could consume controller/thread key before real root/rows/messages appeared. Shared revealWhenReady now resolves latest root, observes only action-manager child/class/aria-busy mutations for a navigation-bound session, deduplicates each target withWeakSet and concurrent source animations withWeakMaps. Starts immediately plus one layout-ready rAF retry; disconnects220ms after loaded/quiet or hard6s, and on new navigation/unmount. No permanent polling/observer, existing easing/timeline unchanged. Applied action/Notebook/Discuss hooks. Regression simulates missing first root, late header/rows, duplicate render/frame, timeout/settle cleanup and overlapping trigger ownership; source/native CSS/JS compile pass. UAT only; repeat first-click/slow-network user acceptance pending.

2026-11-27 UAT specialized three-dashboard motion approved trial: dedicated IntersectionObserver reveal per header/KPI/panel, KPI320ms stagger60ms and shared numeric count700ms after card complete, lower sections400ms/10px once on viewport entry (scroll-back no replay). General page-motion session delegates dashboard scope, retains IO until navigation cleanup while short DOM readiness observer ends normally. Shared AnimatedAmount moved to revenue module with cash re-export; CWH/Revenue KPIs now use it. Chart adapters defer React mount until viewport AND surrounding panel completion, retain roots on data updates. Rebuilt pinned chart runtime759bd0b31858: Area850ms begin160ms, RevenueBars initial650ms per-bar24ms capped240ms viaSVG fill-box scale; subsequent Bar data morph600ms. CWH stock chart bar pairs grow650ms from250px baseline; labels/axes stationary, geometry transitions450ms on update. ReduceMotion fallback and cleanup supported. New tests verify offscreen once-only, KPI events, chart panel gate/update behavior/reduced-motion; page/revenue/mobile/Iconsax/source regressions passed. npm ci pinned45packages/build and native XML/CSS/JS pass, local endpoints200. No business data changes; UAT only, device smoothness/visual acceptance pending.

- UX-CWH-OPS (P2): Lower Central Warehouse Operations Workspace implemented and verified on local UAT 2026-11-27; user visual acceptance pending. No staging/production deployment. See STATUS latest entry.

- UX-CWH-OPS visual revision 2: editorial distribution network/gallery trial on UAT; first design rejected. Await user visual acceptance before promotion.

- UX-CWH-ISO (P2): Original SVG warehouse animation demo implemented on UAT; build/data/lifecycle checks pass. Await desktop/mobile visual acceptance. No production promotion.

- UX-CWH-ISO mini-city revision: five real branch labels, central Pantry and delivery route animation implemented and checks passed on UAT; visual acceptance pending. No staging/production promotion.

- UX-CWH-ISO: full CWH canvas palette + one smoother delivery vehicle trial implemented on UAT; visual acceptance pending.

- UX-CWH-ISO: previous custom city design rejected; user-supplied v04 design/renderer now integrated on UAT with Odoo counts and actions. Await visual acceptance before promotion.

- UX-CWH-ISO: cancelled/removed at user request. Original pre-redesign CWH indicators restored on UAT; do not promote earlier demo commits.

- UX-CWH-OPS clarification: upgraded Operations Workspace (c6f0d85) restored on UAT; SVG demos remain removed. Await visual confirmation.

- UX-CWH-MAP: supplied Google My Maps embedded on UAT below KPI cards; public map load verified, placement awaiting user review.

- UX-CWH-MAP: Google My Maps embed removed at user request; alternative map provider under consideration. No replacement authorized yet.

- UX-CWH-MAP: Leaflet/Geoapify map with six confirmed locations and native Odoo drilldowns implemented/checked on UAT; visual acceptance and provider domain restriction review before deployment.

- UX-CWH-MAP compact half-width presentation implemented on UAT; visual review pending.

- UX-CWH-MAP: desktop Order Flow-left/map-right row implemented on UAT; narrow screens stack.


- 2026-11-27 DA-02 / UX-03: CWH business dashboard implemented and technically verified on local UAT. Five native Company P&L metrics, recognized customer/expense/trend sections, separate cash/outstanding balances and preserved collapsed operational detail. Missing inventory valuation suppresses COGS/profit. Native parity, actions, accounting ACL, rollback/no ledger mutations, asset/source/UI checks passed. Pending Jimmy/accounting acceptance of figures and layout plus reviewed inventory opening/closing; no release gate marked accepted and no server deployment.

- 2026-11-27: CWH hero palette revised on local UAT: COGS yellow, Operating Expenses lavender, Operating Profit/Loss ocean blue. Net Sales green and Gross Profit orange retained. Scoped CWH overrides only; negative profit number remains red. No accounting/data or server deployment changes. Visual acceptance pending.

- 2026-11-27 palette correction: CWH COGS orange and Gross Profit mint green; OPEX lavender and Operating Profit ocean blue retained. Local UAT only, visual acceptance pending.

- 2026-11-27: CWH UAT UI demo added, gated to exact local UAT database and existing accounting access. Sample financial figures never create ledger/stock records; dashboard drilldowns no-op in demo, toggle restores actual data. Five sample KPIs/customer/expense/treasury sections and balanced daily trend verified. CWH real-data chart marks absent contribution dates explicitly; neutral fixed-pixel gray bars have no monetary value or tooltip, real zero contributions remain zero. Missing hero metrics and empty customer/cost breakdowns show gray placeholders. Chart build, native financial/ACL/no-ledger-mutation regression, fixture totals/immutability/action guards and source checks passed; actual browser demo and gray bars rendered. Only CWH opts into shared chart placeholder mode; other dashboards retain behavior. Visual acceptance pending, no staging/production deployment.

- 2026-11-27: CWH customer revenue and Geoapify map merged into one Branch Sales Distribution panel matching supplied layout. Three summary KPIs show recognized net sales, confirmed sale-order count (not invoice count), and contribution to company net sales. Row selection updates summary/highlight/map popup; All branches restores aggregate, hero stays company-wide. Demo selection is supported without financial drilldowns. Actual order counts obtained via existing scoped sales model and tested against native records; demo/unit map-selection and source/asset checks pass. Existing fixed osm-bright-smooth style retained; mobile stacks list/map. UAT runtime synced, no server deployment. Browser refresh verification interrupted by concurrent user input; latest-layout visual acceptance remains pending.

- 2026-11-27: CWH visual cleanup on UAT: moved Demo toggle into filter header as accessible switch with visible checked state; removed wide demo banner, scope/review prose, Company P&L and View sales buttons. Repeated explanatory chart/expense/treasury/operations text moved to hover descriptions or removed; amounts, comparisons, actual error/ACL messages and demo safeguards retained. Chart hideNotes option is CWH-only; other chart consumers retain their notes. Source checks, sample/map regression and chart/native asset build passed; user visual acceptance pending. No server deployment or accounting changes.

- 2026-11-27: Added Fully Invoiced and Not Fully Invoiced KPIs to Branch Sales Distribution, tracking confirmed sale orders by native invoice_status (not payment status). Per-customer selection and demo include both counts; the two partition confirmed orders. Five summary tiles now use light-gray background, value above label, large upper corners and small lower corners per supplied reference; responsive wrapping retained. Native count/financial/ACL regression, sample-selection test, source checks and asset build passed on UAT. Visual acceptance pending; no accounting/data mutations or server deployment.

- 2026-11-27: Shared desktop hero cards on Financial, CWH and Revenue dashboards set to exactly 100px height. Reduced vertical padding/title gap/comparison line and bank currency-control height to fit, preserving 32px amounts and existing colors/radius. Mobile rules unchanged. Native asset compilation passed on UAT; visual acceptance pending. No data or server deployment changes.

- 2026-11-27: Shared desktop hero height corrected to 150px. The prior separate-selector 100px override lost specificity on CWH/Revenue to earlier shared :is() rules. Replaced that block with a unified equal-specificity :is() scope across Financial, CWH and Revenue; compiled CSS checked for all three selectors and exact min/height/max of 150px. Restored 14px title gap and retained 32px amounts. UAT asset compilation passed; mobile unchanged, visual acceptance pending. No server deployment.

- 2026-11-27: CWH hero comparison now uses Financial-style rounded translucent badge, directional arrow and separate muted period label via shared dashboard KPI styles. Favorable/unfavorable colors invert for COGS/OPEX; unchanged is neutral. Margin retained in tooltip to avoid combined-line clipping. Shared styles are reusable by Revenue but no unavailable period comparison is fabricated there. UAT asset/source/sample checks passed; user visual acceptance pending.

- 2026-11-27: CWH Recognized Sales Trend (existing SVG/Recharts chart) moved left and Branch Sales Distribution right in an equal-width desktop row. Cost Breakdown follows below; branch/map selection and data unchanged. Nested distribution content adapts to half-width, outer panels stack below 900px. UAT source/XML checks and native asset build passed; visual acceptance pending, no server deployment.

- 2026-11-27: CWH sales insights now use 2fr Trend / 3fr Distribution columns with equal panel height. Five distribution KPIs compacted to one desktop row; small screens retain wrapping/stacking. Added opt-in RevenueBarChart stretch prop and Shadow DOM fill styles so SVG chart fills remaining panel height without changing other chart consumers. Chart build, motion/sample/source checks and native asset compilation passed; actual UAT browser screenshot verified equal-height panels, chart fit and five KPIs in one row. User acceptance pending; no server deployment.

- 2026-11-27: Distribution branch rows now share KPI light-gray #f6f7f8 background; selected row uses only thin gray border with unchanged text/bar colors and reserved border space. Selected branch subtitle removed; persistent right-header pill shows All branches or selected branch and resets selection on click. Header remains single-row, preventing selection-driven panel-height shifts. UAT source/sample checks and asset build passed; visual acceptance pending. No data/server changes.

- 2026-11-27: Removed CWH panel-header bottom dividers (overriding secondary_nav.scss rule) and added existing locally hosted Icons8 Pulsar Line Green icons to main/section titles. Header icons are decorative and aligned with text; no new remote assets. UAT source/XML and native asset compilation passed, visual acceptance pending. No data or server deployment changes.

- 2026-11-27: Added three compact gray trend summary tiles above CWH SVG chart: average recognized net sales per calendar day in selected range, highest positive revenue day with date, and positive-sales days / selected days. Computed from same trend data; absent gray placeholders excluded from values, all-missing amount summaries remain unavailable. Chart flex area contracts while paired panels remain stretched. Fixture checks include calendar denominator, missing data and unchanged source values; source/XML/native asset build passed on UAT. Browser visual recheck unavailable because app window minimized; user acceptance pending. No data/server changes.

- 2026-11-27: Removed visible date line beneath Highest Day in CWH trend tiles; date remains in hover title. Three tiles now share two-line content. Local UAT assets rebuilt; no data/server changes.

- 2026-11-27: CWH Sales Trend header-to-summary-tile spacing set to 20px on local UAT; asset compilation passed, no data/server changes.

- 2026-11-27: Three CWH trend summary tiles set to exact 67px height, 10px top padding and 3px value-to-label margin. UAT asset build passed; no data/server changes.

- 2026-11-27: Gap between CWH Sales Trend and Branch Sales Distribution panels reduced to 12px. Local UAT assets rebuilt; no data/server changes.

- 2026-11-27: Added CWH Top Sales panel after sales insights with three rankings: top 10 quantity, top 10 recognized net product revenue, and top product categories. Uses existing scoped Company P&L invoice/credit-note contribution amounts; per-invoice-line aggregation avoids duplicate quantities from split contributions, native UoM conversion and refund signs retained. Quantity rankings separated by exact product UoM with selector when multiple units exist; no mixed-unit total fabricated. Summary shows attributed product count/net revenue (unassigned ledger amounts excluded). Demo has 10 product rows and reconciles to sample hero revenue. Existing Icons8 Pulsar icons/green/neutral cards used, no reference artwork copied. Read-only native regression verified UAT 3 products / PHP 6,400, in-memory refund/duplicate contribution/branch cases; fixture/source/asset checks passed. Browser visual acceptance pending; no accounting/stock mutations or staging/production deployment.

- 2026-11-27: CWH Top Sales UI reduced to two Top 5 rankings (quantity/net revenue), removing category column. Each row now places a 12px thick progress track between product name and right-aligned amount. Fill tier based on ratio to highest value: >=67% green, >=34% ocean blue, lower orange, using hero gradients. Fixture/source and native asset checks passed on local UAT; visual acceptance pending. Data/ACL unchanged, no server deployment.

- 2026-11-27: Financial, CWH and Revenue dashboard titles/date/unit controls/actions moved into a direct top header, outside new content-body wrapper. Shared desktop rules render native-style full-width white sticky header; body retains existing 46px side inset, card/chart content and data actions. No portal/DOM reparent lifecycle introduced; existing picker refs and event bindings preserved. Mobile body wrapper uses display:contents. Three-template structural/picker-ref checks, source/XML, motion/revenue-basis regressions and native asset compilation passed on local UAT. Browser visual check unavailable while app minimized; user acceptance pending. No server deployment/data/security changes.

- 2026-11-27: Three shared desktop white dashboard headers fixed at 62px with 18px title, compact date subtitle and 36px controls. Controls stay one line and can scroll horizontally at constrained widths instead of growing header height. UAT assets compiled; mobile unchanged, visual acceptance pending.

- 2026-11-27: Shared desktop dashboard title stays one line, Nunito weight 850 / 19px, white header left inset 52px. Header height remains 62px. UAT asset compilation passed; no data/server changes.

- 2026-11-27: Fixed Financial title font override with explicit identity/title selector; all three desktop dashboard headers now use one inline title/period row. Title Nunito 850 19px, period Nunito 650 15px after em dash. Header 62px and left inset 52px retained. UAT assets compiled, visual acceptance pending.

- 2026-11-27: Persisted approved Screen Ruler alignment preview into source/UAT. Removed CWH main dashboard title icon; shared title elements are block text boxes with actual text baseline aligned to inline 15px period, avoiding flex-icon baseline interference. Title remains Nunito 850/19px, 62px header and 52px inset unchanged. Also saved previewed panel alignment: Trend/Distribution padding 22px and 34px header slots with 20px KPI gap. Screen Ruler previously measured panel/KPI top offsets at zero in preview. Source/sample checks and native asset build passed; browser inline preview remains temporary until refresh. No server deployment.

- 2026-11-27: Unified desktop dashboard vertical left axis: title/body use 52px content inset, dashboard-only navbar app area gets 10px start padding. Screen Ruler measured active Revenue app-name/title/KPI/panel edges all at x~379.99 with 0px left offsets after preview. Shared source applies to Financial/CWH/Revenue; inner panel-title padding remains intentional. UAT asset build passed; mobile and other apps unchanged. No server deployment/data changes.

- 2026-11-27: Revised dashboard alignment to two axes per owner correction: outer content/card edges align with navbar app icon (18px content inset); text aligns with navbar app label/dashboard title (34px inner gutter, header remains 52px inset). Hero and primary-panel inline padding follow shared gutter; section icons placed in gutter instead of adding to text indentation. Screen Ruler verified active Revenue icon-to-card/panel left offsets 0px and app-label-to-hero/panel-heading left offsets 0px. Shared desktop source synced/built on UAT; mobile unchanged, other-dashboard visual acceptance pending. No server deployment.

- 2026-11-28: Normalized dashboard section icon/title markup and desktop flex geometry (24px icon, 10px gap, 26px text line), replacing old absolute icon placement. Fixed Financial Bank Accounts double 20px outer padding and overridden Cash Flow/primary-panel inner gutters. Both retain approved icon-edge / app-label text axes. Mobile text wrappers use display:contents and inherit typography, leaving mobile layout unchanged. Fresh UAT source render checked in Chrome for Financial, CWH and Revenue. Screen Ruler measured CWH section header icon/text center offsets ~0.01px; Financial Recent/Movement/Bank Accounts/Cash Flow/Needs Attention also ~0.01px, with left-column icon x~345.99 and text x~379.99. Source/XML, motion/revenue-basis, normalized-structure and native asset checks passed. User acceptance pending; no accounting/data or server deployment changes.

- 2026-11-28: Owner requested reset to layout before app-title-axis alignment. Restored dashboard_kpis.scss and Financial/CWH templates to approved 4aa39b0 snapshot (before 5804202/57fae5e/f4deaae), preserving white 62px header, inline title/period baseline, no main-title icon, existing dashboard content/KPIs/Top 5. Removes shared app-axis gutters and later icon-header normalization; Git history retained. Local UAT assets rebuilt successfully; no data or server deployment changes.

- 2026-11-28 — Approved three-dashboard alignment: persist browser preview (app-label axis for header/hero, icon-start axis for section headings, independent table cells); preserve Bank Accounts white surface. Implemented on UAT; final visual acceptance pending.


### 2026-11-28 — Approved dashboard review fixes (local UAT)
- Corrected Financial Cash Flow to five matching headers/cells; Bank Accounts ledger/difference columns retained.
- Dashboard subtitles and Financial drilldowns use loaded dates; draft picker dates show Not applied until Apply succeeds.
- Improved pastel hero title/action contrast and desktop section spacing; Needs Attention uses native pressed filter buttons.
- Excluded CWH mobile styling and CWH Demo behavior as requested. No backend/accounting/data changes or staging/production deployment.
- UAT 8070 assets compiled; service active. Source (171 Python, 79 XML, 14 modules), applied-period regression, dashboard motion, revenue-basis and CWH Demo tests passed; diff check clean. Detector returned no findings.
- Live browser checked Financial and CWH desktop; Cash Flow schema verified structurally. Revenue fresh visual acceptance remains pending. Browser inputs stopped when user took over. Existing rollout/accounting/security acceptance gates unchanged.


### 2026-11-28 — Taste refinement of CWH desktop sales panels
- Retained two-panel 2:3 layout; removed desktop mini-card backgrounds, prioritized average daily sales and net sales, hid aggregate 100% share until a branch is selected.
- Combined invoice counts into a single progress summary (including zero-order handling); retained all underlying metrics, filters and Demo data/actions.
- Branch list uses continuous white rows with subtle selected treatment. Desktop map tiles are desaturated; branch markers use the existing local shop icon, retaining tooltip/popup/actions and map attribution.
- Mobile retains original KPI summaries and map styling; gray no-data bars preserved per prior owner request. Local UAT 8070 only; assets rebuilt and service active.
- Source/XML checks, map lifecycle/actions, applied-period regression and Demo regression (including invoice summary totals/selection/zero orders) passed. Live screenshot acceptance remains pending; no staging/production deployment, backend or accounting changes. Rollout gates unchanged.

- 2026-11-28: Owner reverted only the Taste KPI-row treatment. Restored original three trend tiles and five distribution tiles (including invoice counts/share); removed replacement invoice strip/getter. Kept desktop branch-list and muted map/shop markers. Mobile/Demo behavior unchanged. Local UAT only. Source checks, CWH Demo regression and asset rebuild verified; visual acceptance pending.

- 2026-11-28: Removed decorative icons from all CWH container/ranking headers per owner request (12 template elements). Header text, KPI tiles, branch/map styling, data and actions retained. Local UAT only; source/XML validation and asset rebuild passed; service active.

- 2026-11-28: Connected Screen Ruler MCP 0.7.0 to extension 4.21.2 (ping passed). Active UAT CWH tab had no Screen Ruler tracked edits, but VisBug inline edits were read and archived outside Git before changing source. Captured app label x396.32, CWH title x396.97 and section title x397.98 at owner viewport. Shared desktop app identity now uses 60px label inset, 31.35x26.82 icon and 19px/850 text across apps; all three dashboard control headers use axis +27px and 9px title/period gap. Persisted visible CWH amount colors (#ed6c26 COGS, #0f8a48 gross profit, #7f5757 OPEX) and edited bank-green-card comparison color. Inert inline backgrounds/borders already matching source were not duplicated; effective contrast title rules retained. Mobile and Demo behavior unchanged.
- UAT runtime synced; source validation (171 Python/79 XML/14 modules), diff check and assets passed, service active. User browser not reloaded or edits reverted; clean-reload cross-app visual acceptance pending. No staging/production deployment or accounting changes.

- 2026-11-28: Screen Ruler recheck after owner reload found legacy consolidated selector overriding the new title inset; matched its specificity in shared source. CWH edited amount colors now target AnimatedAmount spans to avoid inherited shared strong color override. UAT assets rebuilt. Applied identical corrected rules in Screen Ruler without reload: measured app label x395.99, dashboard title x396.99, hero/section text x397.98 (within 2px). Fresh browser screenshot inspected; rules are also persisted in source.

- 2026-11-28: Owner-approved CWH desktop hero experiment: CSS paper-like monochrome curved layers plus five local SVG scene silhouettes (warehouse, parcels, growth, expense receipt, result board), replacing desktop puffy watermark icons. Original icon markup is retained only for unchanged mobile rendering. Hero 150px geometry, amounts, clicks, Demo and backend/data unchanged. Rollback tag: cwh-hero-before-layered-art-20261128 (6e2daf2); revert the experiment commit to undo without reverting other work.
- UAT 8070 synced and rebuilt; source/XML, SVG parsing, Demo regression and diff checks passed. Playwright preview using the built UAT stylesheet confirmed all five backgrounds/scenes and 150px height; screenshot inspected. Browser session lacked login, so authenticated dashboard visual acceptance remains pending. No staging/production changes.

- 2026-11-28: Softened CWH hero paper layers into two continuous cubic Bezier waves instead of rotated ellipses; palette, illustration, card geometry and mobile behavior retained. UAT-only asset update; source/diff and asset build verified.

- 2026-11-28: Made CWH hero waves asymmetric: rear layer rises toward the right with an offset crest; foreground dips and rises independently with different amplitudes and crossing points. Colors/art/data unchanged. Versioned wave URLs for reload; local UAT assets rebuilt and SVG/diff checks passed.

- 2026-11-28: Owner reverted asymmetric wave experiment to coordinated parallel layers, with fewer bends: one broad cubic curve per layer. Palette, illustration and layout retained. Versioned URLs v3; local UAT assets rebuilt, SVG parsing and diff check passed.

- 2026-11-28: Owner requested a combined CWH Net Sales/recognized-trend desktop hero. Net Sales tile is hidden on desktop and rendered inside trend panel with 42px animated amount, comparison badge, detail action, three supporting metrics and existing chart. Four other KPI cards remain in the top row; Branch Distribution remains alongside the new hero. Shared real/Demo metrics reused; no backend or accounting changes. Mobile retains original Net Sales tile/trend layout. Rollback tag cwh-before-net-sales-hero-20261128.
- Local UAT 8070 synced, source validation and Demo regression passed, assets rebuilt and service active. Live authenticated visual acceptance pending; no staging/production deployment.

- 2026-11-28: CWH Net Sales hero now uses bright emerald mesh with subdued lime/yellow-green accents, low-contrast ribbon motif and local SVG grain for a matte finish. No sunlight/gloss effect. Hero amount/title now light; supporting metrics and chart retain pale readable surfaces. Desktop only; data/mobile/Demo unchanged. UAT assets compiled, SVG parsing/diff check passed, service active. Visual acceptance pending; no server deployment.

- 2026-11-28: Added opt-in CWH desktop hero area chart: ivory monotone line, translucent fill, subdued white axes/grid, green tooltip and active point. Removed separate white plot background. Other dashboards keep existing bars/Financial chart; CWH mobile falls back to existing bars. Missing observations are null gaps (connectNulls=false), explicit recorded zero and negatives preserved; no invented previous-period series because source provides none.
- Chart bundle rebuilt with fingerprint 62abff82ce3c; local UAT adapters/bundle/theme synced and assets compiled, service active. Source validation, Demo regression and new series gap/zero/negative/immutability test passed. Playwright isolated preview confirmed one area/no bars and two path subsegments across a missing day. Authenticated full dashboard acceptance remains pending; no staging/production or accounting/data changes.

- 2026-11-28: Owner requested a full-width CWH desktop hero backdrop. Added emerald mesh band to the scrolling content surface, height clamp(420px,58vh,620px), background-attachment:local; lower content returns to #f8f9fa. KPI summary wrapper transparent, cards/chart/native control header retained. Mobile/data/Demo unchanged. UAT-only build/diff check passed; visual acceptance pending. Rollback tag cwh-before-wide-hero-background-20261128.

- 2026-11-28: Removed full-width scrolling emerald backdrop per owner request; Net Sales hero keeps its own mesh. Desktop CWH sales/distribution row now visually precedes four supporting KPI cards via flex order/display:contents on operations wrapper; subsequent panels remain after KPIs. Mobile DOM/layout and data unchanged. UAT assets rebuilt and diff check passed; visual acceptance pending.

- 2026-12-03: Pushed latest UI commits through 719d7a6 to origin/codex/iconsax-navigation (no merge/deployment). Owner-authorized staging transaction reset completed after quiesced DB+filestore backup/checksums and rollback dry-run; protected master/config/Asset/Tools fingerprints unchanged. Staging had zero Asset/stock records before reset. Operational transactions/source previews/reports removed and petty opening reset; workers active, HTTPS/local login200, transaction counts0, active cron0. Production untouched. See STAGING_RESET_20261203.md; business rollout acceptance gates remain open independently.

- 2026-12-03: Owner reported staging still looked old. Direct runtime comparison found 82 differing tracked addon files plus 114 extra runtime assets absent from the previously deployed Git snapshot. Previous deployment verified its Git SHA but did not establish parity with current UAT; source drift, not an assumed browser cache issue, was the confirmed cause. Captured current UAT addons into a dedicated branch, preserving clean-host import-menu order and withholding-tax dependency. Included the current Financial/Revenue/CWH workspaces, bank reconciliation updates, global UI palette/navigation/headroom, GSAP and local illustration/icon assets. No runtime configuration/database copied. Updated outdated test fixtures/contracts for current APIs.

- 2026-12-03: Implementing owner-approved manual staging Firestore access: dedicated project read-only service account, server ADC adapter (local gcloud fallback retained), Google-only loopback TLS proxy and narrow staging UID firewall exception. Credentials outside Git; no automatic import/cron or production changes. Source/unit policy tests passed; deployment/live checks pending. See STAGING_FIREBASE_20261203.md.

- 2026-12-03: Manual staging Firestore sync configured and verified, SHA6818466 (PR73/74). Dedicated read-only identity/key, ADC and Google-only loopback proxy; production/direct Internet blocked in negative tests. Real Odoo wizard preview returned3Pioneer sources for2Dec2026; test rolled back, reviews/days/moves0, cron0. Services active/HTTPS200; production/UAT untouched. See STAGING_FIREBASE_20261203.md.

## 2026-12-03 — BPI XLSX empty trailing row
Custom sheet parser normalizes genuine empty XLSX cells to empty strings, preserving literal text, dates and numeric zero. Prevents blank footer rows becoming dates "None". Applied to local UAT source and staging hotfix; production unchanged. Original uploaded BPI file parsed read-only in staging; no transactions imported. Staging source backup: /srv/somot/migrations/bpi_sheet_parser_before_20261203.py.

## 2026-12-03 — BPI chronological running balances
BPI BizLink parser validates the balance chain and preserves within-day chronological order, with explicit reverse Odoo sequences. Original 32-row export verified: opening PHP333179.26, net PHP55825.18, closing PHP389004.44; all 31 consecutive balance links match. Staging targeted hotfix; production unchanged.

## 2026-12-03 — Bulk Journal Entry Reset / UAT source sync
Added accountant-only list action Reset to Draft on account.move, limited server-side to journal entries; draft entries skipped. Native button_draft with savepoint retains installed guards, no sudo or lock bypass. Synced18 differing/new addon files from staging source branch into UAT after source backup /home/jimmy/projects/somot-erp/backups/uat-before-staging-sync-20261203.tar.gz. No database/config/credentials sync. UAT modules bank import/form structure/revenue upgraded; rollback smoke tests pass for two posted entries, repeat draft no-op, public-user denial and invoice exclusion. Staging deployment/verification pending.

Verified completion: staging module upgraded and same rollback smoke passed; staging/proof/production services active, staging HTTPS200, UAT HTTP200. UAT addon files match branch source byte-for-byte (0 differences). Backup /var/backups/somot/staging/20261203T090331Z-BYyjHc. Production unchanged; no existing business entries reset during tests. Usage: Journal Entries -> select records -> Actions -> Reset to Draft. Smoke runner: integration/smoke_bulk_draft_shell.py via Odoo shell only.

## 2026-12-03 — UAT BPI mapping parity correction
UAT mapping retained balance_column=False because seed XML was noupdate; source sync alone did not synchronize this database setting. Corrected BPI seed to Running Balance and added19.0.2.4.0 post-migration for existing unset BPI mappings. UAT DB backup /tmp/uat-before-bpi-mapping-20261203.dump; repaired existing statement17 sequences and balances without changing32 move IDs/amounts/states/reconciliation. Full parser (not only raw-line parser) verified opening333179.26, closing389004.44 and explicit -1..-32 sequences; every native running balance matches original file. Production/staging database untouched.

## 2026-12-03 — GCash encrypted PDF import (UAT only)
Added strict text-PDF reader with masked transient-wizard PDF Password input cleared after successful parse. Password/customer statement not committed or logged. Preserves reference leading zeros/wrapped descriptions and explicit chronological sequences. Requires GCash mapping/PHP/allowed company; validates every balance, date range and debit/credit totals before import; native reference retry prevents identical PDF duplication. Original4-page sample:244transactions, opening5.40, debit66257.55, credit66829.00, closing576.85. Full native import in UAT transaction checked every running balance and duplicate retry, then rolled back. Wrong/missing password tests and4synthetic regression tests pass. UAT module19.0.2.5.0 upgraded, source backup /tmp/uat-bank-import-before-gcash-20261203.tar.gz. No production/staging deploy. PDF has no separate account-owner header; operator must verify explicitly selected account. Other/scanned layouts fail closed.

## 2026-12-03 — GCash visible reference field
PDF import now fills account.move inherited ref in addition to unique_import_id/narration, matching optional Ref Number column. Backfilled244 UAT PDF lines with unambiguous source reference and empty ref only; native write preserved amounts, state, reconciliation and running balances. Backup /tmp/uat-before-gcash-ref-backfill-20261203.dump. Parsed all244ref values including leading zeros through actual wizard. Production/staging untouched.

## 2026-12-03 — Reference converter removed at owner request
Reverted060f7a9 and removed the PHP/VND converter assets/component from local UAT source. Financial dashboard restored to previous layout; accounting data unchanged. Staging/production were never deployed with this widget.

## 2026-12-03 — Form smart-button overflow (UAT)
Reproduced product form smart buttons colliding with native pager at965px. On desktop/tablet >=768px, forms containing a direct native ButtonBox now allocate a full-width wrapping lane below toolbar/navigation, preserving native More menu and slots. Smart buttons have bounded165px width,42px minimum height,6px gap and truncation instead of overlap; More retains compact80px footprint. Existing mobile button-box behavior unchanged. Browser verified product543 with many smart buttons: no pager/button overlap at768/965/1280/1440px, final965px layout2rows, native More menu opens and displays remaining actions. Theme module upgraded and CSS rendered on UAT; no production/staging changes, no business-data edits.

## 2026-12-03 — Inline smart-button correction
Owner rejected extra statistics row. Replaced it with a single inline toolbar: breadcrumb uses intrinsic width capped28%, actions consume remaining width, pager stays fixed. Native smart-button slots partition into visible/More using available container width via ResizeObserver, not viewport-only counts; deferred portal attachment handled, observers cleaned on unmount. All actions retained in native More; mobile keeps native slot counts. Browser verified965px direct button+More,1440px more direct buttons, same row and no pager overlap; More content contains all overflow actions. Supersedes previous separate-row layout. UAT only.

## 2026-12-03 — Content-sized smart buttons / More spacing
Replaced fixed148px slot sizing with intrinsic rendered button measurements (temporary inert DOM copies, same CSS context, synchronously removed), cached per visible slot and recalculated on render/container resize/font readiness. Preserve single toolbar row and reserve80px for native More; hidden unmeasured slots use conservative200px estimate until rendered. Direct buttons no longer shrink or ellipsize their labels. Overflow menu padded8px, option padding10x14px, icon column24px/gap10px, Nunito70016px. Browser verified full labels including Forecasted/Bill of Materials, native More content, no pager overlaps or clipped direct labels at965/1280/1750px, native mobile390px. No data changes. UAT only, no staging/production deploy. Impeccable detector0findings for changed SCSS.

## 2026-12-03 — Right-side chatter alignment
Aside-only chatter gains16px top inset matching the form sheet. Chatter toolbar uses centered36px controls with consistent8px block margins. Browser measured sheet/toolbar tops both74px and all six action/icon button centers100px; screenshot reviewed. Stacked/mobile chatter unaffected by .o-aside scope. Applied UAT only, no data changes or staging/production deploy.

## 2026-12-03 — Discuss horizontal search/header axis
Desktop-only Discuss conversation search reduced excess vertical padding/margin (42px search lane), standard conversation header60px. Aligns shell Find a menu, conversation search and chat header centers at95px in current UAT desktop viewport; previous conversation search center104 vs header94. No mobile changes; no data/action changes. Browser inspected UAT Discuss with general selected.

## 2026-12-03 — Sidebar logo relocated from browser layout edit
Moved sole brand img from bottom wrapper to first child of desktop #somot-revenue-navigation before app identity header. Dimensions150x82px, centered, no gap before header. Browser measured x84.5/y10,150x82, header beginsy92, logo count1. Native nav scroll/footer preserved; mobile sidebar remains unmounted per existing ui.isSmall condition. UAT only.

- 2026-12-05: Source-only UAT audit captured28addon files vs d4a9ec8 on codex/uat-review-20261205; source checks and selected JS tests pass,5Petty transaction views and rollback-only approval guards verified. No commit/promotion/deployment; version bumps and browser/staff-role acceptance still pending. See UAT_CHANGE_REVIEW_20261205.txt.

- 2026-12-05: Owner approved grouped commits and promotion develop -> staging -> production, including prior3December fixes. PettyCash version19.0.2.1.0 and Theme19.0.4.5.5. Staging neutralization banner will be hidden through an inherited staging-only view while preserving neutralization/noindex/egress controls. Backups, CI and post-upgrade verification required before completion.


- CWH demo payments | Verify the December 2026 clearing balance with accounting before migration. Keep bank imports from duplicating these settlements.

- CWH employee-paid PO | Treasurer acceptance pending. Review migrated receipts before use and reconcile demo clearing before cutover.

- P&L inventory presentation | Check month-end supplies breakdown against the first live CWH closing. Business acceptance pending.

- CWH bulk historical payment | Accounting acceptance pending. Review draft supplier transfers and unlinked PO references before recording historical bills. Reconcile 209998 at cutover.

- CWH Petty Cash batch | Verify the first employee PO batch and real HO statement match with the treasurer. Confirm supporting documents and review differences before submission.

- CWH bill rounding | Verify next live rounded receipt with accounting. Confirm supplier subtotal, payable and batch match before settlement.

- Petty Cash | Confirm receipt pill layout in browser and review CWH Paid From column preference.

- CWH | Verify the shared Petty Cash layout in a signed-in branch browser.

- Petty Cash | Confirm saved optional column preferences in branch browsers after the Fluent layout release.

- Petty Cash | Review signed-in Petty Cash column sizing at 20px on branch devices.

- Petty Cash | Confirm top-entry flow with branch users after rollout.

- Petty Cash | Collect branch feedback on receipt status recognition and action visibility.

- CWH draft orders | Collect business acceptance for source links, vendor tax defaults and request price matching. Stock netting remains outside this release.

- CWH Cost Management: branch quotes and PO copies use the higher of purchase reference and remaining weighted cost plus 20%. Keep accounting separate. Owner acceptance pending.

- Place CWH Cost Management immediately after Vendor Pricelists in Purchase / Configuration.

- CWH dispatch to all five restaurant branches with idempotent POs, inbound receipts and branch tasks. Recover PC receipt for S00025 only.

- Enable spreadsheet navigation and rectangular paste by default on editable Odoo backend tables, inventory counts and draft Petty Cash across branches.

- CWH dates: copy PO dates to sale and delivery, preserve on confirmation, support opt-in December 2026 demo dispatch and narrowly correct S00025.

- CWH December demo: align historical branch PO, deliveries, receipts and linked invoice pair. Correct S00025 without duplicating commercial documents.

- 2026-12-11 | Excel Mode, all companies | Deferred numeric navigation and paste implemented. Follow up with branch acceptance on bills, receipts, standalone lists and Petty Cash, especially validation failures and slow networks.

- 2026-12-14 | CWH dashboard | Review provisional operations card with treasury. Compare confirmed sales, net receipts valued at PO cost, posted OPEX and the difference without inventory valuation.

- 2026-12-14 | CWH dashboard | User requested operational amounts in the existing hero cards. Review hero presentation in UAT and production.


## 2026-12-14 — isolated Access Manager release
Owner authorized syncing UAT om_access_manager to production. Vendored unmodified module and required om_user_audit from pinned UAT upstream; no profiles copied or restrictions assigned. Staging install, backup, role checks and production validation pending. See ACCESS_MANAGER_UPSTREAM.md.


## 2026-12-14 — Access Manager deployment verified
Installed on staging and production; 19 staging tests passed, role guards/assets/HTTPS verified. Profiles=0; no new restrictions assigned. Business-data snapshots and original messages unchanged. Backups checksum-verified. See ACCESS_MANAGER_UPSTREAM.md for release evidence and remaining profile acceptance.


## CWH custodian funding, 14 December 2026
See [funding policy and rollout](CWH_FUND_SOURCES_20261214.md). Deployed production after 8 passing runtime tests and CI. Ledger fingerprints unchanged; batches 29/30 remain Draft. Actual funding/personally advanced amounts require review before submission (PHP40,776 source gap).


## Owner-authorized CWH historical cutover
The previous Draft hold is superseded by the owner: settle all old CWH batches including PC-00030; start a fresh empty batch with PHP30,000. See [cutover scope and verification](CWH_COMPANY_CUTOVER_20261214.md). Completed production: PC-00029/30 done, 8 bills Paid, 18 manual costs posted, fresh empty PC-00031 with PHP30,000 available and zero pending. 12 workflow cases and CI passed. Owner-authorized historical company-paid settlement; no duplicate bank movement or opening.

- 2026-12-15 | Petty Cash | Owner requested removing table borders and reducing Petty Cash table heading and body text to 16px in production. Confirm signed-in visual acceptance on desktop and mobile after production rollout.

## 2026-12-31 Phone palette, shapes and dropdowns

Check on staging with an iPhone: popover position near screen edges, keyboard with search pickers, date picker above the filter sheet, each dashboard's card edges on the grey page. Next, if the owner agrees: grouped form sections, then Sales, Messages and Tasks lists. Owner acceptance pending.

## 2026-12-31 Sales phone workspace

After owner approval, install on staging and check on an iPhone: vertical scrolling over swipeable rows, swipe feel, pinned buttons, Sales filters with real data. Proposed next: Bills/Invoices and Petty Cash, one view at a time. Owner acceptance pending.

## 2026-12-31 Floating bottom menu

Install on staging, then check on an iPhone: keyboard opens from the Search button, bar and card position above the home indicator, last row on Home and dashboards, chat window above the bar, bulk buttons while selecting. Owner acceptance pending.

# Current state
Updated: 2026-11-17.

## Verified during this documentation task
- ERP path: /home/jimmy/projects/somot-erp, WSL Ubuntu.
- Local somot-odoo.service is active; project root has no Git repository.
- No deployment or business changes were made in this task.

## Implemented scope from working history — requires staged acceptance
- Odoo 19 with custom So Mot theme/navigation, full workspace forms and compact upload dialogs.
- Firestore sales sync from existing reporting app; branch mapping, review controls, bank transfer detail import, expected settlement and reconciliation links/suggestions.
- Bank statement mappings, cash dashboard, supplier bill workflow and HO settlement flows.
- Daily Inventory & Order, monthly COGS opening/closing counts, supplier portal, prototype manufacturing flow.
- Petty Cash worksheet, approval/correction and replenishment; CWH bank settlement and employee advances.
- Payroll detailed-file import/preview and employee mapping; assets configuration pending accounting approval.
- Product classifications/P&L mappings and quick Unit editing.

## Material limitations
- Local only: hosting, TLS, server deployment and restore exercise outstanding.
- Firestore server authentication must replace dependency on local gcloud credentials.
- Payroll preview does not constitute payroll accounting posting. Agree phase-one posting method with accounting.
- Real BOMs, units, packaging, prices and opening values need business validation.
- Asset useful lives and depreciation profiles await accountant approval.
- TPBank VND import requires an approved exchange rate into PHP books.
- HO 15% management-fee policy remains unresolved and deferred.
- Company-wide internal elimination, HO receipts/payments and P&L need end-to-end acceptance.
- Do not describe 90–95% functional scope as production readiness.

## Decisions to preserve
- Font: Nunito. Keep readable native Odoo-sized text and restrained So Mot colors.
- One legal entity; current technical configuration uses HO, CWH and Restaurants with five branches. Do not restructure companies without a reviewed migration plan.
- Branches see authorized branch data; HO oversight must not grant unrestricted staff access.
- Monthly COGS must avoid double counting bill expenses and inventory consumption; daily usage is an estimate.
- Production starts from approved configuration/master data and opening balances, not UAT transactions.
- Keep cosmetic UI work separate from release blockers; no unrequested business changes.

## Latest UI experiment — 17 Nov
Finance dashboard v2 is active locally, scoped to Invoicing CashOverview. All six KPI indicators, existing sections and actions retained; no accounting/data changes. Asset and action checks passed; visual acceptance pending. Backup: backups/finance_interface_v2_20261117.

Daily Movement now uses a lazy-loaded React/Recharts island with shadcn/ui chart primitives, isolated styles and existing Odoo data. Build source and lockfile: custom-addons/somot_cash_dashboard/charts-src. npm ci && npm run build regenerates the shipped local bundle. No runtime CDN. Visual acceptance pending.

## Brand palette — 18 Nov
Shared UI palette now follows supplied So Mot brand reference. See BRAND_COLORS.md. Core brand: #163917, #3B7D3B, #FFFFFF; secondary #FED350, #AD1F25. Neutral backgrounds and existing layout retained. Technical checks passed; user visual acceptance pending.

- 2026-11-18: Revenue Overview now uses a client workspace with four currency-separated KPI totals, a permitted-unit selector, and one comparison table. Exact-unit summaries prevent parent/branch double counting; scoped server actions retain access checks. Prior kanban remains in source for rollback. Verified module upgrade, backend RPC and action domains, OWL template compilation, currency grouping/filter tests, asset build. User screenshot/visual acceptance pending. Current period remains month-to-date; chart deferred to next step. Backup: `backups/revenue_overview_workspace_20261118`.

- 2026-11-18: Added React/Recharts daily revenue bar chart to the left of Revenue by Unit (40/60 desktop, stacked narrow screens). Bars use Gross Sales green gradient #006B47 to #28AA76. Default 15 Days; 30/15/7 presets anchored to applied end date and Odoo Custom range. Gross/Net selector, unit filtering, separate currency selection, zero-filled dates and explicit empty/error states. Existing shared runtime extended without replacing Daily Movement area chart; cache fingerprints updated for both adapters. Verified OWL compile, React SVG/gradient/empty/unmount checks, daily aggregate/date scope, backend assets and module upgrade. Visual acceptance pending. Backup: `backups/revenue_bar_chart_20261118`.

- 2026-11-18: Revenue toolbar restored to one row on wide screens; removed demo warning strip while retaining Exit Demo. CWH overview now reads confirmed Sales Orders sold to company-branch partners, excluding tax, with Gross=Net and zero deductions (also in mock). CWH drill-down opens matching Sales Orders; bank receipts are not inferred from orders. Sales use existing access rules and selected date range/time zone; no source records changed. Verified CWH access/domain, totals identity, assets and mock tests; visual acceptance pending. Backup: `backups/revenue_cwh_sales_20261118`.

- 2026-11-18: Created native spreadsheet dashboard 9, CWH Sales Overview, by copying Sales dashboard 3 (original preserved byte-for-byte). Scoped all pivots/lists/chart sources and linked views to CWH and branch customer partners; limited publication to CWH company. Kept native KPI formulas, previous-period comparisons and drill-downs; simplified filters to Period/Branch/Product/Category (30 days default), green bar sales trend, Sales by Branch horizontal chart, green category chart palette, enlarged spreadsheet table fonts and row spacing, removed lower marketing table cells. No transactional data written. Native data-source domains and readonly serialization verified; screenshot acceptance pending. Source snapshot and recreation script: `backups/native_cwh_dashboard_20261118`. New URL `/odoo/dashboards?dashboard_id=9`.

- 2026-11-18: Installed somot_cwh_dashboard, replacing the existing Dashboards client action/menu and old `/odoo/dashboards` route content with an OWL CWH Sales workspace. Native Sales dashboards 3 and 9 unpublished, retained for rollback. Six KPIs: confirmed sales, open quotes, confirmed orders, average order, awaiting delivery (pending/started/partial), ready-to-invoice orders. React revenue bars, top branches/products/categories, recent orders, date/branch filters and scoped drill-downs. Preview Demo is display-only with blocked record links. All amounts exclude tax, converted into CWH currency at order date; confirmed sales include internal sales (not consolidated retail revenue). Tested actual OWL mount/demo toggle, backend rollback fixtures for amounts/quantities/prior comparison/quote-cancel-external exclusion and drill-down isolation, invalid dates/scope, module upgrade, native route and asset build. Visual acceptance pending. Backup/tests: `backups/cwh_custom_dashboard_20261118`. Production readiness plan unchanged.

- 2026-11-19: Added Revenue-only secondary navigation pilot in somot_theme: 64px app rail + collapsible 224px white app menu, grouped menu sections/search/current-page state, local remembered group/open preferences, mobile drawer, header submenu row hidden only in standalone So Mot Revenue. App rail labels/tooltips adapt without changing global collapse preference; exiting Revenue restores existing layout. All entries come from permission-filtered native menu service and use selectMenu actions; no access changes. Verified actual permitted-menu completeness, OWL mount/search/selection/collapse/mobile/app-exit cleanup and module/assets build. User screenshot acceptance pending. Backup: `backups/revenue_secondary_nav_20261119`.

- 2026-11-19: Revenue navigation pilot v2 moves app shortcuts into a full-width #00543C header (white Pulsar icons, eight shortcuts, active indicator, All Apps searchable picker), removes vertical app rail, and positions 224px white secondary menu below header at left. Desktop content gains 64px; mobile uses All Apps + menu drawer. Scoped only to So Mot Revenue; other apps keep existing shell. Verified OWL mount, permitted-menu completeness, search/collapse/app-exit cleanup, header shortcut/All Apps selection and backend asset compilation. Browser screenshot acceptance pending. Backup: `backups/revenue_header_apps_20261119`.

- 2026-11-19: Applied approved navigation style to all apps: white content-width header with app shortcuts/All Apps, full-height 320px sidebar with dark logo, one-line app-title switcher and Workspace subtitle, 17px green child menus and dark group headings, text-only active item, accordion groups. Preferences isolated per app in somot.workspace.navigation. Root-only actions included without duplicate action links; all menus sourced exclusively from native permitted menu tree. Verified actual OWL mounts for 13 permitted apps, complete native action coverage/no foreign menus, per-app group preferences, mobile drawer, header search/selection and assets. No accounting/access changes. Visual acceptance pending. Backup: `backups/global_workspace_navigation_20261119`. Production plan remains active.

- 2026-11-19: Added 44px app icon beside sidebar title + Workspace subtitle; removed app shortcut strip and All Apps button from header. Sidebar title/chevron still opens permission-filtered searchable app picker, now anchored below title. All 13 permitted apps, menu completeness, picker search/selection/anchoring and assets tested. Header future-content proposal pending; no new header features added. Backup: `backups/sidebar_app_identity_20261119`.

- 2026-11-19: Moved app icon/title/Workspace switcher from sidebar to left of content header; native desktop breadcrumbs follow it through an OWL portal with working native back callbacks, avoiding duplicate breadcrumb below. Create/search/filter controls retained; dialogs keep breadcrumbs inside their own control panels, mobile native breadcrumbs retained. Client dashboards without control panels use action-name fallback. Header 56px, sidebar retains logo/search/groups. Verified all 13 permitted app menus/header picker and actual native breadcrumb portal mount/back/duplicate/dialog tests, plus assets. Visual acceptance pending. Backup: `backups/header_app_breadcrumb_20261119`.

- 2026-11-19: Applications picker-only 3D Stickle icon preview: 11 original-color Icons8 assets mapped to app types, 50px display in existing 3-column grid, no color filter and visible Icons8 attribution. Sidebar app identity and Puffy group icons unchanged. Source IDs/URLs recorded alongside assets. All-app/menu regression, PNG validation and asset compilation passed; user visual comparison pending. Backup: `backups/app_picker_stickle_20261119`.

- 2026-11-19: Applications picker changed to centered 1120px responsive modal via OWL body portal, 4-column desktop app grid and 200px original-color icons. Soft blurred backdrop, native-permission app list/search, outside click/Escape close, focus entry/return and Tab boundary handling. Verified all-app menu regression and mounted dialog/search/inside-click/Escape/backdrop/selection; assets compiled. Backup: `backups/app_launcher_modal_20261119`.

- 2026-11-19: Installed somot_workspace_home, a standalone /odoo/workspace landing based on existing login gradient, Nunito, gold logo and login-analysis Lottie. Two-column welcome/date/animation + original-color 3D app grid/search, native company/user menus; responsive single column on small screens. Apps use native permission-filtered menu service/selectMenu; sidebar Workspace Home link returns here. Default completed internal logins and default webclient opening target Workspace; explicit document redirects, MFA, portal and scoped PWA fallback preserved. Existing modal remains available. Tested actual OWL mount, permitted app count/search/empty/launch/double-click/PWA/animation cleanup, mocked controller redirect cases, action route/asset build and unauthenticated HTTP redirect. Browser screenshot and real credential login acceptance pending. No production hosting/data changes. Tests: `backups/workspace_home_20261119`.

- 2026-11-19: Workspace Home visual refinement: explicit white greeting/mint name, native avatar constrained to 40px, compact 80px header, viewport-bounded desktop flex/grid layout with only app list scrolling and fixed panel heading/search/footer. App names 16px (15px mobile), reduced row gaps, short-screen welcome adjustments; mobile uses one page scroll. Existing OWL home app/search/launch/PWA/cleanup tests and backend assets passed; browser layout acceptance pending. Backup: `backups/workspace_home_refinement_20261119`.

- 2026-11-19: Workspace Home removed date and visible So Mot Workspace labels; app gallery changed to horizontal cards with original-color icon, app title, short purpose description and enter arrow. Desktop uses viewport-filling rows based on permitted/filtered app count (3 columns, 2 on narrower desktop), no inner app scrolling; mobile retains natural page flow. Existing native app launch/search/PWA/cleanup regression and asset build passed. Screenshot fit/readability acceptance pending. Backup: `backups/workspace_app_cards_20261119`.

- 2026-11-19: In-app switcher restored to anchored popover immediately right of sidebar app button; left edge follows sidebar boundary +8px, so desktop sidebar stays uncovered. Removed full-screen backdrop, modal focus trap and page scroll lock; retained compact glass/descriptions/hover, search focus, Escape/outside-click close. Width/columns adapt to available content and resize; mobile closes nav drawer before opening compact viewport popover. Verified actual mounted positioning/non-modal/outside-click/all-app selection plus Workspace Home regression and assets. Backup: `backups/app_switcher_content_popover_20261119`.

- 2026-11-19: Applications popover polish implemented: rows 78px (72px on short desktop), descriptions 12px/darker, current-app green dot; Link Tracker uses distinct existing Icons8 Stickle clipboard asset. Glass remains 75%/12px blur. OWL popover/Home checks and backend asset build pass; visual acceptance pending Jimmy. Backup: backups/app_popover_polish_20261119.

- 2026-11-19: Login and Workspace share --sm-entry-background (150deg #01613B to #034B30), isolated from backend button overrides. Workspace mount animates header, welcome, panel and staggered apps in under 1.3s, with reduced-motion override and no interaction lock. Existing successful-login redirect preserved. Frontend/backend asset builds pass. Visual/login acceptance pending Jimmy; backup backups/workspace_login_entry_20261119.

- 2026-11-19: Restored original Warehouse Metrics as dedicated Dashboard sidebar action at /odoo/warehouse-metrics, with native stock-manager permissions and separate lazy-loaded spreadsheet class. CWH sales unchanged. Module upgrade and report/action/menu/asset checks pass; browser acceptance pending. Backup backups/warehouse_metrics_access_20261119.

- 2026-11-19 correction: Warehouse Metrics embedded in custom CWH dashboard: 4 matching gradient KPI cards, product available/reserved quantity table with share bars, location value table, negative-stock table. Native menu hidden. Current CWH internal-stock snapshot is independent of sales filters; mixed-unit share labeled and reserved value prorated per quant. Stock-manager permission enforced without sudo. Demo stock fixtures do not write records. Native totals/counts, sales-only privacy, CWH scope, XML/assets verified. Live CWH currently has zero quants; visual acceptance pending Jimmy. Backup backups/warehouse_metrics_custom_20261119.

- 2026-11-19: Warehouse Metrics moved after Recent Orders at page bottom. Removed warehouse hero cards; compact statistic strip plus two stacked column charts (available/reserved quantity with unit selector, stock value by location). Negative-stock detail remains below. Existing sales sections unchanged. Actual OWL mount checks passed for final position, zero warehouse hero cards, both SVG charts, unit switching and numeric bars; assets build passed. Visual acceptance pending Jimmy. Backup/test backups/warehouse_charts_bottom_20261119.

- 2026-11-19: Dashboard app now links to existing Invoicing Dashboard and So Mot Revenue Overview alongside Central Ware House. Reuses exact source actions and matching menu groups; original locations unchanged, no UI/data duplication. Module upgrade and action/group/parent assertions pass. User navigation acceptance pending. Backup backups/dashboard_shared_links_20261119.

- 2026-11-19: Consolidated Dashboard opens Financial Overview first (sequence 0; root delegates to first permitted child), with named action/path financial-overview reusing native journal renderer/context plus scoped somot_financial_workspace marker. Secondary control panel hidden only for this consolidated screen; original Invoicing action unchanged. Native permissions retained; upgrade/default ordering/shared view/context/XML/assets checks pass; browser acceptance pending. Backup backups/financial_dashboard_default_20261119.

- 2026-11-19: Floating menu-card experiment per Jimmy clarification: logo hidden, app identity/switch trigger moved to full-width header before native breadcrumbs; sidebar groups retained in long glass card (desktop left16/top72/bottom16/width288, radius22). Mobile drawer retained with inset card. Popup positioned below header trigger while staying over content. Real OWL tests passed 13-app menus/accordion/native switching, header trigger placement, breadcrumb helpers and popup outside click; CSS/JS assets pass. Visual acceptance pending; backup backups/floating_menu_header_app_20261119.

- 2026-11-19: Jimmy requested undo of floating menu/header app experiment. Restored pre-experiment XML/JS/SCSS from backups/floating_menu_header_app_20261119: logo/app trigger back in full-height sidebar, previous glass surface and content styles retained. Backend CSS/JS build passed.

- 2026-11-19: Cross-app content canvas audit standardized outer light-mode workspaces to #F8F9FA via final content_canvas.scss; corrected custom Workbench/Reconcile/Inventory & Order source colors and expanded payroll/form canvases. White inner sheets/cards and login/Home excluded. Theme upgrade, compiled asset ordering and21-target selector/exclusion checks pass. Visual acceptance pending; check routes documented in CONTENT_CANVAS_AUDIT_20261119.md. Backup backups/content_canvas_audit_20261119.

- 2026-11-19: Small workspace polish: Workbench/Reconcile internal frames neutral #E1E5E8, rounded panels/tables and gray neutral table headers; Open Worksheet fields12px rounded40px min-height, initial Create Worksheet/Continue Draft buttons stacked equally with compact15px labels. Changes scoped to these workspaces and initial footer only; existing action/disabled bindings verified unchanged. XML/backend assets pass; visual acceptance pending. Backup backups/workspace_small_polish_20261119.

- 2026-11-19: Inventory & Order duplicate toolbar title removed. Right details use2-column labeled facts and compact count/order summaries; daily explanatory copy collapses under Count & cost guidance, finance review controls stay visible. Draft action labels shortened Submit Order/Submit Count, equal40px action row; click/disabled bindings unchanged. Daily and monthly actual-OWL suites, XML and assets pass. Visual acceptance pending. Backup backups/inventory_panel_layout_20261119.

- 2026-11-19: Inventory facts/opening form icons use local Icons8 Pulsar Line masks; short INV underline removed. Item table borderless white/gray stripes, one-line ellipsis cells, Unit immediately before Closing Count. Added scoped colgroup widths with pointer/keyboard resizing,64px minimum,1200px maximum and unmount listener cleanup; no persistence/business changes. Actual OWL daily/monthly suites and pointer/keyboard/order tests passed, assets built. Visual acceptance pending. Backup/tests backups/inventory_icons_columns_20261119.

- 2026-11-19: Table surface audit standardized legacy gray/sage headers/alternate rows to #F6F7F8, white base and #EEF1F3 hover via final table_surfaces.scss. Native lists/expanded payroll and six custom workspace contexts covered. Status/selected rows, badges, inputs, Home and border/height settings excluded. Upgrade/assets and seven-context selector tests pass; live visual acceptance pending. Check routes in TABLE_COLOR_AUDIT_20261119.md. Backup backups/table_neutral_audit_20261119.

- 2026-11-19: Fixed auto-fullscreen report wizard dialogs (Trial Balance screenshot): model classifier now recognizes wizard/import/upload tokens separated by dot/underscore and nested action model fallback. Report wizards open compact/native-sized by default, manual expansion preserved, actual document workspaces unchanged. Tests cover7 OCA wizard model names, import/payment exceptions, document defaults, toggling/input identity, native escape/dismiss; assets pass. Visual acceptance pending. Backup/tests backups/report_wizard_compact_20261119.

- 2026-11-19: Unified internal modals with Applications-style #F8F9FA75% glass, blur12 on content only,22px rounding, white edge and short neutral shadow. Removed page/backdrop blur/tint; compact dialogs anchored8px after sidebar under header, widths900/760/480 bounded by content viewport, mobile8px inset. All dialogs now default compact; manual workspace expansion retained. Native stack/focus/close behavior unchanged.14 state/toggle/input regression cases, theme upgrade/assets pass; visual acceptance pending. Backup/tests backups/modal_app_surface_20261119.

- 2026-11-19: Authorized full popup-form structure programme inventoried94 popup actions/77 models,124 transient base forms,368 base form views total (overlapping). Model-level CSV assigns5 waves: MODAL_FORM_INVENTORY_20261119.csv; plan MODAL_FORM_STRUCTURE_PLAN.md. Wave1 six accounting-report forms restructured in isolated somot_form_structure module, not core edits; all original field occurrences/function attributes/buttons and combined view compilation verified, assets pass. Visual/report-output acceptance pending. Waves2–5 remain to review; production-readiness plan still active. Originals backups/modal_form_structure_wave1_20261119.

- 2026-11-19: Jimmy approved step-by-step long forms, green headings, fewer nested surfaces/borders, rounded inputs and Icons8 circular-outline section icons. Standard saved FORM_STRUCTURE_STANDARD.md. Trial Balance only now3 stages (Period & Scope/Filters/Presentation), Next/Back retain values, native validity checks, original exports final-only.5 section icons, single-layer input styling. Field/button/view/assets tests, template-target checks and isolated actual-OWL navigation tests pass; real UI/report export acceptance pending. Other forms not yet stepped. Backup backups/trial_balance_steps_20261119.

- 2026-11-20: Discuss-only flat/rounded pass via final theme discuss_flat.scss: neutral sidebar, pill search, rounded meeting/action controls and conversation rows, white rounded thread panel, single-outline20px composer, borderless16px pinned-message cards. Active/unread distinctions retained; call/message logic and non-Discuss Chatter unchanged. Theme upgrade/backend assets and JSDOM computed-style/state/exclusion checks pass; live conversation/mobile visual acceptance pending. Backup/test backups/discuss_flat_rounded_20261120.

- 2026-11-20: Modal scaffold backgrounds (action/form/sheet/notebook layers) cleared so outer glass is visible. Many2many tag fields now have one rounded18px tag-container boundary only; widget/autocomplete/input inner borders/fills removed, outer focus indication retained. Scoped to internal modal content, dropdown menus/status fills untouched. CSS build passes; screenshot acceptance pending. Backup backups/modal_layer_cleanup_20261120.

- 2026-11-20: All internal modal variants now share Applications surface tokens: #F8F9FA80%,50px blur,21px radius,no border,shadow0 1px 8px black16%. Final high-specificity rules cover compact/normal/small/expanded and non-Odoo Bootstrap modal-content; modal header/body/footer surfaces clear. Sizing/position/native modal behavior retained. CSS build passed; screenshot acceptance pending. Backup backups/all_modal_application_surface_20261120.

- 2026-11-20: Continued authorized Invoicing stepper work: GL/Aged Partner/Open Items3 stages, VAT/Journal Ledger2, Register Payment3 (method/amount-date/review). Trial Balance remains3. Shared controller supports variable stage count, current-stage validity, final error-step focus and readonly payment summary. Payment fields/buttons/warnings unchanged; seven server views/assets and actual-OWL step/value/error regressions pass. No posted-payment/send/report end-to-end claim; visual acceptance pending. Invoice Send custom controllers and remaining wave2 items still to review. Inventory CSV updated. Backup backups/invoicing_steps_wave2_20261120.

- 2026-11-20: User authorized temporary second-computer LAN test. Windows portproxy192.168.2.118:8069 -> WSL172.19.140.108:8069; firewall scoped LocalSubnet/local Wi-Fi address. Elevated setup succeeded and LAN login HTTP200 verified. SYSTEM scheduled cleanup SoMot-Odoo-LAN-AutoClose set60minutes after setup; scripts in Windows TEMP/somot-lan-test-20261120. This is LAN testing, not Internet/production hosting.

- 2026-11-20: Native UserMenu redesigned with avatar/name/current login identity header, local Icons8 line glyphs for common native actions, rounded hover rows and restrained red logout styling. Uses existing Applications material; presence submenu matched. Registry ordering/visibility/actions unchanged; no invented upgrade/dark-mode features. Native-template inheritance targets, actual OWL identity/item/callback test, theme upgrade and assets passed. Live visual acceptance pending. Backup/tests backups/user_profile_menu_20261120.

- 2026-11-20: Started temporary protected Cloudflare HTTPS Quick Tunnel for Safari/browser camera and microphone testing. Email OTP gate verified by unauthenticated HTTPS 302; systemd transient service somot-https-test has RuntimeMaxSec=3600. Odoo login remains required. Live camera/call acceptance pending user; no production TLS completion claimed and no business/configuration data changed. Stop with systemctl --user stop somot-https-test.

- 2026-11-20: Header unread-message badge changed to red #D93645 with white bold counter and neutral separation edge, scoped to native MessagingMenu counter. Backend asset compilation passed; visual acceptance pending. Backup backups/message_badge_20261120.

- 2026-11-20: Fixed headerless command palette modal positioning (including Search conversations): reset native absolute/top positioning to relative flow so shared flex centering measures content height; cap viewport height with internal scrolling. Applications anchor unchanged. Backend assets compile; live visual acceptance pending. Backup backups/command_palette_position_20261120.

- 2026-11-20: Settings-only flat style added: neutral app rail, green text-only active tab, white rounded settings surface, green section headings without gray bars, reduced internal separators, rounded fields/search/buttons and responsive spacing. Native settings/search/save/widgets retained. Theme upgrade and backend asset compilation passed; visual and functional user acceptance pending. Backup backups/settings_flat_20261120.

- 2026-11-20: Native Settings module tabs portalled beneath General Settings in secondary sidebar, with fallback in native panel when target absent. Native click/search/state retained; tab separators, alternating neutral rows and green selected state; settings content section headings separated by line and neutral background. Assets compile; browser acceptance pending. Backup backups/settings_sidebar_20261120.

- 2026-11-20: User reported blank page after Settings tabs portal change. Reverted secondary_nav.xml and settings_flat.scss to pre-portal backup; retained initial Settings visual styling. Backend assets compile, service active and login HTTP 200. Sidebar relocation remains incomplete and requires native OWL browser validation before retry; do not count the previous portal implementation as accepted.

- 2026-11-20: Settings styling simplified per user: removed added input/autocomplete frames and dimensions, custom font sizes, spacing and nested rounded content surface. Retains native Settings layout and typography with only neutral section bars/separators, green headings/active text. Asset compile passed; visual acceptance pending. Backup backups/settings_minimal_20261120.

- 2026-11-20: Settings section headers use borderless deep-green #00543C bars with white text, sticky at top of native settings scroll pane. Native typography/fields retained. Asset compilation passed; live scrolling acceptance pending. Backup backups/settings_sticky_headers_20261120.

- 2026-11-20: Settings header color correction: restored prior green text #00543C on light neutral #F6F7F8, retaining borderless sticky behavior. Assets compiled.

- 2026-11-20: Compact native notification toasts: 16px radius, shared short shadow, semantic status tint/4px accent and icon; native manager width/placement, timer/hover freeze, actions, close and ARIA retained. Initial Sass syntax corrected; final backend assets compile. Visual acceptance pending. Backup backups/notification_toasts_20261120.

- 2026-11-20: Approved toast revision: opaque white 18px pill, no left stripe or gradient, 28px status-colored circular icon with white glyph, content-sized min260/max native400px, faint timer. Mobile full available width, native actions and lifecycle retained. Backend assets compile; visual acceptance pending. Backup backups/notification_pill_20261120.

- 2026-11-20: User-supplied Verified Badge Lottie (2sec, no external assets) added only to native type=success toasts; text, timing, sticky behavior and buttons retained. Lazy local Lottie/data cache; single play, reduced-motion static final frame, loading failure keeps static success icon and unmount destroys animation. Danger/warning/info unchanged. Native OWL mount tests passed for success/non-success, close callbacks, cleanup and reduced motion; theme upgrade/assets compiled. No transaction executed. Visual acceptance pending. Backup backups/success_animation_20261120.

- 2026-11-20: Nonsticky success notifications without action buttons now appear as centered 280px confirmation with 144px supplied badge and message below, no backdrop or focus trap. Native expiry retained; only newest transient success remains. Sticky/actionable success stays accessible in tray; all other types unchanged. Assets compiled; visual acceptance pending. Backup backups/success_center_20261120.

- 2026-11-20: Fixed success notification runtime template error: hasclass selector did not match native dynamic t-attf-class root. Replaced with native mouseenter handler selector. Actual Odoo applyInheritance now passes against original template; resulting OWL notification mounts for all four types and animation/close/reduced-motion tests pass. Asset compilation and service restart complete. Earlier manual-flatten test missed inheritance failure; inheritance check now included.

- 2026-11-20: Firebase Sales Sync supports explicit One branch / All configured branches selection. Reuses alias mappings and read-only Firestore adapter, stages all only after all fetches finish, preview includes branch, Confirm & Import validates unchanged scope/current accessible mapping pairs. Source deduplication, changed/missing checks and management-only confirmation retained; no automatic ledger/bank posting. Seven isolated transactional tests pass: batch preview/import/idempotence, fetch failure, scope/mapping/date changes, single-branch regression and restricted-branch user. Compiled form verified. Earlier reused legacy test setup failed from absent default-root branch; replaced with independent rollback fixtures. No live Firebase fetch or real revenue import performed. Backup backups/firebase_all_branches_20261120; visual/live authentication acceptance pending.

- 2026-11-20: Fixed Firebase sync rejecting Restaurants while header active at separate Head Office. Explicit root selection now activates only directly user-permitted roots for this wizard; branch-only users retain scoped record rules. Default picks sole accessible configured mapping owner. Preview/import/management confirmation and result action carry scoped company context; use native safe action metadata API. Nine batch tests pass including separate active HO vs permitted Restaurants root and unpermitted-root rejection. Live Firebase not fetched. Backup backups/firebase_company_scope_20261120.

- 2026-11-20: Added read-only Payroll Labor Breakdown tab with unit/employee filter support, proposed 623xxx expenses, 200306 withholding and 110102 advance recovery; explicit unmapped payable/adjustment rows, debit-credit and earnings-to-Net checks. 13th paid memo not added to earnings again; no prior-accrual assumption. Actual source preserved, no account moves created. Five pure allocation checks passed (balance/overtime, paid no-double-count, gap, branch/negative adjustment, malformed source); existing-data rendering/filter check, compiled view and backend CSS passed. Next: review earnings reclassification, employer contribution completeness, salary/contribution/13th accrual payable mapping and existing accrual balances before draft-entry implementation. Backup backups/payroll_labor_breakdown_20261120.

- 2026-11-20: User approved payable account proposal. Created 210100 Salaries & Wages Payable and 210110 Accrued 13th Month Pay (Current Liabilities, reconciliation enabled) for HO/CWH/Restaurants; branches inherit root chart. Audit IDs backups/payroll_payable_accounts_20261120/accounts.json. Read-only breakdown now maps net pay/accrual to these, and employee fault Authority To Deduct to approved 710400 Other Income. Adjustments and prior-accrual review remain unresolved. Verified code/type/reconcile, signed allocation balance and existing preview render; no payroll journal or payment created, no bank reconciliation grouping implementation yet.

- 2026-11-20: User accepted employer contribution source approach (actual HR ER, no estimates). Created reconciliable Current Liabilities 210120 SSS Contributions Payable, 210130 PhilHealth Contributions Payable, 210140 Pag-IBIG Contributions Payable in HO/CWH/Restaurants. Allocation now credits both employee withholding and employer share to the same agency payable, while only employer share debits 623002/623004/623003. Synthetic EE+ER totals and balance check passed; account creation audit backups/payroll_contribution_payables_20261120/accounts.json. No payroll posting/remittance created; EC inclusion and contribution completeness still require verification.

- 2026-11-20: User explicitly directed all Adjusted Earnings to salary expense 623000 to complete payroll allocation. Updated read-only Labor Breakdown, retaining original imported amount and avoiding an extra addition to earnings/Net Pay. Positive/negative allocation and balance checks passed. This policy does not distinguish prior transfer shortfalls; review prior postings before actual posting to avoid duplicate expense. No journals created. Backup backups/payroll_adjustment_salary_20261120.

- 2026-11-20: Payroll explicit Create Draft Entries / Journal Entries implemented with per-unit aggregated component journals, immutable batch link, row-lock + SQL uniqueness, full-batch scope confirmation and existing journal reopen. PAY general journals configured in three roots. Confidential payroll + accounting permission required; accounting manager review checkbox gates native posting. Draft blockers cover source gap/issues, unmapped codes, cross-currency, paid 13th/leave classification and rounding imbalance. Source records remain immutable; no payment automation. Tests passed for 2-unit drafts/balance/idempotence, review-gated Post, audit/deletion protection, HR-only preview/no accounting and unrelated finance posting. All synthetic posts rolled back. Existing 87-employee/7-unit batch generated 7 drafts in a rollback-only check; no real payroll journal persisted. Backups/payroll_draft_entries_20261120 contains code backup, journal IDs and reproducible verification. User visual and accounting acceptance pending.

- 2026-11-20: Payroll UI correction: original form header was hidden by the existing custom workspace, making draft actions invisible. Added native role-gated Create Draft Entries / Journal Entries directly at top of Labor Breakdown. Replaced unit many2one with explicit All units + unit selection (computed/inverse/onchange, existing filter retained), and horizontal review checkbox/label. Verified selection/reset, pseudo-record immediate onchange, compiled tab actions and CSS/backend assets; data filter checks rolled back. No financial entries created. Backup backups/payroll_filter_actions_ui_20261120.

- 2026-11-20: Purchase RFQ dashboard and native Kanban visual update requested for both. Tiles use compact 16px corners, consistent number/label alignment, neutral/green normal states and preserved amber/red alert semantics; OTD/order-days neutral. Purchase-only Kanban white-to-very-light-mint surface with short shadow and green supplier/amount. Native filters, data, badge states, grouping/drag preserved. Scoped sibling selectors match native PurchaseKanbanView renderer structure; CSS assets compile. Visual acceptance pending. Backup backups/purchase_cards_ui_20261120.

- 2026-11-20: User requested mock data/buttons removal. Removed Preview/Exit Demo buttons and client fixture generators from Financial Overview (including expense board), CWH sales/warehouse dashboard and Revenue Overview. Removed fabricated comparison trends/demo banners. Operational shell View loading now disables native fictional sample rows for empty List/Kanban views, including restored sample state; non-shell/test contexts retained. Registry scan found zero persisted is_sample=True rows in custom business models, so no database records were deleted; unmarked business/master data preserved. JS syntax, actual three loader live/empty-data checks, three OWL template compiles and sample-mode scope/restore tests passed; backend assets compiled and service restarted. Backup and verification: backups/remove_dashboard_mock_20261120. Visual acceptance pending.


### 2026-11-20 — isolated local UAT
Created neutralized somot_uat_20261120 on port 8070, full five-branch UAT batch; see UAT_20261120.md. 29 exact bank/source pairs verified, 21 tagged posted entries balanced; cron/mail disabled. Local UAT only, no production/public rollout gate changed. Payroll import canonicalizes hyphen variants in Office/Pantry company mapping; verified by seven-unit synthetic imports.

- 2026-11-20: Workbench badge class `progress` collided with Bootstrap progress-bar fixed height/overflow. Renamed to scoped `sw-in-progress` in both template branches and SCSS; set natural badge height and line-height. XML valid. Visual acceptance pending reload; no accounting changes.

- 2026-11-20: Repeated expiry traced to reciprocal dbfilter rejection of main/UAT sessions. UAT now uses separate data_dir Odoo-UAT-20261120 with its own filestore copy and sessions; browser must use localhost:8069 for main and 127.0.0.1:8070 for UAT (cookies are host-scoped, not port-scoped). Existing UAT login requires renewal once.

- 2026-11-21: User requested hiding UAT neutralization banner. Disabled only web.neutralize_banner view in UAT DB; verified no active cron/mail servers. No source/core or production changes.

- 2026-11-21: Sidebar desktop width 320→296px, links 17→16px, groups 15→14px, app title 18→17px. Shared theme; compiled SCSS; visual acceptance pending. Mobile width and navigation behavior preserved.

- 2026-11-21: Unified focus on visible rounded search/tag surfaces; secondary sidebar search now included. Nested editors lose duplicate rings, standalone controls retain focus and keyboard focus-visible remains. Emerald #008A45 / 2px 10% halo; invalid surfaces retain red. Focus asset moved after theme overrides. SCSS compiled; visual acceptance pending.

- 2026-11-21: Reconcile Discuss-style split: hide outer control panel only; contiguous 360px neutral left selector and white right detail, single divider, no nested pane rounding. Inner matching search/Add all preserved. Responsive 300px/tablet and stacked/mobile retained. Both DB CSS bundles compiled; visual acceptance pending. No reconciliation/data changes.

- 2026-11-21: Refined reconciliation sidebar to title + metadata/amount row; compact contiguous heading/actions (hide subtitle), reduced shortcuts/notebook gaps, removed inner table frames. CSS-only; native buttons/domains/accounting untouched. Compiled both DB bundles; user visual acceptance pending.

- 2026-11-21: UAT-only reconciliation desk pilot via inherited view 3128 (key somot.reconcile.uat.pilot.20261121). Transaction summary, visible positive-receipt revenue-source tab, collapsed accounting, secondary actions, sticky source totals and guarded native Reconcile action. Shared CSS scoped to UAT-only class; production layout unchanged. Native get_view admin2 and CSS compilation passed. No transaction writes; multi-select bulk allocation/ranking changes deferred, existing Select Source/Link actions retained. User acceptance pending. Disable that view to undo.

- 2026-11-21: Reconcile UAT pilot v2: selected sources first; fully allocated receipts hide source finder and show balanced state; no-results suggestion table hidden; wrapping note; body scroll separate from footer to prevent overlap; filler rows suppressed only in pilot. Native form inheritance/admin get_view and full CSS bundle passed; visual acceptance pending. No accounting writes.

- 2026-11-21: UAT revenue reconciliation desk implemented. Bank-first source finder with branch/channel/date/reference filters, bounded 200-per-type scan and top 20 ranked candidates; explanatory reference/branch/amount/day reasons. Multi-select review with editable summary amounts/full POS amounts, apply via existing allocation wizard atomically, remove existing allocation via native method. Explicit company/ACL/UAT-only guards and row locks; no sudo on business data. Accounting entries/manual adjustment remain advanced tabs; native guarded Confirm & next retained. UI selectable Foodpanda 5,200 demonstrated with total and zero remainder, then deselected without writes. Backend 21 remaining UAT source/bank pairs + multi-source reconciliation, over-allocation atomic rollback, public-user rejection passed in savepoints. Fixed OWL String expression during live check. Full JS/CSS bundles compiled, UAT service restarted only. Outgoing/FX workflow redesign deferred; production view not activated. Final scroll containment CSS compiled; visual business acceptance pending. Backup and scripts: backups/reconcile_desk_20261121. Rollout P0 gates unchanged.

- 2026-11-21: Shared-workflow UAT workspace now supports native accounting-entry allocations, source/entry outstanding balances separate from bank difference, one atomic Confirm & next, explicit checked/investigate gate and internal audit notes/history. Test suite: 21 remaining revenue pairs, 10,000 receivable matched to 8,000 bank leaves 2,000 open, 6,000+4,000 multi-entry, stale/no-match/unreviewed rejection; all business writes rolled back. UI blank regression traced to zero-height embedded flex desk: explicit bounded matching scrollport, compact top summary, reserved footer. Browser verified desk content returned; final candidate viewport acceptance pending. Import and bank statements use existing menus; period certification/approval remains deferred (not implied by completed transaction count). Production view not activated.

- 2026-11-21: UAT reconciliation compact/readable pass: bank selector 35%→320px (280px tablet); main table/input/body 16px, secondary/labels 14px, transaction title 18px. Removed duplicate top amount-summary row, moved selected total to footer and company/account progress into collapsible Details, removed redundant finder heading; inline collapsed date filter. Native controls/accounting unchanged; full CSS compiled, visual acceptance pending. Backup backups/reconcile_compact_readable_20261121.

- 2026-11-21: UAT reconciliation totals moved into top white bordered/shadowed stats cluster. Difference red while unmatched; both totals green when valid selection balances. Footer numbers removed. Details now anchored popover; allocation-type/company/progress inside, stable status/currency row. State tests default/partial/balanced/excess and full asset compilation passed; visual acceptance pending. No accounting changes. Backup backups/reconcile_stats_20261121.

- 2026-11-21: UAT header now owns live bank/selected/difference metrics in one row beside transaction title; value above label, rounded soft fills without border/shadow. Original duplicated native header suppressed only when desk is present. Pending difference red and balanced pair green retained. Responsive wrap and full asset compilation verified; visual acceptance pending. Backup backups/reconcile_header_stats_20261121.

- 2026-11-21: UAT duplicate transaction header suppressed through view modifier (base currency desk); all three metric fills removed, preserving semantic number colors. Native view validated and assets compiled.

- 2026-11-21: UAT reconcile pane top padding aligned at 14px; status anchored left with direction/details at right; mode tabs now rounded Discuss-like active pill with subtle tint/border/shadow instead of underline. Assets compiled; visual acceptance pending.

- 2026-11-21: UAT metadata now Bank · date · live status (text color only). Fees/advanced adjacent to matching modes, active pill synchronized with native details toggle; selecting another mode closes advanced. Top filter labels removed while preserving aria-labels; controls fully rounded. JS syntax/XML and bundle compile passed; visual acceptance pending. Backup backups/reconcile_tabs_filters_20261121.

- 2026-11-21: UAT filter toolbar now includes Incoming/PHP context; Details and Date Filters use accessible ellipsis controls (distinct titles/aria-labels), date options anchored popover. Search uses filled brand button; candidate count text removed. Workspace tab/label capitalization normalized; native advanced tabs relabeled. Preserves context access when filters hidden (balanced/reconciled). XML/native view and assets compile passed; visual acceptance pending. Backup backups/reconcile_toolbar_20261121.

- 2026-11-21: UAT Fees / Advanced set to explicit 15px; Incoming/PHP + details overflow moved to right end of matching tabs. Reconciled-only fallback context preserved. XML/assets compile passed.

- 2026-11-21: UAT Fees tab explicit rounded border/hover/active styles now override legacy advanced-link rules; keyboard focus retained. CSS bundle compiled.

- 2026-11-21: UAT matching tabs unified: inactive/hover border transparent, active border plus 0 2px 5px rgba(0,0,0,.12) shadow on all three tabs. CSS compiled; no behavior changes.

- 2026-11-21: UAT reconciliation titles 22px (bank selector heading, transaction titles left/right), 30px line height and aligned header top. Selector widened to clamp(400px,29vw,480px), 360px tablet and full width mobile; left descriptions max two lines. CSS compiled; visual acceptance pending. Backup backups/reconcile_title22_20261121.scss.

- 2026-11-21: User adjusted reconciliation heading/left transaction title sizing from 22px to 18px; pane widths preserved. CSS compiled.

- 2026-11-21: UAT header alignment fixes accumulated ancestor padding: embedded form/view/content ancestors reset, sm-rec-main owns single 14px top/16px horizontal inset matching bank filter header. Heading line heights aligned. CSS compiled; visual acceptance pending. Backup backups/reconcile_parent_padding_20261121.scss.

- 2026-11-21: UAT left balance 22px with leading currency symbol (presentation only, currency metadata unchanged); bank/date/status/search controls fully rounded, primary active deep green, neutral inactive/hover. Left/right transaction names explicitly 18px. Non-pilot native balance presentation retained. JS/XML/assets validated. Backup backups/reconcile_left_polish_20261121.

- 2026-11-21: UAT reconciliation aligned transaction start via measured candidate boundary and 76px rows; icon status with tooltips, 16px transaction names and 18px status-colored amounts. View/JS/assets validated; visual acceptance pending. Backup backups/reconcile_four_regions_20261121.

- 2026-11-21: UAT left filter controls unified to 38px/14px pills. Candidate selection edits allocation in place; selection review moved to footer popover to avoid pushing results and left list. Preview overlays content; exact-match shortcut moved to footer. XML/full assets compile passed; visual acceptance pending. Backup backups/reconcile_stable_selection_20261121.

- 2026-11-21: UAT reconciliation status tabs anchored at bottom of left filter header, aligned to right candidate table header. Unified with right mode tabs: transparent inactive, pale-green bordered/shadowed active, 15px. CSS compiled; visual acceptance pending. Backup backups/reconcile_status_header_20261121.scss.

- 2026-11-21: UAT removed ranking disclaimer line; left status tabs text-only active color, no fill/border/shadow. Account/date labels visually hidden with aria labels preserved; control/search rows measured against right modes/filter toolbar; mobile uses normal flow. JS syntax/full assets compiled; visual acceptance pending. Backup backups/reconcile_filter_alignment_20261121.

- 2026-11-21: UAT left toolbar overflow fixed: absolute control/search rows use auto width between 16px insets; grid children/input shrink correctly and date text ellipsizes. Full assets compiled; visual acceptance pending. Backup backups/reconcile_filter_overflow_20261121.scss.

- 2026-11-21: UAT reconciliation single-line 48px transaction/candidate rows, left names truncate with key date/amount retained; partner/date right kept inline and match reasons moved to title tooltip/details. Both status icons hidden; bank/current statement balance caption added below left heading. JS/full assets compiled; visual acceptance pending. Backup backups/reconcile_single_line_20261121.

- 2026-11-21: Reconcile shell sidebar styling no longer depends on selected pilot form; stable preselection fallback and explicit empty/loading states. Fixed legacy display:contents on left amount that placed money in implicit grid row; 48px bounded single-line cards. Legacy aggregate headings suppressed alongside custom bank header. Full asset compile passed; bank-switch visual regression acceptance pending. Backup backups/reconcile_lifecycle_20261121.

- 2026-11-21: Bank action switching uses native View Transition snapshot/crossfade (140–180ms), keeping old visual until replacement action render completes. Unsupported browsers get short opacity entrance; reduced-motion respected. Native bank action/context and guards retained. JS/full bundle compile passed; live browser transition acceptance pending. This smooths action replacement; does not yet replace full action reload with in-place data loading. Backup backups/reconcile_bank_transition_20261121.

- 2026-11-21: Removed View Transition wrapping asynchronous bank action after user reported DOM update TimeoutError. Bank switch awaits native action normally; optional 140ms opacity animation starts only after completion, reduced-motion honored. No transition promises/deadlines remain in switch path. JS syntax/assets compile passed; live bank switching acceptance pending.

- 2026-11-21: UAT candidate rows enter with subtle 7px upward stagger (210ms, capped delay126ms) on newly selected bank transaction only; metrics fade180ms. No animation on checkbox/allocation edits, no DOM update transition/await, reduced-motion honored and animations cancelled on unmount. Ranking/accounting unchanged. JS/assets compile passed; visual acceptance pending. Backup backups/reconcile_row_motion_20261121.js.

- 2026-11-21: User requested more visible candidate motion: duration440ms, travel14px, stagger38ms capped228ms; metrics320ms. Full assets compiled; visual acceptance pending.

- 2026-11-21: Replaced stagger entrance with actual FLIP candidate rank movement: cached stable row keys/relative positions across transaction form remounts within same bank/mode/currency, existing candidates slide520ms from old rank to new. Unchanged/new rows do not fake movement. Reduced-motion/unmount cleanup preserved. JS/XML/assets compiled; live visual acceptance pending. Backup backups/reconcile_sort_motion_20261121.

- 2026-11-21: BPI spreadsheet missing currency traced to missing journal context in generic import. Added explicit Bank Journal selector; selected authorized bank journal context passed to existing parsers, spreadsheet import without journal gives actionable error. No guessed PHP default or currency mismatch bypass. UAT module upgraded; rollback tests passed for BPI currency parsing and no-journal rejection, no transactions imported. Actual user BPI file not yet retested.

- 2026-11-21: Fixed second-stage native journal matching to honor explicit wizard Bank Journal too (parser context alone was not retained). Full single-statement creation with missing account number verified in rollback against selected BPI; wrong currency still rejected, no test records retained. UAT restarted.

- 2026-11-21: UAT completed reconciliation now has dedicated read-only summary: status badge/Next, bank/date/direction/currency, three metrics, compact saved allocation cards, transaction-only completion note and expandable audit/native accounting details. Pending matching layout unchanged. XML/full assets compile passed; visual acceptance pending. Backup backups/reconciled_summary_20261121.

- 2026-11-21: Completed reconciliation density pass: enforced18/16/14px type hierarchy/weights, compact metrics cluster and allocation rows, content-driven embedded workspace height so native Accounting Details follows audit rather than viewport bottom. Pending layout unchanged. Full assets compiled; visual acceptance pending. Backup backups/reconciled_density_20261121.scss.

- 2026-11-21: Completed reconciliation reuses exact pending header/metrics; Reconciled metadata uses existing Icons8 approval PNG without badge fill. Next uses compact brand button below header; allocation count plain text, completion note uses approval icon. XML/assets compiled; visual acceptance pending. Backup backups/reconciled_header_unified_20261121.

- 2026-11-21: Shared pending/completed reconciliation header metric values increased to22px/30px line height; labels unchanged. CSS compiled.

- 2026-11-21: UAT advanced disclosure simplified to Accounting Workspace pill/icon, accounting data directly visible inside without nested triangle; notebook peer pills and Other Actions rounded trigger. Native behavior preserved. View and CSS validated; visual acceptance pending. Backup backups/reconcile_menu_cleanup_20261121.xml.

- 2026-11-21: Partial saved allocation review moved from pre-filter block into footer Allocated count/amount popover; completed allocation summary retained. Header metric renamed Allocated Total; remaining amount displayed explicitly in guidance; Source Balance label clarified with tooltip. Native remove/confirm logic unchanged. XML/assets compiled; visual acceptance pending. Backup backups/reconcile_partial_compact_20261121.

- 2026-11-21: Allocated popover trigger gets shadow/chevron and open indicator. Remaining bank amount explicit red18px; header difference red until balanced. Accounting details toggle now scrolls expanded section to viewport start after layout, from either Fees tab or native summary, with focus/reduced-motion handling and RAF cleanup. JS/XML/assets compiled; visual acceptance pending. Backup backups/reconcile_controls_ux_20261121.

- 2026-11-21: Allocation overlays now anchored to full footer with8px safe insets and auto width, replacing trigger-relative760px panels that could clip at pane edges. Internal padding16px; saved columns constrained. CSS compiled; visual acceptance pending.

- 2026-11-21: Allocation overlay divider clearance increased to16px horizontal/12px vertical; footer controls inset8px so pill shadow stays clear of pane edge. CSS compiled; visual acceptance pending.

- 2026-11-21: Fixed Allocated × FK failure after HO collection reset: reversed collection moves retain original entries/bank links plus audit snapshot while obsolete allocation pointer is released before deletion. Active/unreversed HO moves still block. Existing affected UAT allocation removal tested in rollback; journal states/amounts/line IDs/bank links preserved, no user allocations actually removed. UAT restarted. Backup backups/allocation_remove_ho_history_20261121.py.

- 2026-11-21: Partial Allocation sidebar filter added, exclusive with other status choices. Currency-aware predicate for persisted source/native allocations between zero and bank total; reconciled excluded. Odoo19 OrderedSet boolean search normalization supported. Search/inverse tests and asset compilation passed; current UAT has no partial matches. Nonstored search evaluates accessible unreconciled rows; future large-volume optimization may be needed. Visual acceptance pending.

- 2026-11-21: Sidebar labels shortened All/Pending/Partial/Reconciled with equal-width slots/tooltips; selected bank row16px rounded with8px inset. Saved-ready workspace now content-height with compact Allocation Complete summary and nearby footer rather than blank flexible area. XML/assets compiled; visual acceptance pending. Backup backups/reconcile_ready_spacing_20261121.

- 2026-11-21: UAT Accounting Workspace single16px horizontal inset; removed nested notebook/tab/x2many/list padding, toolbar flush with table and consistent10–12px cell insets/8px vertical padding. CSS compiled; visual acceptance pending. Backup backups/accounting_workspace_insets_20261121.scss.

- 2026-11-21: Accounting Details compact14px table/12px secondary; action buttons standardized36px with reset visually distinguished. Internal Transfers/Bank Fees templates moved into Apply Template above details; dedicated Odoo19 badge widget awaits record onchange, then info notice + scroll/highlight updated table. No posting triggered; native accounting onchange retained. UAT view and JS/assets validated; live template selection acceptance pending. Backup backups/accounting_templates_20261121.xml.

- 2026-11-21: Removed rejected Apply Template section in UAT. Accounting table restored16px body/14px secondary. Manual Adjustment gets explicit Add Adjustment selecting native suspense reference through record onchange; existing non-liquidity rows get Edit buttons invoking native selection/navigation. No posting or liquidity autoedit. Native view/JS/assets validated; browser interaction acceptance pending. Backup backups/manual_adjustment_explicit_20261121.xml.

- 2026-11-21: Reconciliation information tables standardized Nunito16px: headings700, content500 including secondary cell text and saved allocation rows. Header metrics unaffected. CSS compiled; visual acceptance pending.

- 2026-11-21: Header secondary caption, bank/date/status and metric labels unified Nunito50014px/20px single-line; title/value tracks30px plus5px gap to align secondary baseline. CSS compiled; visual acceptance pending.

- 2026-11-21: Header metadata alignment fixed via explicit30px/20px grid tracks and5px gap for identity and metrics, resetting native h3 margins/padding and metadata baseline. CSS compiled; visual acceptance pending.

- 2026-11-21: Date moved to first column of both reconciliation lists, same short month/day format (full date tooltip on candidates). Left list content standardized Nunito50016px including amounts; selected row inset compensated for text alignment. Candidate column widths updated for new date column. Assets compiled; visual acceptance pending. Backup backups/reconcile_date_first_20261121.

- 2026-11-21: Restored Internal Transfers/Bank Fees under Quick Actions above Accounting Details after rejected Apply Template removal inadvertently removed them. Fixed inherited display:none on moved secondary-action container (cause of prior invisible choices). Dedicated native onchange/feedback widget retained. View/assets validated; live interaction acceptance pending.

- 2026-11-21: UAT manual editing now opens shared modal from pencil Edit or Add Adjustment, with Quick Actions plus native account/partner/name/amount fields bound to same form record. Done saves draft and refreshes workspace via bus; no reconcile/post call. Native readonly protections maintained. Inline manual fields and Quick Actions hidden to avoid duplication. View/JS/assets validated; live modal interaction acceptance pending. Backup backups/adjustment_modal_20261121.xml.

- 2026-11-21: Adjustment modal dropdowns unclipped with visible dialog overflow, scrollable230px menus using modal80% neutral/20px blur/radius16/shadow; autocomplete arrow centered, inputs42px. Monetary ghost layer stripped of duplicate border/padding; single rounded monetary wrapper. CSS compiled; visual acceptance pending. Backup backups/adjustment_modal_fields_20261121.scss.

- 2026-11-21: Relational/list selection dialogs remove opaque control panel/list/content backgrounds; glass modal surface visible throughout, subtle translucent zebra/hover and search surface. Scoped to dialog lists; main-page tables unchanged. CSS compiled; visual acceptance pending.

- 2026-11-21: Adjustment modal replaces fragile decorative dropdown triangle with explicit circular chevron button opening native Search More; scoped via sub-env to adjustment modal, typing autocomplete retained. Assets compiled; visual acceptance pending. Reviewed configured HO quick models: Internal Transfers100% to100201 Liquidity Transfer; Bank Fees100% to634001 Bank Fees.

- 2026-11-21: Manual Adjustment tab hidden; Add Adjustment retained above accounting table. Accounting rows44px nowrap/ellipsis with account/partner/label tooltips; secondary move reference retained in tooltip. Delete/edit icons28px inline in88px action column. View/assets validated; visual acceptance pending.

- 2026-11-21: Bank/date selectors36px height with24px circular chevrons; native select remains accessible/clickable and calendar button behavior unchanged. Assets compiled; visual acceptance pending.

- 2026-11-21: Date chevron fixed24x24 circle, overriding inherited range span flex growth; left search36px height. CSS compiled.

- 2026-11-21: Selected reconciliation bank row uses brand#00543c rounded16px with white date/name/amount overriding status colors only while selected. CSS compiled.

- 2026-11-21: Selected bank row radius changed16px to999px for full pill ends. CSS compiled.

- 2026-11-21: Selected bank row returned to square corners at user request; brand background/white text retained. CSS compiled.

- 2026-11-21: Bank transaction list/selected background now edge-to-edge, removed outer horizontal padding and selected8px margins. Text inset16px consistent between selected/unselected. CSS compiled.

- 2026-11-21: Sidebar status tabs Nunito70016px; candidate selects use24px circular chevrons and36px control height. Candidate search now integrated magnifier/arrow submit matching sidebar instead of external Search button; form keyboard submission retained. XML/assets compiled; visual acceptance pending.

- 2026-11-21: Sidebar All tab48px with remaining status tracks redistributed; modes/filter gaps compacted. Workspace local date/context/selection/preview/dropdown surfaces unified80% neutral/blur20/radius16–21/shadow0 2px5px19%. Native select option menus remain browser-rendered. CSS compiled; visual acceptance pending.

- 2026-11-21: Replaced native Bank/All Units/All Revenue (and document-kind) select menus with Odoo Dropdown/DropdownItem portal components. Shared glass menu80%/blur20/radius16, selected/hover states, keyboard native component support;36px round-chevron triggers. Existing bank action/filter handlers preserved. JS/XML/assets validated; live interaction acceptance pending.

- 2026-11-21: Fixed custom picker OWL ctx.String error by replacing unsupported template-global String calls with primitive concatenation; all matching picker templates checked for remaining calls. Assets compiled; live dropdown acceptance pending.

- 2026-11-21: UAT Reconcile menu now dedicated bank-statement entry with bank-only domain and explicit select-bank empty state (no auto-selection before journal chosen). Original AML reconciliation action preserved in Account & Petty Cash Reconciliation sibling menu. Main DB menu unchanged. Assets compiled; live menu acceptance pending. Backup backups/bank_entry_menu_20261121.json.

- 2026-11-21: Completed header metadata uses centered20px spans and18px verification image, overriding baseline alignment that shifted bank/date label below metric labels. CSS compiled; visual acceptance pending.

- 2026-11-21: Header status moved before bank/date with spaced separator, uniform18px Icons8 Skeuomorphism assets: pending hourglass C4zqmxCbchPV, partial doughnut YrXteMTouC1d, existing approval for balanced/completed and error for exceptions. Assets compiled; visual acceptance pending.

- 2026-11-21: Replaced fragile absolute/measured sidebar toolbar positions with stable normal flex/grid flow, fixed36px controls and42px status row. Removed right-table ResizeObserver/patch alignment dependency so loading/ready/reconciled transitions cannot collapse or reposition left controls. CSS/JS/assets compiled; visual acceptance pending. Backup backups/reconcile_sidebar_stable_20261121.

- 2026-11-21: Matched first-row boundary via sidebar overall height only (220–420px guarded), keeping all controls in normal flow; no absolute positions restored. Retains boundary during no-table/ready states; mobile autoheight. JS/assets compiled; visual acceptance pending.

- 2026-11-21: At user request reverted stable-sidebar-flow and subsequent list-boundary changes by restoring reconcile_sidebar_stable_20261121 JS/SCSS backup (state before dồn-nút fix). Previous individually aligned elements restored; known occasional sidebar positioning issue remains pending a scope-preserving fix. Assets compiled.

- 2026-11-21: Left reconciliation list uses mandatory row scroll snap with stop-always and scroll-padding measured from sticky header (ResizeObserver only updates snap offset, no layout positioning). JS/assets compiled; wheel/touch acceptance pending.

- 2026-11-21: Workspace view-only selection/read-only dialogs dismiss on outside click using native dismiss callback; editable/confirmation dialogs untouched. Local allocation/date/context/preview overlays close outside/Escape, calendar included. Portal menus/active child modal clicks excluded. JS/assets compiled; live dismissal acceptance pending.

- 2026-11-21: Hidden UAT Account & Petty Cash Reconciliation menu522 at user request. Reviewed cash-retention replenishment: approved/retained amounts reduce expectation.bank_deposit_expected; transfer_date must equal selected cash-sales date, physical retention is separate confirmation. Legacy workbench uses net expectation; new reconcile_desk candidate available/outstanding still uses gross final_amount and needs net-retention integration before claiming full cash-retention UX support. No business transactions changed.

- 2026-11-21: New reconciliation desk now uses cash bank_deposit_expected (after petty reserved/retained) for candidate available/ranking, allocation guard and saved source outstanding. UI row marker/preview explains cash gross/retained/reserved/net. Created UAT-PETTY-NET-20261121 Pioneer/BPI scenario:10,000 cash,2,000 approved expense+confirmed cash retention,8,000 bank line168 left unmatched. 9,000 over-allocation rejection and full8,000 finalize/source zero remainder verified in rollback; no bank allocation retained. Manifest backups/petty_net_match_20261121/scenario.json. Assets compiled.

- 2026-11-21: Added automatic read-only Cash Settlement Breakdown on revenue source/day/hub and bank workspace linked cash sources. Shows cash sales, confirmed retained, approved reserved (separate), expected deposit, accounting-reconciled receipts and difference; links revenue day/petty batches/retention-reversal/bank entries. Source/day computed dependencies follow approval/retention/reversal/matching; no auto-posting added. Native workflow reversal->new reservation->retention tested in rollback with existing10k/2k/8k scenario; source/day/bank link totals passed, original scenario restored. Revenue ledger-posted status explicit. Petty module UAT upgrade, views/assets validated; live visual acceptance pending.

- 2026-11-21: Candidate petty-retention footnote replaced with inline rounded14px actionable chip beside source name, subtle green fill and chevron; opens existing cash breakdown preview, keeps one-line row. Assets compiled; visual acceptance pending.

- 2026-11-21: Hidden UAT Revenue Matching Workbench menu at user request; underlying actions/models/links retained. Reconcile is primary user workflow; no business records changed.

- 2026-11-22: User reported Workbench still visible; confirmed UAT menus393/394 inactive but main DB menus active. Disabled both explicit menu IDs in main and UAT, persisted activeFalse in workbench.xml to survive module updates, restarted services to clear runtime menu cache. Actions/models/business data retained. Backup backups/hide_workbench_menus_20261122.xml.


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


### 2026-11-22 — Compact bank reference placement
Removed the extra Bank Ref header row and Proof Ref candidate column/width overrides. Reference now appears only when available inline with existing status/bank/date metadata (ellipsis and full tooltip), with full value in Transaction Details. Reads imported move.ref first and explicit TPBank narration metadata next; saved-proof matching remains fallback. Confirmed three existing GCash imports already retain move.ref; sheet mappings cover BPI/BDO/PNB/GCash reference columns. No statement or accounting data rewritten. UAT asset compilation and rollback-only verify_step4 passed (priority beyond205rows, ambiguity, filters, amount/currency/boundaries, no financial writes). UAT services restarted only; browser visual verification pending.

### 2026-11-23 — Peso amount parser correction
RapidOCR recognized P1,309.72 and outgoing – P613.00, but strict amount parser rejected plain P and signed display amounts. Accept explicit P currency and signed outgoing display (positive proof magnitude); retain fee exclusion, bare-number rejection and conflicting amount guards. 25 reader tests passed. Corrected only missing amount/amount OCR metadata on unlinked review proofs57 and59 from preserved raw text and updated existing bot cards; references/states untouched. Proof58 has skewed row grouping and remains unresolved, not guessed. Restarted UAT OCR and Odoo services.

### 2026-11-23 — Tilted payment proof row grouping
Estimate median text-edge angle and group projected centers using actual edge height rather than inflated axis-aligned bounding boxes. Original boxes retained.25 parser tests plus2 geometry regressions passed, covering flat and both tilt directions up to22degrees. Original proof58 image rerun through persistent RapidOCR returned amount1804.00 and ref4047564704175; updated only previously unread unlinked review record and existing bot card, retaining previous raw OCR in metadata. Standard duplicate/auto-save guards applied; no accounting writes. UAT OCR services restarted only.

### 2026-11-23 — Maya InstaPay / GoTyme Trace references
Recognize Trace ID/Number/No labels, plus OCR Trace in variant only with explicit GoTyme mention. Maya prioritizes explicitly labelled InstaPay reference over its internal Reference ID, retaining all original reference candidates in OCR metadata and rejecting conflicting InstaPay candidates.29 parser and2 geometry tests passed. Updated unread unlinked review proofs57/59 refs417239/725012 through standard duplicate/auto-save guards and refreshed existing cards. UAT services restarted only; no journal/allocation writes.

### 2026-11-23 — Weekly reconciled proof image retention
User authorized7day retention once bank verified. Implemented weekly cron plus isolated UAT Sunday03:00Asia/Manila timer because UAT global cron remains disabled. Old>7day upload, Saved proof, exact unique reference+amount/currency/date/company route match to one reconciled bank required. Shared attachments retained. Detaches source/chatter images and unlinks file attachment only, keeps hash/reference/amount/message/audit and bank-line link/purge timestamp. Native filestore garbage collection handles physical deletion, backups retain copies per backup policy. UAT module upgraded after DB backup. Rollback tests passed for pending bank, amount mismatch, fresh image, shared image, successful purge and idempotence. No real images manually purged; production unchanged.

### 2026-11-23 — OCR transaction clock and POS tie-breaker
Added explicit receipt transaction_date and transaction_time (24h HH:MM[:SS]) to proof list/form/quick edit; retained upload payment_date separately. Parser reads date/time-labelled or valid calendar-date rows only, converts AM/PM including12AM/PM, rejects invalid/conflicting times and phone status-bar clock. Quick edits validate24h syntax. Evidence panel shows time inline, no candidate columns/header height added. After exact ref+branch+amount, receipt.created UTC is converted toAsia/Manila; explicit receipt date/time produces bounded0..100 score bonus only within15minutes. Delta is shown in proof badge; multiple candidates still require manual selection and no probability claims.33 parser tests +2 tilt regressions passed; rollback step4 verified2minute candidate above60minute candidate withoutauto-selection, route/filter/amount/currency/no-financial-write checks and retention regression passed. Assets compiled. Existing retained raw OCR backfilled1proof(time19:26:58,receipt date22Nov); no changes to ref/amount/uploaddate/accounting. UAT module upgraded after DB backup; UAT services restarted only. Visual acceptance pending.

### 2026-11-23 — User-requested681proof bank test
Created idempotent UAT-only BDO bank statement line187 for proof63: reference124715,681PHP,22Nov2026,receipt time19:26:58Manila in narration, explicitly labelled UAT TEST. Native proof lookup and workspace evidence exact ref+amount passed. Not reconciled; no source allocation or proof.receipt_id link. Current POS681 record1475/HD205597 is PioneerCenter19Nov19:27, whereas proof isCatholicTrade22Nov; correctly receives no proof-branch boost. Awaiting user choice of creating aligned POS test versus correcting source/proof data; no existing data relabelled.

User selected creating aligned POS test. Created UAT receipt1476/UAT-PROOF63-681-20261122 CatholicTrade681PHP22Nov19:27Manila, matching proof63 at19:26:58. Bank187 workspace returns1476first, exactproofref+branch+amount, unique suggestion and2secondclockdelta. Label displays seconds below1minute instead of misleading0.0min. No proofsource link, allocation or reconcile committed; ready for user to test Confirm&Next. Existing Pioneer POS untouched.

### 2026-11-23 — Match confidence column
User requested source Match column instead of displaced evidence panel and wrapped source badge. Removed main proof evidence/hint block and source-name badge, retained full proof links/context in existing Transaction Details popover. Added fixed88pxMatch column in sources mode only with green signal-bars High badge for single besteligible proofref/branch/amountcandidate; optional clock breaks multiple-candidate ties within15min, exactties/multipleproofs/limitedscans show noHigh. Other rows blank; no percentages. Tooltip explainsref/branch/amount/time; clickopensproof. UAT681only1476showsHigh. Regression tests verifieduniquehighest and tiedclock suppression plus existing guards; XML targets/assets checked; UATservices restarted. Browser visual acceptance pending.

### 2026-11-23 — High indicator in All Revenue
Separated receipt_search_limited (bounded201POS search) from generic limited (>20displayed results/summary scan). High candidate indicator no longer disappears due to unrelated summaries in AllRevenue; still suppressed if POS search incomplete. Exact_keys auto-suggestion broad-limit guard unchanged. UAT681 verifiedoneHigh1476 in bothall andtransfer whileall retains20row paginationnotice.205receipt scan/tiedtimes/filter/currency/no-financial-write rollback regressions passed. UATservices restarted; no UI structure changes.

### 2026-11-23 — High match row typography
High candidate row date/source/branch/amount andbadge now Nunito70016pxgreen#00875a, class preserves is-picked state. No rowheight/padding changes. XML/assets compiled; UATweb restarted only.

### 2026-11-23 — Receiving bank master details
Configured6userprovidedUATdestinations, includingcorrected11digitThiHoaGCashnumber. Addedaccountnumber/holderconfigurationfields;3GCashwalletsremainseparatewithsameexistingjournal. Set4existingjournalprimaryaccountswithoutledgerchanges. OCR/QuickEditassignsdestinationonlybyexactrecipientaccountoruniquemasked>=4digitsplusbankmention; sendermention/shortsuffix/wrongaccount/ambiguityrejected. Existingchoicespreserved. Namesretainedassupplied. DBbackup,UATmoduleupgrade,receivingguardsandstep4rollbackregressionspassed. UATservicesrestartedonly;productionmasterdatarequiresseparatemigration.


### 2026-11-23 — Six receiving journals end-to-end (UAT)
User approved six independent receiving journals/liquidity accounts. Existing BPI13/BDO15/PNB16/GCash17 retained, renamed with owner and masked identity; GCash destination11 nowjournal62/G4868 anddestination12 nowjournal63/G6868. Existing four journal balances/statement-line assignments preserved; two new liquidity accounts created with no openings, no moves/statements created. Primary GCash17 historical wallet-review flag set; old ambiguous transactions never relocated. Existing TPBankVND remains separately unchanged.

Generic idempotent UAT-only setup script uses configured receiving-account master data (no account numbers embedded in source). ReceivingOCR exact/masked matching now recognizes bank token after owner-based journal rename. Six destinations each have distinct journal/defaultaccount. Proof matching already restricts assigned receivingjournal; tests prove same reference cannot identify proof under another GCash wallet. All six journals share appropriate existing bank-specific sheet mappings. Import wizard exposes selected full account andholder plus accountless-file notice; native journal/account validation retained.

Dashboard preserves owner-based journal identity instead of collapsingallGCashlabels. Shows full account in authorizedbankrow, currentrecordedStatementBalance/currentpostedLedgerBalance/statement-minus-ledgerDifference. LedgerqueriesuseexistingORMACL/company/currencyrules; no crosscurrencyaddition. Unknownstatementsremainblank; notinventedzero. Comparisoniscurrentbalance, periodfiltersstillapplymovementcolumns. Dedicatedliquidityledgerbalancesdo not createcost/revenue. Addedreadabletablewidths,horizontalscrollandNunito16typography.

Backup DB plus filestore beforemoduleupgrade; upgraded somot_cash_dashboard,somot_bank_import onUATonly. Rollback regressionspassed:6distinctjournals/ledgers,fullandmaskedOCR,explicitimportaccountidentity/nativejournalmatching,wrongwalletproofexclusion,6dashboardidentities/unknownopeningflags,sharedattachmentretention,step4ranking/ambiguity/filters/boundaries/noaccountingwrites. Assetcompilepassed;UATweb/OCRworkeractive. Visualacceptancepending. ProductionDBnotupdated; productionmigration/openingbalancesremainrolloutgates.

### 2026-11-23 — Bank account identity tooltip
Removed full account number from dashboard bank-row subtitle; retained shortened identity/holder andcurrency. Fullnumber appears in bank-name title onhover. XML/assetsvalidated,UATwebrestarted; no masterdata/accountingchange.


### 2026-11-23 — Authorized main synchronization, no UAT business data
User clarified upgrade modules/changes on main without test data. Stopped main service; backed up somot_erp SQL plus filestore atbackups/main_sync_20261123 beforeupgrade. Upgraded13installedSO-MOTaddons andinstalledsomot_payment_proof onmain. Fixedfreshinstall legacyproof_menu partialXMLrecord requiring nonexistentmenu:name byremovingobsoleteinactive-menuupdate. Secondinstallationpassed.

Copiedonlyapprovedsixbankconfiguration(account/holder/name/journal), neverUATrecords. Existingfourbankjournals retained; twoGCash journals/newliquidityaccountscreatedusingnativeORMwithnoopenings. FiveprivatebranchProofschannelsconfigured; mainAdministratoradded, staffinvitationremainadministrativeaccesssetup. RapidOCRengine selected; dedicatedmain2secondqueueworker installedandactive, mainOCRir.cron disabledtoavoiddoublepolling. NativeweeklyretentionactiveSunday03:00Manila. ExistingUATworker/databaseseparate.

ReconcileformerlyUAT-onlyguardnowacceptsexplicit somot.reconcile_workspace_enabled=True featureflag;mainenabledwithoutsettingUATenvironment. Existingcompany/accountingACLs,currencyandworkflowguardsunchanged. Dashboard/ProofInbox/forms/assetscompiled. MainworkspaceAPItestedwithone1PHPbanklineinsidefullyrollbacksavepoint;no testdata persisted. Maincountsunchanged: account.move1,move.line2,bank.statement.line0,revenue.receipt0,payment.proof0. Sixwalletjournalsanddistinctliquidityaccounts verified;unknownopeningbalancesremainunknown. HTTPlogin8069and8070return200;mainweb/queue/Rapidservicesactive. UATstep4route/ranking/ambiguity/no-financial-write regressionsand33parser+2geometrytestspassed.

ERPsourceisasharednon-GitWSLdirectory;WindowsdashboardGitprojectisadifferentrepositoryandwasnotmodified. Sourcearchive/checksummanifestretained; noGitpushclaimed. Rolloutgates/approvedopeningbalances/restorationdrill/businessacceptancearestillrequired. No UATbill/POS/proof/statement/GLcopied. Visualbrowseracceptancepending.

### 2026-11-23 — Image-only proof preview
HighbadgeorHighrowbodyclickopensfixedrightimage-onlydrawerwithouttablelayoutshiftorproofform. Checkbox/otherbuttonskeepactions. CloseX/Escape/outsideclick;bankchange/unmount/requestguardsrejectstaleimages. NativeprotectedproofimageURL,serverproofACL/legalroutecheck;purgedimagegracefulmessage. Existingdetailprooflinkretainsform. Endpointrollbacktestvalid/missing/unrelatedcompanydenialpassed;JS/XML/assetsvalidatedmainandUAT;web/queueworkersrestarted.Visualacceptancepending.

### 2026-11-23 — Compact opaque form headers
SharednativeStatusBarButtons template nowshowsmax2directdesktop/1mobileactions,remainingexistingvisible/authorizedslotsinnativeDropdown. Opaque#f9f9facommandandprogresssurfaces,fullwidthseparateprogressrow,nobuttonwrapping,36pxcommands. DailyRevenuebuttonpriorityReview+P&Lwhenunreviewed/partial;Confirm+P&Lwhenapprovedandpending;Reset/Sync/Matchingoverflowmenu. No backendmethodchanges. Inheritedview6actions/statusbarpreserved;draft/partial/approvedvisibility/orderchecksandassetscompilepassed. UATassetconcurrencyretryperformedwithwebpaused. BackedupmainDBbeforetheme/revenueupgrade;mainandUATupgraded/restarted. Browservisualacceptancepending.

### 2026-11-23 — Header responsive/contrast correction
User screenshots showedprogressfar-rightandnativeoverflowmenuscroll. Replacedancestor-dependentflexwithdirectstatusbar:has(compactcommands)grid:commandsrow1,statuswidgetrow2,reservedfullwidth/nomarginauto/float. Buttons can shrinkwithellipsiswithoutwrapping;36pxdarkemeraldMorebutton,contrastingsecondarysurfaces. NativeDropdownexplicitmenuClassallowsportalledsystemsurface260px/viewportclamp/rounded14/shadow,itemsminwidth0andwrappedlabels;removes210pxitemoverflowinside208pxdefaultmenu. MainandUATXML/assetscompiledandwebservicesrestarted. Noaction/permission/businessdatachanges;visualwidthacceptancepending.

### 2026-11-23 — Popup typography reference
FormMoremenualignedtouserreference:Nunito50016px,plainleftalignedrows,transparentinnerbuttons,18pxroundedsoftpopup,mutedicons. Directsecondaryheaderbuttonsnowdarkemerald/white,hoveremerald. Main/UATassetscompilepassed;webservicesrefreshed.

### 2026-11-23 — Commands beside New
FormWorkspace controlpanelcreate slot nowhostsuniqueper-controlleractiontarget. FormCompilerpatchportalsnativeStatusBarButtonsintothistargetwhilepreservingrendererrecord/actioncallbacks/slotsandpermissions. Ineligibleforms/dialogsretainlocalcommands;subenvresetpreventsparenttargetreuse. Progressremainsinitsownopaqueformrow;emptycommand-onlyoldheaderhidden. CommandfontNunito50016/darkgreenwhitepreserved. JSsyntax/XMLinheritancetargets/assetsverifiedmainandUAT;webservicesrestarted. Visualbrowseracceptancepending; no businessdatachanges.

### 2026-11-23 — Progress inside sheet / More button geometry
FormCompiler moves native compiled statusbarFields into conditional top-rightsheetcontainer forworkspaceeligibleforms;dialog/nonworkspacekeepsoriginalheaderfield. Commandsremaincontrolpanelportal;emptyoldheaderhidden. Floatlayoutreservesflowspace,smallviewportprogressfullwidthinsidesheet. Moreiconnowexplicit3circleSVG,36pxfixedrounddarkgreen/whitetextacrosshover/focus/active,disablednativeDropdownCSSclassespreventcaretartifacts;nativeDropdownbehaviorretained. JSsyntax/XML/assetchecks main/UATpassed;webservicesrefreshed. Visualbrowseracceptancepending.

### 2026-11-23 — Invalid portal target fix
Portalno longerinitializesfrompredictedselector. Controllerprovidesreactivemounted-targetstateinitializednull,onMounted/onPatchedchecksactualhostDOM;compilerportalsonlywhenreadyandkeepsnativeheaderfallbackotherwise. Headerportalledclassalsoreadsreadystate. Regressionexecutesactualcontrollerpatchwithmockhooks/DOM:missinginitialtarget,mountedwithouttarget,hostarrivalandhostremovalallpassed. Assetsrebuiltmain/UATandwebservicesrestarted. Browsermountacceptancepending.

### 2026-11-23 — Command/company typography
Topformcommands/New/companyswitcherlabelupdatedtoNunito80016pxperscreenshots. PopupmenutextremainsNunito50016. Main/UATassetcompilepassedandwebservicesrefreshed;no datachanges.

### 2026-11-23 — Sheet top spacing
Added16px top padding to full-page workspace sheet background to separate document surface from topcommands. Innerdocumentspacing/dialogsunaffected. Main/UATassetsvalidatedandwebservicesrefreshed.

### 2026-11-23 — Inline list document quick view
Top-levelread-onlysale/purchase/invoice/bankstatementlistsnowexpandonechildrowinplace;no repeateddocumentheader. Read-onlydetailtable/total,ViewDetailsopensnativefullform,close/togglecollapse. ORMreadsapplynativeACL/context,nosudo/newbackendendpoint. Up to50detailrows;showfullformforrest. X2many/dialog/editablelists,selection,input/button/link/middle/modifierclickandjournalentrieskeepnativeworkflow. Requestgeneration/unmountguardrejectstaleasyncresponses. Bankledgerdebitcreditusecompanycurrency. Actualpatchmockregressionpassedoneopen/toggle/staleresponse/input/selection;JSsyntax,viewinheritancetargets,fieldmetadata,assetsmain/UATvalidated;webservicesrefreshed.Visualacceptancepending.

### 2026-11-23 — White quickview table structure
Removedgreeninset/tintedbackground;whiteexpandedsurface. Explicit4columncolgroup55/10/17.5/17.5overridesparentlistnth-childwidthrules. Numericnowrap/noellipsis,descriptionellipsis,620pxminimumwithlocalscrollonnarrowwidths. XML/assetsmain/UATvalidated;webservicesrefreshed.Visualacceptancepending.

### 2026-11-23 — Native Odoo popup hover
Userapprovedhoveronlystandardization. Lightpopupmenuunselecteditemsnowtransparentatrest,hover/keyboardfocususenativedropdown-link-hover-bg(grayblack8percentfromOdoobootstrapoverride),dangerusesnativebuttondangerhoverwithwhiteicon/text. Nohoverboxshadow,geometryunchanged. Selected/activeitems,darkcallmenusandnonmenubrandbuttonsremainseparate. FormMoreandhigh-specificitymessageactionmenuscovered. Main/UATassetcompilepassed;webservicesrefreshed;visualacceptancepending.

### 2026-11-23 — Popup selection standard
ApprovedNunito70016pxforpopupoptions. AddedsharedlightnativeDropdown/kanban/channel/cog/More/autocompletepopupmaterial18pxradius/sharedsurface/shadow;optiontext70016includingmessageactionlabels/profileitems/formoverflowbuttons. Channelactionbuttongroupsclearinnerbackgrounds/bordersanduseOdoonativegrayhover/dangerwhite. HighspecificityReconcilepickerandmessageactiontypographyupdatedtoo. Darkcallmenusandmodalbodytablecontentsnotretargeted;placement/selection/ACLunchanged. Main/UATassetscompiledandwebservicesrefreshed;visualacceptancepending.

### 2026-11-23 — Pill hover options
Popupoptionhitareasnow999pxroundedendsincludingMorewrapper,autocompleteandhighspecificitymessageactions. NativehoverpaletteandoptionNunito70016unchanged. Main/UATassetsvalidatedandwebservicesrefreshed.

### 2026-11-23 — Logout contrast
ProfileLogOutoptionnowdarkred#ad1f25withwhiteicon/text,hover#8e1920,pillradiusretained.Main/UATassetsvalidatedandwebservicesrefreshed.

### 2026-11-23 — Logout reset override correction
Transparentnative-menureststaterulehadhigherspecificitythanlogoutfill. Addedexplicitmatchingstate/specificityoverridefordarkredlogoutrest/hover/focus/active,whiteforegroundretained.Main/UATassetcompilepassedandwebservicesrefreshed;visualacceptancepending.

### 2026-11-23 — Destructive option states clarified
UserclarifiedLeave/Delete/Logoutreststate:transparentwithredtext/icon;hover/keyboardfocus/active:redpillwithwhiteforeground. Removedalwaysfilledlogoutandoldrestoverride,keptstate-specificspecificityguard. Main/UATassetsvalidatedandwebservicesrefreshed.


### 2026-11-23 — P&L Financial Workspace redesign
Userapprovedreport-firstwhite/emeraldlayout. Replacednestedformgroups/longblueinstructioncolumnwithcompactdatecontrols,native-domaincheckboxunitDropdown,consolidationtoggleandinfo disclosure. Headingwithselectionbadge/updatedtimestampreplacesprogressstatusbar. FourcomputedpresentationKPIs(NetSales,GrossProfit,Opex,EBIT)readexistingtotals_json;Nonepreservedasemdash. No new calculationpath. ExistingunitcomparisonmatrixretainedasonecentralP&Ltable,notduplicatedcomparisonpage. Stickytableheader/category,clearCOGS/Opexgroups/subtotals/finalnetresult;ReviewNotespageandprovisionalwarningpreserved. Emptyreportcalltoactionfitsinreportarea. Nativecheckboxfieldsubclasspreservesdomain/access/pendingchangecommit;popupNunito70016,tableNunito50016,headers70016,KPIs80024. SmallwidthfilterswrapandKPIgridbecomes2columns.

UATrollbackregressioncomparedaction_generatecalculation/payloadASTagainstprechangebackupandfoundidentical;generatedfullgroupreportvalidatedKPIs/reviewcounts/tableclass/unknownvalues,filterinvalidationandnoGLwrites. Python/JS/XML/view/assetschecked. MainDBbackedupbeforemoduleupgrade;main/UATrevenueaddonupgraded,assetscompiled,web/queueworkersrestarted. NoUATbusinessdatacopied. Actualbrowservisualacceptancepending.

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

- Browser favicon follow-up: preserve source logo alpha on transparent canvas; installed-app icons retain solid white background. Favicon URL version bumped to invalidate cache.

- Desktop titlebar follow-up: installed-app PNG icons now also preserve transparent alpha; manifest icon URLs and Apple touch icon bumped to v2. Existing installed applications may require browser-driven icon refresh or reinstallation. Supersedes solid app icon note.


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

- 2026-11-24: Local UAT backend viewport-fit=cover and iOS standalone capable/black-translucent metadata added. Standalone mobile status-safe-area painted SO MOT green; navbar and fixed Messages offsets reserve safe-area top. Existing manifest standalone retained. Combined QWeb arch, Sass compile and mobile navigation regression pass. Real iPhone acceptance pending; no staging/production deployment.

- 2026-11-24: Follow-up iOS status-color fix on local UAT only: Apple install metadata now inherited by login and scoped installer, all three viewports include cover. Standalone root/header and manifest launch background use #005640, content remains white. Combined views, Sass and navigation regression pass; iPhone visual acceptance pending. Staging not yet updated.

- 2026-11-24: Owner revised mobile treatment: removed fixed green status overlay/root/header overrides, preserving translucent Apple status mode and safe-top spacing. Green bottom dock with white existing Icons8 Pulsar Line assets, 64px plus safe inset (extra bottom gap reduced); mobile client bounded to dynamic viewport. Native messages/tasks controls and counters retained. Local only; Sass/XML/navigation checks pass; real iPhone bottom-gap/keyboard acceptance pending.

- 2026-11-24: Owner clarified duplicate footer: mobile MessagingMenu sub-tabs moved to top via flex order, icons hidden, active green underline/text, removed native iOS pb-4 footer padding. App notebook sub-tabs share text-only green-underlined style; global bottom dock retained. Mobile-only local UAT; CSS compile/navigation regression pass. Staging and actual phone acceptance pending.

- 2026-11-24: Mobile tabs revised to color-only active state (no underline/outline/pseudo border); top subnav separator removed. Native back button ordered first before navbar title. Local UAT only; Sass and mobile navigation checks pass; screenshot acceptance pending.

- 2026-11-24: Mobile Menu replaced by Apps floating text-only two-column grid. Uses native authorized menu list/scoped-PWA restriction and first native action selection, closes after navigation/outside click/Escape, single busy guard. No desktop changes. Local XML/Sass and updated scoped-grid/native-navigation regression pass. Staging and real-device acceptance pending.

- 2026-11-24: Mobile Apps grid revised to three columns with existing desktop launcher icon mapping reused directly; 58px icons above two-line names. Translucent blurred floating panel, 26px corners and shadow. Local only; XML/Sass/navigation checks pass, visual acceptance pending.

- 2026-11-24: Apps mobile now uses single horizontal scroll-snap rail in rising glass panel. Current app centers on open; distance-to-center scales icons continuously via one animation frame per scroll; center focus does not navigate, tap selects native app. Native permissions/scoped app handling retained. Reduced-motion disables transitions/entrance. Local XML/Sass plus center-emphasis/no-autonavigation/native-selection regression pass. Device visual acceptance and staging deployment pending.

- 2026-11-24: Fixed mobile blank-client regression caused by unsupported Owl t-on-scroll.passive modifier; replaced with t-on-scroll. Reproduced original failure with actual bundled Owl compiler in temporary jsdom harness and verified corrected template compiles. Added supported-event-modifier regression guard, navigation checks pass, HTTP200 serves corrected XML. Local service restarted; user reload/visual confirmation pending. No staging/production change.

- 2026-11-24: Mobile dock now five equal slots Messages/Tasks/Apps/Company/Profile. Apps centered, native company and profile components in independent sheets. Apps panel title/close header removed; backdrop/Escape/toggle close retained. Circular rail uses five bounded copies and equivalent-position recentering; single scoped app does not repeat. Regression verifies both recenter directions, unique keys, no auto-navigation and split sheets; real bundled Owl compile + XML/Sass pass. Local UAT only; real-device momentum/visual acceptance pending.

- 2026-11-24: Mobile stability follow-up local only: Apps closes on actual controller identity change rather than every UI-UPDATED event; touch-focus no longer triggers smooth recenter (keyboard arrows remain). Dock and overlay bottom offsets measured against VisualViewport on resize/scroll/pageshow/focus/UI updates; viewport height CSS synced; zoom ignored and cleanup included. Regression simulates same-page update retaining rail, actual navigation closing it, and changing 44px viewport gap; native rail tests, bundled Owl compile and Sass pass. Actual iPhone acceptance pending; staging unchanged.

- 2026-11-24: Owner screenshots show previous viewport compensation failed on iPhone. Local revision removes measured dock-bottom feedback; root background paints lower safe area green and Home root green; installed app uses same-width unzoomed physical screen height only without keyboard, absolute dock in that canvas; Safari retains visible viewport. Home logo gains safe-top padding. Tests distinguish browser/standalone/keyboard canvas sizes; Owl/Sass checks pass. This remains a candidate fix, not verified on iPhone; iOS version requested. Staging unchanged.

- 2026-11-24: iOS26.5 Apps rail jitter local revision: do not recenter while finger/momentum scrolls; normalize equivalent copy after 180ms scroll-idle, cancel timer during gesture/close. Center emphasis is non-reactive DOM updates in RAF with all geometry reads batched before style writes. Removed lagging CSS scale transition. Regression verifies no scroll offset/state mutation during scroll and no recenter during touch, then correct wrap at idle. Owl/Sass/nav checks pass; iPhone smoothness acceptance pending, staging unchanged.

- 2026-11-24: iOS-only resting rail flicker reported while Android stable. Local candidate removes native mandatory scroll-snap and persistent will-change/opacity layers across duplicate icons. Icon scales quantized/cached in WeakMap: repeated stationary calls perform zero style writes; emphasis remains non-reactive. Circular recenter limited to outer guard copies0/4 after idle, avoiding normal1/3 travel resets. Regression verifies stationary no-write behavior and both edge wraps; Owl/Sass pass. No real iPhone verification or staging deployment yet.

- 2026-11-24: Owner approved unified Messages mobile behavior. Dock button navigates native Discuss menu instead of rendering MessagingMenu dropdown; existing unread mail.store counter retained. Inside Discuss, close open mobile chat windows and return to chat list; already at list no navigation/reload. Async guard, desktop early return. Regression covers outside-app route, conversation return, repeated-list tap, unread count and desktop guard; real Owl template compile passes. Local UAT only; phone acceptance/staging pending.

- 2026-11-24: Mobile app header shows current app icon/name after left Back, hides duplicate right-side breadcrumb. Authorized native app sections rendered as text-only horizontal top row when >1 leaf; native menu selection reused, active green color only. Mobile content/chat offsets reserve row; Home hides it. Desktop aside remains unchanged. Bundled Owl header/subnav compile, mobile regressions and Sass pass. Local only; real iPhone acceptance/staging pending.

- 2026-11-24: Mobile dock icons28px with unified 28px icon/18px label rows; active yellow #fed350 bold800 with no fill, native Messages/current and Tasks/expanded selectors included. Header app icon/name aligned; action title/right breadcrumb hidden and app name allowed available width/wrap. Local only; Sass/navigation checks pass, visual acceptance pending.

- 2026-11-24: Mobile Messages highlight no longer follows Discuss underlying page while another dock destination is selected. Tests cover Profile/Apps/Tasks suppressing Messages active and tapping Messages restoring it. Mobile header now structurally renders only app identity icon/name; desktop breadcrumb template and portal omitted on mobile rather than CSS hiding, desktop unchanged. No 145px title cap in new mobile class. Native Owl mobile/header compile, nav regressions and Sass pass. Local UAT only, phone acceptance pending.

- 2026-11-24: Found remaining right-hand mobile title in native web.ControlPanel Breadcrumbs t-portal to .o_navbar_breadcrumbs (separate from custom desktop breadcrumb). Added mobile condition to that native branch plus mobile-only target hiding. Confirmed on actual local UAT Inventory PWA window after reload: header now shows Inventory + Back, no Inventory Overview in navbar; screenshot/AX verified. Desktop branch retained; staging unchanged.

- 2026-11-24: Owner reported unintended zoom after edge-to-edge change. Restored native user-scalable=no and maximum-scale=1 while retaining viewport-fit=cover for backend/login/scoped installer. Local combined views verify exactly one viewport tag and all constraints. Browser/OS may override zoom limits; on-device confirmation pending. Staging unchanged.

- 2026-11-24: Owner reports mobile subnav overlaps app header. Replaced fixed subnav with non-shrinking normal-flow row below navbar, removed duplicate action padding; explicitly reserves56px+safe-top navbar height and overrides legacy revenue header height. Bundled with restored no-zoom viewport for owner-authorized staging deployment.

- 2026-11-24: Discuss mobile duplicated generic app sections and native messaging tabs. Generic top sections now omitted for mail.action_discuss; native Notifications/Chats/Channels/Starred retained. Other actions (including administration views) and desktop retain app navigation. Native Owl/header and mobile regression pass; local only, staging pending.

- 2026-11-24: Added native Dropdown/DropdownItem overflow next to Discuss title on mobile chat action. Populates from existing authorized current-app menu tree, native selectMenu routing, no hardcoded permission expansion. Nunito700/16 system popup style and native outside-click/Escape dismissal; generic duplicate app row stays hidden only on Discuss action, administration pages retain normal navigation. Local Owl/mobile/Sass checks pass; staging and phone acceptance pending.

- 2026-11-24: Owner approved mobile spacious canvas/header green treatment and staging trial. Header through section/messaging tabs #005640, white icons/text and yellow active labels. Outer action/controller/content/control-panel/form sheet frames lose mobile margins/radius/shadow; form keeps12px readable inset. Desktop/card/dialog styles retained. Includes Discuss single-row/options overflow. Owl/mobile/Sass checks pass; phone acceptance pending.

- 2026-11-24: Owner requested softer mobile green bars: 18px lower corners on top navigation boundary, 18px upper corners on bottom dock, subtle directional shadows and6px content spacing. Header+app tabs treated as one surface (header corners suppressed when tabs present); native Discuss tabs styled same. Local-only Sass/navigation checks pass; desktop/staging unchanged.

- 2026-11-24: Owner approved breadcrumb/app/message tabs on white with green text and active full-round green pill/white text, together with separated tab row, rounded green header/dock, subtle shadows and14px dock top padding. Mobile-only local checks pass; staging deployment authorized, desktop unchanged.

- 2026-11-25: Mobile navigation revised to floating green pill with10px side inset,74px pill height,10px+bottom-safe-area external gap, full999px corners and subtle shadow. Safe-area padding moved outside pill, with reservation variable shared by overlays/content; no navigation backing plate. Home canvas extends under pill instead of action-manager bottom band. Header returns light #f8f9fa with dark text/native-color app icon; white section tabs/active pills retained. Local Sass/mobile regressions pass, phone acceptance/staging pending; desktop unchanged.

- 2026-11-25: Removed action-manager bottom padding backing strip behind floating pill; move reservation into scrollable content/message list so content extends under navigation. Header wrapper/native bar transparent with no shadow/border/radius, app/back/overflow icons dark green. Nav white/yellow retained. Local Sass/navigation checks pass; screenshot/phone acceptance pending, staging unchanged.

- 2026-11-25: Owner supplied exact mobile pill dimensions:54px height,#1e1f20 background,9999px radius,14px side inset,8px+safe-bottom gap,inner0/10/0/16 padding. Existing5 destinations kept evenly flexed with44px controls,24px icons and10px labels to fit54px. Shared reserved height adjusted for chat overlays/content. Local Sass/mobile regression pass; staging unchanged.

- 2026-11-25: Final owner-approved mobile pill trial:54px height,14px side inset,8px+bottom safe area gap,fully transparent fill,9px backdrop blur,1px directional white rim brightest lower-left; dark-green icons/labels and bold active. Native navigation and Sass checks pass. Staging deployment authorized, desktop/production unchanged; physical-phone contrast/smoothness pending.

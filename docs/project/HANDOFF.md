# Technical handoff

ERP: /home/jimmy/projects/somot-erp (WSL Ubuntu)
Odoo: 19; database: somot_erp; service: user somot-odoo.service.
Python: venv-odoo19/bin/python; entry: odoo/odoo-bin; config: config/odoo.conf.
Custom addons: custom-addons/; OCA: oca/.

Custom modules: somot_theme, somot_cash_dashboard, somot_revenue_control, somot_bank_import, somot_payroll_import, somot_petty_cash, somot_branch_inventory_order, somot_inventory_closing, somot_mrp_costing, somot_supplier_portal.

- Inspect current source and applicable AGENTS.md before changes; historical notes are not proof of current behavior.
- Extend custom modules; avoid Odoo/OCA core edits. Preserve native actions, access rules and company context.
- Validate module upgrades, service health and relevant behavior. Static asset compilation alone is not visual acceptance.
- User provides browser screenshots for visual QA. Record what was actually tested and any limitations.
- Use coherent database + filestore backups before risky changes. A backup archive check is not a restore drill.
- Never expose credentials or commit config secrets, ADC, database, filestore, logs or backups. Future Git setup must include reviewed exclusions.
- No automatic production push, data cleanup or company restructure is authorized by these documents.

Current login: somot_theme/views/login.xml, static/src/scss/login.scss; text left, cropped animated illustration right; native Login form revealed by details control. Nunito remains the selected font.

Contabo staging host/runtime/backup evidence: CONTABO_STAGING_20261123.md. Use somot-admin key + sudo for routine operations. Production hostname is maintenance only. Secrets remain outside Git; do not copy UAT data into production.

Configured main now runs on Contabo erp.somot.work; see PRODUCTION_MIGRATION_20261123.md. Local somot_erp is frozen fallback, services disabled to avoid split-brain. Authoritative application work should use server after owner acceptance; do not restart old main cron/proof workers concurrently. Production PG18:5433, staging PG16:5432; use matching versioned backup tooling.


### 2026-11-23 — Browser branding (local UAT)
SO MOT favicon, tab fallback, app name and green #005640 browser/PWA chrome implemented in somot_theme through inherited QWeb/controllers and native title-service wrapper. Action titles/unread counters preserved. Local UAT DB+filestore backed up; theme upgrade and web/proof service restart passed. Live login title/favicon, manifest name/colors and icon HTTP checks passed; JS action/counter regression passed. Installed browser apps may cache previous identity until reopened/updated. Production/staging deployment and visual acceptance remain pending; no business data or SMTP changed.

- Browser favicon follow-up: preserve source logo alpha on transparent canvas; installed-app icons retain solid white background. Favicon URL version bumped to invalidate cache.

- Desktop titlebar follow-up: installed-app PNG icons now also preserve transparent alpha; manifest icon URLs and Apple touch icon bumped to v2. Existing installed applications may require browser-driven icon refresh or reinstallation. Supersedes solid app icon note.


### 2026-11-23 — Owner-edited invitation template
Captured local UAT auth_signup.set_password_email body into somot_theme/data/new_user_invite.xml, retaining user-specific signup URL, native validity, company logo, workspace URL and login fields. Theme declares auth_signup dependency; explicit template write updates the existing native noupdate template on module upgrade. Subject and sender left as configured. No invitation/test user created or mail sent by deployment. Production record backup and rendering acceptance required.

- Invitation v2: refreshed from owner local UAT edits, preserving inviter/company, signup validity, dynamic accept link, workspace and login links. Template-only update; no sender/subject, user or financial data changes.


### 2026-11-24 — In-place reconcile bank switching
Replaced full action.doAction bank navigation and cosmetic fade with native WithSearch context/domain update and one awaited model load. Server journal validation and company access retained; dirty accounting forms save through native guard; failed save cancels switch. Existing shell/filter DOM remains mounted, query/date/status filters retained, prior-bank interaction blocked while pending, failure restores prior search and bank label. Regression covers single load, preserved context/filters, failure and unsaved-form guards. Browser staging acceptance pending; production unchanged.


### 2026-11-24 — Auto-open and transaction entrance
Bank switch explicitly selects the first currently filtered transaction; empty banks clear prior selected ID and URL. One-time mounted transaction entrance reveals heading, controls, first ten rows and footer in staggered sequence; controls use opacity only to preserve measured header alignment, rows translate 10px without layout changes. Reduced-motion skips entrance and unmount cancels animations. Existing candidate rank animation retained. Selection/empty-bank and animation regressions pass. Local UAT deployment; server production unchanged.

- Entrance clarification: one-shot stagger is armed only by a bank switch and consumed on its auto-opened transaction, whether reconciled or pending. Ordinary transaction selection retains the unchanged legacy FLIP row-position animation, with no section reveal. Empty/failed switches clear the marker; reduced-motion consumes it without animation. Behaviour regression passed for both reconciliation states.

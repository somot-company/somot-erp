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


### 2026-11-23 — Production mail/browser deployment
SO MOT transparent browser/app icons and green chrome deployed at production38fbf0c; Brevo SMTP privately configured and native TLS/sender test passed. No extra email sent, cron queues remain paused, invitation preview remains a preview. See PRODUCTION_MAIL_BRANDING_20261123.md. Supersedes earlier production-branding/SMTP pending notes.

- Follow-up: owner-edited native new-user invitation deployed on production f9d1f61 after PR21–23 checks. Template backed up; exact source/body and native token/domain/login rendering verified without sending mail. Subject/sender unchanged; HTTP200 and services active.

- Invitation second refresh: latest local-UAT body atomically applied to production with per-record backup; exact body parity and rendered native token/domain/login checks passed. No user or email created, no service stop. Source promoted through PR24/25/26.

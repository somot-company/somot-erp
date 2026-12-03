# Staging deployment — 3 December 2026

Owner authorized deploying merged staging source; production and local UAT remain unchanged.

- Environment: `https://staging-erp.somot.work`, DB `somot_staging`, PostgreSQL5433, loopback Odoo8169.
- Previous source: `ddfb121cf4a159bc06b7c056a5c2ea7b4eca83c8`.
- Deployed source: `da6a8c63cbe0216d8307f0cb78206c021e95fe20` (PR70, develop -> staging; CI passed).
- Transport: incremental Git bundle, server verification and SHA256 matched `505bd8435ce7c25582c766b4b717d55896608ca54d7f69ef1789d3017494b579`. Runtime Git checkout clean and pinned to exact SHA.
- Pre-deployment quiesced DB/filestore backup: `/var/backups/somot/staging/20261203T034350Z-s6hFuj`; all SHA256 checks passed. No restore exercise performed in this task.
- Application/proof workers stopped for module upgrade; upgraded `somot_theme,somot_cash_dashboard,somot_revenue_control,somot_cwh_dashboard` as staging OS user, with HTTP/workers/cron disabled during upgrade.
- Built CSS `/web/assets/505ebd3/web.assets_web.min.css` and JS `/web/assets/1f82127/web.assets_web.min.js`; chart bundle fingerprint `62abff82ce3c`.
- Staging application/proof and production application services active after deployment. Staging egress guard active. HTTPS login, CSS, JS, chart bundle and wave SVG returned HTTP200; no recent error-priority staging journal entries.
- Business state preserved: zero accounting moves, sales orders, purchase orders and payment proofs;425product templates,10users,0Assets,0stock quants; active cron0. No UAT/test data copied or production database modified.
- Module/view warnings remain (alert roles, searchable dependency, ignored digits parameter); they did not stop registry/module/asset loading. Full authenticated UI and business acceptance remains pending.

Rollback requires stopping staging writers, restoring the previous source SHA and the matching pre-deploy DB/filestore together if schema/data upgrade effects must be reverted. Backup/settings/secrets remain on host, outside Git. Historical rollout target does not replace remaining business/accounting/security acceptance gates.

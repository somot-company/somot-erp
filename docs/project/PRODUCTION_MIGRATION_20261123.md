# Configured local main migrated to Contabo — 23 November 2026

## Scope / source

User explicitly authorized migrating configured main somot_erp + matching filestore, not UAT. Source PostgreSQL18.6; main web/proof writers stopped before pg_dump18 + full matching filestore snapshot. Checksums verified on transfer. Source database/filestore unchanged and private backup retained; local main service autostart disabled to prevent parallel writes. UAT8070 untouched.

## Destination

- HTTPS https://erp.somot.work, Contabo5.104.86.186. A temporary strong BasicAuth gateway protects access, followed by native Odoo login. Staging remains separate and clean.
- Production Odoo4workers, HTTP8069/gevent8072 loopback, Linux/DB role somot-production. Dedicated PostgreSQL18/main on5433 (18.7); staging16/main remains5432. Old empty PG16/PG18 production placeholders retained renamed/connection-locked.
- Deployed source c2130a723fb30561a50bc91d80da9d5278cc9b76, promoted through reviewed PRs10-13. Only deployment compatibility/backup targeting changes beyond previously verified source. Metadata upgrade of somot_form_structure/revenue_control completed; no financial logic changes.
- Before host configuration: all56 audited business/config tables matched source row-for-row by canonical hash. After configuration, only intentional security differences: admin2 password strengthened; user5 jimmie.somot@gmail.com and11 ketoan.somot archived per user request; their three channel memberships3/11/16 removed by native user archival. No other audited business/config table changed.
- Preserved14companies(8active/6legacy archived),425products, payroll preview/config and funds,1posted petty cash opening/2GLlines(PHP4000 previously confirmed),6receiving-bank mappings,7HO bank journals including TPBank,5PaymentProofs channels, avatars/attachments. No UAT database/scenario records imported. Archived legacy configuration retained for referential/audit integrity, not deleted.

## Verification

- Real authenticated HTTPS Odoo login and CSS/JS load passed. Native authenticated RPC shows7bankjournals,6proof-bank mappings and5privateProofchannels. Database manager404; websocket health200.
- Production OCR Unix socket synthetic image test passed reference/amount/PM→24h without creating a test proof record. Scoped proof worker enabled and active; generic runner verifies exact DB/environment and no UAT marker. Original bot/channel settings and author identity preserved.
- Firestore uses a dedicated key for the existing service account, verified IAM role ONLY datastore.viewer. No IAM role grants changed. Personal source-user refresh credential never moved to server. Existing gcloud adapter/SDK retained; service-account authentication and document read passed without importing business records. CUKCUK private configuration file retained at the equivalent runtime HOME path; no claim of live CUKCUK workflow acceptance.
- Existing SMTP config retained but authentication probe returned SMTPServerDisconnected; no test email sent. Needs Gmail/SMTP review. All original cron definitions retained; production max_cron_threads=0 intentionally pauses automatic email/financial schedulers during acceptance. Scoped proof worker, system backup and certificate renewal run independently. Weekly native proof-image retention definition is preserved but its native cron executor is paused too; enable after scheduler acceptance, before relying on automatic purge.
- PostgreSQL-version/port-aware production backup succeeded(port5433/version180007), web/proof writers resumed. Restored that backup into isolated somot_production_restorecheck_20261123 and verified GL rows,6bank mappings,5proof channels,inactive test users and real attachment bytes; restore-check DB then connection-locked. Daily production backup02:30Asia/Manila enabled. Private off-VPS copy transferred to local storage and checksum-verified. Automated encrypted offsite rotation/alerts remain pending.
- Strong gateway/admin access supplied only through root-private host storage/current-user-only local credential file, not Git/chat. Existing non-test staff accounts/permissions preserved. Admin password changed ONLY on server; local fallback keeps old snapshot.

## Remaining gates / operation

This opens the configured application for owner acceptance; it does not certify official1Dec business go-live. Approved opening balances/COGS mappings, real named-role workflow testing, staff Proof-channel membership, SMTP repair, scheduler activation, external integration acceptance and automatic offsite monitoring remain outstanding. Known643HOOT failures remain separately tracked. Do not run the old local main concurrently; if rollback needed, freeze server writers and restore matching code/DB/filestore coherently before restarting the local main. Do not delete historical archived companies/messages to hide test labels.

Update23Nov: user requested removal of temporary production gateway. Production now opens native Odoo login directly over HTTPS; native login/DB-manager restrictions verified, staging BasicAuth retained. Historical gateway references above describe initial cutover only.

# Staging transaction reset — 3 December 2026

Owner authorized clearing staging transactions while preserving users, configuration, masters, Assets and Tools/Equipment stock. No production or local UAT data changes; no application deployment.

## Source
Latest UI source was already committed through `719d7a624342ef9e415baee940298cde7d540c3c`. Pushed branch `codex/iconsax-navigation` to `somot-company/somot-erp`; remote SHA verified equal. No merge/promotion to develop/staging/production. Source checks (171 Python, 79 XML, 14 modules), hero series and Demo regressions passed.

## Backup and safeguards
- Quiesced staging DB + filestore backup: `/var/backups/somot/staging/20261203T033241Z-HQdvPt`; database, filestore and manifest SHA256 checks passed. This backup was not restore-tested during this task.
- Target asserted `somot_staging`, PostgreSQL port 5433; application/proof workers stopped for dry-run and apply.
- Explicit transaction-table deletion in one PostgreSQL transaction, respecting active foreign keys; no TRUNCATE CASCADE, constraints disabled, database recreation or sequence reset.
- Compared full row fingerprints of 29 protected master/configuration/Asset/inventory tables before/after. Fund configuration fingerprint also preserved, excluding intentionally reset opening-entry/balance/date/note fields.
- Scoped transaction chatter/activities/attachment records removed; ordinary discussions/master attachments retained. Physical filestore garbage collection was not forced.
- Admin-only maintenance script and result retained under `/srv/somot/migrations/clean_staging_20261203*`.

## Removed
- 2 sales orders / 2 lines; 1 purchase order / 1 line.
- 1 posted petty-fund opening entry / 2 journal items; fund opening values reset, fund/custodian/journal/limit configuration retained.
- 1 manufacturing order / 2 stock moves.
- 2 payment proofs / 1 proof edit; 2 petty batches.
- 1 payroll preview / 87 source lines / 7 summaries; employee mapping retained.
- 24 P&L report records and 32 Firebase source review records.

Protected counts include 14 companies, 10 users, 425 product templates / 435 variants, 56 journals, 7 partner bank accounts, 6 proof bank mappings and 93 payroll employee mappings. Asset records/profiles, stock quants and inventory sheets/lines were already zero in staging before this task and remain zero; no Assets/Tools were imported from another environment.

## Verification
After commit and worker restart: accounting moves, sales, purchases, payment proofs, manufacturing and Firebase source reviews all zero; no active crons. Staging application/proof and production application services active. Staging localhost and HTTPS login returned HTTP 200; no recent error-priority staging journal entries. Full business/browser acceptance not performed. Backup, accounting/master data, security and go-live acceptance gates remain separate; the historical 1 December target is not evidence of completion.

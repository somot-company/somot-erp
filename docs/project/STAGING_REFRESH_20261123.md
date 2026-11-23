# Staging refreshed from production — 23 November 2026

At the owner's request, staging now holds a one-time production snapshot taken at 12:19 UTC (20:19 Manila). Production stayed online throughout the copy. This is not continuous replication; later staging edits do not update production.

## Evidence
- Production PostgreSQL 18 exported MVCC snapshot was shared by pg_dump and a canonical 56-table audit.
- Restored 55 business/configuration tables matched exactly. The remaining table, res_users, intentionally received a distinct staging admin password and cleared TOTP secrets.
- All 923 referenced filestore files passed size and SHA-1 checks. Filestore is an independent copy, not shared with production.
- Native Odoo neutralization ran before allowing the staging database role to log in. Extra safeguards disabled every cron, canceled outgoing mail, removed API keys, stripped SMTP/OAuth credentials, replaced IAP tokens and regenerated database UUID/secret.
- No production HOME integration credentials were copied. Payment providers cannot run live. Staging flags and report/base URLs point to staging.
- Staging-only nftables egress guard blocks new outbound connections, including production loopback ports. Unix PostgreSQL/OCR sockets and self HTTP 8169/8172 remain usable. Both Internet and production-loopback blocking were tested.
- HTTPS BasicAuth remains required on staging. Native admin login and six payment-proof bank configurations were verified. Production login HTTP remained 200; production web and proof services stayed active.
- Staging web, local OCR and database-scoped proof worker run on the cloned database. Automatic cron scheduling remains off. External integrations are intentionally unavailable in staging.

## Runtime and rollback
Staging now uses PostgreSQL 18 on port 5433, database somot_staging, role somot-staging. Production remains in its own database and OS account. The former clean staging PostgreSQL 16 database was renamed with a UTC suffix, locked against connections and its role set NOLOGIN. Its filestore, sessions and pre-cutover config were retained separately. Root-only operational evidence is under /root/somot-provision/staging-refresh; secrets, snapshots and filestore must never enter Git.

To roll back staging, stop all staging writers, restore the saved config and former database/filestore names on PG16, restore its role LOGIN, then restart staging with the egress guard. Do not change production. Use version-matched backup tooling and keep the restored clone separately for investigation.

Access details are stored only in the owner's private local credential file. User accounts and operational data copied from production remain private behind the staging gateway. Staging is for authorized UAT, not public demos.

# Contabo staging installation — 23 November 2026

## Installed / verified

- Host 5.104.86.186, Tokyo, Ubuntu24.04LTS/Python3.12.3; 8vCPU/24GB/300GB.
- Verified SSH ED25519 SHA256:k2taqxC+alH+g6DwetQY3Irm9yaIgjqfKBfStcGfJw4. Dedicated key login checked as root and new somot-admin (sudo). SSH password/keyboard-interactive authentication disabled; root key login retained. SSH22 remains open to any source pending approved admin IP/VPN ranges.
- PostgreSQL16, nginx, patched-Qt wkhtmltopdf0.12.6.1, Tesseract and separate Odoo/RapidOCR venvs installed. Host timezone Asia/Manila. UFW allows22/80/443 (IPv4/IPv6); PostgreSQL and Odoo ports bind loopback only. Provider network-firewall settings were not changed.
- Separate somot-production / somot-staging Linux users, DB roles, DBs, private configs/data directories. Cross-role DB connections and other-environment config reads denied; runtime source directories not writable.
- Private source transported using checksum-verified Git bundles. GitHub returned422 'Deploy keys are disabled for this repository'; no personal GitHub token stored on VPS. Upstreams cloned over HTTPS at locked commits.
- Staging source SHA 2f6289812f6bae1b1d4de138e50b265ff1dce53c. Clean install of all14 custom modules completed. No local DB/filestore/business transactions copied to host. Staging query:0account.move,0paymentproof,0activecron. Default module setup configuration exists; this is not a configured operating company dataset.
- erp.somot.work and staging-erp.somot.work use user-managed Cloudflare A records to VPS (registrar GoDaddy unchanged). Let's Encrypt certificates issued for both, expire21Feb2027; simulated renewals passed. Nginx reload hook and certbot timer enabled.
- Production hostname serves HTTPS503 maintenance; production application is not running. Its reserved database has no initialized Odoo application. Do not start its unit before reviewed source/runtime/data setup.
- Staging HTTPS requires separate BasicAuth, then strong native Odoo login. Database manager returns404. Authenticated HTML/CSS/JS fetches succeeded; gevent websocket health returned200. Staging web/OCR units enabled; persistent proof queue remains opt-in/disabled and native crons inactive.
- Synthetic PDF rendered1page with body amount/footer. Synthetic OCR via private Unix socket read ref001234567890,PHP620.00 and7:27PM as19:27. No synthetic proof/accounting record was inserted.
- First quiesced staging DB+filestore backup completed, archive list/checksums passed and service resumed. Restore into somot_restore_check passed14module/no-move checks and actual attachment.raw reads. Restore-test DB retained with ALLOW_CONNECTIONS=false, not exposed by app DB filter.
- Daily staging backup timer enabled03:30Asia/Manila. One off-VPS copy transferred to private local WSL backup storage with SHA256 verified. Automated offsite destination/encryption/retention/alerts are not configured yet.
- Initial access credentials stored only in root-private host storage and a current-user-only local credential file; never Git/chat. No SMTP/Firebase/CUKCUK production credentials migrated.

## Clean-host defects fixed in source

1. pypdf5.4.0 explicitly declared for Python3.12 TPBank parser (Odoo's Python3.12 requirements only provide PyPDF2).
2. somot_form_structure explicitly depends on l10n_account_withholding_tax, whose fields its payment view already uses.
3. Revenue import menu loads after its action; source checker now checks local menu action order in manifest data sequence.
4. Root-private backup archive listing uses pg_restore --list as root, not postgres OS user; DB dump/restore retain proper PostgreSQL privileges.

PRs3/5/7 merged to develop and promoted through staging PRs4/6/8 after successful CI. No financial calculation/posting logic changed. Existing local production/UAT runtime source not upgraded or database-modified by these hosting fixes.

## Remaining acceptance gates

Rebooted into kernel6.8.0-149-generic. Fresh key login, nginx/PostgreSQL/staging/OCR startup, HTTPS application login, websocket health and timer persistence passed after reboot. Production and persistent proof queue units remain disabled. Staging is a clean install preview, not a copy of local business configuration/UAT. Need approved master-data/openings/migration, named users/roles, integrations, real workflow/PDF/layout acceptance, automatic encrypted offsite backups/monitoring and production cutover/rollback approval. Existing643HOOT failures remain investigated separately. Do not treat this infrastructure setup as business go-live acceptance.

Nonblocking installation warnings remain: missing author metadata, alert accessibility roles and ignored digits parameter on a Monetary field. Track separately; no claim of full browser/business acceptance. Initial staging access is supplied through a private local file, not the repository.

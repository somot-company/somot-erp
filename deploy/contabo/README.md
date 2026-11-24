# Contabo + somot.work deployment preparation

## Observed target, 23 November 2026

- Contabo Cloud VPS 8, Tokyo; 8 vCPU, 24 GB RAM, 300 GB SSD.
- IPv4: `5.104.86.186`. Provided IPv6 allocation has not been independently verified; no AAAA record is proposed yet.
- Desired hosts: `erp.somot.work` (production), `staging-erp.somot.work` (staging).
- Authoritative nameservers observed: `daphne.ns.cloudflare.com`, `agustin.ns.cloudflare.com`. GoDaddy is the registrar; make effective DNS changes at **Cloudflare**, not an inactive GoDaddy DNS zone.
- Neither ERP hostname had an IPv4 answer when checked. No SSH host configuration found on this workstation. Ubuntu24.04LTS/root/SSH22 confirmed by user; key access, existing VPS workloads and firewall state remain unverified.

This package only renders files. No VPS, firewall, DNS, certificates, DB or service was modified. Targets confirmed Ubuntu24.04LTS / Python3.12; verify actual host before install. Revalidate package names and PDF renderer on that OS before install.

## Layout and sizing baseline

| Environment | Branch | User / peer DB role | Database | HTTP / websocket | Workers / cron |
|---|---|---|---|---|---|
| production | production | somot-production | somot_production | 127.0.0.1:8069 / 8072 | 4 / 1 |
| staging | staging | somot-staging | somot_staging | 127.0.0.1:8169 / 8172 | 2 / 0 |

Source `/srv/somot/<environment>/app`; separate Odoo venv `venv-odoo`, OCR venv `venv-proof`, PostgreSQL role, `/var/lib/somot-<environment>`, `/etc/somot/<environment>.conf` and Unix OCR socket `/run/somot-<environment>/somot-proof-rapid.sock`. Source should be owned by the deployment administrator and readable, not writable, by the runtime user. Each runtime user gets its own private HOME/data/cache. Production and staging cannot read one another's filestore/config. Develop stays local; do not expose a third development site on this VPS initially.

Starting worker counts are conservative planning values, not load-tested capacity. `db_maxconn=8` per process limits pool growth; monitor PostgreSQL connections, RAM, OCR warm models, swap, disk and 95th-percentile response time before increasing workers. PostgreSQL listens only locally; use Unix-socket peer authentication with matching Linux/DB roles, never trust authentication. Confirm that per-role DB access cannot read the other environment; revoke PUBLIC database CONNECT where appropriate and grant each role only its own DB. Runtime roles are NOSUPERUSER/NOCREATEDB/NOCREATEROLE; use the administrative postgres account only for explicit restore/setup.

## 1. Access and host audit first

Use the provider console to verify SSH host-key fingerprint before trusting it. Configure key-based administrator SSH, confirm sudo in a second session, then restrict SSH to approved IP/VPN addresses. Inspect existing listeners, nginx sites, disks and PostgreSQL before provisioning. Do not reinstall the VPS, overwrite existing sites or change SSH rules blindly.

Suggested system prerequisites on confirmed Ubuntu 24.04: git, nginx, PostgreSQL client/server, python3-venv/dev, build-essential, libpq-dev, libldap2-dev, libsasl2-dev, libxml2-dev, libxslt1-dev, libjpeg-dev, zlib1g-dev, libffi-dev, libssl-dev, liblcms2-dev, libblas-dev, libatlas-base-dev, libopenjp2-7-dev, libwebp-dev, libharfbuzz-dev, libfribidi-dev, tesseract-ocr/eng, certbot, apache2-utils, fonts-noto-core. Use pinned Odoo requirements and its installation documentation; PDF rendering needs a compatible patched-Qt wkhtmltopdf build, verified with an actual invoice PDF. Do not install an arbitrary unreviewed PDF binary.

## 2. Check out and restore source dependencies

Use a read-only GitHub deploy key to clone the private repo separately for each environment. Check out an exact reviewed commit from the correct branch, record the SHA, then run `python3 scripts/bootstrap_upstreams.py`. Do not use a writable personal GitHub token in a service or embed it in a clone URL.

Create separate virtual environments, install `odoo/requirements.txt`, application extras and RapidOCR requirements. The source audit used Python3.14 locally; server Python3.12 compatibility must be smoke-tested, including compiled dependencies and OCR models. Install/warm RapidOCR models as the runtime user so ProtectHome and cache ownership work. No internet inference is required after models are downloaded.

Do not run the legacy `/home/jimmy` service examples or `setup_*.py` scripts automatically. This package provides portable service files and a new DB/environment-guarded queue runner instead.

## 3. Render and review

```sh
python3 -m unittest discover -s deploy/contabo -p 'test_*.py'
python3 deploy/contabo/render.py --settings deploy/contabo/settings.example.json --output /tmp/somot-contabo-review
```

Renderer refuses invalid hostnames, duplicate DBs/ports, staging cron and nonempty output directories. Generated Odoo config contains a deliberate master-password placeholder. Keep `/etc/somot` root-owned mode0751 so matching users can traverse but cannot list it. Install config as root:matching-runtime-group mode0640 and replace with a unique strong value (24+ characters) through a private editor; preflight refuses placeholders/world-readable config. Actual secrets never enter Git. Create matching role/DB and data directories with runtime-user ownership before starting.

Install reviewed `.service` files in `/etc/systemd/system`, but do not enable/start until the DB and filestore are ready. OCR and queue are opt-in. `somot-<env>-ocr` and `somot-<env>-proof` share only that environment's private runtime directory. Persistent queue requires `somot.deployment_environment` exactly production/staging and `somot.uat_environment` true only on staging; disable the native proof-processing cron if using the persistent queue. Do not run both schedulers. Staging queue also stays off until explicitly testing OCR.

After matching database restore, set `web.base.url=https://<hostname>` and `web.base.url.freeze=True` per environment. Configure SMTP/Firebase/CUKCUK credentials outside Git with per-environment isolation. Neutralize staging outbound email, payment actions, integrations and scheduled jobs before any staging start; max_cron_threads=0 alone does not prevent user-triggered outbound calls. Keep staging behind Basic Auth with distinct credentials, disable external real integrations or point to test endpoints. Do not import UAT transactions into production.

## 4. DNS — at Cloudflare currently

Create only these two records; leave root/www/MX/TXT and existing website/email alone:

| Type | Name | Value | Initial proxy |
|---|---|---|---|
| A | erp | 5.104.86.186 | DNS only |
| A | staging-erp | 5.104.86.186 | DNS only |

Use a temporary 300-second TTL if supported. Do not add AAAA until IPv6, HTTPS and firewall paths are tested. If nameservers are later deliberately moved back to GoDaddy, preserve the complete existing zone including mail/TXT first; such a migration is not needed for this setup. Domain registration can stay at GoDaddy.

## 5. Firewall and HTTPS

Allow public TCP80/443. Allow the actual SSH port only from approved administration IP/VPN (add/verify it before attaching a deny-by-default Contabo firewall). Keep 5432,8069,8072,8169,8172 and OCR sockets private. Apply equivalent IPv4/IPv6 rules at both Contabo and OS layer; don't lock out the current administrator session.

1. Install HTTP-bootstrap nginx host files only. They serve ACME challenges and return503 for application requests; no login is exposed over HTTP. Do not enable bootstrap and final files for the same hostname together.
2. Create `/var/www/letsencrypt`, check `nginx -t`, reload nginx. Verify the two DNS answers point to this VPS and inbound80 works.
3. Issue separate certificates: `certbot certonly --webroot -w /var/www/letsencrypt -d erp.somot.work` and similarly for staging. Use the administrator's confirmed notification email; accept terms interactively. Never invent an email.
4. Create `/etc/somot/staging.htpasswd` with `htpasswd` interactively, root:www-data mode0640. Keep password outside Git.
5. Replace bootstrap sites with HTTPS sites. Install shared `00-somot-websocket.conf` in nginx's http-level conf.d directory, then `nginx -t` before reload. All upstreams are loopback; websocket routes use the corresponding gevent port.
6. Test certificate renewal with `certbot renew --dry-run`; enable a root-owned deploy hook that runs `nginx -t && systemctl reload nginx`. Do not restart services before config validation.

Templates assume DNS-only/direct nginx traffic. If Cloudflare proxy is later enabled, configure trusted Cloudflare real-IP ranges, Full(strict), websocket and origin restrictions separately. Do not trust arbitrary client X-Forwarded-For headers; current template uses direct remote_addr.

## 6. Coherent migration / backup / rollback

Before migration, freeze source writes and make a coherent database+filestore backup. Stop local web/queue writers during the final snapshot or use the native coordinated backup procedure. Transfer privately, compare checksums and restore the DB and matching filestore under the target DB name. Runtime names differ from local: local `somot_erp` maps to production `somot_production`; local UAT maps to staging only if approved and neutralized. A renamed DB requires its filestore directory renamed to the destination DB name and correct ownership. Run module upgrades on a restored staging copy first. Never copy local UAT into production.

Install `backup.sh` root-owned mode0750 as `/usr/local/sbin/somot-backup`, plus reviewed service/timer files. The backup stops web and persistent queue, dumps PostgreSQL and matching filestore, checks archive readability and SHA256, then resumes only previously active services. Expect a maintenance window. Keep all other writers stopped. It does not delete old backups, encrypt them, copy offsite or prove restoration. Configure encrypted offsite backups, monitored disk usage, alerts and reviewed retention before go-live. Provider snapshots complement, not replace, a restore-tested DB+filestore backup.

For rollback, stop writers and restore the matching pre-upgrade database, filestore and exact code SHA together. A code-only rollback after schema changes is unsafe. Perform an isolated restore drill and obtain business approval before production cutover. The 643 known browser-test failures and rollout gates remain tracked.

## 7. Acceptance before public go-live

Verify HTTPS/login/host routing, staging BasicAuth, hidden database manager/list, websocket Discuss, role/company boundaries, invoice PDF, bank import/ref/proof/OCR, files/images, P&L, inventory quantities/no duplicate costs, SMTP/integration isolation and daily backup/restore. Record versions, exact deployed SHAs, test evidence and rollback location. No automatic deployment action is configured by this package.

## Primary references

- Odoo19 deployment: https://www.odoo.com/documentation/19.0/administration/on_premise/deploy.html
- Contabo firewall: https://docs.contabo.com/docs/network-services/firewall/
- GoDaddy A records: https://www.godaddy.com/help/add-an-a-record-19238

## Local verification evidence

Renderer/preflight isolation tests pass; Python AST/XML checks pass; backup script passes bash syntax check. Rendered HTTPS nginx templates passed a real nginx1.28.3 config test in an isolated temporary directory with temporary self-signed certs, loopback high ports and local log/temp paths. This is not certificate issuance or target Ubuntu24.04 nginx validation. systemd-analyze found expected absent target executables/backup paths on the development machine, no syntax warnings. Target systemd/runtime/backup restore and PDF validation remain pending.

## First host build dependency finding

Ubuntu24.04 uses Python3.12: pinned Odoo installs PyPDF2 for that interpreter, but the custom TPBank importer explicitly requires pypdf. Application extras now pin pypdf5.4.0 (same version as the audited local runtime), so fresh host builds do not rely on an incidental Python3.14 dependency.

Fresh staging install exposed a missing somot_form_structure dependency on l10n_account_withholding_tax: the payment view already uses its fields, so the dependency is now explicit. No tax calculations or accounts changed. Backup archive listing runs as root (reader only), since root-private backup directories intentionally cannot be read by the postgres OS user. PostgreSQL dump/restore database operations still use postgres privileges.

## Configured-main migration PostgreSQL versions

The actual local somot_erp source is PostgreSQL18.6; never restore its dump into PostgreSQL16. Contabo production uses a separate18/main cluster on loopback5433, while existing staging16/main stays on5432. Provision PostgreSQL18 from verified PGDG packages before initializing/restoring production; expected PGDG signing-key fingerprint B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8. Backups read each environment's private Odoo config, verify DB/user, resolve that cluster's major version and use matching pg_dump/pg_restore binaries and port. Old PG16 production placeholder is retained, renamed/locked; it is not the active production DB.


Staging mobile access (24 Nov): current settings explicitly disable the redundant HTTP BasicAuth layer while retaining native Odoo login, enable staging-only HTTP/2 and gzip, and target cloned stagingPG18:5433. Default provisioning still enables staging BasicAuth when the option is omitted. See docs/project/STAGING_MOBILE_ACCESS_20261124.md for measured performance, neutralized-banner mobile-only override, and rollback.

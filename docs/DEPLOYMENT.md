# Deployment notes

This repository captures source, not an automatic migration or deployment.

1. Restore pinned upstreams with `python3 scripts/bootstrap_upstreams.py`. Existing directories must be clean and at the locked revision; the script refuses to overwrite a different checkout.
2. Install system packages required by Odoo (PostgreSQL, build libraries, report renderer) and Python dependencies from the pinned Odoo tree. The audited local runtime is Python 3.14.4; validate dependencies on the chosen hosting image.
3. Copy and edit `config/odoo.conf.example`. Keep real config, master password, database passwords, Firebase ADC and CUKCUK credentials outside Git. Configure HTTPS/reverse proxy and `proxy_mode` appropriately; do not expose a development listener directly.
4. Restore an authorized database **together with its filestore**, or initialize a separate empty database. Never copy UAT business transactions into production.
5. Install/upgrade only reviewed modules with a coherent database/filestore backup. Historical `setup_*.py` scripts can alter business configuration and are not deployment hooks.
6. Service examples under `integration/` currently contain local `/home/jimmy` paths. Adapt paths, service account, permissions and database names; they are not portable out of the box.
7. RapidOCR uses a separate environment and downloaded models. Install its requirements, warm/cache models and configure the worker endpoint before enabling proof ingestion. Git does not include model weights or proof images.
8. Configure integration credentials, staff channel access, confirmed bank ownership/openings and native scheduled actions separately. Perform restore/role/business smoke tests before go-live.

`requirements-runtime.lock.txt` records packages observed in the current Odoo environment for diagnosis. It is not a universally portable hosting lock. UI styles/assets ship as source; Odoo builds asset attachments on the target database. The chart bundle is committed; rebuild with `npm ci && npm run build` inside `custom-addons/somot_cash_dashboard/charts-src` when changing it.

The standalone CI does not execute the full HOOT browser suite or database regression fixtures. Current browser failures and business acceptance are tracked in project documents.

Contabo/somot.work server preparation is in [deploy/contabo](../deploy/contabo/README.md). This is a reviewed template package, not an installed deployment.

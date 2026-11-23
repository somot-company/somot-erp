# SO MOT ERP

Private application source for SO MOT Vietnamese Cuisine, built on Odoo 19 Community and OCA addons.

## Repository contents

- `custom-addons/`: 14 SO MOT modules (accounting/revenue, banking, OCR proof, inventory, petty cash, payroll, dashboards and theme).
- `integration/`: worker entry points, regression checks and historical setup scripts.
- `docs/project/`: implementation status, backlog and rollout/acceptance gates.
- `upstream.lock.json`: exact Odoo/OCA revisions; `scripts/bootstrap_upstreams.py` restores them.
- `config/odoo.conf.example`: sanitized configuration template.

Database, filestore/payment images, secrets, runtime configuration, logs, virtual environments and UAT exports are deliberately excluded. A Git checkout is **not a database backup** and does not reproduce live master data or opening balances.

## Restore source on a new Linux host

```sh
python3 scripts/bootstrap_upstreams.py
python3 -m venv venv-odoo19
venv-odoo19/bin/pip install -r odoo/requirements.txt
# Review/install application extras from requirements-extra.txt.
cp config/odoo.conf.example config/odoo.conf
```

Configure PostgreSQL, filesystem permissions, addon paths and secrets for the target host. See [deployment notes](docs/DEPLOYMENT.md) before starting Odoo. Do not run historical setup scripts against production automatically.

## Local checks

```sh
python3 -m pip install -r integration/payment_proof/requirements.txt
python3 scripts/check_source.py
python3 -m unittest discover -s integration/payment_proof -p 'test_*.py'
node integration/payment_proof/test_inline_quick_view.cjs
node integration/payment_proof/test_header_portal.cjs
```

These are static and isolated parser/UI-patch checks, not a full Odoo installation or accounting acceptance test. `verify_*.py` scripts need an explicitly prepared UAT database; some depend on local fixtures/backups. Do not run them on production.

## Branch flow

`codex/*` → `develop` → `staging` → `production`, using pull requests and source checks. See [environment separation](docs/ENVIRONMENTS.md). No automatic deployment is configured.

## Release status

See [STATUS](docs/project/STATUS.md), [BACKLOG](docs/project/BACKLOG.md) and [ROLLOUT](docs/project/ROLLOUT.md). Existing full browser suite: 643 failures remain under investigation; do not treat this first source snapshot as a production-ready release. Opening balances, role testing, restore drill and business acceptance remain gates.

## Third-party notices

Odoo and OCA stay in their own upstream repositories and retain their licenses. Each custom addon declares its license in `__manifest__.py`. Bundled assets retain their upstream notices; see [third-party inventory](docs/THIRD_PARTY.md).

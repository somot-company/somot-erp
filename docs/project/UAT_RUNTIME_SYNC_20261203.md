# UAT runtime source parity correction — 3 December 2026

Root cause: previously pushed/deployed branch was older than the active `/home/jimmy/projects/somot-erp/custom-addons` runtime. Direct content hashing identified82 differing tracked files and114 additional assets. Captured196files from that runtime into `codex/uat-runtime-sync-20261203`, based on current staging. Production and local UAT runtime remain untouched.

Scope includes current Financial Overview v3, Revenue P&L workspace, CWH profit/cost hero and map, dashboard headroom/motion, navigation and global styling, bank cards/reconciliation updates, and local bank/hero/navigation icons. Backend additions are dashboard/report payloads supporting these interfaces; no sample transactions, databases, credentials or deployment configuration are shipped.

Preserved clean-host corrections: `somot_form_structure` withholding-tax dependency and import menu load order. UAT had an already-built chart bundle whose hero source had been removed locally; recovered matching hero implementation from prior Git source and retained runtime theme-variable/connectNulls behavior, then rebuilt from locked dependencies (fingerprint f8f4bec53df8). This repairs reproducibility instead of shipping an unexplained binary-only edit. Active runtime source was not overwritten.

Validation: source check171Python/79XML/14modules;18local source/unit/JS commands passed; npm ci/build succeeded with0reported dependency vulnerabilities. Secret-pattern scan found no matches. Updated regression fixtures for automatic first bank record, Leaflet zoom control, restaurant-only Revenue reporting, Top8 rankings and new Financial chart component. Existing shell-only tests stay skipped outside Odoo.

Deployment evidence and final SHAs to be appended after promotion and staging verification. Existing backups and clean staging data must remain intact. Do not consider prior Git-SHA-only verification proof of UAT UI parity.

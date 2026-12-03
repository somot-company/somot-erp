# UAT runtime source parity correction — 3 December 2026

Root cause: previously pushed/deployed branch was older than the active `/home/jimmy/projects/somot-erp/custom-addons` runtime. Direct content hashing identified82 differing tracked files and114 additional assets. Captured196files from that runtime into `codex/uat-runtime-sync-20261203`, based on current staging. Production and local UAT runtime remain untouched.

Scope includes current Financial Overview v3, Revenue P&L workspace, CWH profit/cost hero and map, dashboard headroom/motion, navigation and global styling, bank cards/reconciliation updates, and local bank/hero/navigation icons. Backend additions are dashboard/report payloads supporting these interfaces; no sample transactions, databases, credentials or deployment configuration are shipped.

Preserved clean-host corrections: `somot_form_structure` withholding-tax dependency and import menu load order. UAT had an already-built chart bundle whose hero source had been removed locally; recovered matching hero implementation from prior Git source and retained runtime theme-variable/connectNulls behavior, then rebuilt from locked dependencies (fingerprint f8f4bec53df8). This repairs reproducibility instead of shipping an unexplained binary-only edit. Active runtime source was not overwritten.

Validation: source check171Python/79XML/14modules;18local source/unit/JS commands passed; npm ci/build succeeded with0reported dependency vulnerabilities. Secret-pattern scan found no matches. Updated regression fixtures for automatic first bank record, Leaflet zoom control, restaurant-only Revenue reporting, Top8 rankings and new Financial chart component. Existing shell-only tests stay skipped outside Odoo.

Deployment evidence and final SHAs to be appended after promotion and staging verification. Existing backups and clean staging data must remain intact. Do not consider prior Git-SHA-only verification proof of UAT UI parity.

## Corrected deployment verification
- Feature PR71 -> develop and promotion PR72 -> staging both passed GitHub CI. Deployed `b253a99ff82f354bb9672dfccd0348b70b1887ac` to Contabo staging.
- Pre-upgrade backup `/var/backups/somot/staging/20261203T035850Z-uJZj50`; DB/filestore/manifest SHA256 passed. Transport bundle SHA256 `aee4fff1618abf81cedb96c25895e8d827feecd72efc6f9a6d49248d091041f4` verified.
- Server content-hash comparison passed for all191changed addon files, rather than relying only on Git SHA. UAT source remained unchanged during snapshot/promotion.
- Upgraded theme/cash/revenue/CWH modules. Built CSS `/web/assets/4b9f02f/web.assets_web.min.css` and JS `/web/assets/398634d/web.assets_web.min.js`.
- Public served CSS/JS confirmed markers for Financial v3, CWH profit hero/space header, Revenue P&L and immersive dashboard headroom. Login, GSAP, bank cutout, hero icon and new navigation icon returned200.
- Backend smoke as existing base administrator with accounting access passed Financial hero/banks, Revenue workspace/P&L and CWH business snapshots; diagnostic transient reports rolled back. Initial shell superuser test hit normal group-access guard; repeated with the real authorized accounting administrator, without permission changes.
- Final counts:0moves/sales/purchases/proofs;425products,10users,0Assets/quants; activecron0. Staging application/proof/egress services and production application active; no recent error-priority staging journal entries. No production/local UAT/database/configuration migration. Full authenticated browser/device acceptance still belongs to the owner; source and served assets now correspond to the current runtime snapshot.

This supersedes the earlier deployment claim of current-UAT parity for da6a8c6. That deployment was internally consistent with its Git commit but the commit was older than active UAT source.

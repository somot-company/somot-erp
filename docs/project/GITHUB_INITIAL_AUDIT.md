# First private GitHub source snapshot — 23 November 2026

Target: private `somot-company/somot-erp`. ERP source root is `/home/jimmy/projects/somot-erp` in WSL, separate from the Windows dashboard repository. No deployment or financial-data migration occurs as part of this preparation.

## Verified

- 14 custom modules; 152 Python files and 71 XML files parse successfully. Manifest data files and declared licenses checked.
- Odoo and seven OCA checkouts have no local changes; exact public upstream URLs and commits recorded in `upstream.lock.json`. Existing-source bootstrap preflight passes. Fresh network clone is not yet tested.
- 35 standalone Python tests pass in a fresh temporary environment with Pillow installed; two standalone JS regression scenarios pass. Tests now resolve source relative to checkout. Repeated static/35Python/2JS checks on an independent local Git clone all pass.
- Runtime Python package versions recorded separately from portable installation guidance.
- Precommit pattern scan found no private-key blocks, recognized provider tokens or quoted literal passwords/tokens in candidate text files. This is a limited pattern scan, not a guarantee that every kind of sensitive business content is absent.
- Ignored runtime configuration, database dumps, logs, backups, virtual environments, upstream trees, node_modules and local execution/business-data exports are absent from the staged file list.
- Real bank identities may exist in application configuration code and private operational documentation. Keep repository private. Original proof images/database/filestore are not included.
- Bundled login GIF is about 21.5 MB (under GitHub per-file limit); no LFS needed for this snapshot. Asset redistribution review remains required before public release.

## Limitations / next steps

- GitHub authenticated via Windows Credential Manager, private repository created and production/staging/develop pushed. Secrets stay in OS credential storage. GitHub plan denied branch protection403; no mandatory PR/check protection is claimed.
- Standalone checks do not replace a clean Odoo install, UAT rollback regressions, full browser suite or business acceptance.
- Existing browser suite had 643 failures. Samples include DOM/layout, timezone/date and timeout failures; they are not fixed by Git packaging.
- Historical setup/verification scripts retain database-specific/local paths and fixture assumptions. They are not automatic deployment steps. P&L AST regression depends on a local historical backup, excluded from Git.
- Production opening balances, named role testing, filestore restoration drill and acceptance remain rollout gates.

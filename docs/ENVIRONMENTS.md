# Branches and environments

| Branch | Purpose | Promotion source | Target database |
|---|---|---|---|
| `develop` (default) | Integration of new work | `codex/*` or feature/fix branches via PR | Separate disposable development DB |
| `staging` | UAT/release candidate | `develop` via PR | Isolated staging/UAT DB |
| `production` | Reviewed production source baseline | `staging` via PR | Production DB, only after deployment approval |

All three start from the same source snapshot. A production branch name is not a declaration that all business acceptance gates passed. Existing 643 HOOT failures remain under investigation.

## Working flow

1. Create `codex/<change>` from `develop`.
2. Open PR to `develop`; require successful source checks.
3. Promote `develop` to `staging`, run UAT, role/access and accounting checks.
4. Promote `staging` to `production` after release approval and coherent DB/filestore backup; tag the reviewed release.
5. Deploy the exact reviewed commit using environment-specific secrets/config. GitHub push does not deploy automatically.

Merge commits are enabled to preserve promotion ancestry. Avoid squash/rebase when promoting environment branches. Emergency changes should still pass staging; any exceptional hotfix must be backported to develop/staging before the next promotion.

## Runtime separation (important)

Current local 8069 and 8070 services have separate databases but **share the original source directory** `/home/jimmy/projects/somot-erp`. Branch creation alone does not isolate their running code. Do not switch that live directory between branches or treat it as a development checkout.

Independent Git worktrees are prepared under `/home/jimmy/projects/somot-erp-environments/{production,staging,develop}`. These are source-only checkouts, not running deployments. Each future runtime needs its own checkout, pinned upstreams, virtual environment, config, DB role/database, data_dir/filestore, ports, logs and workers. Do not reuse production credentials/data for development. Neutralize staging outbound mail, integration writes and scheduled jobs by default.

The original running checkout remains unchanged. Moving services to these paths requires a separate controlled deployment with backup and smoke checks. GitHub environment metadata/restrictions and branch protection depend on the organization's GitHub plan; inspect actual settings rather than assuming protection exists.

## Verified GitHub settings (23 November 2026)

Repository is private; default branch is develop. GitHub Environments production/staging/develop each restrict deployment branches to their matching name. No deployment secrets/workflows are installed. Branch protection PUT returned HTTP403 (private repository plan limitation) on all three branches, so PR/check requirements are documented/checked by CI but not server-enforced. Keep the repository private; obtain an eligible GitHub plan to enable mandatory PRs/checks and block direct/force pushes. Production worktree is detached; original live checkout retains the production branch.

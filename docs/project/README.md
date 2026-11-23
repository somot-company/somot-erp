# So Mot ERP — project control
Updated: 2026-11-17 (Asia/Manila).

Read STATUS.md, BACKLOG.md and ROLLOUT.md before starting work. Update them after meaningful changes, tests or decisions. These files preserve project context; conversation memory alone is not the project record.

- STATUS.md: observed state, limitations and decisions.
- BACKLOG.md: outstanding work and acceptance criteria.
- ROLLOUT.md: proposed dates, responsibilities and release gates.
- HANDOFF.md: technical entry points and safe working practices.

The user approved creating these documents and a baseline backup. The rollout dates are targets awaiting team availability and Peter's confirmation. Completion claims must be supported by checks; implementation is not user acceptance.

- FORM_STRUCTURE_STANDARD.md: approved popup information-structure standard and Trial Balance stepper pilot.


## Staging production snapshot — 2026-11-23
Staging is now a neutralized production snapshot, PostgreSQL 18:5433, with independent filestore, admin password and blocked outbound connectivity. See [STAGING_REFRESH_20261123.md](STAGING_REFRESH_20261123.md). This supersedes earlier clean-staging/PG16 descriptions; production remains unchanged.

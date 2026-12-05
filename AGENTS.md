# So Mot ERP working instructions

Before substantive work, read docs/project/README.md, STATUS.md, BACKLOG.md and ROLLOUT.md. Consult HANDOFF.md for technical entry points. Treat these as persistent project context, while checking current code and runtime evidence.

Keep the production-readiness plan active when working on UX/UI. New UI requests do not silently replace rollout tasks. Add requested work to the backlog; update status, tests, limitations and next steps after meaningful work. Distinguish implemented, verified and business-accepted states.

Follow the user’s current authorized scope. Do not infer permission to deploy, delete data or restructure companies from a backlog entry. Avoid core edits and preserve access rights and accounting behavior during visual changes. Never write secrets into documentation or Git.

The target rollout is 1 December 2026, subject to acceptance gates in ROLLOUT.md. Payroll preview is not accounting posting; unfinished authentication, master data, opening balances and recovery validation must remain visible.

## Local-first UI workflow

Iterate and verify UI changes on local UAT (8070) first. Deploy an approved batch to staging only after the owner reviews and approves it, unless the owner explicitly requests a staging-first exception. Production deployment is separate. Keep mobile-only changes scoped below 768px and preserve desktop behavior.

# Proposed rollout — target 1 December 2026
Dates are targets, not promises. Hosting estimate: 3–5 working days after server, DNS and access are supplied. If prerequisites slip, replan UAT rather than remove checks.

| Start | Due | Work / deliverable | Responsible | Confirmer |
|---|---|---|---|---|
| 17 Nov | 18 Nov | Release-one scope, issue list and owners | Jimmy + assistant | Peter |
| 18 Nov | 20 Nov | Private Git; isolated test hosting, DNS/TLS | Jimmy + assistant | Admin/Peter |
| 19 Nov | 23 Nov | Production preparation, authentication, notifications, backup/restore | Jimmy + assistant | Admin |
| 18 Nov | 23 Nov | Pantry products/units/packaging/prices/priority BOMs | Lorie, Louis, Ronalyn + Jimmy | Business leads + accounting |
| 20 Nov | 23 Nov | Named accounts and role/branch access | Jimmy + assistant | Department leads |
| 23 Nov | 26 Nov | End-to-end UAT: Pantry, pilot branch, Ayala, accounting | Jimmy + department leads | Chief accountant + leads |
| 24 Nov | 24 Nov | Pantry training, after test environment is available | Jimmy; Ronalyn/Lorie/Louis | Pantry lead |
| 25 Nov | 25 Nov | One cashier champion per branch, practical session/Meet | Jimmy | Branch managers |
| 26 Nov | 26 Nov | Bills, reconciliation, payments and petty cash training | Jimmy + accounting/treasurer | Chief accountant |
| 27 Nov | 27 Nov | HR payroll training; SOPs; go/no-go review | Jimmy, Phil, chị Hoa | HR/accounting/Peter |
| 23 Nov | 27 Nov | Opening templates, encoder assignments, asset register preparation | Jimmy + accounting | Chief accountant |
| 30 Nov | 30 Nov | Closing counts and signed opening balances | All units + assigned accounting encoders | Unit leads + chief accountant |
| 30 Nov evening | 1 Dec morning | First live orders; Pantry live fulfilment | Cashiers + Pantry | Operating leads |
| 1 Dec | 7 Dec | Daily support, reconciliation and issue review | Jimmy + assistant + leads | Peter/accounting |

Kitchen performs counts and requests; cashiers initially encode Inventory & Order. Assign accounting support before 30 Nov; Jimmy cannot encode all units alone overnight. Arrange staffing for 30 Nov (Philippines holiday).

## Cutover checklist
- November closing inventory becomes December beginning inventory, with quantities AND approved values.
- Import old unpaid supplier bills, internal dues, undeposited cash, pending card/delivery receipts without recognizing November revenue/expenses again in December.
- Replenish petty cash where actually paid; opening balance must reflect real cash, not a target fund limit.
- Assets with incomplete accounting parameters remain pending approval; document P&L impact.
- Freeze noncritical UI/features after 27 Nov. Back up before cutover and retain rollback procedure.

## Go-live gates
- No unresolved blocker or unexplained accounting difference.
- Permissions verified using real role accounts.
- Database + filestore restoration proven.
- Staff can complete their practical workflows.
- Chief accountant signs opening balances and P&L mappings; Peter confirms launch.
- Production contains approved master data and balances, no UAT/mock transactions.


### 2026-11-20 — isolated local UAT
Created neutralized somot_uat_20261120 on port 8070, full five-branch UAT batch; see UAT_20261120.md. 29 exact bank/source pairs verified, 21 tagged posted entries balanced; cron/mail disabled. Local UAT only, no production/public rollout gate changed. Payroll import canonicalizes hyphen variants in Office/Pantry company mapping; verified by seven-unit synthetic imports.


### 23 Nov — Main module synchronization authorized
Main addons synchronized and Payment Proof installed; only approved receiving-bank/channel configuration copied. No UAT transactions or balances migrated. Database/filestore backup retained. Main HTTP/schema/API smoke checks passed. This does not satisfy opening-balance, restoration, staff-access training or business acceptance gates. Staff channel membership remains to be assigned by administrator.


### 2026-11-23 — Browser branding (local UAT)
SO MOT favicon, tab fallback, app name and green #005640 browser/PWA chrome implemented in somot_theme through inherited QWeb/controllers and native title-service wrapper. Action titles/unread counters preserved. Local UAT DB+filestore backed up; theme upgrade and web/proof service restart passed. Live login title/favicon, manifest name/colors and icon HTTP checks passed; JS action/counter regression passed. Installed browser apps may cache previous identity until reopened/updated. Production/staging deployment and visual acceptance remain pending; no business data or SMTP changed.


### 2026-11-23 — Owner-edited invitation template
Captured local UAT auth_signup.set_password_email body into somot_theme/data/new_user_invite.xml, retaining user-specific signup URL, native validity, company logo, workspace URL and login fields. Theme declares auth_signup dependency; explicit template write updates the existing native noupdate template on module upgrade. Subject and sender left as configured. No invitation/test user created or mail sent by deployment. Production record backup and rendering acceptance required.

- Invitation v2: refreshed from owner local UAT edits, preserving inviter/company, signup validity, dynamic accept link, workspace and login links. Template-only update; no sender/subject, user or financial data changes.


### 2026-11-24 — In-place reconcile bank switching
Replaced full action.doAction bank navigation and cosmetic fade with native WithSearch context/domain update and one awaited model load. Server journal validation and company access retained; dirty accounting forms save through native guard; failed save cancels switch. Existing shell/filter DOM remains mounted, query/date/status filters retained, prior-bank interaction blocked while pending, failure restores prior search and bank label. Regression covers single load, preserved context/filters, failure and unsaved-form guards. Browser staging acceptance pending; production unchanged.


### 2026-11-24 — Mobile menu staging pilot
Owner requested staging for phone review, superseding local-UAT-first for this UI change. Below768px only: omit native Odoo AppsMenu, hide duplicate top custom toggles and render one SO MOT bottom-right Menu button outside navbar containing blocks. It dispatches existing app/sidebar toggle events with safe-area offsets and correct expanded/controls labels. Desktop DOM/styles unchanged except an inactive component registration; no mobile stylesheet rules outside the breakpoint. Production/local UAT deployment not authorized for this change. Staging visual review pending.


### 2026-11-24 — Mobile bottom navigation staging pilot
Owner accepted replacing floating Menu with fixed four-item bottom navigation: Menu, native Messages, native Activities/Tasks and Account. Mobile header omits those duplicated native systray entries, retains other native items (e.g. active calls), and adds native action-history Back. Account sheet hosts native company/user menus; no permission or data model changes. Native unread/activity counters preserved. All styles below768px; action content reserves dock+safe-area height. VisualViewport/focus hides dock for software keyboard; desktop DOM excludes dock and native desktop items remain. Component routing/keyboard/desktop tests and SCSS compile pass; staging phone acceptance pending.


## CWH custodian funding, 14 December 2026
See [funding policy and rollout](CWH_FUND_SOURCES_20261214.md). Deployed production after 8 passing runtime tests and CI. Ledger fingerprints unchanged; batches 29/30 remain Draft. Actual funding/personally advanced amounts require review before submission (PHP40,776 source gap).


## Owner-authorized CWH historical cutover
The previous Draft hold is superseded by the owner: settle all old CWH batches including PC-00030; start a fresh empty batch with PHP30,000. See [cutover scope and verification](CWH_COMPANY_CUTOVER_20261214.md). Completed production: PC-00029/30 done, 8 bills Paid, 18 manual costs posted, fresh empty PC-00031 with PHP30,000 available and zero pending. 12 workflow cases and CI passed. Owner-authorized historical company-paid settlement; no duplicate bank movement or opening.

# Technical handoff

ERP: /home/jimmy/projects/somot-erp (WSL Ubuntu)
Odoo: 19; database: somot_erp; service: user somot-odoo.service.
Python: venv-odoo19/bin/python; entry: odoo/odoo-bin; config: config/odoo.conf.
Custom addons: custom-addons/; OCA: oca/.

Custom modules: somot_theme, somot_cash_dashboard, somot_revenue_control, somot_bank_import, somot_payroll_import, somot_petty_cash, somot_branch_inventory_order, somot_inventory_closing, somot_mrp_costing, somot_supplier_portal.

- Inspect current source and applicable AGENTS.md before changes; historical notes are not proof of current behavior.
- Extend custom modules; avoid Odoo/OCA core edits. Preserve native actions, access rules and company context.
- Validate module upgrades, service health and relevant behavior. Static asset compilation alone is not visual acceptance.
- User provides browser screenshots for visual QA. Record what was actually tested and any limitations.
- Use coherent database + filestore backups before risky changes. A backup archive check is not a restore drill.
- Never expose credentials or commit config secrets, ADC, database, filestore, logs or backups. Future Git setup must include reviewed exclusions.
- No automatic production push, data cleanup or company restructure is authorized by these documents.

Current login: somot_theme/views/login.xml, static/src/scss/login.scss; text left, cropped animated illustration right; native Login form revealed by details control. Nunito remains the selected font.

Contabo staging host/runtime/backup evidence: CONTABO_STAGING_20261123.md. Use somot-admin key + sudo for routine operations. Production hostname is maintenance only. Secrets remain outside Git; do not copy UAT data into production.

Configured main now runs on Contabo erp.somot.work; see PRODUCTION_MIGRATION_20261123.md. Local somot_erp is frozen fallback, services disabled to avoid split-brain. Authoritative application work should use server after owner acceptance; do not restart old main cron/proof workers concurrently. Production PG18:5433, staging PG16:5432; use matching versioned backup tooling.


### 2026-11-23 — Browser branding (local UAT)
SO MOT favicon, tab fallback, app name and green #005640 browser/PWA chrome implemented in somot_theme through inherited QWeb/controllers and native title-service wrapper. Action titles/unread counters preserved. Local UAT DB+filestore backed up; theme upgrade and web/proof service restart passed. Live login title/favicon, manifest name/colors and icon HTTP checks passed; JS action/counter regression passed. Installed browser apps may cache previous identity until reopened/updated. Production/staging deployment and visual acceptance remain pending; no business data or SMTP changed.

- Browser favicon follow-up: preserve source logo alpha on transparent canvas; installed-app icons retain solid white background. Favicon URL version bumped to invalidate cache.

- Desktop titlebar follow-up: installed-app PNG icons now also preserve transparent alpha; manifest icon URLs and Apple touch icon bumped to v2. Existing installed applications may require browser-driven icon refresh or reinstallation. Supersedes solid app icon note.


### 2026-11-23 — Owner-edited invitation template
Captured local UAT auth_signup.set_password_email body into somot_theme/data/new_user_invite.xml, retaining user-specific signup URL, native validity, company logo, workspace URL and login fields. Theme declares auth_signup dependency; explicit template write updates the existing native noupdate template on module upgrade. Subject and sender left as configured. No invitation/test user created or mail sent by deployment. Production record backup and rendering acceptance required.

- Invitation v2: refreshed from owner local UAT edits, preserving inviter/company, signup validity, dynamic accept link, workspace and login links. Template-only update; no sender/subject, user or financial data changes.


### 2026-11-24 — In-place reconcile bank switching
Replaced full action.doAction bank navigation and cosmetic fade with native WithSearch context/domain update and one awaited model load. Server journal validation and company access retained; dirty accounting forms save through native guard; failed save cancels switch. Existing shell/filter DOM remains mounted, query/date/status filters retained, prior-bank interaction blocked while pending, failure restores prior search and bank label. Regression covers single load, preserved context/filters, failure and unsaved-form guards. Browser staging acceptance pending; production unchanged.


### 2026-11-24 — Mobile menu staging pilot
Owner requested staging for phone review, superseding local-UAT-first for this UI change. Below768px only: omit native Odoo AppsMenu, hide duplicate top custom toggles and render one SO MOT bottom-right Menu button outside navbar containing blocks. It dispatches existing app/sidebar toggle events with safe-area offsets and correct expanded/controls labels. Desktop DOM/styles unchanged except an inactive component registration; no mobile stylesheet rules outside the breakpoint. Production/local UAT deployment not authorized for this change. Staging visual review pending.


### 2026-11-24 — Mobile bottom navigation staging pilot
Owner accepted replacing floating Menu with fixed four-item bottom navigation: Menu, native Messages, native Activities/Tasks and Account. Mobile header omits those duplicated native systray entries, retains other native items (e.g. active calls), and adds native action-history Back. Account sheet hosts native company/user menus; no permission or data model changes. Native unread/activity counters preserved. All styles below768px; action content reserves dock+safe-area height. VisualViewport/focus hides dock for software keyboard; desktop DOM excludes dock and native desktop items remain. Component routing/keyboard/desktop tests and SCSS compile pass; staging phone acceptance pending.

- 2026-11-24: Mobile chat inset fix: dock reserves 10px extra bottom padding plus iOS safe area; portalled mobile ChatWindow explicitly ends above dock with a shrinkable scroll area and non-shrinking composer. Local UAT only; phone visual/keyboard acceptance pending. Desktop and production/staging unchanged.

- 2026-11-24: Local UAT backend viewport-fit=cover and iOS standalone capable/black-translucent metadata added. Standalone mobile status-safe-area painted SO MOT green; navbar and fixed Messages offsets reserve safe-area top. Existing manifest standalone retained. Combined QWeb arch, Sass compile and mobile navigation regression pass. Real iPhone acceptance pending; no staging/production deployment.

- 2026-11-24: Follow-up iOS status-color fix on local UAT only: Apple install metadata now inherited by login and scoped installer, all three viewports include cover. Standalone root/header and manifest launch background use #005640, content remains white. Combined views, Sass and navigation regression pass; iPhone visual acceptance pending. Staging not yet updated.

- 2026-11-24: Owner revised mobile treatment: removed fixed green status overlay/root/header overrides, preserving translucent Apple status mode and safe-top spacing. Green bottom dock with white existing Icons8 Pulsar Line assets, 64px plus safe inset (extra bottom gap reduced); mobile client bounded to dynamic viewport. Native messages/tasks controls and counters retained. Local only; Sass/XML/navigation checks pass; real iPhone bottom-gap/keyboard acceptance pending.

- 2026-11-24: Owner clarified duplicate footer: mobile MessagingMenu sub-tabs moved to top via flex order, icons hidden, active green underline/text, removed native iOS pb-4 footer padding. App notebook sub-tabs share text-only green-underlined style; global bottom dock retained. Mobile-only local UAT; CSS compile/navigation regression pass. Staging and actual phone acceptance pending.

- 2026-11-24: Mobile tabs revised to color-only active state (no underline/outline/pseudo border); top subnav separator removed. Native back button ordered first before navbar title. Local UAT only; Sass and mobile navigation checks pass; screenshot acceptance pending.

- 2026-11-24: Mobile Menu replaced by Apps floating text-only two-column grid. Uses native authorized menu list/scoped-PWA restriction and first native action selection, closes after navigation/outside click/Escape, single busy guard. No desktop changes. Local XML/Sass and updated scoped-grid/native-navigation regression pass. Staging and real-device acceptance pending.

- 2026-11-24: Mobile Apps grid revised to three columns with existing desktop launcher icon mapping reused directly; 58px icons above two-line names. Translucent blurred floating panel, 26px corners and shadow. Local only; XML/Sass/navigation checks pass, visual acceptance pending.

- 2026-11-24: Apps mobile now uses single horizontal scroll-snap rail in rising glass panel. Current app centers on open; distance-to-center scales icons continuously via one animation frame per scroll; center focus does not navigate, tap selects native app. Native permissions/scoped app handling retained. Reduced-motion disables transitions/entrance. Local XML/Sass plus center-emphasis/no-autonavigation/native-selection regression pass. Device visual acceptance and staging deployment pending.

- 2026-11-24: Fixed mobile blank-client regression caused by unsupported Owl t-on-scroll.passive modifier; replaced with t-on-scroll. Reproduced original failure with actual bundled Owl compiler in temporary jsdom harness and verified corrected template compiles. Added supported-event-modifier regression guard, navigation checks pass, HTTP200 serves corrected XML. Local service restarted; user reload/visual confirmation pending. No staging/production change.

- 2026-11-24: Mobile dock now five equal slots Messages/Tasks/Apps/Company/Profile. Apps centered, native company and profile components in independent sheets. Apps panel title/close header removed; backdrop/Escape/toggle close retained. Circular rail uses five bounded copies and equivalent-position recentering; single scoped app does not repeat. Regression verifies both recenter directions, unique keys, no auto-navigation and split sheets; real bundled Owl compile + XML/Sass pass. Local UAT only; real-device momentum/visual acceptance pending.

- 2026-11-24: Removed remaining Apps rail panel background, blur, border/shadow and backdrop dimming per owner clarification. Only icons/names remain above content; transparent outside-click surface retained. Local UAT only, CSS compile passes.

- 2026-11-24: Mobile stability follow-up local only: Apps closes on actual controller identity change rather than every UI-UPDATED event; touch-focus no longer triggers smooth recenter (keyboard arrows remain). Dock and overlay bottom offsets measured against VisualViewport on resize/scroll/pageshow/focus/UI updates; viewport height CSS synced; zoom ignored and cleanup included. Regression simulates same-page update retaining rail, actual navigation closing it, and changing 44px viewport gap; native rail tests, bundled Owl compile and Sass pass. Actual iPhone acceptance pending; staging unchanged.

- 2026-11-24: Owner screenshots show previous viewport compensation failed on iPhone. Local revision removes measured dock-bottom feedback; root background paints lower safe area green and Home root green; installed app uses same-width unzoomed physical screen height only without keyboard, absolute dock in that canvas; Safari retains visible viewport. Home logo gains safe-top padding. Tests distinguish browser/standalone/keyboard canvas sizes; Owl/Sass checks pass. This remains a candidate fix, not verified on iPhone; iOS version requested. Staging unchanged.

- 2026-11-24: iOS26.5 Apps rail jitter local revision: do not recenter while finger/momentum scrolls; normalize equivalent copy after 180ms scroll-idle, cancel timer during gesture/close. Center emphasis is non-reactive DOM updates in RAF with all geometry reads batched before style writes. Removed lagging CSS scale transition. Regression verifies no scroll offset/state mutation during scroll and no recenter during touch, then correct wrap at idle. Owl/Sass/nav checks pass; iPhone smoothness acceptance pending, staging unchanged.

- 2026-11-24: iOS-only resting rail flicker reported while Android stable. Local candidate removes native mandatory scroll-snap and persistent will-change/opacity layers across duplicate icons. Icon scales quantized/cached in WeakMap: repeated stationary calls perform zero style writes; emphasis remains non-reactive. Circular recenter limited to outer guard copies0/4 after idle, avoiding normal1/3 travel resets. Regression verifies stationary no-write behavior and both edge wraps; Owl/Sass pass. No real iPhone verification or staging deployment yet.

- 2026-11-24: Owner approved unified Messages mobile behavior. Dock button navigates native Discuss menu instead of rendering MessagingMenu dropdown; existing unread mail.store counter retained. Inside Discuss, close open mobile chat windows and return to chat list; already at list no navigation/reload. Async guard, desktop early return. Regression covers outside-app route, conversation return, repeated-list tap, unread count and desktop guard; real Owl template compile passes. Local UAT only; phone acceptance/staging pending.

- 2026-11-24: Mobile app header shows current app icon/name after left Back, hides duplicate right-side breadcrumb. Authorized native app sections rendered as text-only horizontal top row when >1 leaf; native menu selection reused, active green color only. Mobile content/chat offsets reserve row; Home hides it. Desktop aside remains unchanged. Bundled Owl header/subnav compile, mobile regressions and Sass pass. Local only; real iPhone acceptance/staging pending.

- 2026-11-24: Mobile dock icons28px with unified 28px icon/18px label rows; active yellow #fed350 bold800 with no fill, native Messages/current and Tasks/expanded selectors included. Header app icon/name aligned; action title/right breadcrumb hidden and app name allowed available width/wrap. Local only; Sass/navigation checks pass, visual acceptance pending.

- 2026-11-24: Mobile Messages highlight no longer follows Discuss underlying page while another dock destination is selected. Tests cover Profile/Apps/Tasks suppressing Messages active and tapping Messages restoring it. Mobile header now structurally renders only app identity icon/name; desktop breadcrumb template and portal omitted on mobile rather than CSS hiding, desktop unchanged. No 145px title cap in new mobile class. Native Owl mobile/header compile, nav regressions and Sass pass. Local UAT only, phone acceptance pending.

- 2026-11-24: Found remaining right-hand mobile title in native web.ControlPanel Breadcrumbs t-portal to .o_navbar_breadcrumbs (separate from custom desktop breadcrumb). Added mobile condition to that native branch plus mobile-only target hiding. Confirmed on actual local UAT Inventory PWA window after reload: header now shows Inventory + Back, no Inventory Overview in navbar; screenshot/AX verified. Desktop branch retained; staging unchanged.

- 2026-11-24: Fixed invisible mobile header icon caused by legacy .somot-header-apps img brightness/invert filter. New mobile identity img overrides filter:none/opacity1; icon-name gap6px and Back width32px with no extra trailing margin. Mobile-only local; Sass passes, staging unchanged.

- 2026-11-24: Owner reported unintended zoom after edge-to-edge change. Restored native user-scalable=no and maximum-scale=1 while retaining viewport-fit=cover for backend/login/scoped installer. Local combined views verify exactly one viewport tag and all constraints. Browser/OS may override zoom limits; on-device confirmation pending. Staging unchanged.

- 2026-11-24: Owner reports mobile subnav overlaps app header. Replaced fixed subnav with non-shrinking normal-flow row below navbar, removed duplicate action padding; explicitly reserves56px+safe-top navbar height and overrides legacy revenue header height. Bundled with restored no-zoom viewport for owner-authorized staging deployment.

- 2026-11-24: Discuss mobile duplicated generic app sections and native messaging tabs. Generic top sections now omitted for mail.action_discuss; native Notifications/Chats/Channels/Starred retained. Other actions (including administration views) and desktop retain app navigation. Native Owl/header and mobile regression pass; local only, staging pending.

- 2026-11-24: Added native Dropdown/DropdownItem overflow next to Discuss title on mobile chat action. Populates from existing authorized current-app menu tree, native selectMenu routing, no hardcoded permission expansion. Nunito700/16 system popup style and native outside-click/Escape dismissal; generic duplicate app row stays hidden only on Discuss action, administration pages retain normal navigation. Local Owl/mobile/Sass checks pass; staging and phone acceptance pending.

- 2026-11-24: Owner approved mobile spacious canvas/header green treatment and staging trial. Header through section/messaging tabs #005640, white icons/text and yellow active labels. Outer action/controller/content/control-panel/form sheet frames lose mobile margins/radius/shadow; form keeps12px readable inset. Desktop/card/dialog styles retained. Includes Discuss single-row/options overflow. Owl/mobile/Sass checks pass; phone acceptance pending.

- 2026-11-24: Owner requested softer mobile green bars: 18px lower corners on top navigation boundary, 18px upper corners on bottom dock, subtle directional shadows and6px content spacing. Header+app tabs treated as one surface (header corners suppressed when tabs present); native Discuss tabs styled same. Local-only Sass/navigation checks pass; desktop/staging unchanged.

- 2026-11-24: Mobile dock gains10px additional top space (14px padding, height74px+safe inset) so icons do not touch rounded green edge. Generic breadcrumb/app tabs separated from header with6px vertical/8px horizontal margin and independent14px radius; header retains18px lower corners. Overlay subnav reservation includes margins56px. Local only; Sass/navigation pass.

- 2026-11-24: Owner approved breadcrumb/app/message tabs on white with green text and active full-round green pill/white text, together with separated tab row, rounded green header/dock, subtle shadows and14px dock top padding. Mobile-only local checks pass; staging deployment authorized, desktop unchanged.

- 2026-11-25: Mobile navigation revised to floating green pill with10px side inset,74px pill height,10px+bottom-safe-area external gap, full999px corners and subtle shadow. Safe-area padding moved outside pill, with reservation variable shared by overlays/content; no navigation backing plate. Home canvas extends under pill instead of action-manager bottom band. Header returns light #f8f9fa with dark text/native-color app icon; white section tabs/active pills retained. Local Sass/mobile regressions pass, phone acceptance/staging pending; desktop unchanged.

- 2026-11-25: Removed action-manager bottom padding backing strip behind floating pill; move reservation into scrollable content/message list so content extends under navigation. Header wrapper/native bar transparent with no shadow/border/radius, app/back/overflow icons dark green. Nav white/yellow retained. Local Sass/navigation checks pass; screenshot/phone acceptance pending, staging unchanged.

- 2026-11-25: Owner supplied exact mobile pill dimensions:54px height,#1e1f20 background,9999px radius,14px side inset,8px+safe-bottom gap,inner0/10/0/16 padding. Existing5 destinations kept evenly flexed with44px controls,24px icons and10px labels to fit54px. Shared reserved height adjusted for chat overlays/content. Local Sass/mobile regression pass; staging unchanged.

- 2026-11-25: Pill visual refinement: SO MOT green rgba(0,86,64,.8),60px backdrop blur (WebKit prefix),1px white gradient rim brightest lower-left via non-interactive masked pseudo-element.54px size/spacing retained. Local Sass passes, staging unchanged.

- 2026-11-25: Final owner-approved mobile pill trial:54px height,14px side inset,8px+bottom safe area gap,fully transparent fill,9px backdrop blur,1px directional white rim brightest lower-left; dark-green icons/labels and bold active. Native navigation and Sass checks pass. Staging deployment authorized, desktop/production unchanged; physical-phone contrast/smoothness pending.

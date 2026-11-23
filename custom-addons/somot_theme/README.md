# SO MOT Theme for Odoo 19

Green #174D38, gold #E9B949, cream #F7F6F0; Nunito variable font hosted locally.
The SO MOT wordmark is text, pending the official logo asset.
No business records or access rules are changed.

Install: stop Odoo, then run from the project directory:
venv-odoo19/bin/python odoo/odoo-bin -c config/odoo.conf -d somot_dev -i somot_theme --stop-after-init --no-http
Restart Odoo and hard refresh the browser.
To revert, uninstall SO MOT Theme from Apps and refresh.
Font license: static/src/fonts/OFL.txt (SIL Open Font License).


Shell layout (phase 1)
----------------------
A light native header and 220px pale-green sidebar replace horizontal section
navigation visually. Menus and application switching use Odoo's menu/action services
and loaded permission-filtered menu tree. The native company selector, systray and
user menu remain in NavBar. Collapse preference is local to the browser. On mobile
the sidebar is a drawer, closed by Escape/backdrop or successful navigation. Scoped
PWA apps retain their app scope. Fullscreen/unmount removes shell body classes;
print removes sidebar gutters. No list/form/control-panel styles are changed by
shell.scss. The phase is entirely within somot_theme; the revenue modules and
business data are not modified. Tests compile/mount OWL in a local DOM simulation;
this does not substitute for visual validation in a live user browser.


Enterprise navigation shell (phase 2)
------------------------------------
Odoo 19 Community: web.WebClient, web.NavBar and the existing menu/action/command
services are extended in somot_theme only. No Odoo core or business model changes.
The primary toolbar retains the native company switcher, systray and avatar. Native
application section menus are moved intact to a 42px secondary navbar in the same
NavBar component; native appSubMenus refs, adaptation/More menu and action context
are retained. Search opens command.openMainPalette (the native Ctrl+K palette).

Sidebar is 232px expanded / 64px collapsed and uses permission-filtered native
application definitions. Workspace/System grouping does not add applications.
Outline SVG glyphs require no icon package. Accessible labels, focus rings and
keyboard/hover tooltips are supplied. Scope-aware PWA apps remain scoped. Mobile
uses a 60px header, app drawer and the native mobile section-menu controls.

Be Vietnam Pro fonts are locally hosted under OFL; typography and tokens are
scoped to navigation and its dropdowns. Existing backend.scss, variables.scss,
fonts.scss and login styles remain unchanged. Page content remains native; only
the main frame gutters account for sidebar width. Fullscreen/print remove those
gutters. Verification covers real Odoo template inheritance and OWL compilation,
mounted sidebar interactions in JSDOM, app filtering, tooltips, command palette,
responsive state transitions, and asset compilation. Live visual inspection is
left to the user at their request.

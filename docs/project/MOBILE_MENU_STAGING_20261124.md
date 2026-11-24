# Mobile menu staging pilot — 24 November 2026

Owner requested changes only on narrow/mobile screens and explicitly selected staging for phone review. PR31/32 passed isolated checks and promotion policy. Staging source 98a00f24b4491099ef2a8440c9e4c2edb60a2260 deployed by checksum-verified incremental Git bundle after coherent staging DB+filestore backup. Assets-only source update; no module data upgrade or business-record change. Web/proof/egress services are active. Production remains 9c53d7c; local UAT not changed.

Below 768px, native Odoo AppsMenu is not rendered. Existing duplicate top SO MOT toggles are hidden by a mobile-only stylesheet. One SO MOT Menu pill appears bottom-right with 52px tap area, safe-area offsets, green #005640 and Nunito70016. It dispatches the existing secondary-navigation or applications-sidebar event and reflects open/close state. It is hidden while a modal dialog is active. The button lives outside navbar backdrop-filter containing blocks so its fixed position follows the viewport.

Desktop preserves existing native/custom navigation rendering and positioning: the floating component renders only when ui.isSmall, and all new CSS rules are enclosed by max-width767px. Unit regression checks routing, open/close state, ARIA, desktop no-op and scope; SCSS compile and source checks passed. Staging HTTPS login, loaded JS and compiled CSS returned200 with the new mobile assets present. Actual device visual acceptance is for the owner to confirm; no claim of on-device screenshot testing.

Existing installed PWA/browser caches may require closing/reopening or reload. Staging remains neutralized with BasicAuth and outbound guard; no production deployment was made.

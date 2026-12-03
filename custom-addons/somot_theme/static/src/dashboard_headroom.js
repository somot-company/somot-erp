/** @odoo-module **/

// Smart immersive headroom for the 3 executive dashboards ONLY:
// - Central Ware House (.sm-cwh-dashboard)
// - Financial Overview (.somot-cash-overview.sm-finance-v2)
// - So Mot Revenue Overview (.sm-revenue-workspace)
// Other Odoo screens remain completely unchanged.

const DASHBOARD_SEL =
    ".sm-cwh-dashboard, .somot-cash-overview.sf-v3-dashboard, .somot-cash-overview.sm-finance-v2, .sm-revenue-workspace";
const MAIN_SCROLLER_SEL =
    ".sm-cwh-dashboard, .sm-revenue-workspace, .o_kanban_renderer, .o_content, .o_action_manager";
const IGNORE_SCROLLER_SEL =
    ".cwh-distribution-list, .sc-table-wrap, .sm-revenue-table-scroll, .o-dropdown--menu, .dropdown-menu, .sm-glass-picker-menu, .modal";
const OPEN_OVERLAY_SEL =
    ".o-dropdown--menu, .dropdown-menu.show, .sm-glass-picker-menu, .somot-app-popover";
const HEADER_FOCUS_SEL =
    ".o_main_navbar, .sm-dashboard-control-header, .sm-revenue-toolbar";

const lastScrollMap = new WeakMap();
let syncScheduled = false;

function isDesktop() {
    return window.matchMedia && window.matchMedia("(min-width: 768px)").matches;
}

function hasActiveDashboard() {
    const body = document.body;
    if (!body || body.classList.contains("somot-workspace-home")) {
        return false;
    }
    const mgr = document.querySelector(".o_action_manager");
    return Boolean(mgr && mgr.querySelector(DASHBOARD_SEL));
}

function syncImmersiveState() {
    syncScheduled = false;
    const body = document.body;
    if (!body) {
        return;
    }
    const active = isDesktop() && hasActiveDashboard();
    const wasActive = body.classList.contains("somot-dashboard-immersive");
    if (active && !wasActive) {
        body.classList.add("somot-dashboard-immersive");
        body.classList.remove("somot-dash-header-hidden", "somot-dash-header-revealed");
    } else if (!active && wasActive) {
        body.classList.remove(
            "somot-dashboard-immersive",
            "somot-dash-header-hidden",
            "somot-dash-header-revealed"
        );
    }
}

function scheduleSync() {
    if (syncScheduled) {
        return;
    }
    syncScheduled = true;
    requestAnimationFrame(syncImmersiveState);
}

function isHeaderInteractive() {
    if (document.querySelector(OPEN_OVERLAY_SEL)) {
        return true;
    }
    const activeEl = document.activeElement;
    if (activeEl && activeEl !== document.body && activeEl.closest(HEADER_FOCUS_SEL)) {
        return true;
    }
    return false;
}

function onScrollCapture(event) {
    const body = document.body;
    if (!body || !body.classList.contains("somot-dashboard-immersive") || !isDesktop()) {
        return;
    }
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
        return;
    }
    if (target.closest(IGNORE_SCROLLER_SEL) || !target.matches(MAIN_SCROLLER_SEL)) {
        return;
    }
    // Verify this scroller actually contains (or is) one of the 3 dashboards.
    if (!target.matches(DASHBOARD_SEL) && !target.querySelector(DASHBOARD_SEL)) {
        return;
    }

    const y = target.scrollTop;
    const prev = lastScrollMap.has(target) ? lastScrollMap.get(target) : y;
    const delta = y - prev;
    lastScrollMap.set(target, y);

    if (y <= 16) {
        body.classList.remove("somot-dash-header-hidden", "somot-dash-header-revealed");
        return;
    }
    if (isHeaderInteractive()) {
        body.classList.remove("somot-dash-header-hidden");
        body.classList.add("somot-dash-header-revealed");
        return;
    }
    if (delta > 8 && y > 56) {
        body.classList.add("somot-dash-header-hidden");
        body.classList.remove("somot-dash-header-revealed");
    } else if (delta < -8) {
        body.classList.remove("somot-dash-header-hidden");
        body.classList.add("somot-dash-header-revealed");
    }
}

function initDashboardHeadroom() {
    if (window.__somotDashboardHeadroomInit) {
        return;
    }
    window.__somotDashboardHeadroomInit = true;
    window.addEventListener("scroll", onScrollCapture, { capture: true, passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });
    const observer = new MutationObserver(scheduleSync);
    const startObserve = () => {
        if (document.body) {
            observer.observe(document.body, { childList: true, subtree: true });
            scheduleSync();
        }
    };
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startObserve, { once: true });
    } else {
        startObserve();
    }
}

initDashboardHeadroom();

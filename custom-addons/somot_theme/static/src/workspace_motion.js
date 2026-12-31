/** @odoo-module **/

import { onMounted, onPatched, onWillPatch, onWillUpdateProps, onWillUnmount } from "@odoo/owl";
import { useBus } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { ListRenderer } from "@web/views/list/list_renderer";
import { active, trackMotion, trial } from "./interaction_motion";
import { controllerMotionKey, playPageReveal, cancelAll, workspaceSpring } from "./page_motion";
import { RevenueSecondaryNav } from "./secondary_nav";
import { captureTableSnapshot, playTableRowFlip, cancelRowAnimations } from "./table_row_motion";

// Only a change in the list query qualifies. Selection, typing, saves and
// background updates with the same query must not restart the row entrance.
function listKey(list) {
    return JSON.stringify([list.offset, list.limit, list.orderBy, list.groupBy, list.domain]);
}

function buildRecordKeyMap(list) {
    const map = new Map();
    for (const rec of list?.records || []) {
        if (rec?.id && rec?.resId) {
            map.set(rec.id, "r:" + rec.resId);
        }
    }
    return map;
}

function useListMotion(renderer) {
    const running = new Set();
    let previous;
    let lastKeyMap = new Map();
    let pendingSnapshot = null;

    function snapshotCurrent() {
        const table = renderer.tableRef.el;
        const list = renderer.props.list;
        if (!active() || !table || list !== list.model.root || list.model.useSampleModel) return;
        if (table.closest(".o_dialog,.o_account_reconcile_oca,.o_field_x2many")) return;
        const tbody = table.tBodies?.[0];
        if (!tbody) return;
        // Use the previously settled datapoint->resId map so in-place list.records reloads
        // before onWillPatch still resolve each existing DOM row to its true database resId.
        const currentMap = lastKeyMap.size ? lastKeyMap : buildRecordKeyMap(list);
        const snap = captureTableSnapshot(tbody, {
            rowSelector: "tr.o_data_row, tr.o_group_header",
            getKey: (tr) => (tr?.dataset?.id ? currentMap.get(tr.dataset.id) || "" : ""),
        });
        if (snap) pendingSnapshot = snap;
    }

    function refresh() {
        const table = renderer.tableRef.el;
        const list = renderer.props.list;
        if (!table || list !== list.model.root || list.model.useSampleModel) {
            previous = undefined;
            lastKeyMap = new Map();
            pendingSnapshot = null;
            return;
        }
        const nextKeyMap = buildRecordKeyMap(list);
        const key = listKey(list);
        const changed = previous !== undefined && previous !== key;
        previous = key;
        lastKeyMap = nextKeyMap;
        if (!changed) return;
        cancelAll(running);
        const snap = pendingSnapshot;
        pendingSnapshot = null;
        if (!active() || table.closest(".o_dialog,.o_account_reconcile_oca,.o_field_x2many")) return;
        if (table.querySelector(".o_selected_row, [contenteditable=true]:focus, input:focus")) return;

        // Apple-style FLIP row sliding using stable database resId keys when sorting/filtering.
        const tbody = table.tBodies?.[0];
        if (snap && tbody && snap.container === tbody) {
            snap.getKey = (tr) => (tr?.dataset?.id ? nextKeyMap.get(tr.dataset.id) || "" : "");
            const { moved, entered } = playTableRowFlip(snap);
            if (moved > 0 || entered > 0) return;
        }
        playPageReveal(table, running);
    }

    onWillUpdateProps(snapshotCurrent);
    onWillPatch(snapshotCurrent);
    onMounted(refresh);
    onPatched(refresh);
    onWillUnmount(() => {
        cancelAll(running);
        const tbody = renderer.tableRef.el?.tBodies?.[0];
        if (tbody) cancelRowAnimations(tbody);
        pendingSnapshot = null;
    });
}

const accentEase = "cubic-bezier(.24,.74,.23,1)";

function currentLink(root) {
    return root?.querySelector(".sm-unav-sub-row.is-current")
        || root?.querySelector(".sm-unav-app-row.is-current, .sm-unav-rail-btn.is-current");
}

function headerTitle(bar) {
    return bar?.querySelector(".somot-header-breadcrumbs .o_last_breadcrumb_item > span")
        || bar?.querySelector(".somot-header-page-fallback, .sm-mobile-app-identity > span");
}

// Animate the selection background, never the link, icon or scroll container.
// Observe committed actions only. Menu expansion keeps its own spring.
function usePageAccent(nav) {
    let before, frame, marker;
    let key = controllerMotionKey(nav.action.currentController);
    const running = new Set();
    function stop() {
        cancelAnimationFrame(frame);
        for (const animation of running) animation.cancel();
        running.clear();
        if (marker) {
            marker.classList.remove("sm-moving-selection");
            marker.style.removeProperty("--sm-from-y");
            marker = null;
        }
    }
    function play(node, frames, timing, cleanup) {
        const animation = trackMotion(node.animate(frames, timing));
        running.add(animation);
        const finish = () => {
            running.delete(animation);
            cleanup?.();
        };
        animation.finished.then(finish, finish);
    }
    const captureBefore = () => {
        if (!key) key = controllerMotionKey(nav.action.currentController);
        if (!active() || before || !key) return;
        const link = currentLink(document.getElementById("somot-revenue-navigation"));
        if (!link) return;
        before = {
            link, top: link.getBoundingClientRect().top,
            name: headerTitle(document.querySelector(".o_main_navbar"))?.textContent,
        };
    };
    const onSidebarPointerDown = (ev) => {
        if (ev.target?.closest?.("#somot-revenue-navigation")) captureBefore();
    };
    useBus(nav.env.bus, "ACTION_MANAGER:UPDATE", captureBefore);
    onMounted(() => {
        if (!key) key = controllerMotionKey(nav.action.currentController);
        document.addEventListener("pointerdown", onSidebarPointerDown, true);
    });
    onWillUnmount(() => {
        document.removeEventListener("pointerdown", onSidebarPointerDown, true);
    });
    useBus(nav.env.bus, "ACTION_MANAGER:UI-UPDATED", () => {
        const next = controllerMotionKey(nav.action.currentController);
        if (!next || next === key) return;
        key = next;
        const from = before;
        before = null;
        stop();
        if (!from || !active()) return;
        // Allow Owl to patch the selected menu and the breadcrumb portal first.
        frame = requestAnimationFrame(() => {
            if (!active()) return;
            const root = document.getElementById("somot-revenue-navigation");
            const link = currentLink(root);
            const delta = from.top - link?.getBoundingClientRect().top;
            if (link && link !== from.link && Math.abs(delta) > 1 &&
                Math.abs(delta) < root.clientHeight && !nav.state.editing && !nav.state.query) {
                marker = link;
                link.style.setProperty("--sm-from-y", delta + "px");
                link.classList.add("sm-moving-selection");
            }

            // Fallback gentle cross-fade ONLY when native ViewTransitions (stage_transitions.js)
            // are unavailable, so we never double-animate the stage on modern Chromium.
            if (typeof document.startViewTransition !== "function") {
                const actionEl = document.querySelector(".o_action_manager > .o_action");
                if (actionEl && !actionEl.closest(".o_account_reconcile_oca") && !actionEl.querySelector(".o_account_reconcile_oca, .sm-rec-split")) {
                    play(
                        actionEl,
                        [{ opacity: 0.78 }, { opacity: 1 }],
                        { duration: 180, easing: "cubic-bezier(.16, 1, .3, 1)" }
                    );
                }
            }

            const bar = document.querySelector(".o_main_navbar");
            if (!bar?.offsetHeight) return;
            const title = headerTitle(bar);
            if (title?.offsetHeight && title.textContent !== from.name) {
                const shift = delta > 0 ? -115 : 115;
                const timing = { duration: 383, easing: accentEase };
                if (from.name) {
                    const rect = title.getBoundingClientRect();
                    const box = bar.getBoundingClientRect();
                    const old = document.createElement("span");
                    old.className = "sm-previous-title";
                    old.setAttribute("aria-hidden", "true");
                    old.textContent = from.name;
                    Object.assign(old.style, {
                        left: rect.left - box.left + "px", top: rect.top - box.top + "px",
                        width: rect.width + "px", font: getComputedStyle(title).font,
                        color: getComputedStyle(title).color,
                    });
                    bar.append(old);
                    play(old, [{ translate: "0 0", opacity: 1 },
                        { translate: "0 " + -shift + "%", opacity: 0 }], timing, () => old.remove());
                }
                play(title, [{ translate: "0 " + shift + "%", opacity: 0 },
                    { translate: "0 0", opacity: 1 }], timing);
            }
            const track = document.createElement("span");
            track.className = "sm-navigation-accent";
            track.setAttribute("aria-hidden", "true");
            const line = document.createElement("span");
            track.append(line);
            bar.append(track);
            play(line, [
                { transform: "translateX(-75%) scaleX(.28)", opacity: 0 },
                { transform: "translateX(-30%) scaleX(.55)", opacity: .92, offset: .32 },
                { transform: "translateX(35%) scaleX(.72)", opacity: .72, offset: .7 },
                { transform: "translateX(78%) scaleX(.25)", opacity: 0 },
            ], { duration: 518, easing: "ease-in-out" }, () => track.remove());
        });
    });
    onWillUnmount(stop);
}

const menuPanels = ".sm-unav-group-apps,.sm-unav-sublist";
const menuRows = ".sm-unav-group-btn,.sm-unav-app-row";

function useSidebarMotion(nav) {
    const running = new Set();
    const sidebar = () => document.getElementById("somot-revenue-navigation");
    let old;
    let resizeTimer = 0;
    function clearResizeFlag() {
        clearTimeout(resizeTimer);
        resizeTimer = 0;
        document.documentElement.classList.remove("sm-sidebar-resizing");
    }
    function startResizeWindow() {
        if (!active() || nav.ui.isSmall) return;
        clearResizeFlag();
        document.documentElement.classList.add("sm-sidebar-resizing");
        resizeTimer = setTimeout(clearResizeFlag, 720);
    }
    useBus(nav.env.bus, "SOMOT:SECONDARY:TOGGLE", startResizeWindow);
    function stop() {
        clearResizeFlag();
        for (const animation of running) animation.cancel();
        running.clear();
    }
    function enter(element, from, duration, delay = 0) {
        if (!element) return;
        const animation = trackMotion(element.animate(
            [from, { opacity: 1, translate: "0 0" }],
            { duration, delay, fill: "backwards", easing: workspaceSpring }
        ));
        running.add(animation);
        const forget = () => running.delete(animation);
        animation.finished.then(forget, forget);
    }
    onWillPatch(() => {
        old = null;
        if (!active() || nav.ui.isSmall || nav.state.editing || nav.state.query) return;
        const root = sidebar();
        if (!root || root.classList.contains("is-editing")) return;
        const rail = root.classList.contains("is-rail");
        const nextRail = !nav.state.open;
        if (rail !== nextRail) {
            // Enable the width/margin seam transition ONLY while toggling the sidebar rail,
            // never during normal app switches (prevents Focus Mode <-> Navbar layout wobble).
            startResizeWindow();
            old = { resized: true };
            return;
        }
        // Measure only a menu expansion, not changes to counters or active links.
        if (rail || (nav.state.expandedAppId === lastApp && nav.state.groupClosed === lastGroups)) return;
        old = {
            panels: new Set(root.querySelectorAll(menuPanels)),
            tops: new Map(Array.from(root.querySelectorAll(menuRows), el => [el, el.getBoundingClientRect().top])),
        };
    });
    let lastApp = nav.state.expandedAppId;
    let lastGroups = nav.state.groupClosed;
    onPatched(() => {
        lastApp = nav.state.expandedAppId;
        lastGroups = nav.state.groupClosed;
        if (!old || !active()) return;
        const before = old;
        old = null;
        const root = sidebar();
        if (!root) {
            clearResizeFlag();
            return;
        }
        for (const animation of running) animation.cancel();
        running.clear();
        if (before.resized) {
            // Original sidebar seam rebound + nav label follow.
            resizeTimer = setTimeout(clearResizeFlag, 720);
            enter(root.querySelector(":scope > nav"), {
                opacity: 0, translate: nav.state.open ? "-32px 0" : "20px 0",
            }, 560, nav.state.open ? 95 : 55);
            return;
        }
        const bounds = root.getBoundingClientRect();
        const moves = [];
        for (const [row, top] of before.tops) {
            if (!row.isConnected) continue;
            const rect = row.getBoundingClientRect();
            const delta = top - rect.top;
            if (Math.abs(delta) > 1 && rect.bottom > bounds.top && rect.top < bounds.bottom) {
                moves.push([row, Math.max(-26, Math.min(26, delta))]);
            }
        }
        for (const [row, offset] of moves) {
            enter(row, { opacity: 0.85, translate: "0 " + offset + "px" }, 480);
        }
        for (const panel of root.querySelectorAll(menuPanels)) {
            if (before.panels.has(panel)) continue;
            const parent = panel.parentElement.closest(menuPanels);
            if (!parent || before.panels.has(parent)) {
                enter(panel, { opacity: 0, translate: "0 -21px" }, 540);
            }
        }
    });
    onWillUnmount(stop);
}

if (trial) {
    patch(ListRenderer.prototype, {
        setup() {
            super.setup(...arguments);
            useListMotion(this);
        },
    });
    patch(RevenueSecondaryNav.prototype, {
        setup() {
            super.setup(...arguments);
            useSidebarMotion(this);
            usePageAccent(this);
        },
    });
}

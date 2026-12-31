/** @odoo-module **/

import { active, trackMotion, trial } from "./interaction_motion";

// Apple-style zero-bounce deceleration curve matching Directional Tab & View Transitions.
const APPLE_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const ROW_SLIDE_MS = 340;
const ROW_ENTER_MS = 280;
const MAX_FLIP_ROWS = 30;
const MAX_ENTER_ROWS = 10;

const ROW_CONTAINERS = [
    "table:not(.o_list_table) > tbody",
    ".pm-work-list",
    ".bl-list-frame",
].join(",");

const ROW_ITEMS = "tr:not(.o_list_table_footer):not(.o_list_record_remove):not(.sf-bm-total-row), .pm-work-row, .bl-list-row";

const INTERACTIVE_TRIGGERS = [
    "th",
    "button",
    "a",
    "[role='tab']",
    "[role='menuitem']",
    "[aria-sort]",
    ".dropdown-item",
    ".o_searchview_facet",
].join(",");

const activeRowAnims = new WeakMap();

function isViewportVisible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > -40 && r.top < window.innerHeight + 40;
}

function isTableBusy(container) {
    if (!container || !container.isConnected) return true;
    if (container.closest(".o_dialog, .o_field_x2many, .o_account_reconcile_oca")) return true;
    if (document.querySelector(".is-dragging, [aria-grabbed='true']")) return true;
    if (container.querySelector(".o_selected_row, [contenteditable='true']:focus, input:focus, textarea:focus")) {
        return true;
    }
    return false;
}

function rowSignature(el) {
    if (!el) return "";
    const explicit = el.dataset?.resId || el.dataset?.key || el.dataset?.rowKey;
    if (explicit) return "k:" + explicit;
    // Build a fast stable fingerprint from the first 3 non-empty cells or inner text.
    if (el.tagName === "TR") {
        const parts = [];
        for (const cell of el.cells) {
            const t = (cell.textContent || "").replace(/\s+/g, " ").trim();
            if (t) {
                parts.push(t.slice(0, 36));
                if (parts.length === 3) break;
            }
        }
        return parts.join("|");
    }
    return (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 96);
}

function getRows(container, rowSelector = ROW_ITEMS) {
    if (!container || !container.isConnected) return [];
    const selector = container.tagName === "TBODY" ? ":scope > tr:not(.o_list_table_footer):not(.o_list_record_remove)" : `:scope > ${rowSelector}`;
    try {
        return [...container.querySelectorAll(selector)];
    } catch {
        return [...container.children].filter((el) => el.matches?.(rowSelector));
    }
}

export function cancelRowAnimations(container) {
    if (!container) return;
    const list = activeRowAnims.get(container);
    if (!list) return;
    for (const anim of list) {
        try {
            anim.cancel();
        } catch {
            // Ignore already-finished animations
        }
    }
    list.clear();
}

/**
 * Snapshot visible rows BEFORE a sort or filter patch occurs.
 * Reads live visual getBoundingClientRect().top so mid-flight interruptions
 * glide seamlessly from the row's exact current pixel coordinate.
 */
export function captureTableSnapshot(container, { rowSelector = ROW_ITEMS, getKey = null } = {}) {
    if (!active() || isTableBusy(container)) return null;
    const rows = getRows(container, rowSelector);
    if (!rows.length) return null;

    const byEl = new Map();
    const byKey = new Map();
    const keyCounts = new Map();
    let visibleCount = 0;

    for (const el of rows) {
        if (!isViewportVisible(el)) continue;
        visibleCount++;
        if (visibleCount > 60) break;
        const top = el.getBoundingClientRect().top;
        byEl.set(el, top);
        const rawKey = (getKey ? getKey(el) : "") || rowSignature(el);
        if (rawKey) {
            const idx = keyCounts.get(rawKey) || 0;
            keyCounts.set(rawKey, idx + 1);
            byKey.set(`${rawKey}#${idx}`, top);
        }
    }

    if (!visibleCount) return null;
    return { container, rowSelector, getKey, byEl, byKey, count: visibleCount };
}

/**
 * Compute FLIP deltas AFTER a sort or filter patch and animate rows smoothly:
 *  - Moved rows glide vertically from oldTop -> newTop (zero bounce, zero opacity flicker)
 *  - Unchanged rows stay rock-solid
 *  - Newly entering rows softly settle in with gentle stagger
 */
export function playTableRowFlip(snapshot) {
    if (!snapshot || !active()) return { moved: 0, entered: 0 };
    const { container, rowSelector, getKey, byEl, byKey } = snapshot;
    if (!container?.isConnected || isTableBusy(container)) return { moved: 0, entered: 0 };

    // Cancel any previous row animations on this container BEFORE measuring final resting tops
    // so newTop reflects the true target layout position.
    cancelRowAnimations(container);

    const rows = getRows(container, rowSelector).filter(isViewportVisible);
    if (!rows.length) return { moved: 0, entered: 0 };

    let tracked = activeRowAnims.get(container);
    if (!tracked) {
        tracked = new Set();
        activeRowAnims.set(container, tracked);
    }

    const keyCounts = new Map();
    const movedOps = [];
    const enteredOps = [];

    // Phase 1: Batch ALL DOM layout reads (zero layout thrashing)
    for (const el of rows) {
        const newTop = el.getBoundingClientRect().top;
        let oldTop;

        if (getKey) {
            const k = getKey(el);
            if (k) {
                const idx = keyCounts.get(k) || 0;
                keyCounts.set(k, idx + 1);
                oldTop = byKey.get(`${k}#${idx}`);
            }
        }
        if (oldTop === undefined && byEl.has(el)) {
            oldTop = byEl.get(el);
        }
        if (oldTop === undefined) {
            const sig = rowSignature(el);
            if (sig) {
                const idx = keyCounts.get(sig) || 0;
                keyCounts.set(sig, idx + 1);
                oldTop = byKey.get(`${sig}#${idx}`);
            }
        }

        if (oldTop !== undefined) {
            const dy = oldTop - newTop;
            if (Math.abs(dy) >= 2 && Math.abs(dy) < 950 && movedOps.length < MAX_FLIP_ROWS) {
                movedOps.push({ el, dy });
            }
        } else if (enteredOps.length < MAX_ENTER_ROWS) {
            enteredOps.push(el);
        }
    }

    // Phase 2: Batch ALL GPU Web Animations
    for (const { el, dy } of movedOps) {
        if (!el.animate) continue;
        el.style.willChange = "transform";
        const anim = trackMotion(
            el.animate(
                [
                    { transform: `translate3d(0, ${dy.toFixed(1)}px, 0)` },
                    { transform: "translate3d(0, 0, 0)" },
                ],
                {
                    duration: ROW_SLIDE_MS,
                    easing: APPLE_EASE,
                }
            )
        );
        tracked.add(anim);
        const cleanup = () => {
            tracked.delete(anim);
            el.style.willChange = "";
        };
        anim.finished.then(cleanup, cleanup);
    }

    enteredOps.forEach((el, idx) => {
        if (!el.animate) return;
        el.style.willChange = "transform, opacity";
        const anim = trackMotion(
            el.animate(
                [
                    { opacity: 0.3, transform: "translate3d(0, 8px, 0)" },
                    { opacity: 1, transform: "translate3d(0, 0, 0)" },
                ],
                {
                    duration: ROW_ENTER_MS,
                    delay: Math.min(idx * 16, 128),
                    easing: APPLE_EASE,
                    fill: "backwards",
                }
            )
        );
        tracked.add(anim);
        const cleanup = () => {
            tracked.delete(anim);
            el.style.willChange = "";
        };
        anim.finished.then(cleanup, cleanup);
    });

    return { moved: movedOps.length, entered: enteredOps.length };
}

// ============================================================================
// Universal Auto-Observer for Custom OWL & React Data Tables
// (Financial Overview, CWH, So Mot Revenue, Pantry Today, BOM Library, etc.)
// Zero background polling: arms a 700ms MutationObserver ONLY when user clicks
// a sort header, filter pill, dropdown filter, or types in a table search box.
// ============================================================================
function resolveTargetTables(triggerEl) {
    if (!triggerEl || typeof triggerEl.closest !== "function") return [];

    // 1. Inside a specific card/frame/section/pane -> animate tables within that scope first.
    const scope = triggerEl.closest(
        ".sf-op-luma-frame, .sf-v3-section, .sm-luma-frame, .pm-list-pane, .pp-bom-gallery, .sm-ps-frame, .sm-rec-stage, .o_action"
    );
    if (scope) {
        const localTables = [...scope.querySelectorAll(ROW_CONTAINERS)].filter(isViewportVisible);
        if (localTables.length) return localTables.slice(0, 6);
    }

    // 2. Portaled dropdown/popover menu (e.g., Filter / Sort / Status / Branch dropdown) ->
    //    capture visible custom tables inside the active action workspace.
    if (triggerEl.closest(".o-dropdown--menu, .o_popover, .po-dg-filter-popover, .po-dg-val-popover, .o_main_navbar")) {
        const am = document.querySelector(".o_action_manager");
        if (am) {
            return [...am.querySelectorAll(ROW_CONTAINERS)].filter(isViewportVisible).slice(0, 8);
        }
    }

    return [];
}

function armTableWatch(containers) {
    if (!containers.length || !active()) return;

    for (const container of containers) {
        const snapshot = captureTableSnapshot(container);
        if (!snapshot) continue;

        let raf = 0;
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            cancelAnimationFrame(raf);
            clearTimeout(timer);
            mo.disconnect();
        };

        const mo = new MutationObserver(() => {
            if (done || raf) return;
            raf = requestAnimationFrame(() => {
                finish();
                playTableRowFlip(snapshot);
            });
        });

        mo.observe(container, { childList: true, subtree: false });
        const timer = setTimeout(finish, 700);
    }
}

if (trial) {
    const onIntent = (ev) => {
        if (!active()) return;
        const trigger = ev.target?.closest?.(INTERACTIVE_TRIGGERS);
        if (!trigger) return;
        // Skip clicking directly inside a table row (row selection / opening drawer is not a sort/filter).
        if (trigger.closest("tbody > tr, .pm-work-row, .bl-list-row") && !trigger.closest("thead, th")) {
            return;
        }
        const tables = resolveTargetTables(trigger);
        if (tables.length) {
            armTableWatch(tables);
        }
    };

    // Capture search-input filtering cleanly before OWL patches the filtered rows.
    const onInput = (ev) => {
        if (!active()) return;
        const input = ev.target;
        if (!input || !input.matches?.("input[type='search'], input[type='text']")) return;
        // Never interfere with form field inputs inside sheets/dialogs.
        if (input.closest(".o_form_sheet, .o_dialog, .o_field_widget, tbody")) return;
        const tables = resolveTargetTables(input);
        if (tables.length) {
            armTableWatch(tables);
        }
    };

    document.addEventListener("pointerdown", onIntent, true);
    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") onIntent(ev);
    }, true);
    // Capture beforeinput so snapshot is taken right BEFORE input handlers mutate reactive state.
    document.addEventListener("beforeinput", onInput, true);
}

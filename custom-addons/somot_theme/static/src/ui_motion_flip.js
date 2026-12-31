/** @odoo-module **/

import { active, trackMotion, trial } from "./interaction_motion";

// Declarative registry of interactive control groups that share a single
// FLIP sliding-indicator, directional tab, and filter-cascade motion grammar.
const FLIP_GROUPS = [
    {
        kind: "pill",
        group: [
            ".sm-ps-seg",
            ".pw-cp-owner",
            ".bl-layout",
            ".sm-luma-mini-seg",
            ".sm-luma-sheet-seg",
            ".sf-v3-seg",
            ".sf-op-basis-seg",
            ".sm-rec-seg",
            ".sm-rec-tabs",
            ".sm-luma-workbench-tabs",
            ".sm-po-wb-tabs",
            ".pm-stats",
            ".bl-groups",
            ".sm-ps-kpi-pills",
        ].join(","),
        item: "button, a, [role='tab']",
    },
    {
        kind: "tab",
        group: ".o_notebook .nav-tabs",
        item: ".nav-link",
    },
    {
        kind: "rail",
        group: ".pm-work-list, .sm-rec-queue-list",
        item: ".pm-work-row, .sm-rec-row",
    },
];

const EDITORIAL_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const ACTIVE_SEL = ".is-active, .is-selected, .is-current, .active, [aria-pressed='true'], [aria-selected='true']";

// Track active Batch 2 directional/cascade animations so rapid clicks cancel cleanly.
const activeEffects = new Set();

function cancelEffects() {
    for (const anim of activeEffects) {
        try {
            anim.cancel();
        } catch {
            // Ignore already-finished animations
        }
    }
    activeEffects.clear();
}

function playTracked(el, frames, timing) {
    if (!el || !el.animate) return null;
    const anim = trackMotion(el.animate(frames, timing));
    activeEffects.add(anim);
    const done = () => activeEffects.delete(anim);
    anim.finished.then(done, done);
    return anim;
}

function isUserBusy() {
    const focused = document.activeElement;
    if (focused && focused.matches?.("input, textarea, select, [contenteditable='true']")) {
        return true;
    }
    if (document.querySelector(".is-dragging, [aria-grabbed='true']")) {
        return true;
    }
    return false;
}

function inViewport(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
}

function matchGroup(target) {
    if (!target || typeof target.closest !== "function") return null;
    for (const def of FLIP_GROUPS) {
        const groupEl = target.closest(def.group);
        if (!groupEl) continue;
        const itemEl = target.closest(def.item);
        if (!itemEl || !groupEl.contains(itemEl)) continue;
        if (itemEl.disabled || itemEl.getAttribute("aria-disabled") === "true") return null;
        return { def, groupEl, itemEl };
    }
    return null;
}

function findActiveItem(groupEl, itemSel) {
    const candidates = groupEl.querySelectorAll(itemSel);
    for (const el of candidates) {
        if (el.matches(ACTIVE_SEL)) return el;
    }
    return null;
}

function clearFlipClasses(el) {
    if (!el) return;
    el.classList.remove("sm-flip-pill-anim", "sm-flip-tab-anim", "sm-flip-rail-anim", "sm-flip-measure");
    el.style.removeProperty("--sm-flip-x");
    el.style.removeProperty("--sm-flip-y");
    el.style.removeProperty("--sm-flip-sx");
    el.style.removeProperty("--sm-flip-sy");
    el.style.removeProperty("--sm-flip-bg");
    el.style.removeProperty("--sm-flip-shadow");
}

function animateInspectorCrossReveal(groupEl) {
    const split = groupEl.closest(".pw-personal, .pp-today-personal");
    if (!split) return;
    const panel = split.querySelector(".pm-next-step");
    if (!panel) return;
    const targets = panel.querySelectorAll(":scope > .pm-selected-hero, :scope > .pm-document");
    for (const el of targets) {
        playTracked(
            el,
            [
                { opacity: 0.65, translate: "0 5px" },
                { opacity: 1, translate: "0 0" },
            ],
            { duration: 220, easing: EDITORIAL_EASE }
        );
    }
}

// Batch 2A — Directional Tab & View Transitions (Spatial Continuity)
// dir = +1 when moving to a tab on the RIGHT (slide in from +14px right -> 0)
// dir = -1 when moving to a tab on the LEFT  (slide in from -14px left  -> 0)
function resolveDirectionalTarget(groupEl) {
    // 1. Schedule view switcher (Month | Day | Kanban) or Kanban mode switcher (By Stage | By Day)
    if (groupEl.matches(".sm-ps-seg")) {
        const kanbanWrap = groupEl.closest(".sm-ps-kanban-wrap");
        if (kanbanWrap) {
            return kanbanWrap.querySelector(".sm-ps-kboard");
        }
        const frame = groupEl.closest(".sm-ps-frame");
        return frame?.querySelector(".sm-ps-panel > :first-child") || null;
    }
    // 2. BOM Library Grid | List switcher
    if (groupEl.matches(".bl-layout")) {
        const gallery = groupEl.closest(".pp-bom-gallery");
        return gallery?.querySelector(".bl-products, .bl-list-frame, .bl-empty") || null;
    }
    // 3. Odoo Form Notebook tabs
    if (groupEl.matches(".o_notebook .nav-tabs")) {
        const nb = groupEl.closest(".o_notebook");
        return nb?.querySelector(":scope > .o_notebook_content > .tab-pane.active") || null;
    }
    // 4. PO / SO Workbench right inspector tabs (Details | Chatter | PDF)
    if (groupEl.matches(".sm-luma-workbench-tabs, .sm-po-wb-tabs")) {
        const root = groupEl.closest(".sm-luma-wb-root, .sm-po-wb-root, .o_form_renderer");
        return (
            root?.querySelector(
                ".sm-luma-details-panel:not(.d-none), .sm-po-details-panel:not(.d-none), .sm-luma-chatter-panel:not(.d-none), .sm-po-chatter-panel:not(.d-none), .sm-luma-preview-panel:not(.d-none)"
            ) || null
        );
    }
    // 5. Bank Reconciliation matching mode tabs
    if (groupEl.matches(".sm-rec-tabs")) {
        const stage = groupEl.closest(".sm-rec-stage, .sm-rec-split");
        return stage?.querySelector(".sm-rec-table-wrap, .sm-rec-candidates") || null;
    }
    return null;
}

function animateDirectionalPanel(groupEl, dx) {
    if (!active() || isUserBusy()) return;
    const dir = dx < 0 ? 1 : -1;
    // Wait one animation frame for OWL/React to mount the newly selected view pane.
    requestAnimationFrame(() => {
        if (!active() || !groupEl.isConnected) return;
        const target = resolveDirectionalTarget(groupEl);
        if (!target || !target.isConnected) return;
        cancelEffects();
        playTracked(
            target,
            [
                { opacity: 0.45, translate: `${dir * 14}px 0` },
                { opacity: 1, translate: "0 0" },
            ],
            { duration: 240, easing: EDITORIAL_EASE }
        );
    });
}

// Batch 2B — Tactile Table / Card Filter Cascade (first 12 visible items, 16ms stagger)
function resolveCascadeItems(groupEl) {
    // 1. Daily Work KPI stage cards -> illustrated task cards
    if (groupEl.matches(".pw-state-cards")) {
        const root = groupEl.closest(".sm-pantry-today");
        return root ? [...root.querySelectorAll(".pw-tasks .pw-illustrated-card, .pw-column-empty")] : [];
    }
    // 2. BOM Library card grid only (list rows in .pm-work-list & .bl-list-frame are handled
    //    by Apple-style FLIP row sliding in table_row_motion.js so unchanged rows glide smoothly).
    if (groupEl.matches(".bl-groups")) {
        const gallery = groupEl.closest(".pp-bom-gallery");
        return gallery ? [...gallery.querySelectorAll(".bl-products .bl-card, .bl-empty")] : [];
    }
    // 3. Schedule stage filter pills -> Kanban cards or calendar batch chips
    if (groupEl.matches(".sm-ps-kpi-pills")) {
        const frame = groupEl.closest(".sm-ps-frame");
        if (!frame) return [];
        const kcards = frame.querySelectorAll(".sm-ps-kcard");
        if (kcards.length) return [...kcards];
        return [...frame.querySelectorAll(".sm-ps-cal-cell button, .sm-ps-tl-bar")];
    }
    return [];
}

function animateFilterCascade(groupEl) {
    if (!active() || isUserBusy()) return;
    requestAnimationFrame(() => {
        if (!active() || !groupEl.isConnected || isUserBusy()) return;
        const items = resolveCascadeItems(groupEl).filter(inViewport).slice(0, 8);
        if (!items.length) return;
        cancelEffects();
        items.forEach((el, idx) => {
            playTracked(
                el,
                [
                    { opacity: 0.6, translate: "0 4px" },
                    { opacity: 1, translate: "0 0" },
                ],
                {
                    duration: 260,
                    delay: Math.min(idx * 18, 126),
                    easing: EDITORIAL_EASE,
                    fill: "backwards",
                }
            );
        });
    });
}

function runFlip(kind, groupEl, fromRect, toEl) {
    if (!toEl || !toEl.isConnected || !active()) return;
    clearFlipClasses(toEl);
    const toRect = toEl.getBoundingClientRect();
    if (toRect.width < 4 || toRect.height < 4) return;

    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    if (Math.abs(dx) > 1200 || Math.abs(dy) > 900) return;

    const sx = Math.max(0.15, Math.min(4, fromRect.width / toRect.width));
    const sy = Math.max(0.15, Math.min(4, fromRect.height / toRect.height));

    let cls = "sm-flip-pill-anim";
    let fallbackMs = 380;

    if (kind === "pill") {
        // Temporarily suspend background transitions while sampling the true resting active fill.
        toEl.classList.add("sm-flip-measure");
        const cs = getComputedStyle(toEl);
        const bg = cs.backgroundColor;
        const shadow = cs.boxShadow && cs.boxShadow !== "none" ? cs.boxShadow : "none";
        toEl.classList.remove("sm-flip-measure");
        if (!bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent") return;
        toEl.style.setProperty("--sm-flip-bg", bg);
        toEl.style.setProperty("--sm-flip-shadow", shadow);
        toEl.style.setProperty("--sm-flip-x", `${dx.toFixed(1)}px`);
        toEl.style.setProperty("--sm-flip-y", `${dy.toFixed(1)}px`);
        toEl.style.setProperty("--sm-flip-sx", sx.toFixed(4));
        toEl.style.setProperty("--sm-flip-sy", sy.toFixed(4));
        cls = "sm-flip-pill-anim";
        fallbackMs = 360;

        // Pair horizontal switches with either a directional view transition or a row/card filter cascade.
        if (resolveDirectionalTarget(groupEl)) {
            animateDirectionalPanel(groupEl, dx);
        } else if (groupEl.matches(".pw-state-cards, .pm-stats, .pw-cp-owner, .bl-groups, .sm-ps-kpi-pills")) {
            animateFilterCascade(groupEl);
        }
    } else if (kind === "tab") {
        toEl.style.setProperty("--sm-flip-x", `${dx.toFixed(1)}px`);
        toEl.style.setProperty("--sm-flip-sx", sx.toFixed(4));
        cls = "sm-flip-tab-anim";
        fallbackMs = 340;
        animateDirectionalPanel(groupEl, dx);
    } else if (kind === "rail") {
        toEl.style.setProperty("--sm-flip-y", `${dy.toFixed(1)}px`);
        toEl.style.setProperty("--sm-flip-sy", sy.toFixed(4));
        cls = "sm-flip-rail-anim";
        fallbackMs = 340;
        animateInspectorCrossReveal(groupEl);
    }

    // Force style read before adding animation class so the keyframe starts cleanly.
    void toEl.offsetWidth;
    toEl.classList.add(cls);

    let done = false;
    const cleanup = () => {
        if (done) return;
        done = true;
        toEl.removeEventListener("animationend", onEnd);
        clearTimeout(timer);
        clearFlipClasses(toEl);
    };
    const onEnd = (ev) => {
        if (ev.target === toEl) cleanup();
    };
    const timer = setTimeout(cleanup, fallbackMs);
    toEl.addEventListener("animationend", onEnd);
}

function initUniversalFlipMotion() {
    let pending = null;

    function cancelPending() {
        if (!pending) return;
        pending.observer?.disconnect();
        cancelAnimationFrame(pending.raf1);
        cancelAnimationFrame(pending.raf2);
        clearTimeout(pending.deadline);
        pending = null;
    }

    function capture(ev) {
        if (!active()) return;
        if (ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " ") return;
        if (ev.type === "pointerdown" && ev.button !== 0) return;

        const hit = matchGroup(ev.target);
        if (!hit) return;

        const { def, groupEl, itemEl } = hit;
        const fromEl = findActiveItem(groupEl, def.item);
        if (!fromEl || fromEl === itemEl) return;

        const fromRect = fromEl.getBoundingClientRect();
        if (fromRect.width < 4 || fromRect.height < 4) return;

        cancelPending();

        const check = () => {
            if (!pending || !groupEl.isConnected) {
                cancelPending();
                return;
            }
            const nextEl = findActiveItem(groupEl, def.item);
            if (nextEl && nextEl !== fromEl) {
                const snap = pending;
                cancelPending();
                runFlip(snap.def.kind, snap.groupEl, snap.fromRect, nextEl);
            }
        };

        const observer = new MutationObserver(check);
        observer.observe(groupEl, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ["class", "aria-pressed", "aria-selected"],
        });

        pending = {
            def,
            groupEl,
            fromEl,
            fromRect,
            observer,
            raf1: requestAnimationFrame(() => {
                check();
                if (pending) {
                    pending.raf2 = requestAnimationFrame(check);
                }
            }),
            raf2: 0,
            // Supports both synchronous state switches (16ms) and fast async RPC switches (<= 480ms).
            deadline: setTimeout(cancelPending, 480),
        };
    }

    document.addEventListener("pointerdown", capture, true);
    document.addEventListener("keydown", capture, true);
}

if (trial) {
    initUniversalFlipMotion();
}

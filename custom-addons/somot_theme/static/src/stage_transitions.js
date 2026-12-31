/** @odoo-module **/

import { onWillDestroy } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { ActionContainer } from "@web/webclient/actions/action_container";
import { active, trackMotion, trial } from "./interaction_motion";

const VT_CLASSES = ["sm-vt-active", "sm-vt-zoom-in", "sm-vt-zoom-out", "sm-vt-slide-down", "sm-vt-slide-up"];
const HAS_VT = typeof document !== "undefined" && typeof document.startViewTransition === "function";

// Track the most recent pointer click source & sidebar direction for spatial transitions.
let lastPointer = { x: null, y: null, t: 0 };
let lastNavSource = "stage"; // "sidebar" | "back" | "stage"
let lastSidebarDir = 1; // +1 = clicked lower tab (scroll down), -1 = clicked higher tab (scroll up)

function captureIntent(ev) {
    if (!active()) return;
    lastPointer = { x: ev.clientX, y: ev.clientY, t: performance.now() };

    const target = ev.target;
    const nav = document.getElementById("somot-revenue-navigation");
    const clickedLink = target?.closest?.(".sm-unav-sub-row, .sm-unav-app-row, .sm-unav-rail-btn");
    if (nav && clickedLink && nav.contains(clickedLink)) {
        lastNavSource = "sidebar";
        const current =
            nav.querySelector(".sm-unav-sub-row.is-current") ||
            nav.querySelector(".sm-unav-app-row.is-current, .sm-unav-rail-btn.is-current");
        if (current && current !== clickedLink) {
            const dy = clickedLink.getBoundingClientRect().top - current.getBoundingClientRect().top;
            lastSidebarDir = dy >= 0 ? 1 : -1;
        }
        return;
    }

    if (
        target?.closest?.(
            ".somot-workspace-back, .sm-form-back-btn, .o_back_button, .sm-pt-back-btn, .sm-ps-back-btn, .breadcrumb-item:not(.o_last_breadcrumb_item), .somot-header-breadcrumbs a"
        )
    ) {
        lastNavSource = "back";
        return;
    }

    if (target?.closest?.(".o_action_manager, .sm-pt-sheet, dialog.sm-luma-sheet")) {
        lastNavSource = "stage";
    }
}

function isBlankInfo(info) {
    if (!info || !info.Component) return true;
    const p = info.componentProps || {};
    return Boolean(typeof p.onMounted === "function" && !p.type && !p.action && !p.resModel);
}

function isFormInfo(info) {
    const p = info?.componentProps;
    if (!p) return false;
    return p.type === "form";
}

function isReconcileActive() {
    return Boolean(document.querySelector(".o_account_reconcile_oca, .sm-rec-split"));
}

function clearVtClasses() {
    document.documentElement.classList.remove(...VT_CLASSES);
    document.documentElement.style.removeProperty("--sm-vt-origin-x");
    document.documentElement.style.removeProperty("--sm-vt-origin-y");
}

function setZoomOriginFromPointer() {
    const stage = document.querySelector(".o_action_manager");
    if (!stage || lastPointer.x === null || performance.now() - lastPointer.t > 1200) {
        document.documentElement.style.setProperty("--sm-vt-origin-x", "50%");
        document.documentElement.style.setProperty("--sm-vt-origin-y", "38%");
        return;
    }
    const r = stage.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return;
    const px = Math.max(18, Math.min(82, ((lastPointer.x - r.left) / r.width) * 100));
    const py = Math.max(14, Math.min(82, ((lastPointer.y - r.top) / r.height) * 100));
    document.documentElement.style.setProperty("--sm-vt-origin-x", `${px.toFixed(1)}%`);
    document.documentElement.style.setProperty("--sm-vt-origin-y", `${py.toFixed(1)}%`);
}

function applyModeClass(mode) {
    document.documentElement.classList.remove("sm-vt-zoom-in", "sm-vt-zoom-out", "sm-vt-slide-down", "sm-vt-slide-up");
    document.documentElement.classList.add(`sm-vt-${mode}`);
}

function playStageLoadingBar() {
    if (!active()) return;
    const host = document.querySelector(".o_action_manager");
    if (!host) return;
    host.querySelector(":scope > .sm-stage-progress")?.remove();
    const track = document.createElement("span");
    track.className = "sm-stage-progress";
    track.setAttribute("aria-hidden", "true");
    const bar = document.createElement("span");
    track.append(bar);
    host.append(track);
    const anim = trackMotion(
        bar.animate(
            [
                { transform: "translateX(-72%) scaleX(.26)", opacity: 0 },
                { transform: "translateX(-24%) scaleX(.56)", opacity: 0.95, offset: 0.3 },
                { transform: "translateX(38%) scaleX(.74)", opacity: 0.78, offset: 0.72 },
                { transform: "translateX(84%) scaleX(.22)", opacity: 0 },
            ],
            { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        )
    );
    const cleanup = () => track.remove();
    anim.finished.then(cleanup, cleanup);
}

if (trial) {
    document.addEventListener("pointerdown", captureIntent, true);

    patch(ActionContainer.prototype, {
        setup() {
            super.setup(...arguments);
            // Wrap ActionContainer's DOM swap in a scoped ViewTransition without editing Odoo core.
            this.env.bus.removeEventListener("ACTION_MANAGER:UPDATE", this.onActionManagerUpdate);

            let prevIsForm = false;
            let hasMountedOnce = false;
            let activeTransition = null;
            let resolveUpdate = null;
            let safetyTimer = 0;
            let flushTimer = 0;

            const flushOwl = () => {
                try {
                    const scheduler = this.__owl__?.app?.scheduler;
                    if (!scheduler) return;
                    scheduler.flush();
                    // Chrome pauses requestAnimationFrame while startViewTransition awaits;
                    // call processTasks() directly so OWL commits the new controller in ~20ms.
                    if (scheduler.tasks?.size) {
                        scheduler.processTasks();
                    }
                } catch {
                    // Ignore scheduler errors if app is tearing down
                }
            };

            const finishPendingUpdate = () => {
                clearTimeout(safetyTimer);
                clearInterval(flushTimer);
                safetyTimer = 0;
                flushTimer = 0;
                if (resolveUpdate) {
                    const fn = resolveUpdate;
                    resolveUpdate = null;
                    fn();
                }
            };

            // ACTION_MANAGER:UI-UPDATED fires inside onMounted() AFTER OWL has already
            // committed the new controller DOM — resolve synchronously (never via rAF,
            // because Chrome pauses rAF while a startViewTransition callback is pending).
            const onUiUpdated = () => {
                finishPendingUpdate();
            };
            this.env.bus.addEventListener("ACTION_MANAGER:UI-UPDATED", onUiUpdated);

            const pickMode = (wasForm, nextForm) => {
                const recent = performance.now() - lastPointer.t < 1500;
                // 1. Sidebar click -> smooth vertical slide following sidebar direction
                if (recent && lastNavSource === "sidebar") {
                    return lastSidebarDir >= 0 ? "slide-down" : "slide-up";
                }
                // 2. Explicit Back click or returning from a Form to List -> zoom-out return
                if ((recent && lastNavSource === "back") || (wasForm && !nextForm)) {
                    return "zoom-out";
                }
                // 3. Opening a Form or drilling into a new page from inside the stage ->
                //    zoom-out blur old page & expand new page full up
                if ((!wasForm && nextForm) || (recent && lastNavSource === "stage")) {
                    return "zoom-in";
                }
                return lastSidebarDir >= 0 ? "slide-down" : "slide-up";
            };

            const applyDirect = (info) => {
                this.info = info;
                this.render();
            };

            this.onActionManagerUpdate = ({ detail: info }) => {
                const blank = isBlankInfo(info);
                const nextForm = !blank && isFormInfo(info);

                // First initial boot, disabled motion, unsupported browser, empty reset,
                // or Bank Reconciliation -> render directly without transition.
                if (!hasMountedOnce || !active() || !HAS_VT || !info?.Component || isReconcileActive()) {
                    if (!blank && info?.Component) {
                        hasMountedOnce = true;
                        prevIsForm = nextForm;
                    }
                    applyDirect(info);
                    return;
                }

                // Skip Odoo's BlankComponent white-flash bridge cleanly: keep the outgoing real
                // page visible on screen and immediately acknowledge BlankComponent.onMounted()
                // so Odoo proceeds to mount the real ControllerComponent in <1ms!
                if (blank && typeof info?.componentProps?.onMounted === "function") {
                    playStageLoadingBar();
                    queueMicrotask(() => info.componentProps.onMounted());
                    return;
                }

                // Rapid click interruption: skip previous in-flight transition cleanly.
                if (activeTransition) {
                    try {
                        activeTransition.skipTransition();
                    } catch {
                        // Ignore
                    }
                    activeTransition = null;
                    finishPendingUpdate();
                    clearVtClasses();
                }

                const mode = pickMode(prevIsForm, nextForm);
                prevIsForm = nextForm;

                playStageLoadingBar();
                setZoomOriginFromPointer();
                document.documentElement.classList.add("sm-vt-active");
                applyModeClass(mode);

                let transition;
                try {
                    transition = document.startViewTransition(
                        () =>
                            new Promise((resolve) => {
                                resolveUpdate = resolve;
                                applyDirect(info);
                                // Pump OWL's scheduler via setTimeout/setInterval because Chrome
                                // pauses requestAnimationFrame while startViewTransition awaits.
                                flushOwl();
                                flushTimer = setInterval(flushOwl, 16);
                                safetyTimer = setTimeout(finishPendingUpdate, 450);
                            })
                    );
                } catch {
                    clearVtClasses();
                    applyDirect(info);
                    return;
                }

                activeTransition = transition;
                transition.finished.finally(() => {
                    if (activeTransition === transition) {
                        activeTransition = null;
                        clearVtClasses();
                    }
                });
            };

            this.env.bus.addEventListener("ACTION_MANAGER:UPDATE", this.onActionManagerUpdate);

            onWillDestroy(() => {
                this.env.bus.removeEventListener("ACTION_MANAGER:UI-UPDATED", onUiUpdated);
                finishPendingUpdate();
                if (activeTransition) {
                    try {
                        activeTransition.skipTransition();
                    } catch {
                        // Ignore
                    }
                    activeTransition = null;
                }
                clearVtClasses();
            });
        },
    });
}

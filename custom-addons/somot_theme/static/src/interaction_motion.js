/** @odoo-module **/

import { Component, reactive, useState } from "@odoo/owl";
import { AutoComplete } from "@web/core/autocomplete/autocomplete";
import { reverseForRTL } from "@web/core/position/utils";
import { Popover } from "@web/core/popover/popover";
import { patch } from "@web/core/utils/patch";
import { session } from "@web/session";
import { user } from "@web/core/user";
import { stopPageMotion, workspaceSpring } from "./page_motion";
import { RevenueSecondaryNav } from "./secondary_nav";

// Enable Motion Engine on authorized So Mot workspaces (Local UAT & Production), dormant on unrelated DBs.
export const trial = ["somot_uat_20261120", "somot_production"].includes(session.db) && Boolean(user.userId);
const key = "somot.motion.phase1." + session.db + "." + user.userId;
const preference = reactive({ enabled: true, reduced: false });
const running = new Set();
export const active = () => trial && preference.enabled && !preference.reduced;

function applyMotion() {
    if (document.documentElement.classList.contains("sm-motion-on") !== active()) {
        stopPageMotion();
    }
    document.documentElement.classList.toggle("sm-motion-on", active());
    if (!active()) {
        // Popover waits for .finished to release its positioning lock.
        for (const animation of running) {
            animation.finish();
        }
    }
}

class MotionControl extends Component {
    static template = "somot_theme.MotionControl";
    static props = {};
    setup() {
        this.trial = trial && session.db !== "somot_production";
        this.state = useState(preference);
    }
    toggle() {
        preference.enabled = !preference.enabled;
        applyMotion();
        try {
            localStorage.setItem(key, preference.enabled ? "on" : "off");
        } catch {
            // A private browser can still switch for the current session.
        }
    }
}
RevenueSecondaryNav.components = { ...RevenueSecondaryNav.components, MotionControl };

const anchors = { top: "bottom", bottom: "top", left: "right", right: "left" };
const shifts = { top: "0 3px", bottom: "0 -3px", left: "3px 0", right: "-3px 0" };

export function trackMotion(animation) {
    running.add(animation);
    const remove = () => running.delete(animation);
    animation.finished.then(remove, remove);
    return animation;
}

function reveal(el, kind, direction, variant) {
    let animation;
    if (kind === "tooltip") {
        animation = el.animate(
            { opacity: [0, 1], translate: [shifts[direction] || "0 3px", "0 0"] },
            { duration: 150, easing: "cubic-bezier(.2,.7,.25,1)" }
        );
    } else {
        [direction, variant] = reverseForRTL(direction, variant);
        const edge = anchors[direction];
        const align = variant === "start" ? "0%" : variant === "end" ? "100%" : "50%";
        const horizontal = direction === "left" || direction === "right";
        const origin = !edge ? "center" : horizontal ? edge + " " + align : align + " " + edge;
        // Keep Odoo's anchor edge stationary while the other edges rebound.
        // Avoid translating the menu: usePosition measures it again when data arrives.
        animation = el.animate(
            [
                { transformOrigin: origin, scale: "0.89", opacity: 0 },
                { transformOrigin: origin, scale: "1", opacity: 1 },
            ],
            { duration: 520, easing: workspaceSpring }
        );
    }
    return trackMotion(animation);
}

if (trial) {
    try {
        preference.enabled = localStorage.getItem(key) !== "off";
    } catch {
        // Use the UAT default if storage is blocked.
    }
    // Keep original expressive spring for sidebar, popups & dropdowns (--sm-workspace-spring),
    // and calm zero-bounce editorial easing for in-page tabs, filters, sheets & dashboards.
    const editorialCurve = "cubic-bezier(0.16, 1, 0.3, 1)";
    const gentleOutCurve = "cubic-bezier(0.22, 1, 0.36, 1)";
    document.documentElement.style.setProperty("--sm-workspace-spring", workspaceSpring);
    document.documentElement.style.setProperty("--sm-spring-tactile", editorialCurve);
    document.documentElement.style.setProperty("--sm-spring-smooth", gentleOutCurve);
    document.documentElement.style.setProperty("--sm-ease-editorial", editorialCurve);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => {
        preference.reduced = media.matches;
        applyMotion();
    };
    media.addEventListener("change", syncPreference);
    syncPreference();

    // Many2one suggestions render outside Popover. Wait for their actual placement
    // and only spring once, even when an asynchronous search replaces the rows.
    const placedOptions = new WeakSet();
    patch(AutoComplete.prototype, {
        get dropdownOptions() {
            const options = super.dropdownOptions;
            return {
                ...options,
                onPositioned(el, solution) {
                    options.onPositioned?.call(this, el, solution);
                    if (placedOptions.has(el)) return;
                    placedOptions.add(el);
                    if (active()) reveal(el, "dropdown", solution.direction, solution.variant);
                },
            };
        },
    });

    patch(Popover.prototype, {
        onPositioned(solution) {
            this.smVariant = solution.variant;
            super.onPositioned(solution);
            // Odoo Dropdown opts out of Popover.animate. Only enter on the first placement.
            if (this.smPlaced) {
                return;
            }
            this.smPlaced = true;
            const el = this.popoverRef.el;
            if (active() && !this.props.animation && el?.matches(".o-dropdown--menu")) {
                reveal(el, "dropdown", solution.direction, solution.variant);
            }
        },
        animate(direction) {
            if (!active()) {
                return super.animate(...arguments);
            }
            const el = this.popoverRef.el;
            return reveal(el, el.querySelector(":scope > .o-tooltip") ? "tooltip" : "dropdown", direction, this.smVariant);
        },
    });
}

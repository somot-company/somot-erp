/** @odoo-module **/
import { Component, onMounted, onWillUnmount, useEffect, useExternalListener, useRef, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useBus, useService } from "@web/core/utils/hooks";
import { firstActionMenu } from "./shell";
import { RevenueHeaderApps } from "./secondary_nav";
import { WebClient } from "@web/webclient/webclient";

export class SoMotMobileMenu extends Component {
    static template = "somot_theme.MobileMenu";
    static props = {};
    setup() {
        this.ui = useState(useService("ui"));
        this.action = useService("action");
        this.menu = useService("menu");
        this.appsRail = useRef("apps-rail");
        this.railFrame = null;
        this.pwa = useService("pwa");
        this.state = useState({revision: 0, accountOpen: false, keyboardOpen: false, appsOpen: false, busy: false, focusedApp: null});
        useBus(this.env.bus, "SOMOT:SHELL:STATE", () => this.state.revision++);
        useBus(this.env.bus, "ACTION_MANAGER:UI-UPDATED", () => {this.state.accountOpen = false; this.state.appsOpen = false; this.state.revision++;});
        useBus(this.env.bus, "SOMOT:MOBILE:BACK", () => this.back());
        useExternalListener(document, "keydown", (event) => {if (event.key === "Escape") {this.state.accountOpen = false; this.state.appsOpen = false;}});
        this.updateKeyboard = () => {
            const viewport = window.visualViewport;
            const focused = document.activeElement?.matches?.("input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]");
            const height = Math.max(window.innerHeight, document.documentElement.clientHeight);
            this.state.keyboardOpen = Boolean(this.ui.isSmall && focused && viewport && height - viewport.height > 120);
        };
        useExternalListener(document, "focusin", this.updateKeyboard);
        useExternalListener(document, "focusout", this.updateKeyboard);
        onMounted(() => {
            this.viewport = window.visualViewport;
            this.viewport?.addEventListener("resize", this.updateKeyboard);
            this.viewport?.addEventListener("scroll", this.updateKeyboard);
        });
        useEffect(() => {document.body.classList.toggle("somot-mobile-keyboard", this.ui.isSmall && this.state.keyboardOpen);}, () => [this.ui.isSmall, this.state.keyboardOpen]);
        useEffect(() => {
            if (!this.state.appsOpen || !this.appsRail.el) return;
            const rail = this.appsRail.el;
            const active = rail.querySelector('[data-cycle="2"][aria-current="page"]') || rail.querySelector('[data-cycle="2"]') || rail.querySelector("button");
            if (active) this.centerApp(active, "instant");
            this.updateRail();
            return () => {if (this.railFrame !== null) cancelAnimationFrame(this.railFrame); this.railFrame = null;};
        }, () => [this.state.appsOpen]);
        useExternalListener(window, "resize", () => this.updateRail());
        onWillUnmount(() => {
            this.viewport?.removeEventListener("resize", this.updateKeyboard);
            this.viewport?.removeEventListener("scroll", this.updateKeyboard);
            document.body.classList.remove("somot-mobile-keyboard");
        });
    }
    item(key) {
        const item = registry.category("systray").get(key, null);
        return item && (!item.isDisplayed || item.isDisplayed(this.env)) ? item : null;
    }
    get messaging() {return this.item("mail.messaging_menu");}
    get activities() {return this.item("mail.activity_menu");}
    get companyMenu() {return this.item("SwitchCompanyMenu");}
    get userMenu() {return this.item("web.user_menu");}
    get usesAppNavigation() {
        this.state.revision;
        return document.body.classList.contains("somot-revenue-nav-active");
    }
    get expanded() {
        this.state.revision;
        return document.body.classList.contains(this.usesAppNavigation ? "somot-revenue-nav-mobile" : "somot-shell-mobile-open");
    }
    get controls() {return this.usesAppNavigation ? "somot-revenue-navigation" : "somot-app-sidebar";}
    closePanels() {
        this.state.accountOpen = false;
        this.state.appsOpen = false;
        if (this.expanded) this.env.bus.trigger(this.usesAppNavigation ? "SOMOT:SECONDARY:CLOSE" : "SOMOT:SHELL:TOGGLE");
    }
    get apps() {
        this.state.revision;
        const apps = this.menu.getApps();
        return this.pwa.isScopedApp ? apps.filter(app => app.id === this.menu.getCurrentApp()?.id) : apps;
    }
    get railApps() {
        const apps = this.apps;
        const cycles = apps.length > 1 ? [0, 1, 2, 3, 4] : [2];
        return cycles.flatMap(cycle => apps.map(app => ({app, cycle, key: `${cycle}:${app.id}`})));
    }
    appIcon(app) {return RevenueHeaderApps.prototype.pickerIcon.call(this, app);}
    isCurrentApp(app) {return this.menu.getCurrentApp()?.id === app.id;}
    centerApp(button, behavior = "smooth") {
        const rail = this.appsRail.el;
        if (!rail) return;
        const box = rail.getBoundingClientRect();
        const item = button.getBoundingClientRect();
        rail.scrollBy({left: item.left + item.width / 2 - box.left - box.width / 2, behavior});
    }
    onRailScroll() {
        if (this.railFrame !== null) return;
        this.railFrame = requestAnimationFrame(() => {this.railFrame = null; this.updateRail();});
    }
    updateRail(recenter = true) {
        const rail = this.appsRail.el;
        if (!rail) return;
        const box = rail.getBoundingClientRect();
        const center = box.left + box.width / 2;
        let closest = null, closestButton = null, nearest = Infinity;
        for (const button of rail.querySelectorAll("button[data-app-id]")) {
            const rect = button.getBoundingClientRect();
            const distance = Math.abs(rect.left + rect.width / 2 - center);
            const emphasis = Math.max(0, 1 - distance / 140);
            button.style.setProperty("--sm-app-scale", String(0.82 + emphasis * 0.4));
            button.style.setProperty("--sm-app-opacity", String(0.65 + emphasis * 0.35));
            if (distance < nearest) {nearest = distance; closest = Number(button.dataset.appId); closestButton = button;}
        }
        // Equivalent copies keep the visible position unchanged while resetting the scroll range.
        if (recenter && this.apps.length > 1 && closestButton && closestButton.dataset.cycle !== undefined && closestButton.dataset.cycle !== "2") {
            const middle = rail.querySelector(`[data-cycle="2"][data-app-id="${closest}"]`);
            if (middle) {
                const delta = middle.getBoundingClientRect().left - closestButton.getBoundingClientRect().left;
                rail.scrollBy({left: delta, behavior: "instant"});
                this.updateRail(false);
                return;
            }
        }
        if (closest !== this.state.focusedApp) this.state.focusedApp = closest;
    }
    async openApp(app) {
        if (this.state.busy) return;
        const target = firstActionMenu(this.menu.getMenuAsTree(app.id));
        if (!target) return;
        this.state.busy = true;
        try {await this.menu.selectMenu(target); this.state.appsOpen = false;}
        finally {this.state.busy = false;}
    }
    toggle() {
        if (!this.ui.isSmall) return;
        const open = !this.state.appsOpen;
        this.closePanels();
        this.state.appsOpen = open;
    }
    toggleAccount(mode = "profile") {
        if (!this.ui.isSmall) return;
        const open = this.state.accountOpen !== mode;
        this.closePanels();
        this.state.accountOpen = open ? mode : false;
    }
    back() {
        if (!this.ui.isSmall) return;
        this.closePanels();
        this.action.currentController?.config?.historyBack?.();
    }
}
WebClient.components = {...WebClient.components, SoMotMobileMenu};

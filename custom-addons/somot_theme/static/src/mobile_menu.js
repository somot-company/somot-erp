/** @odoo-module **/
import { Component, onMounted, onWillUnmount, useEffect, useExternalListener, useRef, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useBus, useService } from "@web/core/utils/hooks";
import { firstActionMenu } from "./shell";
import { RevenueHeaderApps } from "./secondary_nav";
import { ChatWindow } from "@mail/core/common/chat_window";
import { DiscussContent } from "@mail/core/public_web/discuss_content";
import { patch } from "@web/core/utils/patch";
import { WebClient } from "@web/webclient/webclient";

export class SoMotMobileMenu extends Component {
    static template = "somot_theme.MobileMenu";
    static props = {};
    setup() {
        this.ui = useState(useService("ui"));
        this.action = useService("action");
        this.menu = useService("menu");
        this.mailStore = useState(useService("mail.store"));
        this.appsRail = useRef("apps-rail");
        this.dock = useRef("mobile-dock");
        this.viewportFrame = null;
        this.railFrame = null;
        this.railIdle = null;
        this.railDragging = false;
        this.focusedApp = null;
        this.railVisuals = new WeakMap();
        this.pwa = useService("pwa");
        this.state = useState({revision: 0, accountOpen: false, keyboardOpen: false, appsOpen: false, busy: false, messagesOpening: false, dockSelection: null});
        useBus(this.env.bus, "SOMOT:SHELL:STATE", () => this.state.revision++);
        useBus(this.env.bus, "ACTION_MANAGER:UI-UPDATED", () => {
            if (this.panelPage !== this.pageKey) {this.state.accountOpen = false; this.state.appsOpen = false; this.state.dockSelection = null;}
            this.state.revision++;
            this.scheduleViewport();
        });
        useBus(this.env.bus, "SOMOT:MOBILE:BACK", () => this.back());
        useExternalListener(document, "keydown", (event) => {if (event.key === "Escape") {this.state.accountOpen = false; this.state.appsOpen = false;}});
        this.updateKeyboard = () => {
            const viewport = window.visualViewport;
            const focused = document.activeElement?.matches?.("input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]");
            const height = Math.max(window.innerHeight, document.documentElement.clientHeight, this.viewportBaseline || 0);
            if (!focused) this.viewportBaseline = window.innerHeight;
            else this.viewportBaseline = height;
            this.state.keyboardOpen = Boolean(this.ui.isSmall && focused && viewport && height - viewport.height > 120);
            this.scheduleViewport();
        };
        useExternalListener(document, "focusin", this.updateKeyboard);
        useExternalListener(document, "focusout", this.updateKeyboard);
        onMounted(() => {
            this.viewport = window.visualViewport;
            this.viewport?.addEventListener("resize", this.updateKeyboard);
            this.viewport?.addEventListener("scroll", this.updateKeyboard);
            this.updateKeyboard();
        });
        useEffect(() => {document.body.classList.toggle("somot-mobile-keyboard", this.ui.isSmall && this.state.keyboardOpen);}, () => [this.ui.isSmall, this.state.keyboardOpen]);
        useEffect(() => {
            if (!this.state.appsOpen || !this.appsRail.el) return;
            const rail = this.appsRail.el;
            const active = rail.querySelector('[data-cycle="2"][aria-current="page"]') || rail.querySelector('[data-cycle="2"]') || rail.querySelector("button");
            if (active) this.centerApp(active, "instant");
            this.updateRail();
            return () => {if (this.railFrame !== null) cancelAnimationFrame(this.railFrame); this.railFrame = null; clearTimeout(this.railIdle); this.railDragging = false;};
        }, () => [this.state.appsOpen]);
        useExternalListener(window, "resize", () => {this.updateRail(); this.scheduleViewport();});
        useExternalListener(window, "pageshow", this.updateKeyboard);
        onWillUnmount(() => {
            this.viewport?.removeEventListener("resize", this.updateKeyboard);
            this.viewport?.removeEventListener("scroll", this.updateKeyboard);
            document.body.classList.remove("somot-mobile-keyboard");
            if (this.viewportFrame !== null) cancelAnimationFrame(this.viewportFrame);
            document.body.style.removeProperty("--sm-mobile-conversation-height");
            document.body.style.removeProperty("--sm-mobile-conversation-top");
            document.body.style.removeProperty("--sm-mobile-bottom-offset");
            document.body.style.removeProperty("--sm-mobile-viewport-height");
            document.documentElement.style.removeProperty("--sm-mobile-viewport-height");
        });
    }
    get pageKey() {
        const controller = this.action.currentController;
        return controller?.jsId ?? controller?.action?.id ?? controller ?? null;
    }
    scheduleViewport() {
        if (this.viewportFrame !== null) return;
        this.viewportFrame = requestAnimationFrame(() => {this.viewportFrame = null; this.syncViewport();});
    }
    syncViewport() {
        const style = document.body.style;
        if (!this.ui.isSmall) {
            this.viewportValues = {};
            this.stableCanvasHeight = undefined;
            style.removeProperty("--sm-mobile-conversation-height");
            style.removeProperty("--sm-mobile-conversation-top");
            style.removeProperty("--sm-mobile-bottom-offset");
            style.removeProperty("--sm-mobile-viewport-height");
            document.documentElement.style.removeProperty("--sm-mobile-viewport-height");
            return;
        }
        const viewport = window.visualViewport;
        if (viewport && Math.abs((viewport.scale || 1) - 1) > 0.01) return;
        const visibleHeight = viewport?.height || window.innerHeight;
        const standalone = Boolean(window.navigator?.standalone || window.matchMedia?.("(display-mode: standalone)").matches);
        const screenMatches = Math.abs((window.screen?.width || 0) - window.innerWidth) <= 2;
        // iOS installed apps can under-report the web viewport by a status-bar inset.
        // Use the full screen only for a same-width, unzoomed installed app without keyboard.
        const canvasHeight = standalone && screenMatches && !this.state.keyboardOpen
            ? Math.max(visibleHeight, window.innerHeight, window.screen.height)
            : visibleHeight;
        const conversation = Boolean(this.mailStore.chatHub?.opened?.length ||
            (this.mailStore.discuss.isActive && this.mailStore.discuss.thread?.model === "discuss.channel"));
        // Keep the application canvas stable throughout keyboard opening AND closing.
        // focusout precedes the keyboard animation, so focus alone is not a reliable lock.
        if (this.canvasWidth !== window.innerWidth) {
            this.stableCanvasHeight = undefined;
            this.canvasWidth = window.innerWidth;
        }
        const keyboardResizing = conversation && this.stableCanvasHeight - visibleHeight > 2;
        const rootHeight = keyboardResizing ? this.stableCanvasHeight : canvasHeight;
        if (!keyboardResizing) this.stableCanvasHeight = canvasHeight;
        this.viewportValues ||= {};
        const write = (key, value, root = false) => {
            if (this.viewportValues[key] === value) return;
            this.viewportValues[key] = value;
            style.setProperty(key, value);
            if (root) document.documentElement.style.setProperty(key, value);
        };
        write("--sm-mobile-viewport-height", `${Math.round(rootHeight)}px`, true);
        write("--sm-mobile-conversation-height", `${Math.round(visibleHeight)}px`);
        // Safari pans its visual viewport to reveal a focused composer. Anchor the
        // conversation to that viewport rather than the scrolled layout viewport.
        write("--sm-mobile-conversation-top", `${Math.round(Math.max(0, viewport?.offsetTop || 0))}px`);
        write("--sm-mobile-bottom-offset", "0px");

    }
    item(key) {
        const item = registry.category("systray").get(key, null);
        return item && (!item.isDisplayed || item.isDisplayed(this.env)) ? item : null;
    }
    get messagesCounter() {return this.mailStore.globalCounter || 0;}
    get isDiscussActive() {return Boolean(this.mailStore.discuss.isActive);}
    get messagesActive() {return this.isDiscussActive && !this.state.appsOpen && !this.state.accountOpen && (!this.state.dockSelection || this.state.dockSelection === "messages");}
    onTasksClicked() {this.closePanels(); this.state.dockSelection = "tasks";}
    async openMessages() {
        if (!this.ui.isSmall || this.state.messagesOpening) return;
        this.closePanels();
        this.state.dockSelection = "messages";
        this.state.messagesOpening = true;
        try {
            const discuss = this.mailStore.discuss;
            const windows = [...(this.mailStore.chatHub?.opened || [])];
            const hadConversation = Boolean(discuss.thread || windows.length);
            await Promise.all(windows.map(window => window.close()));
            if (!discuss.isActive) {
                const app = this.menu.getApps().find(app => /mail\.menu_root/.test(app.xmlid || ""));
                const target = app && firstActionMenu(this.menu.getMenuAsTree(app.id));
                if (target) await this.menu.selectMenu(target);
                else await this.action.doAction("mail.action_discuss", {additionalContext:{active_id:false}});
                discuss.activeTab = "chat";
                discuss.thread = undefined;
            } else if (hadConversation) {
                discuss.activeTab = "chat";
                discuss.thread = undefined;
            }
        } finally {this.state.messagesOpening = false;}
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
    onAppKeydown(event) {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const buttons = Array.from(this.appsRail.el?.querySelectorAll('[data-cycle="2"]') || []);
        const index = buttons.findIndex(button => button.dataset.appId === event.currentTarget.dataset.appId);
        const step = event.key === "ArrowLeft" ? -1 : 1;
        const target = event.key === "Home" ? buttons[0] : event.key === "End" ? buttons.at(-1) : buttons[(index + step + buttons.length) % buttons.length];
        if (!target) return;
        event.preventDefault(); target.focus({preventScroll:true}); this.centerApp(target);
    }
    centerApp(button, behavior = "smooth") {
        const rail = this.appsRail.el;
        if (!rail) return;
        const box = rail.getBoundingClientRect();
        const item = button.getBoundingClientRect();
        rail.scrollBy({left: item.left + item.width / 2 - box.left - box.width / 2, behavior});
    }
    onRailPointerDown() {this.railDragging = true; clearTimeout(this.railIdle);}
    onRailPointerUp() {this.railDragging = false; this.scheduleRailIdle();}
    scheduleRailIdle() {
        clearTimeout(this.railIdle);
        this.railIdle = setTimeout(() => {
            if (!this.railDragging && this.state.appsOpen) this.updateRail(true);
        }, 180);
    }
    onRailScroll() {
        this.scheduleRailIdle();
        if (this.railFrame !== null) return;
        this.railFrame = requestAnimationFrame(() => {this.railFrame = null; this.updateRail(false);});
    }
    updateRail(recenter = false) {
        const rail = this.appsRail.el;
        if (!rail) return;
        const box = rail.getBoundingClientRect();
        const center = box.left + box.width / 2;
        // Complete all layout reads before changing any icon styles.
        const items = Array.from(rail.querySelectorAll("button[data-app-id]"), button => {
            const rect = button.getBoundingClientRect();
            return {button, left:rect.left, distance:Math.abs(rect.left + rect.width / 2 - center)};
        });
        const closest = items.reduce((best, item) => !best || item.distance < best.distance ? item : best, null);
        if (!closest) return;
        const appId = Number(closest.button.dataset.appId);
        // Never interrupt a finger gesture, momentum or scroll-snap settling.
        if (recenter && !this.railDragging && this.apps.length > 1 && closest.button.dataset.cycle !== undefined && ["0", "4"].includes(closest.button.dataset.cycle)) {
            const middle = items.find(item => item.button.dataset.cycle === "2" && Number(item.button.dataset.appId) === appId);
            if (middle) {
                rail.scrollBy({left:middle.left - closest.left, behavior:"instant"});
                this.updateRail(false);
                return;
            }
        }
        for (const {button, distance} of items) {
            const emphasis = Math.max(0, 1 - distance / 140);
            const scale = (0.82 + emphasis * 0.4).toFixed(2);
            // Fractional resting offsets must not continuously invalidate Safari image layers.
            if (this.railVisuals.get(button) !== scale) {
                button.style.setProperty("--sm-app-scale", scale);
                this.railVisuals.set(button, scale);
            }
            if (this.focusedApp !== appId) button.classList?.toggle("is-focused", Number(button.dataset.appId) === appId);
        }
        // Non-reactive: scrolling must not re-render the Owl tree.
        this.focusedApp = appId;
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
        this.panelPage = this.pageKey;
        this.state.dockSelection = open ? "apps" : null;
        this.state.appsOpen = open;
    }
    toggleAccount(mode = "profile") {
        if (!this.ui.isSmall) return;
        const open = this.state.accountOpen !== mode;
        this.closePanels();
        this.panelPage = this.pageKey;
        this.state.dockSelection = open ? mode : null;
        this.state.accountOpen = open ? mode : false;
    }
    back() {
        if (!this.ui.isSmall) return;
        this.closePanels();
        this.action.currentController?.config?.historyBack?.();
    }
}
WebClient.components = {...WebClient.components, SoMotMobileMenu};

// Mobile conversation navigation; leave native desktop windows untouched.
const mobileConversationNavigation = {
    async somotBackToChats() {
        if (!this.env.services.ui.isSmall || this.somotReturning) return;
        this.somotReturning = true;
        try {
            const store = this.env.services["mail.store"];
            if (this.props.chatWindow) await this.props.chatWindow.close();
            store.discuss.thread = undefined;
            store.discuss.activeTab = "chat";
            if (!store.discuss.isActive) {
                const menu = this.env.services.menu;
                const app = menu.getApps().find(app => app.xmlid === "mail.menu_root");
                const target = app && firstActionMenu(menu.getMenuAsTree(app.id));
                if (target) await menu.selectMenu(target);
                else await this.env.services.action.doAction("mail.action_discuss", {additionalContext:{active_id:false}});
                store.discuss.thread = undefined;
                store.discuss.activeTab = "chat";
            }
        } finally {this.somotReturning = false;}
    },
    somotSwipeStart(event) {
        this.somotSwipe = null;
        if (!this.env.services.ui.isSmall || event.touches.length !== 1) return;
        const touch = event.touches[0];
        if (touch.clientX > 24 || event.target.closest("input,textarea,[contenteditable=true]")) return;
        this.somotSwipe = {x:touch.clientX, y:touch.clientY, time:Date.now(), horizontal:false};
    },
    somotSwipeMove(event) {
        const start = this.somotSwipe;
        if (!start || event.touches.length !== 1) return;
        const dx = event.touches[0].clientX - start.x;
        const dy = event.touches[0].clientY - start.y;
        if (Math.abs(dy) > 24 && !start.horizontal) {this.somotSwipe = null; return;}
        if (dx > 12 && dx > Math.abs(dy) * 1.5) {
            start.horizontal = true;
            if (event.cancelable) event.preventDefault();
        }
    },
    somotSwipeEnd(event) {
        const start = this.somotSwipe;
        this.somotSwipe = null;
        const touch = event.changedTouches[0];
        if (start && touch && touch.clientX-start.x >= 80 && Math.abs(touch.clientY-start.y) <= 50 && Date.now()-start.time < 900) this.somotBackToChats();
    },
    somotSwipeCancel() {this.somotSwipe = null;},
};
patch(ChatWindow.prototype, mobileConversationNavigation);
patch(DiscussContent.prototype, {...mobileConversationNavigation});

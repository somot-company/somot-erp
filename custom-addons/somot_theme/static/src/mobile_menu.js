/** @odoo-module **/
import { Component, onMounted, onWillUnmount, useEffect, useExternalListener, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useBus, useService } from "@web/core/utils/hooks";
import { WebClient } from "@web/webclient/webclient";

export class SoMotMobileMenu extends Component {
    static template = "somot_theme.MobileMenu";
    static props = {};
    setup() {
        this.ui = useState(useService("ui"));
        this.action = useService("action");
        this.state = useState({revision: 0, accountOpen: false, keyboardOpen: false});
        useBus(this.env.bus, "SOMOT:SHELL:STATE", () => this.state.revision++);
        useBus(this.env.bus, "ACTION_MANAGER:UI-UPDATED", () => {this.state.accountOpen = false; this.state.revision++;});
        useBus(this.env.bus, "SOMOT:MOBILE:BACK", () => this.back());
        useExternalListener(document, "keydown", (event) => {if (event.key === "Escape") this.state.accountOpen = false;});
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
        if (this.expanded) this.env.bus.trigger(this.usesAppNavigation ? "SOMOT:SECONDARY:CLOSE" : "SOMOT:SHELL:TOGGLE");
    }
    toggle() {
        if (!this.ui.isSmall) return;
        this.state.accountOpen = false;
        this.env.bus.trigger(this.usesAppNavigation ? "SOMOT:SECONDARY:TOGGLE" : "SOMOT:SHELL:TOGGLE");
    }
    toggleAccount() {
        if (!this.ui.isSmall) return;
        const open = !this.state.accountOpen;
        this.closePanels();
        this.state.accountOpen = open;
    }
    back() {
        if (!this.ui.isSmall) return;
        this.closePanels();
        this.action.currentController?.config?.historyBack?.();
    }
}
WebClient.components = {...WebClient.components, SoMotMobileMenu};

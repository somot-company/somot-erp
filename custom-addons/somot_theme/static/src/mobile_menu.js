/** @odoo-module **/
import { Component, useState } from "@odoo/owl";
import { useBus, useService } from "@web/core/utils/hooks";
import { WebClient } from "@web/webclient/webclient";

export class SoMotMobileMenu extends Component {
    static template = "somot_theme.MobileMenu";
    static props = {};
    setup() {
        this.ui = useState(useService("ui"));
        this.state = useState({revision: 0});
        useBus(this.env.bus, "SOMOT:SHELL:STATE", () => this.state.revision++);
    }
    get usesAppNavigation() {
        this.state.revision;
        return document.body.classList.contains("somot-revenue-nav-active");
    }
    get expanded() {
        this.state.revision;
        return document.body.classList.contains(this.usesAppNavigation ? "somot-revenue-nav-mobile" : "somot-shell-mobile-open");
    }
    get controls() {
        return this.usesAppNavigation ? "somot-revenue-navigation" : "somot-app-sidebar";
    }
    toggle() {
        if (!this.ui.isSmall) return;
        this.env.bus.trigger(this.usesAppNavigation ? "SOMOT:SECONDARY:TOGGLE" : "SOMOT:SHELL:TOGGLE");
    }
}
WebClient.components = {...WebClient.components, SoMotMobileMenu};

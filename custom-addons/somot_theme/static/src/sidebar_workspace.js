/** @odoo-module **/
import { Component, useState, useSubEnv, reactive } from "@odoo/owl";
import { useBus, useService } from "@web/core/utils/hooks";
import { registry } from "@web/core/registry";
import { ErrorHandler } from "@web/core/utils/components";
import { RevenueSecondaryNav } from "./secondary_nav";
const areas = {
    company: ["SwitchCompanyMenu"],
    communications: ["mail.messaging_menu", "mail.activity_menu"],
    account: ["web.user_menu"],
};
class SidebarWorkspaceServices extends Component {
    static template = "somot_theme.SidebarWorkspaceServices";
    static components = { ErrorHandler };
    static props = { area: String };
    setup() {
        useSubEnv({ somotSidebarWorkspace: this.props.area });
        this.state = useState({ revision: 0, failed: {} });
        this.itemsRegistry = registry.category("systray");
        useBus(this.itemsRegistry, "UPDATE", () => this.state.revision++);
    }
    get items() {
        this.state.revision;
        const entries = new Map(this.itemsRegistry.getEntries());
        return areas[this.props.area].flatMap(key => {
            const item = entries.get(key);
            return item && !this.state.failed[key] && (!item.isDisplayed || item.isDisplayed(this.env)) ? [{key, ...item}] : [];
        });
    }
    onError(error, item) {
        console.error("Sidebar service unavailable:", item.key, error);
        this.state.failed[item.key] = true;
    }
}
RevenueSecondaryNav.components = {...RevenueSecondaryNav.components, SidebarWorkspaceServices};

// One visible dashboard owns the sidebar preview switch; no cross-component portals.
registry.category("services").add("somot.dashboard_demo", {
 start() {
  const state = reactive({allowed:false, enabled:false});
  let currentOwner, toggle;
  return {
   state,
   set(owner, allowed, enabled, callback) {currentOwner=owner;toggle=callback;state.allowed=allowed;state.enabled=enabled;},
   clear(owner) {if(currentOwner===owner){currentOwner=null;toggle=null;state.allowed=false;}},
   toggle() {toggle?.();},
  };
 },
});
class SidebarDemoControl extends Component {
 static template="somot_theme.SidebarDemoControl";
 static props={};
 setup(){this.demo=useService("somot.dashboard_demo");this.state=useState(this.demo.state);}
}
RevenueSecondaryNav.components={...RevenueSecondaryNav.components,SidebarDemoControl};

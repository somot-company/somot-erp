/** @odoo-module **/
import { registry } from "@web/core/registry";
import { whenReady } from "@odoo/owl";

// Bridge plain HTML title hints to the existing Odoo tooltip service.
// Runs before the service's body mouseenter handler; no polling/DOM observer.
registry.category("services").add("somot.tooltip_defaults", {
    dependencies: ["tooltip"],
    start() {
        whenReady(() => {
            document.addEventListener("mouseenter", event => {
                const target = event.target;
                if (!(target instanceof HTMLElement)) return;
                const title = target.getAttribute("title");
                if (!title?.trim() || target.closest(".o-tooltip,[role='tooltip'],.somot-app-tooltip")) return;
                if (target.hasAttribute("data-tooltip-template")) return;
                if (target.hasAttribute("data-tooltip") && !target.hasAttribute("data-sm-title-tooltip")) return;
                target.dataset.tooltip = title;
                target.dataset.smTitleTooltip = "true";
            }, { capture: true });
        });
    },
});

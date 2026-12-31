/** @odoo-module **/

import { Dropdown } from "@web/core/dropdown/dropdown";
import { patch } from "@web/core/utils/patch";

function isActionMenu(classes) {
    if (Array.isArray(classes)) {
        return classes.some(isActionMenu);
    }
    if (typeof classes === "string") {
        return classes.split(/\s+/).includes("sm-mobile-action-menu");
    }
    return !!classes && typeof classes === "object" &&
        Object.keys(classes).some(key => classes[key] && isActionMenu(key));
}

patch(Dropdown.prototype, {
    get isBottomSheet() {
        if (this.env.isSmall && document.body.classList.contains("somot-shell-active") &&
            isActionMenu(this.props.menuClass)) {
            return false;
        }
        return super.isBottomSheet;
    },
});

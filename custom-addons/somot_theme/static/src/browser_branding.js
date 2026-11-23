/** @odoo-module **/
import { titleService } from "@web/core/browser/title_service";
import { patch } from "@web/core/utils/patch";

// Keep native action titles and unread counters, with a stable brand fallback.
patch(titleService, {
    start(...args) {
        const service = super.start(...args);
        const setParts = service.setParts;
        service.setParts = (parts) => setParts({ ...parts, brand: "SO MOT" });
        service.setParts({});
        return service;
    },
});

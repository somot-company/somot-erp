/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { StatusBarField } from "@web/views/fields/statusbar/statusbar_field";

const exceptionStates = new Set(["cancel", "cancelled", "canceled", "refused", "rejected", "returned", "reversed", "merged"]);
patch(StatusBarField.prototype, {
    somotStepNumber(item) {
        return this.getAllItems().findIndex(step => step.value === item.value) + 1;
    },
    somotStepKind(item) {
        const items = this.getAllItems();
        const selected = items.findIndex(step => step.isSelected);
        if (item.isSelected) return exceptionStates.has(item.value) ? "exception" : "current";
        // A cancelled/returned branch does not prove earlier stages were completed.
        if (selected >= 0 && !exceptionStates.has(items[selected].value) && !exceptionStates.has(item.value) && this.somotStepNumber(item) - 1 < selected) return "done";
        return "future";
    },
    somotStepIcon(item) {
        const kind = this.somotStepKind(item);
        if (kind === "done") return "fa fa-check";
        if (kind === "exception") return "fa fa-undo";
        return this.props.isDisabled ? "fa fa-lock" : "fa fa-circle";
    },
    somotIsLastStep(item) {
        return this.getAllItems().at(-1)?.value === item.value;
    },
    somotCurrentStep() {
        return this.getAllItems().findIndex(step => step.isSelected) + 1;
    },
});

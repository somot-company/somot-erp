/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { ReconcileFormController } from "@account_reconcile_oca/views/reconcile_form/reconcile_form_controller.esm";

patch(ReconcileFormController.prototype, {
    async reloadFormController(...args) {
        const wasReconciled = this.model.root.data.is_reconciled;
        await super.reloadFormController(...args);
        // OCA already refreshes the left pane after a newly completed reconciliation.
        if (!wasReconciled && this.model.root.data.is_reconciled) return;
        const parent = this.env.parentController;
        if (!parent) return;
        const selectedId = parent.state.selectedRecordId;
        await parent.model.root.load();
        const selected = parent.model.root.records.find((row) => row.resId === selectedId);
        await parent.selectRecord(selected);
        parent.render(true);
    },
});

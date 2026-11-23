/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { ReconcileController } from "@account_reconcile_oca/views/reconcile_kanban/reconcile_controller.esm";
import { formatMonetary } from "@web/views/fields/formatters";

patch(ReconcileController.prototype, {
    async selectRecord(record) {
        if (this.props.context.somot_bank_entry && !this.journalId) {
            this.state.selectedRecordId = false;
            this.selectedRecordIndex = -1;
            return;
        }
        return super.selectRecord(...arguments);
    },
    async updateJournalInfo() {
        await super.updateJournalInfo(...arguments);
        if (this.journalId) {
            const [journal] = await this.orm.read("account.journal", [this.journalId], ["display_name"]);
            this.state.somotJournalName = journal.display_name;
        }
    },
    get somotBalance() {
        return this.state.currency ? formatMonetary(this.state.journalBalance, {currencyId: this.state.currency}) : "";
    },
    get somotStatusFilter() {
        const search = this.env.searchModel;
        const active = new Set(search.query.map(q => q.searchItemId));
        const partial = search.getSearchItems(i => (i.somotSidebarPartial || i.description === "Partial Allocation") && active.has(i.id));
        if (partial.length) return "partial";
        const filters = search.getSearchItems(i => ["reconciled", "not_reconciled"].includes(i.name) && active.has(i.id));
        return filters.length === 1 ? filters[0].name : "all";
    },
    somotSetStatus(status) {
        const search = this.env.searchModel;
        const filters = search.getSearchItems(i => ["reconciled", "not_reconciled"].includes(i.name) || i.somotSidebarPartial || i.description === "Partial Allocation");
        const active = new Set(search.query.map(q => q.searchItemId));
        for (const item of filters) {
            if (active.has(item.id)) {
                if (item.somotSidebarPartial || item.description === "Partial Allocation") search.deactivateGroup(item.groupId);
                else search.toggleSearchItem(item.id);
            }
        }
        if (status === "partial") {
            search.createNewFilters([{description: "Partial Allocation", domain: [["somot_partial_allocation", "=", true]], somotSidebarPartial: true}]);
        } else if (status !== "all") {
            const target = filters.find(i => i.name === status);
            if (target) search.toggleSearchItem(target.id);
        }
    },
    somotSearchSources(event) {
        event.preventDefault();
        const search = this.env.searchModel;
        for (const item of search.getSearchItems(i => i.somotSidebarSearch)) {
            if (search.query.some(q => q.searchItemId === item.id)) search.deactivateGroup(item.groupId);
        }
        const value = event.target.elements.namedItem("bankSearch").value.trim();
        if (value) search.createNewFilters([{
            description: "Bank search: " + value,
            domain: ["|", "|", ["payment_ref", "ilike", value], ["ref", "ilike", value], ["partner_id.name", "ilike", value]],
            somotSidebarSearch: true,
        }]);
    },
    somotSetPeriod(event) {
        event.preventDefault();
        const search = this.env.searchModel;
        const start = event.target.elements.namedItem("periodStart").value;
        const end = event.target.elements.namedItem("periodEnd").value;
        if (start && end && start > end) {
            event.target.elements.namedItem("periodEnd").setCustomValidity("End date must be on or after start date.");
            event.target.reportValidity();
            return;
        }
        event.target.elements.namedItem("periodEnd").setCustomValidity("");
        for (const item of search.getSearchItems(i => i.somotSidebarPeriod)) {
            if (search.query.some(q => q.searchItemId === item.id)) search.deactivateGroup(item.groupId);
        }
        const domain = [];
        if (start) domain.push(["date", ">=", start]);
        if (end) domain.push(["date", "<=", end]);
        if (domain.length) search.createNewFilters([{
            description: "Bank period: " + (start || "Any") + " – " + (end || "Any"),
            domain, somotSidebarPeriod: true,
        }]);
    },
});

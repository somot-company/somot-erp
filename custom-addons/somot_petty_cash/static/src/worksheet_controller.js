/** @odoo-module **/
import { onMounted, onPatched, onWillStart, useState, useSubEnv, useExternalListener } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { user } from "@web/core/user";
import { useService } from "@web/core/utils/hooks";
import { registry } from "@web/core/registry";
import { formView } from "@web/views/form/form_view";
import { FormController } from "@web/views/form/form_controller";
import { ListRenderer } from "@web/views/list/list_renderer";
import { X2ManyField, x2ManyField } from "@web/views/fields/x2many/x2many_field";

const RECEIPT_COL = "petty_receipt_ids";
const REVIEW_COLS = new Set(["petty_decision", "petty_review_note"]);

function extractExpenseFiles(record) {
    const receiptList = record?.data?.petty_receipt_ids?.records || [];
    return receiptList
        .map((r) => ({
            id: r.resId,
            name: r.data?.name || "",
            mimetype: r.data?.mimetype || "",
        }))
        .filter((f) => Number.isInteger(f.id) && f.id > 0);
}

function buildExpenseMeta(record) {
    const parts = [];
    const dateVal = record?.data?.date;
    if (dateVal) {
        parts.push(typeof dateVal.toFormat === "function" ? dateVal.toFormat("MMM d, yyyy") : String(dateVal));
    }
    const amt = record?.data?.total_amount_currency;
    if (typeof amt === "number") {
        parts.push(amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }
    return parts.join(" · ");
}

class PettyListRenderer extends ListRenderer {
    static recordRowTemplate = "somot_petty_cash.ListRenderer.RecordRow";

    setup() {
        super.setup();
        this.dialog = useService("dialog");
        this.focusedNewRecord = null;
    }

    _batchState(record) {
        return this.props.list?._parent?.data?.state || record?.data?.petty_batch_state || "";
    }

    canEditRow(record) {
        if (!this.isInlineEditable(record)) {
            return false;
        }
        return ["draft", "returned"].includes(this._batchState(record));
    }

    getRowClass(record) {
        const base = super.getRowClass(record);
        const activeId = this.env.somotPettyActiveRecordId?.();
        if (activeId && activeId === record.id) {
            return `${base} somot-audit-row-active`;
        }
        return base;
    }

    async enterRowEdit(record, column) {
        if (!this.canEditRow(record)) {
            return;
        }
        const targetCol =
            column ||
            this.columns.find((c) => c.type === "field" && c.name === "name") ||
            this.columns.find((c) => c.type === "field" && !this.isCellReadonly(c, record));
        await this.props.list.enterEditMode(record);
        if (targetCol) {
            this.cellToFocus = { column: targetCol, record };
        }
    }

    async onCellClicked(record, column, ev, newWindow) {
        // In Audit view, clicking any row immediately switches the right-side receipt preview to that line.
        if (this.env.somotPettySelectAuditRow) {
            this.env.somotPettySelectAuditRow(record, { forceOpen: true });
        }

        if (ev.target?.closest?.(".somot-compact-receipts") || column?.name === RECEIPT_COL) {
            return;
        }
        if (record.isInEdition && this.editedRecord === record) {
            return super.onCellClicked(record, column, ev, newWindow);
        }
        if (REVIEW_COLS.has(column?.name)) {
            return super.onCellClicked(record, column, ev, newWindow);
        }
        if (this.canEditRow(record)) {
            if (column?.type === "field" && !this.isCellReadonly(column, record) &&
                ["integer", "float", "monetary", "char", "text"].includes(record.fields[column.name]?.type)) {
                return this.enterRowEdit(record, column);
            }
            if (this.editedRecord && this.editedRecord !== record) {
                await this.props.list.leaveEditMode();
            }
            return;
        }
        // In Audit view for submitted/approved/retained batches, clicking non-review cells just previews the receipt
        // instead of popping open the sub-form dialog.
        if (this.env.somotPettySelectAuditRow) {
            if (this.editedRecord && this.editedRecord !== record) {
                await this.props.list.leaveEditMode();
            }
            return;
        }
        return super.onCellClicked(record, column, ev, newWindow);
    }

    async onRowDblClick(record, ev) {
        if (!this.canEditRow(record)) {
            return;
        }
        if (ev.target?.closest?.(".somot-compact-receipts, .o_list_record_remove")) {
            return;
        }
        const td = ev.target?.closest?.("td.o_data_cell");
        const colName = td?.getAttribute("name");
        const column =
            (colName && this.columns.find((c) => c.type === "field" && c.name === colName)) ||
            null;
        await this.enterRowEdit(record, column);
    }

    async onEditButtonClicked(record) {
        await this.enterRowEdit(record, null);
    }

    get displayRowCreates() {
        return false;
    }

    get getEmptyRowIds() {
        return [];
    }

    async onDoneButtonClicked(record) {
        const list = this.props.list;
        if (this.savingLine || list.editedRecord !== record || !this.canEditRow(record)) {
            return;
        }
        this.savingLine = true;
        try {
            if (await list.leaveEditMode({ validate: true })) {
                // Saving the parent assigns the line ID and reloads the server ordering.
                await list.model.root.save();
            }
        } finally {
            this.savingLine = false;
        }
    }

    async cancelNewExpense(record) {
        if (!this.savingLine && record.isNew && this.canEditRow(record)) {
            await this.props.list.delete(record);
        }
    }

    async onDeleteRecord(record, ev) {
        const desc = (record?.data?.name || "").trim();
        const rawAmount = record?.data?.total_amount_currency;
        const amountText =
            typeof rawAmount === "number" && rawAmount > 0
                ? rawAmount.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                  })
                : "";
        const labelParts = [desc, amountText].filter(Boolean);
        const body = labelParts.length
            ? _t('Are you sure you want to delete "%s"?', labelParts.join(" — "))
            : _t("Are you sure you want to delete this expense line?");

        await new Promise((resolve) => {
            this.dialog.add(
                ConfirmationDialog,
                {
                    title: _t("Delete Expense Line"),
                    body,
                    confirmLabel: _t("Delete"),
                    confirmClass: "btn-danger",
                    cancelLabel: _t("Cancel"),
                    confirm: async () => {
                        await super.onDeleteRecord(record, ev);
                        resolve();
                    },
                    cancel: () => resolve(),
                },
                { onClose: () => resolve() }
            );
        });
    }

    focusCell(column, forward = true) {
        if (this.editedRecord?.isNew && this.focusedNewRecord !== this.editedRecord) {
            this.focusedNewRecord = this.editedRecord;
            column = this.columns.find((c) => c.type === "field" && c.name === "name") || column;
        }
        return super.focusCell(column, forward);
    }

}

class PettyX2ManyField extends X2ManyField {
    static template = "somot_petty_cash.ExpenseLines";

    setup() {
        super.setup();
        this.entry = useState({ busy: false });
        onMounted(() => {
            if (this.canAddExpense && !this.list.count && !this.list.editedRecord) {
                return this.addExpense();
            }
        });
    }

    get canAddExpense() {
        return this.props.viewMode === "list" && !this.props.readonly &&
            this.canCreate && this.props.record.isInEdition &&
            ["draft", "returned"].includes(this.props.record.data.state);
    }

    async addExpense() {
        if (!this.canAddExpense || this.entry.busy) {
            return;
        }
        this.entry.busy = true;
        try {
            if (this.list.editedRecord?.isNew) {
                return;
            }
            if (this.list.offset && !this.list.editedRecord) {
                await this.list.load({ offset: 0 });
            }
            await this.onAdd({ editable: "top" });
        } finally {
            this.entry.busy = false;
        }
    }

    static components = {
        ...X2ManyField.components,
        ListRenderer: PettyListRenderer,
    };
}

registry.category("fields").add("somot_petty_lines", {
    ...x2ManyField,
    component: PettyX2ManyField,
});

class PettyWorksheetController extends FormController {
    static template = "somot_petty_cash.WorksheetForm";
    setup() {
        super.setup();
        this.receiptPreview = useState({
            files: [],
            index: 0,
            recordId: null,
            lineTitle: "",
            lineMeta: "",
            openEmpty: false,
            dismissed: false,
        });
        useSubEnv({
            somotPettyReceiptPreview: (files, meta = {}) => {
                const valid = (files || []).filter((file) => Number.isInteger(file.id) && file.id > 0);
                this.receiptPreview.files = valid;
                this.receiptPreview.index = 0;
                this.receiptPreview.recordId = meta.recordId ?? null;
                this.receiptPreview.lineTitle = meta.lineTitle || "";
                this.receiptPreview.lineMeta = meta.lineMeta || "";
                this.receiptPreview.openEmpty = Boolean(meta.openEmpty && !valid.length);
                this.receiptPreview.dismissed = false;
            },
            somotPettyActiveRecordId: () => (this.isPreviewVisible ? this.receiptPreview.recordId : null),
        });
        useExternalListener(window, "keydown", (event) => {
            if (event.key === "Escape") this.closeReceiptPreview();
        });
    }
    previousReceipt() { if (this.receiptPreview.index > 0) this.receiptPreview.index--; }
    nextReceipt() { if (this.receiptPreview.index < this.receiptPreview.files.length - 1) this.receiptPreview.index++; }
    closeReceiptPreview() {
        this.receiptPreview.files = [];
        this.receiptPreview.openEmpty = false;
        this.receiptPreview.dismissed = true;
        this.receiptPreview.recordId = null;
    }
    get previewFile() { return this.receiptPreview.files[this.receiptPreview.index]; }
    get isPreviewVisible() { return Boolean(this.previewFile || this.receiptPreview.openEmpty); }
    get previewHeading() {
        return this.receiptPreview.lineTitle || this.previewFile?.name || _t("Receipt Preview");
    }
    get previewIsImage() { return (this.previewFile?.mimetype || "").startsWith("image/"); }
    get previewIsPDF() { return this.previewFile?.mimetype === "application/pdf" || (this.previewFile?.name || "").toLowerCase().endsWith(".pdf"); }
    get previewURL() { return this.previewFile ? `/web/content/${this.previewFile.id}?download=false` : ""; }
    get pdfPreviewURL() { return `/web/static/lib/pdfjs/web/viewer.html?file=${encodeURIComponent(this.previewURL)}#pagemode=none`; }
    get className() {
        return {
            ...super.className,
            "somot-petty-worksheet-view": true,
            "somot-petty-preview-open": this.isPreviewVisible,
        };
    }
}
registry.category("views").add("somot_petty_worksheet", {
    ...formView,
    Controller: PettyWorksheetController,
});

class PettyAuditController extends PettyWorksheetController {
    static template = "somot_petty_cash.AuditForm";

    setup() {
        super.setup();
        this._autoLoadedBatchKey = null;
        this.auditAccess = useState({ isTreasurer: false });

        onWillStart(async () => {
            this.auditAccess.isTreasurer = await user.hasGroup("somot_petty_cash.group_treasurer");
        });

        useSubEnv({
            somotPettySelectAuditRow: (record, { forceOpen = false } = {}) => {
                if (!record) return;
                if (!forceOpen && this.receiptPreview.dismissed) return;
                const files = extractExpenseFiles(record);
                this.receiptPreview.files = files;
                this.receiptPreview.index = 0;
                this.receiptPreview.recordId = record.id;
                this.receiptPreview.lineTitle = (record.data?.name || "").trim() || _t("Expense Receipt");
                this.receiptPreview.lineMeta = buildExpenseMeta(record);
                this.receiptPreview.openEmpty = !files.length;
                this.receiptPreview.dismissed = false;
            },
        });

        const syncInitialReceipt = () => {
            const root = this.model?.root;
            if (!root) return;
            const records = root.data?.expense_ids?.records || [];
            const batchKey = `${root.resId || "new"}:${records.length}`;
            if (batchKey === this._autoLoadedBatchKey) return;

            if (!records.length) {
                if (this._autoLoadedBatchKey !== null && !this.receiptPreview.dismissed) {
                    this.receiptPreview.files = [];
                    this.receiptPreview.openEmpty = false;
                    this.receiptPreview.recordId = null;
                }
                this._autoLoadedBatchKey = batchKey;
                return;
            }

            // Reset dismissal when navigating to a different batch record.
            const prevBatchId = (this._autoLoadedBatchKey || "").split(":")[0];
            const currBatchId = String(root.resId || "new");
            if (prevBatchId && prevBatchId !== currBatchId) {
                this.receiptPreview.dismissed = false;
                this.receiptPreview.recordId = null;
            }
            this._autoLoadedBatchKey = batchKey;

            if (this.receiptPreview.dismissed) return;

            // Keep current selection if it still exists; otherwise auto-select the first expense line!
            const current =
                records.find((r) => r.id === this.receiptPreview.recordId) ||
                records.find((r) => extractExpenseFiles(r).length > 0) ||
                records[0];
            if (!current) return;

            const files = extractExpenseFiles(current);
            this.receiptPreview.files = files;
            this.receiptPreview.index = 0;
            this.receiptPreview.recordId = current.id;
            this.receiptPreview.lineTitle = (current.data?.name || "").trim() || _t("Expense Receipt");
            this.receiptPreview.lineMeta = buildExpenseMeta(current);
            this.receiptPreview.openEmpty = !files.length;
        };

        onMounted(syncInitialReceipt);
        onPatched(syncInitialReceipt);
    }

    get className() {
        return {
            ...super.className,
            "somot-petty-audit-view": true,
            "somot-petty-audit-locked": !["draft", "returned"].includes(this.model?.root?.data.state),
        };
    }
}
registry.category("views").add("somot_petty_audit", { ...formView, Controller: PettyAuditController });

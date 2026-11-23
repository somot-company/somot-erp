/** @odoo-module **/
import { useState, useSubEnv, useExternalListener } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { formView } from "@web/views/form/form_view";
import { FormController } from "@web/views/form/form_controller";

class PettyWorksheetController extends FormController {
    static template = "somot_petty_cash.WorksheetForm";
    setup() {
        super.setup();
        this.receiptPreview = useState({files: [], index: 0});
        useSubEnv({somotPettyReceiptPreview: (files) => {
            this.receiptPreview.files = files.filter(file => Number.isInteger(file.id) && file.id > 0);
            this.receiptPreview.index = 0;
        }});
        useExternalListener(window, "keydown", (event) => {
            if (event.key === "Escape") this.closeReceiptPreview();
        });
    }
    previousReceipt() { if (this.receiptPreview.index > 0) this.receiptPreview.index--; }
    nextReceipt() { if (this.receiptPreview.index < this.receiptPreview.files.length - 1) this.receiptPreview.index++; }
    closeReceiptPreview() { this.receiptPreview.files = []; }
    get previewFile() { return this.receiptPreview.files[this.receiptPreview.index]; }
    get previewIsImage() { return (this.previewFile?.mimetype || "").startsWith("image/"); }
    get previewIsPDF() { return this.previewFile?.mimetype === "application/pdf" || (this.previewFile?.name || "").toLowerCase().endsWith(".pdf"); }
    get previewURL() { return this.previewFile ? `/web/content/${this.previewFile.id}?download=false` : ""; }
    get pdfPreviewURL() { return `/web/static/lib/pdfjs/web/viewer.html?file=${encodeURIComponent(this.previewURL)}#pagemode=none`; }
    get className() {
        return { ...super.className, "somot-petty-worksheet-view": true, "somot-petty-preview-open": Boolean(this.receiptPreview?.files.length) };
    }
}
registry.category("views").add("somot_petty_worksheet", {
    ...formView,
    Controller: PettyWorksheetController,
});

class PettyAuditController extends PettyWorksheetController {
    static template = "somot_petty_cash.AuditForm";
    get className() { return {...super.className, "somot-petty-audit-view":true, "somot-petty-audit-locked":!["draft","returned"].includes(this.model?.root?.data.state)}; }
}
registry.category("views").add("somot_petty_audit", {...formView, Controller:PettyAuditController});

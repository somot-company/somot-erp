/** @odoo-module **/
import { registry } from "@web/core/registry";
import { Many2ManyBinaryField, many2ManyBinaryField } from "@web/views/fields/many2many_binary/many2many_binary_field";

class PettyReceiptField extends Many2ManyBinaryField {
    static template = "somot_petty_cash.CompactReceipts";
    async toggleNoReceipt() {
        if (!this.props.readonly && !this.files.length) {
            await this.props.record.update({ petty_no_receipt: !this.props.record.data.petty_no_receipt });
        }
    }
    async onFileUploaded(files) {
        if (this.props.record.data.petty_no_receipt && files[0]?.id && !files[0].error) {
            await this.props.record.update({ petty_no_receipt: false });
        }
        return super.onFileUploaded(files);
    }
    openPreview() {
        const record = this.props.record;
        if (this.env.somotPettySelectAuditRow) {
            this.env.somotPettySelectAuditRow(record, { forceOpen: true });
            return;
        }
        this.env.somotPettyReceiptPreview?.(
            this.files.map((file) => ({ id: file.id, name: file.name, mimetype: file.mimetype })),
            { recordId: record?.id || null, lineTitle: (record?.data?.name || "").trim() }
        );
    }
    async clearReceipts() {
        for (const file of [...this.files]) await this.onFileRemove(file.id);
        this.env.somotPettyReceiptPreview?.([], { recordId: this.props.record?.id || null });
    }
}
registry.category("fields").add("somot_petty_receipts", { ...many2ManyBinaryField, component: PettyReceiptField });

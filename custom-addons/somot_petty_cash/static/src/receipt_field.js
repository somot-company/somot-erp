/** @odoo-module **/
import { registry } from "@web/core/registry";
import { Many2ManyBinaryField, many2ManyBinaryField } from "@web/views/fields/many2many_binary/many2many_binary_field";

class PettyReceiptField extends Many2ManyBinaryField {
    static template = "somot_petty_cash.CompactReceipts";
    openPreview() {
        this.env.somotPettyReceiptPreview?.(this.files.map(file => ({id:file.id, name:file.name, mimetype:file.mimetype})));
    }
    async clearReceipts() {
        for (const file of [...this.files]) await this.onFileRemove(file.id);
        this.env.somotPettyReceiptPreview?.([]);
    }
}
registry.category("fields").add("somot_petty_receipts", {...many2ManyBinaryField, component:PettyReceiptField});

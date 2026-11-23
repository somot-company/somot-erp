/** @odoo-module **/
import { registry } from "@web/core/registry";
import { MonetaryField, monetaryField } from "@web/views/fields/monetary/monetary_field";
import { formatFloat } from "@web/views/fields/formatters";
class PayrollMoney extends MonetaryField {
    get currency() {
        const c = super.currency;
        return c ? { ...c, position: "before" } : null;
    }
    get formattedValue() {
        const amount = formatFloat(this.value, { digits: [16, 2], trailingZeros: true });
        return this.props.readonly && !this.props.hideSymbol ? `${this.currencySymbol}\u00a0${amount}` : amount;
    }
}
registry.category("fields").add("somot_payroll_money", { ...monetaryField, component: PayrollMoney });

// List footers use the formatter registry rather than the field component.
// This widget is restricted to PHP payroll previews by the import validator.
export function formatPayrollMoney(value) {
    return `₱\u00a0${formatFloat(value, { digits: [16, 2], trailingZeros: true })}`;
}
registry.category("formatters").add("somot_payroll_money", formatPayrollMoney);

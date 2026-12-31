/** @odoo-module **/
import { hasTouch } from "@web/core/browser/feature_detection";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";
import { registry } from "@web/core/registry";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { Many2ManyCheckboxesField, many2ManyCheckboxesField } from "@web/views/fields/many2many_checkboxes/many2many_checkboxes_field";
export class PnlScopePicker extends Many2ManyCheckboxesField {
 static template="somot_revenue_control.PnlScopePicker";
 static components={...Many2ManyCheckboxesField.components,Dropdown};
 setup() {
        super.setup(...arguments);
        this.dropdown = useDropdownState();
    }
    get showPickerHeader() {
        return this.env.isSmall && hasTouch() && document.body.classList.contains("somot-shell-active");
    }

    get selectedCount(){return this.props.record.data[this.props.name].currentIds.length;}
 get selectionLabel(){const chosen=(this.items||[]).filter(item=>this.isSelected(item));return chosen.length===1?chosen[0][1]:this.selectedCount+" Units Selected";}
 get selectionTitle(){return (this.items||[]).filter(item=>this.isSelected(item)).map(item=>item[1]).join(" · ");}
}
registry.category("fields").add("sm_pnl_scope",{...many2ManyCheckboxesField,component:PnlScopePicker});

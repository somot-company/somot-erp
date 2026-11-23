/** @odoo-module **/
import { Component, xml } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
class PayrollEmployee extends Component {
 static props={...standardFieldProps};
 static template=xml`<div class="spp-employee"><strong t-esc="props.record.data[props.name]"/><small t-esc="props.record.data.employee_code || ''"/></div>`;
}
class PayrollReview extends Component {
 static props={...standardFieldProps};
 static template=xml`<span t-if="props.record.data[props.name]" class="spp-review-icon" tabindex="0" t-att-title="props.record.data[props.name]" t-att-aria-label="props.record.data[props.name]" role="img"><i class="fa fa-exclamation-triangle" aria-hidden="true"/></span><span t-else="" class="spp-review-clear" aria-label="No review issues">—</span>`;
}
registry.category("fields").add("somot_payroll_employee",{component:PayrollEmployee,supportedTypes:["char"]});
registry.category("fields").add("somot_payroll_review",{component:PayrollReview,supportedTypes:["char"]});

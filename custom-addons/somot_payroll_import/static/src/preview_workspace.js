/** @odoo-module **/
import { useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { FormController } from "@web/views/form/form_controller";
import { ViewButton } from "@web/views/view_button/view_button";
import { formView } from "@web/views/form/form_view";
export class PayrollWorkspaceController extends FormController {
 static template="somot_payroll_import.PreviewWorkspace";
 static components={...FormController.components,ViewButton};
 setup(){super.setup();this.workspace=useState({expanded:true});}
 get className(){return {...super.className,'spp-preview-page':true,'spp-preview-expanded':this.workspace.expanded && !this.env.inDialog};}
 toggleWorkspace(){this.workspace.expanded=!this.workspace.expanded;}
 backToList(){this.env.config.historyBack();}
}
registry.category('views').add('somot_payroll_workspace',{...formView,Controller:PayrollWorkspaceController});

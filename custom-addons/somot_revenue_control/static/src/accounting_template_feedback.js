/** @odoo-module **/
import { BadgeSelectionField, badgeSelectionField } from "@web/views/fields/badge_selection/badge_selection_field";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
class AccountingTemplateField extends BadgeSelectionField {
 setup(){super.setup();this.notification=useService("notification");}
 async onChange(value){
  const option=this.options.find(item=>item[0]===value);
  const selected=this.value===value;
  await this.props.record.update({[this.props.name]:selected?false:{id:value,display_name:option?.[1]||""}});
  this.notification.add(selected?"Template removed. Review Accounting Details.":`${option?.[1]||"Template"} applied to Accounting Details. Review before confirming; nothing has been posted by this selection.`,{type:"info"});
  requestAnimationFrame(()=>{
   const panel=document.querySelector(".somot-workflow-pilot .sm-accounting-panel");
   if(!panel||document.querySelector('.sm-adjustment-dialog'))return;
   const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   panel.scrollIntoView({block:"start",behavior:reduced?"auto":"smooth"});
   if(!reduced)panel.animate([{backgroundColor:"#deeee4"},{backgroundColor:"transparent"}],{duration:1000,easing:"ease-out"});
  });
 }
}
registry.category("fields").add("somot_accounting_template",{...badgeSelectionField,component:AccountingTemplateField,supportedTypes:["many2one"]});

import { Component, useSubEnv, useExternalListener } from "@odoo/owl";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
class StartManualAdjustment extends Component {
 static template="somot_revenue_control.StartManualAdjustment";
 static props={...standardFieldProps};
 setup(){this.notification=useService("notification");this.dialog=useService("dialog");}
 async start(){
  const rows=(this.props.record.data.reconcile_data_info||{}).data||[];
  const row=rows.find(line=>line.kind==="suspense");
  if(!row){this.notification.add("No unallocated balance remains. Use Edit on an existing adjustment to change it.",{type:"info"});return;}
  await this.props.record.update({manual_reference:row.reference});
  this.dialog.add(AdjustmentDialog,{record:this.props.record});
 }
}
registry.category("fields").add("somot_start_adjustment",{component:StartManualAdjustment,supportedTypes:["char"]});

import { Dialog } from "@web/core/dialog/dialog";
import { Field } from "@web/views/fields/field";
import { patch } from "@web/core/utils/patch";
import { AccountReconcileDataWidget } from "@account_reconcile_oca/components/account_reconcile_oca_data/account_reconcile_oca_data.esm";
class AdjustmentDialog extends Component {
 static template="somot_revenue_control.AdjustmentDialog";
 static components={Dialog,Field};
 static props={record:Object,close:Function};
 setup(){this.notification=useService("notification");useSubEnv({somotAdjustmentDialog:true});}
 get locked(){const d=this.props.record.data;return !!(d.is_reconciled||d.manual_exchange_counterpart||!d.manual_reference);}
 async done(){await this.props.record.save();this.env.bus.trigger("SOMOT_ADJUSTMENT_SAVED");this.props.close();}
}
patch(AccountReconcileDataWidget.prototype,{
 setup(){super.setup(...arguments);this.adjustmentDialog=useService("dialog");},
 async selectReconcileLine(ev,line){
  if(!document.querySelector('.somot-workflow-pilot'))return super.selectReconcileLine(...arguments);
  if(this.props.record.data.is_reconciled||line.kind==='liquidity')return;
  await this.props.record.update({manual_reference:line.reference});
  this.adjustmentDialog.add(AdjustmentDialog,{record:this.props.record});
 }
});

// Use the dialog's native dismiss path (including its own discard handling).
patch(Dialog.prototype,{
 setup(){
  super.setup(...arguments);
  useExternalListener(document,'click',async ev=>{
   if(!this.data.isActive||!document.querySelector('.somot-workflow-pilot'))return;
   const modal=this.modalRef.el;
   const content=modal?.querySelector('.modal-content');
   if(!content||content.contains(ev.target))return;
   if(ev.target.closest?.('.o_popover,.o-dropdown--menu,.o-autocomplete--dropdown-menu'))return;
   const isPicker=content.classList.contains('o_select_create_dialog_content');
   const isReadOnly=!!content.querySelector('.o_form_readonly')&&!content.querySelector('.o_form_editable');
   if(!isPicker&&!isReadOnly)return;
   if(this.outsideDismissing)return;
   this.outsideDismissing=true;
   try{await this.dismiss();}finally{this.outsideDismissing=false;}
  });
 }
});

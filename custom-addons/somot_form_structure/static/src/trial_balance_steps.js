/** @odoo-module **/
import { useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { formView } from "@web/views/form/form_view";
import { FormController } from "@web/views/form/form_controller";
export class TrialBalanceSteps extends FormController {
 static template="somot_form_structure.TrialBalanceSteps";
 setup(){super.setup(...arguments);this.smSteps=useState({index:0,busy:false});this.smStepLabels=({
 'vat.report.wizard':['Period & Scope','Presentation'],
 'journal.ledger.report.wizard':['Period & Scope','Presentation'],
 'account.payment.register':['Payment Method','Amount & Date','Review & Confirm'],
 }[this.props.resModel]||['Period & Scope','Filters','Presentation']);}
 get lastStep(){return this.smStepLabels.length-1;}
 async validateStep(){
  const valid=await this.model.root.checkValidity({displayNotification:false});
  if(valid)return true;
  // Native checks also see mounted fields on future steps. Only block Next for
  // errors in this step; final business actions still run native full validation.
  if(!this.rootRef?.el)return false;
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const invalid=[...this.rootRef.el.querySelectorAll('.sm-trial-page-'+this.smSteps.index+' .o_field_invalid')].some(el=>el.getClientRects().length>0);
  if(invalid)await this.model.root.checkValidity({displayNotification:true});
  return !invalid;
 }
 async nextStep(){if(this.smSteps.busy||this.smSteps.index>=this.lastStep)return;this.smSteps.busy=true;try{if(this.model.root.data.only_one_unaffected_earnings_account===false)return;if(await this.validateStep())this.smSteps.index++;}finally{this.smSteps.busy=false;}}
 get paymentSummary(){const data=this.model.root.data;const name=v=>v?.display_name||v?.data?.display_name||v?.data?.name||'';return [{label:'Journal',value:name(data.journal_id)},{label:'Method',value:name(data.payment_method_line_id)},{label:'Amount',value:new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(data.amount||0)+' '+(name(data.currency_id))},{label:'Date',value:data.payment_date?.toISODate?.()||data.payment_date||''}];}
 previousStep(){if(!this.smSteps.busy)this.smSteps.index=Math.max(0,this.smSteps.index-1);}
 goStep(index){if(!this.smSteps.busy&&index<this.smSteps.index)this.smSteps.index=index;}
 async beforeExecuteActionButton(params){const result=await super.beforeExecuteActionButton(params);if(result===false&&params.special!=='cancel'&&this.rootRef?.el){await new Promise(resolve=>requestAnimationFrame(resolve));const invalid=this.rootRef.el.querySelector('.sm-trial-page .o_field_invalid');const page=invalid?.closest('.sm-trial-page');const match=page?.className.match(/sm-trial-page-(\d+)/);if(match)this.smSteps.index=Number(match[1]);}return result;}
 async cancelSteps(){await this.beforeExecuteActionButton({special:'cancel'});await this.env.dialogData?.close();}
}
registry.category('views').add('somot_trial_balance_steps',{...formView,Controller:TrialBalanceSteps});

registry.category('views').add('somot_invoicing_steps',{...formView,Controller:TrialBalanceSteps});

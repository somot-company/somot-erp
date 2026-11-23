/** @odoo-module **/
import { useState, useExternalListener, useEffect, onWillUnmount } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { useService } from "@web/core/utils/hooks";
import { ReconcileDesk } from "@somot_revenue_control/reconcile_desk";
patch(ReconcileDesk.prototype, {
 setup(){super.setup(...arguments);this.proofAction=useService("action");
  this.proofPreview=useState({open:false,url:null,loading:false,error:null});this.proofPreviewRequest=0;
  useExternalListener(window,"keydown",ev=>{if(ev.key==="Escape")this.closeProofPreview();});
  useExternalListener(window,"pointerdown",ev=>{if(this.proofPreview.open&&!ev.target.closest?.(".sm-proof-image-drawer,.sm-high-match-row"))this.closeProofPreview();});
  useEffect(()=>{this.closeProofPreview();},()=>[this.bankId]);
  onWillUnmount(()=>{this.proofPreviewRequest++;});},
 async filterProofTransfers(branchId){
  if(this.state.busy||this.state.loading)return;
  if(this.picks.length){this.state.error="Save or clear the current selection before filtering by the proof branch.";return;}
  this.state.branch=String(branchId);this.state.kind="transfer";this.state.mode="sources";this.state.query="";
  this.state.preview=null;this.state.advanced=false;if(this.advancedElement)this.advancedElement.open=false;
  await this.load();
 },
 closeProofPreview(){this.proofPreviewRequest++;this.proofPreview.open=false;this.proofPreview.url=null;},
 proofRowClick(ev,row){if(!row.proof_high_confidence||ev.target.closest("button,input,a,label"))return;this.previewPaymentProof(row.proof_ids[0]);},
 async previewPaymentProof(id){
  const request=++this.proofPreviewRequest,bankId=this.bankId;
  Object.assign(this.proofPreview,{open:true,url:null,loading:true,error:null});
  try{
   const result=await this.orm.call("account.bank.statement.line","somot_payment_proof_image",[[bankId],id]);
   if(request!==this.proofPreviewRequest||bankId!==this.bankId)return;
   this.proofPreview.url=result.url;this.proofPreview.error=result.url?null:"Proof image is no longer available.";
  }catch(error){if(request===this.proofPreviewRequest)this.proofPreview.error="Could not load proof image.";}
  finally{if(request===this.proofPreviewRequest)this.proofPreview.loading=false;}
 },
 async openPaymentProof(id){await this.proofAction.doAction(await this.orm.call("account.bank.statement.line","action_somot_payment_proof",[[this.bankId],id]),{onClose:()=>this.load()});},
});

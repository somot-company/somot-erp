/** @odoo-module **/
import { Component, xml, onMounted, onWillUnmount, useExternalListener } from "@odoo/owl";
import { useBus, useService } from "@web/core/utils/hooks";
import { WebClient } from "@web/webclient/webclient";

export function controllerMotionKey(controller){
 if(!controller)return null;
 return controller.jsId || [controller.action?.id,controller.action?.res_id,controller.props?.resId,controller.props?.type].join(":");
}
const GROUPS=".sf-heading,.cwh-toolbar,.sm-revenue-toolbar,.sf-bank-hero,.sf-financial-stack .sf-metric,.cwh-kpi,.sm-revenue-kpi,.sc-opening-warning,.sc-bank-movement-card,.sf-cash-panel,.sf-needs-panel,.sf-expense-workspace,.cwh-panel,.sm-revenue-chart-panel,.sm-revenue-comparison,.o_control_panel,.o_form_sheet>.oe_title,.o_form_sheet>.o_group,.o_form_sheet>.o_notebook";
export function pageMotionTargets(root){
 if(!root || root.matches?.(".o_account_reconcile_oca") || root.querySelector(".o_account_reconcile_oca"))return [];
 const all=[...root.querySelectorAll(GROUPS)].filter(el=>el.getClientRects().length && !el.closest(".o_dialog,.o_popover,.o_inactive_modal"));
 // Do not animate both a container and its descendants, or individual table rows.
 const targets=all.filter(el=>!all.some(parent=>parent!==el&&parent.contains(el))).slice(0,10);
 // Native list/kanban: reveal the viewport frame once, never thousands of rows.
 if(targets.length<=1){
  const viewport=root.querySelector(".o_content");
  if(viewport?.getClientRects().length && !targets.some(parent=>parent.contains(viewport)))targets.push(viewport);
 }
 return targets.length?targets:[root];
}
export function playPageReveal(root,animations){
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 for(const [index,element] of pageMotionTargets(root).entries()){
  if(!element.animate)continue;
  // Chat layouts contain fixed keyboard/composer surfaces: opacity only there.
  const chat=element.matches?.(".o-mail-Discuss")||element.querySelector?.(".o-mail-Discuss");
  const frames=chat?[{opacity:.35},{opacity:1}]:[{opacity:.35,transform:"translate3d(0,6px,0)"},{opacity:1,transform:"translate3d(0,0,0)"}];
  const animation=element.animate(frames,{duration:180,delay:Math.min(index*22,88),easing:"cubic-bezier(.22,.75,.25,1)",fill:"backwards"});
  animations.add(animation);
  animation.onfinish=()=>{animations.delete(animation);animation.cancel();};
  animation.oncancel=()=>animations.delete(animation);
 }
}
export class SoMotPageMotion extends Component {
 static template=xml`<t/>`;static props={};
 setup(){
  this.action=useService("action");this.animations=new Set();this.key=null;this.frame=0;
  const navigate=()=>{
   const key=controllerMotionKey(this.action.currentController);
   if(!key || key===this.key)return;
   this.key=key;this.schedule();
  };
  useBus(this.env.bus,"ACTION_MANAGER:UI-UPDATED",navigate);
  onMounted(navigate);
  useExternalListener(document,"click",event=>{
   const tab=event.target.closest?.('[role="tab"],.o_notebook .nav-link');
   if(!tab || tab.closest('.o_account_reconcile_oca,.o_dialog,.o_popover') || tab.getAttribute('aria-selected')==='true' || tab.classList.contains('active'))return;
   const notebook=tab.closest('.o_notebook');
   if(notebook)this.schedule(()=>notebook.querySelector('.tab-pane.active'));
   else {const id=tab.getAttribute('aria-controls');if(id)this.schedule(()=>document.getElementById(id));}
  },{capture:true,passive:true});
  onWillUnmount(()=>{cancelAnimationFrame(this.frame);this.cancel();});
 }
 cancel(){for(const animation of this.animations)animation.cancel();this.animations.clear();}
 schedule(resolve){
  cancelAnimationFrame(this.frame);this.cancel();
  this.frame=requestAnimationFrame(()=>{
   this.frame=requestAnimationFrame(()=>{
    const manager=document.querySelector('.o_action_manager');
    const root=resolve?resolve():manager?.querySelector(':scope > .o_action')||manager?.firstElementChild;
    if(root?.isConnected)playPageReveal(root,this.animations);
   });
  });
 }
}
WebClient.components={...WebClient.components,SoMotPageMotion};

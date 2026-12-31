/** @odoo-module **/
import { dashboardRoot, createDashboardMotion } from "./dashboard_motion";
import { Component, xml, onMounted, onWillUnmount, useEffect } from "@odoo/owl";
import { useBus, useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { Notebook } from "@web/core/notebook/notebook";
import { DiscussContent } from "@mail/core/public_web/discuss_content";
import { WebClient } from "@web/webclient/webclient";

export function controllerMotionKey(controller){
 if(!controller)return null;
 return controller.jsId || [controller.action?.id,controller.action?.res_id,controller.props?.resId,controller.props?.type].join(":");
}
const ROWS="tbody>tr:not(.o_list_table_footer):not(.o_list_record_remove),.o_kanban_record,.o-mail-NotificationItem,.o-mail-DiscussSidebarChannel,.o-mail-Message";
const GROUPS=".sf-heading,.cwh-toolbar,.sm-revenue-toolbar,.sf-bank-hero,.sf-financial-stack .sf-metric,.cwh-kpi,.sm-revenue-kpi,.sc-opening-warning,.sc-bank-movement-card,.sf-cash-panel,.sf-needs-panel,.sf-expense-workspace,.cwh-panel,.sm-revenue-chart-panel,.sm-revenue-comparison,.o_control_panel,.o_form_sheet>.oe_title,.o_form_sheet>.o_group,.o_form_sheet>.o_notebook,.o-mail-DiscussSidebar,.o-mail-DiscussContent-header,.o-mail-Thread";
const WORK_ROWS = ROWS + ",.pw-illustrated-card,.pm-work-row,.bl-card,.bl-list-row";
const WORK_GROUPS = GROUPS + ",.sm-luma-header,.po-dg-single-bar,.sm-pt-controlbar,.pm-stats,.pw-column-head,.pm-list-heading,.pm-next-step,.bl-toolbar,.sm-ps-head,.sm-ps-subbar,.sm-ps-panel";
const WORK_READY = ".pw-illustrated-card,.pm-work-list,.bl-products,.bl-list-frame,.sm-ps-panel";
// Original expressive spring for sidebar, popups and dropdowns.
const springCurve = "linear(0, .104, .332, .587, .81, .972, 1.068, 1.11, 1.113, 1.093, 1.064, 1.036, 1.013, .998, .989, .987, .988, .991, .994, .997, 1)";
export const workspaceSpring = window.CSS?.supports("animation-timing-function", springCurve)
 ? springCurve : "cubic-bezier(.25,.8,.3,1.32)";
const editorialEase = "cubic-bezier(0.16, 1, 0.3, 1)";
const inFlight = new Set();
const motionOn = () => document.documentElement?.classList.contains("sm-motion-on");

// Stop only the reveals owned by this module, never charts or reconciliation.
export function stopPageMotion() {
 for(const animation of inFlight) animation.cancel();
 inFlight.clear();
}

function visible(element){
 if(element.closest('.o_dialog,.o_popover,.o_inactive_modal'))return false;
 if(motionOn()&&element.closest('.pw-drawer,.pp-inspector,.pp-modal,.sm-ps-modal'))return false;
 const rect=element.getBoundingClientRect();
 return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<window.innerHeight;
}
export function pageMotionPlan(root){
 if(!root || root.closest?.('.o_account_reconcile_oca') || root.querySelector('.o_account_reconcile_oca'))return [];
 const modern=motionOn();
 if(modern && (root.closest?.('.sm-rec-split') || root.querySelector('.sm-rec-split')))return [];
 const rows=[];let inspected=0,sidebarCount=0,messageCount=0;
 for(const element of root.querySelectorAll(modern ? WORK_ROWS : ROWS)){
  if(++inspected>100||rows.length===16)break;
  if(element.closest('.o_list_table')&&!element.matches('tr.o_data_row,tr.o_group_header'))continue;
  if(!visible(element))continue;
  if(element.matches('.o-mail-DiscussSidebarChannel')){if(sidebarCount>=8)continue;sidebarCount++;}
  if(element.matches('.o-mail-Message')){if(messageCount>=8)continue;messageCount++;}
  rows.push(element);
 }
 const visibleRows=rows.filter(element=>!rows.some(parent=>parent!==element&&parent.contains(element)));
 const candidates=[...root.querySelectorAll(modern ? WORK_GROUPS : GROUPS)].filter(visible);
 const groups=candidates.filter(element=>!candidates.some(parent=>parent!==element&&parent.contains(element))).slice(0,8);
 // A native table gets a viewport wipe, then its visible rows unfold individually.
 const viewport=root.querySelector('.o_content');
 if(!modern&&visibleRows.length&&viewport&&visible(viewport)&&!groups.some(element=>visibleRows.some(row=>element.contains(row))))groups.push(viewport);
 // In Motion mode the rows carry their own reveal. Never wipe or fade their scrolling parent twice.
 const panels=modern ? groups.filter(group=>!visibleRows.some(row=>group.contains(row))) : groups;
 const plan=[...panels.map(element=>({element,kind:visibleRows.some(row=>element.contains(row))?'container':'group'})),...visibleRows.map(element=>({element,kind:'row'}))];
 // Read geometry once and reveal in visual reading order, rather than restarting each category at delay zero.
 return plan.map(item=>({...item,rect:item.element.getBoundingClientRect()}))
  .sort((a,b)=>a.rect.top-b.rect.top||a.rect.left-b.rect.left)
  .map((item,index)=>({...item,index,delay:modern ? Math.min(index*18,140) : Math.min(index*48,720)}));
}
const activeReveals=new WeakMap(),revealElements=new WeakMap();
export function playPageReveal(root,animations,seen){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const modern=motionOn();
 const plan=pageMotionPlan(root);
 for(const {element,kind,delay} of plan){
  if(!element.animate||seen?.has(element))continue;
  seen?.add(element);
  if(activeReveals.has(element))continue;
  const frames=modern
   ?[{opacity:kind==='row'?0.6:0.65,translate:kind==='row'?'0 6px':'0 8px'}, {opacity:1,translate:'0 0'}]
   :kind==='container'
   ?[{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)'}]
   :kind==='row'
    ?[{opacity:0,transform:'translateY(-14px)'},{opacity:1,transform:'translateY(0)'}]
    :[{opacity:0,transform:'translateY(10px)',clipPath:'inset(0 0 15% 0)'},{opacity:1,transform:'translateY(0)',clipPath:'inset(0 0 0% 0)'}];
  const timing=modern
   ?{duration:kind==='row'?260:280,delay,easing:editorialEase,fill:'backwards'}
   :{duration:kind==='row'?520:440,delay,easing:'cubic-bezier(.22,.75,.25,1)',fill:'backwards'};
  const animation=element.animate(frames,timing);
  inFlight.add(animation);
  animations.add(animation);activeReveals.set(element,animation);revealElements.set(animation,element);
  const forget=()=>{inFlight.delete(animation);animations.delete(animation);if(activeReveals.get(element)===animation)activeReveals.delete(element);};
  animation.onfinish=()=>{forget();animation.cancel();};
  animation.oncancel=forget;
 }
}
export function cancelAll(animations){for(const animation of animations){inFlight.delete(animation);const element=revealElements.get(animation);if(element&&activeReveals.get(element)===animation)activeReveals.delete(element);animation.cancel();}animations.clear();}
// A short navigation-only observer catches async rows/messages and root replacement.
// It is disconnected after content settles (or the hard deadline), never left polling.
export function revealWhenReady(resolve,animations,accentOnly=false){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return {stop(){}};
 const seen=new WeakSet();let stopped=false,quiet=0,frame=0,deadline=0,dashboard;
 const host=document.querySelector('.o_action_manager');
 const finish=()=>{if(stopped)return;stopped=true;observer?.disconnect();clearTimeout(quiet);clearTimeout(deadline);cancelAnimationFrame(frame);};
 const stop=()=>{finish();dashboard?.destroy();};
 const run=()=>{
  if(stopped)return;
  const root=resolve();if(!root?.isConnected)return;
  const scope=dashboardRoot(root);
  if(scope){if(dashboard?.root!==scope){dashboard?.destroy();dashboard=createDashboardMotion(scope);}dashboard.refresh();}
  else if(!accentOnly) playPageReveal(root,animations,seen);
  const busy=root.getAttribute?.('aria-busy')==='true'||root.querySelector('[aria-busy="true"],.o_loading');
  const loaded=root.querySelector('.o_data_row,.o_kanban_record,.o_form_sheet,.cwh-kpi,.sm-revenue-kpi,.sf-bank-hero,.o_view_nocontent,.o_nocontent_help,.o-mail-Message');
  clearTimeout(quiet);
  if((loaded||(motionOn()&&root.querySelector(WORK_READY)))&&!busy)quiet=setTimeout(finish,220);
 };
 const observer=host?new MutationObserver(run):null;
 observer?.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-busy']});
 deadline=setTimeout(finish,6000);
 run();
 frame=requestAnimationFrame(run); // One layout-ready retry; seen elements never replay.
 return {stop};
}
export class SoMotPageMotion extends Component {
 static template=xml`<t/>`;static props={};
 setup(){
  this.action=useService('action');this.animations=new Set();this.key=null;
  const navigate=()=>{
   const key=controllerMotionKey(this.action.currentController);
   if(!key||key===this.key)return;
   this.key=key;this.pending?.stop();cancelAll(this.animations);
   this.pending=revealWhenReady(()=>{const manager=document.querySelector('.o_action_manager');return manager?.querySelector(':scope > .o_action')||manager?.firstElementChild;},this.animations,motionOn());
  };
  useBus(this.env.bus,'ACTION_MANAGER:UI-UPDATED',navigate);onMounted(navigate);
  onWillUnmount(()=>{this.pending?.stop();cancelAll(this.animations);});
 }
}
patch(Notebook.prototype,{
 setup(){
  super.setup(...arguments);
  const animations=new Set();let previous=this.state.currentPage,pending;
  useEffect(()=>{
   if(previous===this.state.currentPage)return;
   previous=this.state.currentPage;pending?.stop();cancelAll(animations);
   pending=revealWhenReady(()=>this.activePane.el,animations);
  },()=>[this.state.currentPage]);
  onWillUnmount(()=>{pending?.stop();cancelAll(animations);});
 }
});
// Thread changes do not create another native action controller. Reveal only on
// conversation identity changes, never on typing, keyboard resize or incoming messages.
patch(DiscussContent.prototype,{
 setup(){
  super.setup(...arguments);
  const animations=new Set();let previous=this.thread?.localId,pending;
  useEffect(()=>{
   const key=this.thread?.localId;
   if(!key||key===previous)return;
   previous=key;pending?.stop();cancelAll(animations);
   pending=revealWhenReady(()=>this.root.el,animations);
  },()=>[this.thread?.localId]);
  onWillUnmount(()=>{pending?.stop();cancelAll(animations);});
 }
});
WebClient.components={...WebClient.components,SoMotPageMotion};

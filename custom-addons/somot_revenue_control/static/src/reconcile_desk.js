import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
/** @odoo-module **/
import { Component, onWillStart, onWillUnmount, onMounted, onPatched, useExternalListener, useState, useRef } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useBus, useService } from "@web/core/utils/hooks";
import { standardFieldProps } from "@web/views/fields/standard_field_props";

// Persist candidate positions across keyed form remounts when selecting bank transactions.
let previousCandidateLayout = null;

// UAT embedded browser fallback for environments without Web Animations API.
function animateElement(element, keyframes, options = {}) {
 const [from = {}, to = {}] = keyframes || [];
 if (!element) return null;
 if (typeof element.animate === "function") return element.animate(keyframes, options);
 const duration = Number(options.duration || 0);
 const delay = Number(options.delay || 0);
 const easing = options.easing || "ease";
 const previous = {transition: element.style.transition, opacity: element.style.opacity, transform: element.style.transform};
 let startTimer = null; let endTimer = null; let frame = null; let restored = false;
 const value = (frame, name, fallback) => frame && frame[name] !== undefined ? frame[name] : fallback;
 const restore = () => {
  if (restored) return; restored = true;
  if (startTimer) clearTimeout(startTimer); if (endTimer) clearTimeout(endTimer); if (frame) cancelAnimationFrame(frame);
  element.style.transition = previous.transition; element.style.opacity = previous.opacity; element.style.transform = previous.transform;
 };
 element.style.opacity = value(from, "opacity", element.style.opacity || "");
 element.style.transform = value(from, "transform", element.style.transform || "");
 const start = () => {
  element.style.transition = "opacity " + duration + "ms " + easing + ", transform " + duration + "ms " + easing;
  frame = requestAnimationFrame(() => { element.style.opacity = value(to, "opacity", element.style.opacity || ""); element.style.transform = value(to, "transform", element.style.transform || ""); });
  endTimer = setTimeout(restore, duration + 40);
 };
 startTimer = setTimeout(start, delay);
 return {cancel: restore};
}
export class ReconcileDesk extends Component {
 static components={Dropdown,DropdownItem,SomotCalendarPicker};
 static template="somot_revenue_control.ReconcileDesk";
 static props={...standardFieldProps};
 setup(){
  useBus(this.env.bus,"SOMOT_ADJUSTMENT_SAVED",()=>this.load());
  this.orm=useService("orm");this.state=useState({loading:false,busy:false,error:"",data:null,picks:{},mode:"",branch:"",kind:"all",entryKind:"all",query:"",start:"",end:"",allDates:false,preview:null,audit:false,advanced:false,inspectorTab:"summary",inspectorCollapsed:false});
  this.onCandidateDateRange = ({ from, to }) => {
   this.state.start = from || "";
   this.state.end = to || "";
   this.state.allDates = !from && !to ? this.state.allDates : false;
   this.load();
  };
  this.root=useRef("desk");
  this.pilotScope=null;
  onMounted(()=>{
   this.pilotScope=this.root.el?.closest(".o_account_reconcile_oca_info");
   this.pilotScope?.classList.add("somot-workflow-pilot");
  });
  onWillUnmount(()=>this.pilotScope?.classList.remove("somot-workflow-pilot"));
  useExternalListener(document,'click',ev=>{
   if(!this.root.el||document.querySelector('.o_dialog:not(.o_inactive_modal)'))return;
   if(ev.target.closest?.('.o_popover,.o-dropdown--menu,.o-autocomplete--dropdown-menu'))return;
   const scope=this.root.el.closest('.o_account_reconcile_oca');
   for(const details of scope?.querySelectorAll('.sm-cash-report-popover[open],.sm-saved-popover[open],.sm-selection-popover[open],.sm-desk-range[open],.sm-workflow-context-details[open]')||[]){
    if(!details.contains(ev.target))details.open=false;
   }
   if(this.state.preview&&!ev.target.closest?.('.sm-workflow-preview,.sm-desk-view,.sm-rec-inspector,.sm-cash-retention-note'))return;
  });
  useExternalListener(document,'keydown',ev=>{
   if(ev.key!=='Escape'||!this.root.el||document.querySelector('.o_dialog:not(.o_inactive_modal)'))return;
   for(const details of this.root.el.querySelectorAll('.sm-cash-report-popover[open],.sm-saved-popover[open],.sm-selection-popover[open],.sm-desk-range[open],.sm-workflow-context-details[open]'))details.open=false;
   if(this.state.inspectorTab==='details'){this.state.preview=null;this.state.inspectorTab='summary';}
  });

  this.animateCandidates=()=>{
   if(!this.root.el||!this.state.data||this.state.loading)return;
   const key=this.bankId;
   if(this.motionBankId===key)return;
   const rows=[...this.root.el.querySelectorAll(".sm-desk-results tbody tr")];
   if(!rows.length)return;
   this.motionBankId=key;
   const origin=this.root.el.querySelector(".sm-desk-results tbody").getBoundingClientRect().top;
   const scope=[this.state.data.bank,this.state.mode,this.state.data.currency].join("|");
   const current=new Map(rows.map(row=>[row.dataset.matchKey,row.getBoundingClientRect().top-origin]));
   const previous=previousCandidateLayout?.scope===scope?previousCandidateLayout.positions:null;
   previousCandidateLayout={scope,positions:current};
   if(!previous||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   this.rowAnimations?.forEach(a=>a.cancel());this.rowAnimations=[];
   for(const row of rows){
    const oldTop=previous.get(row.dataset.matchKey);
    if(oldTop===undefined)continue;
    const delta=oldTop-current.get(row.dataset.matchKey);
    if(Math.abs(delta)<1)continue;
    // FLIP: same candidate travels from its previous slot to its new rank.
    const animation = animateElement(row,
     [{transform:"translateY("+delta+"px)"},{transform:"translateY(0)"}],
     {duration:520,easing:"cubic-bezier(.22,.75,.25,1)"}
    );
    if (animation) this.rowAnimations.push(animation);
   }
  };
  // Only a bank switch arms this one-shot reveal, for either reconciliation state.
  onMounted(()=>{
   const controller=this.env.parentController;
   const entrance=controller?.somotBankEntrance;
   if(!entrance)return;
   controller.somotBankEntrance=null;
   if(entrance.recordId!==this.bankId||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   const root=this.root.el;
   const groups=[
    [".sm-workflow-heading",0],
    [".sm-workflow-modes,.sm-completed-actions",70],
    [".sm-desk-filters",130],
    [".sm-desk-results thead,.sm-desk-linked h4",180],
    [".sm-workflow-footer,.sm-desk-balanced",300],
   ];
   this.entranceAnimations=[];
   const reveal=(element,delay,slide=false)=>{
    const animation = animateElement(element,
     [{opacity:0,transform:slide?"translateY(10px)":"none"},{opacity:1,transform:slide?"translateY(0)":"none"}],
     {duration:420,delay,easing:"cubic-bezier(.22,.75,.25,1)",fill:"backwards"}
    );
    if (animation) this.entranceAnimations.push(animation);
   };
   for(const [selector,delay] of groups)for(const element of root.querySelectorAll(selector))reveal(element,delay);
   [...root.querySelectorAll(".sm-desk-results tbody tr,.sm-desk-linked .sm-desk-selected-row")].slice(0,10).forEach((row,index)=>reveal(row,210+index*45,true));
  });
  onWillUnmount(()=>this.entranceAnimations?.forEach(animation=>animation.cancel()));
  onMounted(this.animateCandidates);onPatched(this.animateCandidates);
  onWillUnmount(()=>this.rowAnimations?.forEach(a=>a.cancel()));
  this.alignRegions=()=>{};
  onMounted(()=>{this.advancedElement=this.root.el.closest(".somot-reconcile-pilot")?.querySelector("details.sm-rec-advanced");if(this.advancedElement){this.onAdvancedToggle=()=>{if(!this.dead){this.state.advanced=this.advancedElement.open;if(this.advancedElement.open)this.revealAccounting();}};this.advancedElement.addEventListener("toggle",this.onAdvancedToggle);this.state.advanced=this.advancedElement.open;}});this.revision=0;this.dead=false;onWillStart(()=>this.load());onWillUnmount(()=>{this.dead=true;cancelAnimationFrame(this.accountingFrame);this.revision++;if(this.advancedElement&&this.onAdvancedToggle)this.advancedElement.removeEventListener("toggle",this.onAdvancedToggle);});
 }
 shortDate(value){if(!value)return "";const date=new Date(value.slice(0,10)+"T00:00:00Z");return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"}).format(date);}
 filterLabel(key){
  if(key==='branch')return this.state.data?.branches.find(b=>String(b.id)===this.state.branch)?.name||'All Permitted Units';
  const labels=key==='kind'?{all:'All Revenue',transfer:'POS Transfers',cash:'Cash',card:'Card',grab:'Grab',foodpanda:'Foodpanda',shopee:'Shopee'}:{all:'All Open Entries',payments:'Payments',invoices:'Invoices / Bills'};
  return labels[this.state[key]]||labels.all;
 }
 get statusIcon(){
  const d=this.state.data;
  const icon=d?.exception?'error':d?.reconciled||this.isBalanced?'approval':this.selectedTotal>0?'partial':'pending';
  return '/somot_revenue_control/static/src/img/reconcile-'+icon+'.png';
 }
 get bankId(){return this.props.record.resId;}
 money(n){return new Intl.NumberFormat("en-PH",{style:"currency",currency:this.state.data?.currency||"PHP"}).format(n||0);}
 get picks(){return Object.values(this.state.picks);}
 get total(){return this.picks.reduce((sum,p)=>sum+Number(p.amount||0),0);}
 get selectedTotal(){return (this.state.data?.allocated||0)+this.total;}
 get after(){return (this.state.data?.remaining||0)-this.total;}
 get validPicks(){return this.picks.every(p=>Number.isFinite(Number(p.amount))&&Number(p.amount)>0&&Number(p.amount)<=p.available+.005);}
 get isBalanced(){return Math.abs(this.after)<.005&&this.validPicks&&this.selectedTotal>0;}
 get canApply(){return !this.state.busy&&!this.state.loading&&this.picks.length>0&&this.validPicks&&this.after>=-.005&&!this.state.data?.exception;}
 get canConfirm(){const d=this.state.data;return d&&!d.reconciled&&d.checked&&!d.exception&&!this.state.loading&&!this.state.busy&&this.validPicks&&Math.abs(this.after)<.005&&(this.picks.length>0||d.ready);}
 get status(){const d=this.state.data;if(!d)return "Loading";if(d.reconciled||d.exception)return d.status;if(!d.checked)return "Needs review";if(this.canConfirm)return "Ready for validation";if(this.selectedTotal>0)return "Partial allocation";return d.status;}
 get matchType(){const count=(this.state.data?.selected.length||0)+this.picks.length;return count>1?"One bank · multiple sources":count===1?"One bank · one source":"No selection";}
 get blockReason(){const d=this.state.data;if(!d)return "";if(d.exception)return d.exception;if(!d.checked)return "Marked for investigation. Review the transaction before confirming.";if(!this.validPicks)return "Check the allocation amounts.";if(this.after<-.005)return "Selected amounts exceed the bank transaction.";if(this.after>.005)return `Allocate ${this.money(this.after)} more to balance this transaction.`;return "Balanced. Ready to confirm.";}
 dateTime(value){return new Date(value.replace(" ","T")+"Z").toLocaleString("en-PH");}
 async load(){
  const rev=++this.revision;this.state.loading=true;this.state.error="";
  try{const s=this.state;const data=await this.orm.call("account.bank.statement.line","somot_workspace_data",[[this.bankId]],{filters:{mode:s.mode,branch:s.branch,kind:s.kind,entry_kind:s.entryKind,query:s.query,start:s.start,end:s.end,all_dates:s.allDates}});if(!this.dead&&rev===this.revision){this.state.data=data;this.state.mode=data.mode;if(data?.overview)this.env.bus.trigger("SOMOT_RECONCILE_OVERVIEW",data.overview);}}
  catch(e){if(!this.dead&&rev===this.revision)this.state.error=e.data?.message||e.message||"Could not load candidates.";}
  finally{if(!this.dead&&rev===this.revision)this.state.loading=false;}
 }
 async search(ev){ev.preventDefault();await this.load();}
 async filter(key,ev){this.state[key]=key==="allDates"?ev.target.checked:ev.target.value;this.state.preview=null;await this.load();}
 async mode(mode){if(this.state.busy)return;if(this.advancedElement)this.advancedElement.open=false;this.state.advanced=false;if(mode===this.state.mode)return;if(this.picks.length){this.state.error="Save or clear the current selection before changing matching mode.";return;}this.state.mode=mode;this.state.query="";this.state.preview=null;await this.load();}
 toggle(row,ev){if(ev.target.checked){this.state.picks[row.key]={...row,amount:row.type==="receipt"?row.available:Math.min(Math.max(0,this.after),row.available)};}else delete this.state.picks[row.key];}
 amount(key,ev){this.state.picks[key].amount=ev.target.value;}
 drop(key){delete this.state.picks[key];}
 clear(){this.state.picks={};this.state.error="";}
 selectSuggested(){const keys=new Set(this.state.data.exact_keys);const row=this.state.data.rows.find(r=>keys.has(r.key));if(row&&!this.picks.length)this.state.picks[row.key]={...row,amount:Math.min(this.state.data.remaining,row.available)};}
 async refreshRecord(){await this.props.record.load();await this.load();const p=this.env.parentController;if(p?.model?.root){await p.model.root.load();p.render(true);}}
 selectionPayload(){return this.picks.map(p=>({id:p.id,type:p.type,amount:Number(p.amount)}));}
 async apply(){if(!this.canApply)return;this.state.busy=true;this.state.error="";try{await this.orm.call("account.bank.statement.line",this.state.mode==="sources"?"somot_desk_allocate":"somot_workspace_apply_entries",[[this.bankId],this.selectionPayload()]);this.state.picks={};await this.refreshRecord();}catch(e){this.state.error=e.data?.message||e.message;}finally{this.state.busy=false;}}
 async remove(line){if(this.state.busy)return;this.state.busy=true;this.state.error="";try{await this.orm.call("account.bank.statement.line",this.state.mode==="sources"?"somot_desk_remove":"somot_workspace_remove_entry",[[this.bankId],line.id]);this.state.picks={};await this.refreshRecord();}catch(e){this.state.error=e.data?.message||e.message;}finally{this.state.busy=false;}}
 async reviewed(checked){if(this.state.busy)return;this.state.busy=true;try{await this.orm.call("account.bank.statement.line","somot_workspace_review",[[this.bankId],checked]);await this.refreshRecord();}catch(e){this.state.error=e.data?.message||e.message;}finally{this.state.busy=false;}}
 nextIds(){const rows=this.env.parentController?.model?.root?.records||[];const i=rows.findIndex(r=>r.resId===this.bankId);return [...rows.slice(i+1),...rows.slice(0,i)].map(r=>r.resId);}
 async goNext(ids){const p=this.env.parentController;if(!p?.model?.root){await this.refreshRecord();return;}await p.model.root.load();const rows=p.model.root.records;const next=ids.map(id=>rows.find(r=>r.resId===id&&!r.data.is_reconciled)).find(Boolean)||rows.find(r=>r.resId!==this.bankId&&!r.data.is_reconciled);if(next)await p.selectRecord(next);else await this.refreshRecord();p.render(true);}
 async skip(){if(this.picks.length){this.state.error="Save or clear the current selection before moving on.";return;}await this.goNext(this.nextIds());}
 async confirm(){if(!this.canConfirm)return;this.state.busy=true;this.state.error="";const ids=this.nextIds();try{await this.orm.call("account.bank.statement.line","somot_workspace_finalize",[[this.bankId],this.state.mode,this.selectionPayload(),this.state.data.bank_amount,this.state.data.allocated]);this.state.picks={};await this.goNext(ids);}catch(e){this.state.error=e.data?.message||e.message||"Confirmation failed. Refresh and review the transaction.";}finally{if(!this.dead)this.state.busy=false;}}
 get inspectorMenuId(){return `sm-rec-insp-menu-${this.bankId||0}`;}
 get inspectorTabLabel(){return this.state.inspectorTab==='details'?'Line Details':this.state.inspectorTab==='audit'?'Audit History':'Summary & Match';}
 get exactMatchRow(){
  const d=this.state.data;
  if(!d||d.reconciled||d.ready||this.picks.length||!d.exact_keys||d.exact_keys.length!==1)return null;
  return (d.rows||[]).find(r=>r.key===d.exact_keys[0])||null;
 }
 get allocatedPercent(){
  const bank=Math.abs(Number(this.state.data?.bank_amount||0));
  if(!bank)return 0;
  return Math.min(100,Math.max(0,Math.round((Math.abs(Number(this.selectedTotal||0))/bank)*100)));
 }
 get matchedCount(){return (this.state.data?.selected?.length||0)+this.picks.length;}
 get statusTone(){
  const d=this.state.data;
  if(!d)return 'neutral';
  if(d.exception||!d.checked||this.after<-.005)return 'danger';
  if(d.reconciled||this.isBalanced)return 'brand';
  if(this.selectedTotal>0)return 'warn';
  return 'neutral';
 }
 setInspectorTab(tab){
  this.state.inspectorTab=tab;
  this.state.inspectorCollapsed=false;
  const el=document.getElementById(this.inspectorMenuId);
  if(el&&typeof el.hidePopover==='function'){try{el.hidePopover();}catch{}}
 }
 toggleInspector(){this.state.inspectorCollapsed=!this.state.inspectorCollapsed;}
 togglePreviewPick(){
  const row=this.state.preview;
  if(!row||this.state.busy||this.state.loading)return;
  if(this.state.picks[row.key]){delete this.state.picks[row.key];}
  else{this.state.picks[row.key]={...row,amount:row.type==="receipt"?row.available:Math.min(Math.max(0,this.after),row.available)};}
 }
 open(row){
  if(this.state.preview?.key===row.key&&this.state.inspectorTab==='details'){
   this.state.preview=null;
   this.state.inspectorTab='summary';
   return;
  }
  this.state.preview=row;
  this.state.inspectorTab='details';
  this.state.inspectorCollapsed=false;
 }
 revealAccounting(){
  cancelAnimationFrame(this.accountingFrame);
  this.accountingFrame=requestAnimationFrame(()=>{this.accountingFrame=requestAnimationFrame(()=>{
   if(this.dead||!this.advancedElement?.open)return;
   this.advancedElement.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
   this.advancedElement.querySelector("summary")?.focus({preventScroll:true});
  });});
 }
 advanced(){const el=this.advancedElement;if(el){el.open=!el.open;this.state.advanced=el.open;}}

 async broaden(){this.state.allDates=true;await this.load();}
}
registry.category("fields").add("somot_reconcile_desk",{component:ReconcileDesk,supportedTypes:["integer"]});

/** @odoo-module **/
import { Component, useState, onWillStart, onWillUnmount, useRef } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useSetupAction } from "@web/search/action_hook";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";

const productNameOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const monthlySortValues = {
 product: line => line.name,
 previous: line => line.previous_qty === false ? null : line.previous_qty,
 received: line => line.received_qty,
 onhand: line => line.on_hand_qty,
 closing: line => line.counted ? line.count_qty : null,
 unitcost: line => line.unit_cost,
 value: line => line.counted ? line.count_qty * (line.unit_cost || 0) : null,
};

export class InventoryWorkspace extends Component {
 static template="somot_branch_inventory_order.Workspace";
 static props=["*"];
 setup() {
  this.root=useRef("workspace");this.searchSerial=0;this.searchTimer=null;
  this.orm=useService("orm");this.action=useService("action");this.notify=useService("notification");this.dialog=useService("dialog");
  const d=new Date();const day=[d.getFullYear(),`${d.getMonth()+1}`.padStart(2,"0"),`${d.getDate()}`.padStart(2,"0")].join("-");
  this.state=useState({branches:[],catalogGroups:[],sheet:null,company:"",warehouse:"",date:day,scope:"daily",closingKind:"monthly",search:"",category:"",filter:"counted",dirty:false,busy:false,collapsed:false,suggestions:[],searching:false,showSuggestions:false,removedIds:[],editingIds:[],columnWidths:{}});
  this.state.missingCostOnly = false;
  this.state.sortKey = null;
  this.state.sortDescending = false;
  useSetupAction({getLocalState:()=>({sheet_id:this.state.sheet?.id || false}),beforeLeave:async()=>{if(this.state.busy)return false;const okay=await this.discardOkay();if(okay)this.state.dirty=false;return okay;}});
  this.unload=(ev)=>{if(this.state.dirty){ev.preventDefault();ev.returnValue="";}};
  window.addEventListener("beforeunload",this.unload);
  onWillUnmount(()=>{this.stopColumnResize?.();window.removeEventListener("beforeunload",this.unload);clearTimeout(this.searchTimer);this.searchSerial++;});
  onWillStart(async()=>{this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[(this.props.state?.sheet_id ?? this.props.action.params?.sheet_id) || false]));});
 }
 apply(data) {
  if (data.sheet?.id !== this.state.sheet?.id) {
   this.state.missingCostOnly = false;
   this.state.sortKey = null;
   this.state.sortDescending = false;
   this.state.filter = data.sheet?.closing ? "all" : "counted";
  }
  this.state.branches=data.branches;this.state.catalogGroups=data.categories || [...new Set((data.sheet?.lines || []).map(l=>l.category))].map(name=>({id:name,name,full_name:name}));
  if(data.sheet){this.state.sheet=data.sheet;this.state.company=`${data.sheet.company_id}`;this.state.warehouse=`${data.sheet.warehouse_id}`;this.state.date=data.sheet.date;this.state.scope=data.sheet.scope;if(data.sheet.closing)this.state.closingKind=data.sheet.closing.request_kind || data.sheet.closing.kind;}
  else if(!this.state.company && data.branches.length){const branch=data.branches.find(b=>b.id===data.default_company_id);this.state.company=branch?`${branch.id}`:"";this.state.warehouse=branch?`${branch.warehouses[0]?.id || ""}`:"";if(branch?.closing_only)this.state.scope="monthly";}
  this.state.dirty=false;this.state.showSuggestions=false;this.state.removedIds=[];this.state.editingIds=[];
 }
 get tableColumns(){const columns=[{key:'remove',width:36},{key:'product',width:260},{key:'previous',width:130},{key:'received',width:115},{key:'onhand',width:125},{key:'unit',width:80},{key:'closing',width:125}];if(!this.isMonthly)columns.push({key:'order',width:115});if(this.costPreview&&!this.isMonthly)columns.push({key:'average',width:125},{key:'cogs',width:165});if(this.isMonthly&&this.state.sheet?.closing.can_review)columns.push({key:'unitcost',width:125},{key:'value',width:125});return columns;}
 columnWidth(key){return this.state.columnWidths[key]||this.tableColumns.find(c=>c.key===key)?.width||100;}
 get columnTableStyle(){return 'width:'+this.tableColumns.reduce((sum,c)=>sum+this.columnWidth(c.key),0)+'px';}
 startColumnResize(ev,key){if(ev.button!==0)return;ev.preventDefault();ev.stopPropagation();this.stopColumnResize?.();const start=ev.clientX,width=this.columnWidth(key);const move=e=>{this.state.columnWidths[key]=Math.max(64,Math.min(1200,width+e.clientX-start));};const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop);this.stopColumnResize=null;};this.stopColumnResize=stop;window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);}
 resizeColumnKey(ev,key){if(!['ArrowLeft','ArrowRight'].includes(ev.key))return;ev.preventDefault();this.state.columnWidths[key]=Math.max(64,Math.min(1200,this.columnWidth(key)+(ev.key==='ArrowRight'?16:-16)));}
 get selectedBranch(){return this.state.branches.find(b=>`${b.id}`===this.state.company);}
 get warehouses(){return this.selectedBranch?.warehouses || [];}
 get costPreview(){return Boolean(this.state.sheet?.cost_preview);}
 get isSupplies(){return this.state.sheet?.closing?.valuation_type === "supplies";}
 get isMonthly(){return Boolean(this.state.sheet?.closing);}
 get canReview(){return Boolean(this.isMonthly && this.state.sheet.closing.can_review && this.state.sheet.closing.state==="draft");}
 get closingValue(){return this.lines.reduce((sum,l)=>sum+(l.counted?l.count_qty*(l.unit_cost || 0):0),0);}
 get locked(){return this.state.sheet?.state!=="draft";}
 get lines(){return this.state.sheet?.lines || [];}
 get categories(){return this.state.catalogGroups;}
 get counted(){return this.lines.filter(l=>l.counted).length;}
 get required(){return this.lines.filter(l=>l.required_count).length;}
 get requiredCounted(){return this.lines.filter(l=>l.required_count && l.counted).length;}
 get ordered(){return this.lines.filter(l=>l.order_qty>0).length;}
 get showsMonthlyCosts() { return Boolean(this.isMonthly && this.state.sheet.closing.can_review); }
 get missingCostCount() { return this.lines.filter(line => !(line.unit_cost > 0)).length; }
 get visibleLines() {
  const words = this.normalize(this.state.search).trim().split(/\s+/).filter(Boolean);
  const rows = this.lines.filter(line =>
   words.every(word => this.normalize(`${line.code} ${line.name}`).includes(word)) &&
   (!this.state.category || line.category === this.state.category) &&
   (!this.showsMonthlyCosts || !this.state.missingCostOnly || !(line.unit_cost > 0)) &&
   (this.state.filter === "all" ||
    (this.state.filter === "counted" && (line.counted || this.state.editingIds.includes(line.id))) ||
    (this.state.filter === "uncounted" && !line.counted) ||
    (this.state.filter === "order" && line.order_qty > 0))
  );
  const getValue = this.isMonthly && monthlySortValues[this.state.sortKey];
  if (!getValue) return rows;
  const direction = this.state.sortDescending ? -1 : 1;
  return rows.sort((a, b) => {
   const left = getValue(a), right = getValue(b);
   if (left == null) return right == null ? 0 : 1;
   if (right == null) return -1;
   return direction * (typeof left === "string" ? productNameOrder.compare(left, right) : left - right);
  });
 }
 sortBy(key) {
  this.state.sortDescending = this.state.sortKey === key && !this.state.sortDescending;
  this.state.sortKey = key;
 }
 sortDirection(key) {
  if (!this.isMonthly || !monthlySortValues[key]) return undefined;
  if (this.state.sortKey !== key) return "none";
  return this.state.sortDescending ? "descending" : "ascending";
 }
 sortIcon(key) {
  const direction = this.sortDirection(key);
  if (direction === "none") return "fa-sort";
  return direction === "ascending" ? "fa-sort-asc" : "fa-sort-desc";
 }
 normalize(text){return (text || "").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/đ/g,"d");}
 searchKeydown(ev){if(ev.key==="Escape")this.state.showSuggestions=false;}
 searchInput(ev){
  this.state.search=ev.target.value;clearTimeout(this.searchTimer);const serial=++this.searchSerial;
  this.state.suggestions=[];this.state.showSuggestions=Boolean(this.state.search.trim() && this.state.sheet && !this.locked && !this.isMonthly);this.state.searching=this.state.showSuggestions;
  if(!this.state.showSuggestions)return;
  const company=this.state.sheet.company_id;const query=this.state.search;
  this.searchTimer=setTimeout(async()=>{try{const matches=await this.orm.call("somot.inventory.sheet","search_products",[company,query]);if(serial===this.searchSerial)this.state.suggestions=matches;}finally{if(serial===this.searchSerial)this.state.searching=false;}},220);
 }
 async pickProduct(product){
  this.state.showSuggestions=false;clearTimeout(this.searchTimer);this.searchSerial++;
  this.state.busy=true;
  try{
   if(!this.lines.some(l=>l.product_id===product.id)){
    await this.persist();await this.orm.call("somot.inventory.sheet","add_products",[[this.state.sheet.id],[product.id]]);
    this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));
   }
   this.state.category="";this.state.filter="counted";this.state.search="";const row=this.lines.find(l=>l.product_id===product.id);if(row)this.state.editingIds.push(row.id);
  }finally{this.state.busy=false;}
  requestAnimationFrame(()=>{const input=this.root.el?.querySelector(`[data-product-id="${product.id}"] input`);input?.scrollIntoView({block:"nearest"});input?.focus();});
 }
 number(n){return new Intl.NumberFormat(undefined,{maximumFractionDigits:3}).format(n);}
 async confirm(body){return new Promise(resolve=>this.dialog.add(ConfirmationDialog,{body,confirm:()=>resolve(true),cancel:()=>resolve(false)}));}
 async discardOkay(){return !this.state.dirty || await this.confirm("Discard unsaved worksheet changes?");}
 changeBranch(ev){
  this.state.company=ev.target.value;
  this.state.warehouse=`${this.warehouses[0]?.id || ""}`;
  if(this.selectedBranch?.closing_only)this.state.scope="monthly";
 }
 async openSheet(mode="new"){
  if(!await this.discardOkay())return;
  if(!this.state.company || !this.state.warehouse){this.notify.add("Select a branch and warehouse.",{type:"warning"});return;}
  this.state.busy=true;
  try {this.apply(await this.orm.call("somot.inventory.sheet","open_workspace",[Number(this.state.company),Number(this.state.warehouse),this.state.date,this.state.scope,mode,this.state.closingKind]));this.state.search="";this.state.category="";this.state.filter=this.isMonthly?"all":"counted";}finally{this.state.busy=false;}
 }
 setCount(line,ev){const value=ev.target.value.trim();const n=value===""?null:Number(value);if(n!==null && (!Number.isFinite(n)||n<0)){ev.target.value=line.counted?line.count_qty:"";this.notify.add("Enter a non-negative quantity.",{type:"warning"});return;}line.counted=n!==null;line.count_qty=n ?? 0;if(this.isMonthly)this.state.sheet.closing.reviewed=false;if(line.historical_cost){line.historical_cost.estimated_cogs=null;line.historical_cost.issues=["Count changed: save or refresh to recalculate"];}this.state.dirty=true;}
 setOrder(line,ev){const n=Number(ev.target.value);if(!Number.isFinite(n)||n<0){ev.target.value=line.order_qty;return;}line.order_qty=n;this.state.dirty=true;}
 setCost(line,ev){const n=Number(ev.target.value);if(!Number.isFinite(n)||n<0){ev.target.value=line.unit_cost;return;}if(n===line.unit_cost)return;line.unit_cost=n;line.cost_edited=true;this.state.sheet.closing.reviewed=false;this.state.dirty=true;}
 async persist(){
  if(!this.locked)await this.orm.call("somot.inventory.sheet","save_workspace",[[this.state.sheet.id],this.lines.map(l=>({id:l.id,count_qty:l.counted?l.count_qty:null,order_qty:l.order_qty})),this.state.sheet.note,this.state.removedIds]);
  if(this.canReview){
   await this.orm.call("somot.inventory.sheet","save_monthly_review",[[this.state.sheet.id],this.lines.map(l=>({product_id:l.product_id,unit_cost:l.unit_cost,edited:Boolean(l.cost_edited)})),this.state.sheet.closing.note,this.state.sheet.closing.reviewed]);
   for(const line of this.lines)line.cost_edited=false;
  }
  this.state.removedIds=[];this.state.dirty=false;
 }
 async save(){this.state.busy=true;try{await this.persist();if(this.costPreview)this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));this.notify.add("Changes saved.",{type:"success"});}finally{this.state.busy=false;}}
 async closeMonthly(){
  if(!await this.confirm("Post this reviewed inventory valuation and lock the month-end count?"))return;
  this.state.busy=true;try{await this.persist();await this.orm.call("somot.inventory.sheet","action_close_monthly",[[this.state.sheet.id]]);this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));this.notify.add("Inventory closed. COGS adjustment posted.",{type:"success"});}finally{this.state.busy=false;}
 }
 async refreshHistoricalCosts(){
  this.state.busy=true;try{await this.persist();if(this.isMonthly)await this.orm.call("somot.inventory.sheet","action_refresh_historical_costs",[[this.state.sheet.id]]);this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));this.notify.add("Historical costs refreshed. Review missing data and pending bills.",{type:"info"});}finally{this.state.busy=false;}
 }
 async fillMonthlyCosts(){
  this.state.busy=true;
  try {
   await this.persist();
   await this.orm.call("somot.inventory.sheet","action_fill_monthly_costs",[[this.state.sheet.id]]);
   this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));
  } finally {
   this.state.busy=false;
  }
 }
 async refreshMonthly(){
  this.state.busy=true;
  try {
   await this.persist();
   const result=await this.orm.call("somot.inventory.sheet","action_refresh_monthly_products",[[this.state.sheet.id]]);
   this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));
   if(result.pending_units){
    this.notify.add("Some counts need re-entry. Clear the marked counts, refresh the list, then recount in the new units.",{type:"warning",sticky:true});
   }else if(result.updated_units){
    this.notify.add("Product units updated. Review the unit costs for the changed products before closing.",{type:"success"});
   }
  } finally {
   this.state.busy=false;
  }
 }
 async returnMonthly(){
  if(!await this.confirm("Return this monthly count to Draft for correction?"))return;
  this.state.busy=true;try{await this.persist();await this.orm.call("somot.inventory.sheet","action_return_monthly_count",[[this.state.sheet.id]]);this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));}finally{this.state.busy=false;}
 }
 async submit(){
  if(!this.counted && !this.ordered){this.notify.add("Enter a count or an order quantity before submitting.",{type:"warning"});return;}
  if(this.isMonthly && this.counted!==this.lines.length){this.notify.add("Count every product. Enter 0 when none is on hand.",{type:"warning"});return;}
  const text=this.isMonthly?"Submit this complete monthly count for accountant review? No order or accounting entry is created at submission.":this.ordered?`Submit inventory and send ${this.ordered} ordered products grouped by supplier? CWH reviews its order requests before confirmation.`:"Submit inventory only? No purchase order will be created.";
  if(!await this.confirm(text+(this.counted && this.state.sheet?.stock_count_enabled?" Counted quantities will update On Hand immediately.":"")))return;
  this.state.busy=true;try{await this.persist();await this.orm.call("somot.inventory.sheet","action_submit",[[this.state.sheet.id]]);this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));this.notify.add("Inventory submitted.",{type:"success"});}finally{this.state.busy=false;}
 }
 async applyStockCount(){
  this.state.busy=true;try{
   await this.orm.call("somot.inventory.sheet","action_apply_submitted_count",[[this.state.sheet.id]]);
   this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));
  }finally{this.state.busy=false;}
 }
 async stockCountMoves(){await this.action.doAction(await this.orm.call("somot.inventory.sheet","action_stock_count_moves",[[this.state.sheet.id]]));}
 async resetDraft(){
  if(!await this.confirm("Reset this worksheet to Draft? Any unconfirmed purchase requests will be cancelled and kept in history. Submitting again creates new requests."))return;
  this.state.busy=true;try{await this.orm.call("somot.inventory.sheet","action_reset_to_draft",[[this.state.sheet.id]]);this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));this.notify.add("Worksheet reset to Draft. You can edit and submit again.",{type:"success"});}finally{this.state.busy=false;}
 }
 async history(){this.action.doAction("somot_branch_inventory_order.history_action");}
 openRFQ(id){this.action.doAction({type:"ir.actions.act_window",res_model:"purchase.order",res_id:Number.isInteger(id)?id:this.state.sheet.purchase_id,views:[[false,"form"]],target:"current"});}
 removeLine(line){
  if(this.locked || this.state.busy || this.isMonthly)return;
  this.state.removedIds.push(line.id);this.state.sheet.lines=this.lines.filter(l=>l.id!==line.id);this.state.editingIds=this.state.editingIds.filter(id=>id!==line.id);this.state.dirty=true;
 }
 async changeGroup(ev){
  const name=ev.target.value;
  clearTimeout(this.searchTimer);this.searchSerial++;this.state.showSuggestions=false;this.state.search="";
  if(this.isMonthly){this.state.category=name;return;}
  if(!name || this.locked){this.state.category=name;this.state.filter="all";return;}
  const group=this.state.catalogGroups.find(g=>g.full_name===name);
  if(!group)return;
  this.state.busy=true;
  try{
   await this.persist();await this.orm.call("somot.inventory.sheet","add_group_products",[[this.state.sheet.id],group.id]);
   this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[this.state.sheet.id]));
   this.state.category=name;this.state.filter="all";
  }finally{this.state.busy=false;}
 }
 async newSheet(){if(!await this.discardOkay())return;this.state.sheet=null;this.state.dirty=false;this.state.search="";this.state.showSuggestions=false;this.state.filter="counted";this.state.removedIds=[];this.state.editingIds=[];}
 focusNext(ev){if(ev.key!=="Enter")return;ev.preventDefault();const all=[...ev.currentTarget.closest("table").querySelectorAll("input:not(:disabled)")];all[all.indexOf(ev.target)+1]?.focus();}
}
registry.category("actions").add("somot_inventory_workspace",InventoryWorkspace);

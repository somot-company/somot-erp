/** @odoo-module **/
import { hasTouch } from "@web/core/browser/feature_detection";
import { Component, useState, onWillStart, onMounted, onPatched, onWillUnmount, useRef } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useSetupAction } from "@web/search/action_hook";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";
import { user } from "@web/core/user";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { SomotSelect } from "@somot_theme/reui_select";
import { buildA4CountSheetHtml, printA4Html } from "./print_sheet";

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
 static components = { Dropdown, SomotCalendarPicker, SomotSelect };
 static props=["*"];
 get showPickerHeader() {
  return this.env.isSmall && hasTouch() && document.body.classList.contains("somot-shell-active");
 }

 setup() {
  this.onCountDateChange = (iso) => {
   if (iso) this.state.date = iso;
  };
  this.printCatDropdown = useDropdownState({
   onOpen: () => {
    this.state.printModal.catSearch = "";
   },
  });
  this.root=useRef("workspace");this.tableScrollRef=useRef("tableScroll");this.detailsBodyRef=useRef("detailsBody");this.printPreviewRef=useRef("printPreviewFrame");this.searchSerial=0;this.searchTimer=null;
  this.orm=useService("orm");this.action=useService("action");this.notify=useService("notification");this.dialog=useService("dialog");
  const d=new Date();const day=[d.getFullYear(),`${d.getMonth()+1}`.padStart(2,"0"),`${d.getDate()}`.padStart(2,"0")].join("-");
  this.state=useState({branches:[],catalogGroups:[],sheet:null,company:"",warehouse:"",date:day,scope:"daily",closingKind:"monthly",search:"",categories:[],groupSearch:"",filter:"all",dirty:false,busy:false,collapsed:false,suggestions:[],searching:false,showSuggestions:false,removedIds:[],editingIds:[],columnWidths:{},
   printModal:{open:false,loading:false,source:"worksheet",categories:[],catSearch:"",showReference:false,blankRows:5,templateData:null}});
  this.state.missingCostOnly = false;
  this.state.sortKey = null;
  this.state.sortDescending = false;
  this.state.canScrollLeft = false;
  this.state.canScrollRight = false;
  this.state.colPrefs = this._loadColPrefs();
  this.state.detailsPage = 0;
  this.state.detailsTotalPages = 1;
  useSetupAction({getLocalState:()=>({sheet_id:this.state.sheet?.id || false}),beforeLeave:async()=>{if(this.state.busy)return false;const okay=await this.discardOkay();if(okay)this.state.dirty=false;return okay;}});
  this.unload=(ev)=>{if(this.state.dirty){ev.preventDefault();ev.returnValue="";}};
  window.addEventListener("beforeunload",this.unload);
  this._onWindowResize = () => { this.updateTableScroll(); this.paginateDetails(); }; window.addEventListener("resize", this._onWindowResize);
  this._onPrintKeydown = (ev) => { if (ev.key === "Escape" && this.state.printModal.open) this.closePrintModal(); };
  window.addEventListener("keydown", this._onPrintKeydown);
  onMounted(() => { this.paginateDetails(); this._detailsRO = new ResizeObserver(() => this.paginateDetails()); if (this.detailsBodyRef.el) this._detailsRO.observe(this.detailsBodyRef.el); });
  onPatched(() => requestAnimationFrame(() => this.paginateDetails()));
  onWillUnmount(()=>{this.stopColumnResize?.();window.removeEventListener("beforeunload",this.unload); window.removeEventListener("resize", this._onWindowResize); window.removeEventListener("keydown", this._onPrintKeydown); this._detailsRO?.disconnect();clearTimeout(this.searchTimer);this.searchSerial++;});
  onWillStart(async()=>{this.apply(await this.orm.call("somot.inventory.sheet","get_workspace",[(this.props.state?.sheet_id ?? this.props.action.params?.sheet_id) || false]));});
 }
 apply(data) {
  if (data.sheet?.id !== this.state.sheet?.id) {
   this.state.missingCostOnly = false;
   this.state.sortKey = null;
   this.state.sortDescending = false;
   this.state.detailsPage = 0;
   this.state.filter = "all";
  }
  this.state.branches=data.branches;this.state.catalogGroups=data.categories || [...new Set((data.sheet?.lines || []).map(l=>l.category))].map(name=>({id:name,name,full_name:name}));
  if(data.sheet){this.state.sheet=data.sheet;this.state.company=`${data.sheet.company_id}`;this.state.warehouse=`${data.sheet.warehouse_id}`;this.state.date=data.sheet.date;this.state.scope=data.sheet.scope;if(data.sheet.closing)this.state.closingKind=data.sheet.closing.request_kind || data.sheet.closing.kind;}
  else if(!this.state.company && data.branches.length){const branch=data.branches.find(b=>b.id===data.default_company_id);this.state.company=branch?`${branch.id}`:"";this.state.warehouse=branch?`${branch.warehouses[0]?.id || ""}`:"";if(branch?.closing_only)this.state.scope="monthly";}
  this.state.dirty=false;this.state.showSuggestions=false;this.state.removedIds=[];this.state.editingIds=[];
  requestAnimationFrame(() => this.updateTableScroll());
 }
 _loadColPrefs(){
  const defaults = { previous: true, received: true, onhand: true, average: false, cogs: false };
  try {
   const saved = JSON.parse(localStorage.getItem("somot_io_col_prefs_v1") || "{}");
   return { ...defaults, ...saved };
  } catch {
   return defaults;
  }
 }
 toggleColumn(key){
  this.state.colPrefs[key] = !this.state.colPrefs[key];
  try { localStorage.setItem("somot_io_col_prefs_v1", JSON.stringify(this.state.colPrefs)); } catch {}
  requestAnimationFrame(() => this.updateTableScroll());
 }
 resetColumnWidths(){
  this.state.columnWidths = {};
  this.closeIoPopover(this.ioColsPopoverId);
  requestAnimationFrame(() => this.updateTableScroll());
 }
 isColVisible(key){
  if (["remove", "product", "unit", "closing", "order", "unitcost", "value", "gear"].includes(key)) return true;
  return this.state.colPrefs?.[key] !== false;
 }
 get ioColsPopoverId(){
  return `sm-io-cols-${this.state.sheet?.id || "new"}`;
 }
 get optionalColumnOptions(){
  const opts = [
   { key: "previous", label: "Previous Count" },
   { key: "received", label: "Received" },
   { key: "onhand", label: "On Hand" },
  ];
  if (this.costPreview && !this.isMonthly) {
   opts.push({ key: "average", label: "Avg. Cost" }, { key: "cogs", label: "Est. COGS" });
  }
  return opts;
 }
 get tableColumns(){
  const columns = [
   { key: "remove", width: 30 },
   { key: "product", width: 240, flex: true },
   { key: "unit", width: 84 },
  ];
  if (this.isColVisible("previous")) columns.push({ key: "previous", width: 70 });
  if (this.isColVisible("received")) columns.push({ key: "received", width: 68 });
  if (this.isColVisible("onhand")) columns.push({ key: "onhand", width: 88 });
  columns.push({ key: "closing", width: 106 });
  if (!this.isMonthly) columns.push({ key: "order", width: 92 });
  if (this.costPreview && !this.isMonthly) {
   if (this.isColVisible("average")) columns.push({ key: "average", width: 96 });
   if (this.isColVisible("cogs")) columns.push({ key: "cogs", width: 102 });
  }
  if (this.isMonthly && this.state.sheet?.closing.can_review) {
   columns.push({ key: "unitcost", width: 100 }, { key: "value", width: 98 });
  }
  columns.push({ key: "gear", width: 32 });
  return columns;
 }
 get hasManualColumnWidths(){return Object.keys(this.state.columnWidths).length>0;}
 columnWidth(key){return this.state.columnWidths[key]||this.tableColumns.find(c=>c.key===key)?.width||80;}
 columnColStyle(col){
  if (this.hasManualColumnWidths) return "width:" + this.columnWidth(col.key) + "px";
  if (col.flex) return "width:auto";
  return "width:" + col.width + "px";
 }
 get columnTableStyle(){
  if (this.hasManualColumnWidths) {
   const total = this.tableColumns.reduce((sum, c) => sum + this.columnWidth(c.key), 0);
   return `width:${total}px;min-width:100%`;
  }
  const fixedSum = this.tableColumns.reduce((sum, c) => sum + (c.flex ? 0 : c.width), 0);
  const minWidth = fixedSum + 210;
  return `width:100%;min-width:${minWidth}px`;
 }
 _snapshotColumnWidths(){
  if(this.hasManualColumnWidths)return;
  const ths=this.tableScrollRef.el?.querySelectorAll('thead th[data-column-key]');
  if(ths?.length){
   for(const th of ths){
    const k=th.getAttribute('data-column-key');
    if(k)this.state.columnWidths[k]=Math.round(th.getBoundingClientRect().width)||this.columnWidth(k);
   }
  }
 }
 startColumnResize(ev,key){
  if(ev.button!==0)return;
  ev.preventDefault();ev.stopPropagation();
  this.stopColumnResize?.();
  this._snapshotColumnWidths();
  const start=ev.clientX,width=this.columnWidth(key);
  const move=e=>{this.state.columnWidths[key]=Math.max(52,Math.min(1200,width+e.clientX-start));this.updateTableScroll();};
  const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop);this.stopColumnResize=null;this.updateTableScroll();};
  this.stopColumnResize=stop;
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
 }
 resizeColumnKey(ev,key){
  if(!['ArrowLeft','ArrowRight'].includes(ev.key))return;
  ev.preventDefault();
  this._snapshotColumnWidths();
  this.state.columnWidths[key]=Math.max(52,Math.min(1200,this.columnWidth(key)+(ev.key==='ArrowRight'?16:-16)));
  this.updateTableScroll();
 }
 updateTableScroll(){
  const el=this.tableScrollRef.el;
  if(!el || !this.visibleLines.length){this.state.canScrollLeft=false;this.state.canScrollRight=false;return;}
  const max=el.scrollWidth-el.clientWidth;
  this.state.canScrollLeft=max>4 && el.scrollLeft>3;
  this.state.canScrollRight=max>4 && (max-el.scrollLeft)>3;
 }
 scrollTableBy(delta){
  const el=this.tableScrollRef.el;
  if(!el)return;
  el.scrollBy({left:delta,behavior:'smooth'});
  setTimeout(()=>this.updateTableScroll(),260);
 }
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
  const selectedCats = this.state.categories;
  const rows = this.lines.filter(line =>
   words.every(word => this.normalize(`${line.code} ${line.name}`).includes(word)) &&
   (!selectedCats.length || selectedCats.includes(line.category)) &&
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
   this.state.categories=[];this.state.filter="counted";this.state.search="";const row=this.lines.find(l=>l.product_id===product.id);if(row)this.state.editingIds.push(row.id);
  }finally{this.state.busy=false;}
  requestAnimationFrame(()=>{const input=this.root.el?.querySelector(`[data-product-id="${product.id}"] input`);input?.scrollIntoView({block:"nearest"});input?.focus();});
 }
 number(n){return new Intl.NumberFormat(undefined,{maximumFractionDigits:3}).format(n);}
 async confirm(body){return new Promise(resolve=>this.dialog.add(ConfirmationDialog,{body,confirm:()=>resolve(true),cancel:()=>resolve(false)}));}
 async discardOkay(){return !this.state.dirty || await this.confirm("Discard unsaved worksheet changes?");}
 changeBranch(ev){
  this.setBranch(ev.target.value);
 }
 setBranch(val){
  this.state.company = val === "" || val === null || val === undefined ? "" : `${val}`;
  this.state.warehouse = `${this.warehouses[0]?.id || ""}`;
  if(this.selectedBranch?.closing_only)this.state.scope="monthly";
 }
 get branchOptions(){
  return [{ value: "", label: "Select branch" }, ...(this.state.branches || []).map(b => ({ value: `${b.id}`, label: b.name }))];
 }
 get warehouseOptions(){
  return (this.warehouses || []).map(w => ({ value: `${w.id}`, label: w.name }));
 }
 get scopeOptions(){
  const out = [];
  if (!this.selectedBranch?.closing_only) out.push({ value: "daily", label: "Daily Count & Order" });
  out.push({ value: "monthly", label: "Monthly Closing" });
  return out;
 }
 get closingKindOptions(){
  return [
   { value: "monthly", label: "Month-end Closing" },
   { value: "opening", label: "Initial Opening Inventory" },
   { value: "supplies_monthly", label: "Operating Supplies — Month-end" },
   { value: "supplies_opening", label: "Operating Supplies — Opening Balance Migration" },
   { value: "supplies_opening_expense", label: "Operating Supplies — Opening Expense Reclassification" },
  ];
 }
 async openSheet(mode="new"){
  if(!await this.discardOkay())return;
  if(!this.state.company || !this.state.warehouse){this.notify.add("Select a branch and warehouse.",{type:"warning"});return;}
  this.state.busy=true;
  try {this.apply(await this.orm.call("somot.inventory.sheet","open_workspace",[Number(this.state.company),Number(this.state.warehouse),this.state.date,this.state.scope,mode,this.state.closingKind]));this.state.search="";this.state.categories=[];this.state.groupSearch="";this.state.filter=this.isMonthly?"all":"counted";}finally{this.state.busy=false;}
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
   const message = result.updated_units
    ? "Units and suggested costs refreshed. Changed units are shown in red."
    : "Product list and suggested costs refreshed.";
   this.notify.add(message,{type:"success"});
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
 shortCategoryName(fullName) {
  const parts = String(fullName || "").split(" / ").filter(Boolean);
  return parts.length ? parts[parts.length - 1] : (fullName || "Uncategorized");
 }
 get filteredCatalogGroups() {
  const q = this.normalize(this.state.groupSearch).trim();
  if (!q) return this.categories;
  return this.categories.filter((c) => this.normalize(`${c.name} ${c.full_name}`).includes(q));
 }
 loadedCountForCategory(fullName) {
  return this.lines.filter((l) => l.category === fullName).length;
 }
 isGroupSelected(fullName) {
  return this.state.categories.includes(fullName);
 }
 toggleGroupCategory(fullName) {
  clearTimeout(this.searchTimer); this.searchSerial++; this.state.showSuggestions = false;
  const idx = this.state.categories.indexOf(fullName);
  if (idx >= 0) {
   this.state.categories.splice(idx, 1);
  } else {
   this.state.categories.push(fullName);
  }
  if (this.state.filter === "counted" && !this.isMonthly) {
   this.state.filter = "all";
  }
 }
 selectAllGroupCategories() {
  this.state.categories = this.categories.map((c) => c.full_name);
  if (!this.isMonthly) this.state.filter = "all";
 }
 clearGroupCategories() {
  this.state.categories = [];
  if (!this.isMonthly) this.state.filter = "all";
 }
 async loadSelectedGroups(loadAll = false) {
  if (!this.state.sheet || this.locked || this.isMonthly || this.state.busy) return;
  const selectedNames = loadAll ? [] : [...this.state.categories];
  const ids = loadAll
   ? []
   : this.state.catalogGroups
      .filter((g) => selectedNames.includes(g.full_name))
      .map((g) => g.id)
      .filter((id) => Number.isInteger(Number(id)));
  if (!loadAll && !ids.length) {
   return this.loadSelectedGroups(true);
  }
  this.closeIoPopover(this.ioGroupPopoverId);
  clearTimeout(this.searchTimer); this.searchSerial++; this.state.showSuggestions = false; this.state.search = "";
  this.state.busy = true;
  try {
   await this.persist();
   await this.orm.call("somot.inventory.sheet", "add_groups_products", [[this.state.sheet.id], ids]);
   this.apply(await this.orm.call("somot.inventory.sheet", "get_workspace", [this.state.sheet.id]));
   this.state.categories = loadAll ? [] : selectedNames;
   this.state.filter = "all";
   this.notify.add(
    loadAll ? "All available products loaded into worksheet." : `Loaded ${ids.length} product group${ids.length === 1 ? "" : "s"} into worksheet.`,
    { type: "success" }
   );
  } finally {
   this.state.busy = false;
  }
 }
 toggleSidebar(){this.env.bus.trigger("SOMOT:SECONDARY:TOGGLE");}
 async newSheet(){if(!await this.discardOkay())return;this.state.sheet=null;this.state.dirty=false;this.state.search="";this.state.categories=[];this.state.groupSearch="";this.state.showSuggestions=false;this.state.filter="counted";this.state.removedIds=[];this.state.editingIds=[];}

 get ioMorePopoverId() {
  return `sm-io-more-${this.state.sheet?.id || "new"}`;
 }
 get ioGroupPopoverId() {
  return `sm-io-group-${this.state.sheet?.id || "new"}`;
 }
 get selectedGroupLabel() {
  const sel = this.state.categories;
  if (!sel.length) return "All groups";
  if (sel.length === 1) {
   const match = this.categories.find(c => c.full_name === sel[0]);
   return match ? match.name : this.shortCategoryName(sel[0]);
  }
  if (this.categories.length && sel.length >= this.categories.length) {
   return `All (${sel.length} groups)`;
  }
  return `${sel.length} groups`;
 }
 get selectedGroupTitle() {
  const sel = this.state.categories;
  if (!sel.length) return "All product groups";
  return sel.map((fn) => this.shortCategoryName(fn)).join(", ");
 }
 get loadGroupsButtonLabel() {
  const sel = this.state.categories;
  if (!sel.length || (this.categories.length && sel.length >= this.categories.length)) {
   return "Load All Groups";
  }
  return `Load Selected (${sel.length})`;
 }
 get ioDocsPopoverId() {
  return `sm-io-docs-${this.state.sheet?.id || "new"}`;
 }
 closeIoPopover(id) {
  const el = this.root.el?.querySelector(`#${id}`);
  try {
   if (el && el.matches(":popover-open")) el.hidePopover();
  } catch {
   el?.hidePopover?.();
  }
 }
 runFromMore(fn) {
  this.closeIoPopover(this.ioMorePopoverId);
  return fn();
 }
 openRfqFromPopover(id) {
  this.closeIoPopover(this.ioDocsPopoverId);
  this.openRFQ(id);
 }
 openStockMovesFromPopover() {
  this.closeIoPopover(this.ioDocsPopoverId);
  this.stockCountMoves();
 }
 get ioDocIdentity() {
  if (!this.state.sheet) {
   return this.state.scope === "monthly"
    ? { kind: "inv-monthly", label: "Monthly Closing" }
    : { kind: "inv-daily", label: "Daily Count & Order" };
  }
  if (this.isMonthly) {
   if (this.isSupplies) return { kind: "inv-supplies", label: "Operating Supplies" };
   return this.state.sheet.closing.kind === "opening"
    ? { kind: "inv-monthly", label: "Opening Inventory" }
    : { kind: "inv-monthly", label: "Monthly Closing" };
  }
  return { kind: "inv-daily", label: "Daily Count & Order" };
 }
 get ioModeTitle() {
  if (!this.state.sheet) {
   return this.state.scope === "monthly" ? "MONTHLY CLOSING" : "DAILY COUNT & ORDER";
  }
  if (this.isMonthly) {
   if (this.isSupplies) return "OPERATING SUPPLIES";
   return this.state.sheet.closing.kind === "opening" ? "OPENING INVENTORY" : "MONTHLY CLOSING";
  }
  return "DAILY COUNT & ORDER";
 }
 get ioStatusMeta() {
  if (!this.state.sheet) return { label: "New Worksheet", tone: "neutral" };
  if (this.isMonthly && this.state.sheet.closing.state === "posted") return { label: "Closed", tone: "success" };
  if (this.locked) return { label: "Submitted", tone: "success" };
  if (this.state.dirty) return { label: "Unsaved", tone: "warning" };
  return { label: "Draft", tone: "neutral" };
 }
 get ioLinkedDocsCount() {
  if (!this.state.sheet) return 0;
  return (this.state.sheet.purchases?.length || 0) + (this.state.sheet.stock_count_applied ? 1 : 0);
 }
 get ioProgressSteps() {
  const sheet = this.state.sheet;
  const isMonth = sheet ? this.isMonthly : this.state.scope === "monthly";
  if (isMonth) {
   const posted = Boolean(sheet && sheet.closing?.state === "posted");
   const reviewed = Boolean(sheet && sheet.closing?.reviewed);
   const submitted = Boolean(sheet && this.locked);
   return [
    { key: "draft", label: "Draft", status: submitted ? "done" : "current" },
    { key: "submitted", label: "Submitted", status: (posted || reviewed) ? "done" : (submitted ? "current" : "upcoming") },
    { key: "reviewed", label: "Reviewed", status: posted ? "done" : (submitted && reviewed ? "current" : "upcoming") },
    { key: "closed", label: "Closed", status: posted ? "done" : "upcoming" },
   ];
  }
  const submitted = Boolean(sheet && this.locked);
  const completed = Boolean(submitted && ((sheet.purchases?.length || 0) > 0 || sheet.stock_count_applied));
  return [
   { key: "draft", label: "Draft", status: submitted ? "done" : "current" },
   { key: "submitted", label: "Submitted", status: completed ? "done" : (submitted ? "current" : "upcoming") },
   { key: "fulfilled", label: "PO / Stock", status: completed ? "done" : "upcoming" },
  ];
 }


 prevDetailsPage() {
  if (this.state.detailsPage > 0) {
   this.state.detailsPage -= 1;
   this.paginateDetails();
  }
 }
 nextDetailsPage() {
  if (this.state.detailsPage < this.state.detailsTotalPages - 1) {
   this.state.detailsPage += 1;
   this.paginateDetails();
  }
 }
 onDetailsFocusIn(ev) {
  const stack = this.detailsBodyRef.el?.querySelector(".sm-io-form-stack");
  if (!stack || this.state.detailsTotalPages <= 1) return;
  const block = ev.target?.closest?.(".sm-io-form-stack > *");
  const pg = block ? Number(block.dataset.smPg) : NaN;
  if (Number.isInteger(pg) && pg !== this.state.detailsPage) {
   this.state.detailsPage = pg;
   this.paginateDetails();
  }
 }
 paginateDetails() {
  const body = this.detailsBodyRef.el;
  if (!body) return;
  const stack = body.querySelector(".sm-io-form-stack");
  if (!stack) {
   this.state.detailsTotalPages = 1;
   this.state.detailsPage = 0;
   return;
  }
  const blocks = [...stack.children].filter(el => el.nodeType === 1);
  // Desktop split-pane only (>= 1120px)
  if (window.innerWidth < 1120) {
   for (const b of blocks) {
    b.classList.remove("sm-pg-hidden");
    delete b.dataset.smPg;
   }
   this.state.detailsTotalPages = 1;
   this.state.detailsPage = 0;
   return;
  }
  const cs = getComputedStyle(body);
  const availH = body.clientHeight - parseFloat(cs.paddingTop || "0") - parseFloat(cs.paddingBottom || "0") - 4;
  if (availH <= 80) return;

  // Reveal all blocks momentarily inside same frame to measure exact natural heights
  for (const b of blocks) b.classList.remove("sm-pg-hidden");
  const gap = parseFloat(getComputedStyle(stack).rowGap || "14") || 14;
  const pages = [[]];
  let curH = 0;
  for (const b of blocks) {
   const h = Math.ceil(b.getBoundingClientRect().height);
   if (h === 0) continue;
   const nextH = pages[pages.length - 1].length ? curH + gap + h : h;
   if (nextH > availH && pages[pages.length - 1].length > 0) {
    pages.push([b]);
    curH = h;
   } else {
    pages[pages.length - 1].push(b);
    curH = nextH;
   }
  }
  const total = Math.max(1, pages.length);
  const active = Math.min(this.state.detailsPage, total - 1);
  for (let p = 0; p < pages.length; p++) {
   for (const b of pages[p]) {
    b.dataset.smPg = String(p);
    if (total > 1 && p !== active) {
     b.classList.add("sm-pg-hidden");
    } else {
     b.classList.remove("sm-pg-hidden");
    }
   }
  }
  if (this.state.detailsTotalPages !== total) this.state.detailsTotalPages = total;
  if (this.state.detailsPage !== active) this.state.detailsPage = active;
 }

 get canPrintTemplate() {
  return Boolean(this.state.sheet || this.state.company);
 }
 async openPrintModal() {
  if (!this.canPrintTemplate) {
   this.notify.add("Select a branch first to print a count sheet.", { type: "warning" });
   return;
  }
  const hasSheetLines = Boolean(this.state.sheet && this.lines.length);
  const pm = this.state.printModal;
  pm.open = true;
  pm.catSearch = "";
  pm.categories = [...this.state.categories];
  pm.source = hasSheetLines ? "worksheet" : "catalog";
  pm.templateData = null;
  if (!hasSheetLines) {
   await this.loadPrintTemplate(false);
  }
  this._prunePrintCategories();
 }
 closePrintModal() {
  this.printCatDropdown.close();
  this.state.printModal.open = false;
 }
 _prunePrintCategories() {
  const pm = this.state.printModal;
  if (!pm.categories.length) return;
  const avail = new Set(this.printCategoryEntries.map((c) => c.value));
  pm.categories = pm.categories.filter((c) => avail.has(c));
 }
 async setPrintSource(source) {
  const pm = this.state.printModal;
  if (pm.source === source) return;
  pm.source = source;
  pm.catSearch = "";
  if (source !== "worksheet") {
   await this.loadPrintTemplate(source === "all");
  }
  this._prunePrintCategories();
 }
 async loadPrintTemplate(includeAll = false) {
  const pm = this.state.printModal;
  const companyId = this.state.sheet?.company_id || Number(this.state.company);
  const warehouseId = this.state.sheet?.warehouse_id || Number(this.state.warehouse) || false;
  const date = this.state.sheet?.date || this.state.date;
  const scope = this.state.sheet?.scope || this.state.scope || "daily";
  if (!companyId) return;
  pm.loading = true;
  try {
   pm.templateData = await this.orm.call("somot.inventory.sheet", "get_print_template", [
    companyId,
    warehouseId,
    date,
    scope,
    includeAll,
   ]);
  } catch (err) {
   this.notify.add(err.data?.message || err.message || "Unable to load printable inventory template.", { type: "danger" });
  } finally {
   pm.loading = false;
  }
 }
 isPrintCategorySelected(cat) {
  return this.state.printModal.categories.includes(cat);
 }
 togglePrintCategory(cat) {
  const sel = this.state.printModal.categories;
  const idx = sel.indexOf(cat);
  if (idx >= 0) sel.splice(idx, 1);
  else sel.push(cat);
 }
 selectAllPrintCategories() {
  this.state.printModal.categories = this.printCategoryEntries.map((c) => c.value);
 }
 clearPrintCategories() {
  this.state.printModal.categories = [];
 }
 onPrintCatSearchInput(ev) {
  this.state.printModal.catSearch = ev.target.value;
 }
 setPrintBlankRows(val) {
  const n = Number(val);
  this.state.printModal.blankRows = Number.isFinite(n) && n >= 0 ? n : 0;
 }
 get printBaseLines() {
  const pm = this.state.printModal;
  if (pm.source === "worksheet" && this.state.sheet) {
   return this.lines;
  }
  return pm.templateData?.lines || [];
 }
 get printCategoryEntries() {
  const counts = new Map();
  for (const l of this.printBaseLines) {
   const cat = l.category || "Uncategorized";
   counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return [...counts.entries()]
   .sort((a, b) => a[0].localeCompare(b[0]))
   .map(([value, count]) => ({ value, name: this.shortCategoryName(value), count }));
 }
 get filteredPrintCategoryEntries() {
  const q = this.normalize(this.state.printModal.catSearch).trim();
  if (!q) return this.printCategoryEntries;
  return this.printCategoryEntries.filter((c) => this.normalize(`${c.name} ${c.value}`).includes(q));
 }
 get printCategoryTriggerLabel() {
  const sel = this.state.printModal.categories;
  const total = this.printCategoryEntries.length;
  if (!sel.length || (total > 0 && sel.length >= total)) {
   return total ? `All Categories (${total})` : "All Categories";
  }
  if (sel.length === 1) return this.shortCategoryName(sel[0]);
  return `${sel.length} categories selected`;
 }
 get printCategoryTriggerTitle() {
  const sel = this.state.printModal.categories;
  if (!sel.length) return "All Categories";
  return sel.map((c) => this.shortCategoryName(c)).join(", ");
 }
 get printCategoryHeaderLabel() {
  const sel = this.state.printModal.categories;
  const total = this.printCategoryEntries.length;
  if (!sel.length || (total > 0 && sel.length >= total)) return "All Categories";
  const names = sel.map((c) => this.shortCategoryName(c));
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2} more`;
 }
 get printBlankRowOptions() {
  return [
   { value: 0, label: "No extra rows" },
   { value: 5, label: "+5 blank rows" },
   { value: 10, label: "+10 blank rows" },
  ];
 }
 get printFilteredLines() {
  const sel = this.state.printModal.categories;
  if (!sel.length) return this.printBaseLines;
  const set = new Set(sel);
  return this.printBaseLines.filter((l) => set.has(l.category || "Uncategorized"));
 }
 get printEstimatedPages() {
  const items = this.printFilteredLines.length + (Number(this.state.printModal.blankRows) || 0);
  const cats = new Set(this.printFilteredLines.map((l) => l.category || "Uncategorized")).size;
  const rows = items + cats;
  return Math.max(1, Math.ceil((rows + 6) / 28));
 }
 get printPreviewHtml() {
  const pm = this.state.printModal;
  if (!pm.open) return "";
  const isMonthlySheet = this.state.sheet ? this.isMonthly : this.state.scope === "monthly";
  const branchName = this.state.sheet?.branch || pm.templateData?.branch || this.selectedBranch?.name || "";
  const whName = this.state.sheet?.warehouse || pm.templateData?.warehouse || this.warehouses.find((w) => `${w.id}` === this.state.warehouse)?.name || "";
  const targetDate = this.state.sheet?.date || pm.templateData?.date || this.state.date;
  const sheetCode = this.state.sheet?.name || (pm.source === "all" ? "Full Branch Catalog Template" : "Pre-Count Template");
  return buildA4CountSheetHtml({
   title: "Physical Inventory Count Sheet",
   subtitle: isMonthlySheet ? "Month-End Stock Valuation Count" : "Branch Stock Count & Order Form",
   sheetCode,
   branch: branchName,
   warehouse: whName,
   date: targetDate,
   isMonthly: isMonthlySheet,
   showReference: Boolean(pm.showReference),
   blankRows: Number(pm.blankRows) || 0,
   lines: this.printFilteredLines,
   categoryLabel: this.printCategoryHeaderLabel,
   printedBy: user.name || "",
  });
 }
 printCountSheetNow() {
  const html = this.printPreviewHtml;
  if (!html) return;
  const iframe = this.printPreviewRef.el;
  if (iframe?.contentWindow) {
   try {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    return;
   } catch {
    // Fallback to dedicated isolated print frame
   }
  }
  printA4Html(html);
 }

 focusNext(ev){if(ev.key!=="Enter")return;ev.preventDefault();const all=[...ev.currentTarget.closest("table").querySelectorAll("input:not(:disabled)")];all[all.indexOf(ev.target)+1]?.focus();}
}
registry.category("actions").add("somot_inventory_workspace",InventoryWorkspace);

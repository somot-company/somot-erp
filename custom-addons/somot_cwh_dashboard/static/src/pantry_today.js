/** @odoo-module **/
import { Component, onWillStart, useExternalListener, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { Layout } from "@web/search/layout";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { iconsaxIcon } from "@somot_theme/iconsax";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { SomotSelect } from "@somot_theme/reui_select";

export class PantryToday extends Component {
    static template = "somot_cwh_dashboard.PantryToday";
    static props = ["*"];
    static components = { Layout, Dropdown, DropdownItem, SomotCalendarPicker, SomotSelect };
    setup() {
        this.orm = useService("orm"); this.action = useService("action"); this.notification = useService("notification");
        this.state = useState({data:null, board:null, personal:null, readiness:null, busy:false, error:"", day:"", department:"all", bucket:"all", view:this.props.action?.params?.view === "personal" ? "personal" : "board", query:"", warehouse:"", opening:null, selectedBranch:null, pages:{}, menuOpen:false, workMode:"mine", personalStage:"total", workPage:0, selectedTask:null, detailOpen:false, selectedStage:"needs",
            tripSelection:[], creatingTrip:false,
            drawer:{open:false, loading:false, acting:false, error:"", row:null, detail:null, deliveryMethod:"inhouse", driverId:"", driverNote:"", confirmAction:null}});
        useExternalListener(window, "keydown", (ev) => { if (ev.key === "Escape" && this.state.drawer.open && !this.state.drawer.acting) this.closeDrawer(); });
        this.sequence=0;
        this.departments=[{key:"all",label:"All Departments"},{key:"orders",label:"Order Management"},{key:"purchasing",label:"Purchasing"},{key:"warehouse",label:"Warehouse"},{key:"production",label:"Kitchen"},{key:"delivery",label:"Delivery"}];
        this.filters=[{key:"all",label:"All stages",icon:""},{key:"buying",label:"Purchase",icon:"purchase-order"},{key:"receiving",label:"Receipt",icon:"open-box"},{key:"production",label:"Manufacturing",icon:"factory"},{key:"dispatch",label:"Dispatch",icon:"supplier"}];
        this.columnInfo={needs:{icon:"folder-invoices",help:"Work waiting for you."},progress:{icon:"settings",help:"Work being executed now."},waiting:{icon:"clock",help:"Waiting on partner or branch."},done:{icon:"checked",help:"Completed today."}};
        onWillStart(()=>this.load());
    }
    icon(name,active=false) { return iconsaxIcon(name,active); }
    async load() {
        const seq=++this.sequence; this.state.busy=true; this.state.error="";
        try {
            const params={day:this.state.day||null,company_id:this.state.data?.company?.id||null,warehouse_id:this.state.warehouse?Number(this.state.warehouse):null};
            const personal=this.state.view==="personal";
            const data=await this.orm.call("somot.pantry.today",personal?"personal_work":"work_board",[],personal?
                {...params,department:this.state.department,mode:this.state.workMode,stage:this.state.personalStage,page:this.state.workPage,query:this.state.query}:
                {...params,department:this.state.department,bucket:this.state.bucket,query:this.state.query,pages:{...this.state.pages}});
            if(seq!==this.sequence)return;
            this.state.data=data; this.state.day=data.day; this.state.warehouse=String(data.warehouse||"");
            if(personal) {this.state.personal=data;if(!(data.rows||[]).some(r=>r.key===this.state.selectedTask))this.state.selectedTask=data.rows?.[0]?.key||null;}
            else {this.state.board=data;}
        } catch(e) { if(seq===this.sequence){this.state.error=e.data?.message||e.message||"Work could not be loaded.";this.state.data=null;} }
        finally { if(seq===this.sequence)this.state.busy=false; }
    }
    async select(field,value) { this.state[field]=value;if(field==="department")this.state.bucket="all";this.state.pages={};this.state.workPage=0;await this.load(); }
    async filterBucket(key) {if(!this.visibleFilters.some(f=>f.key===key))return;this.state.bucket=key;this.state.pages={};this.state.workPage=0;await this.load();}
    async toggleView() {this.state.view=this.state.view==="board"?"personal":"board";this.state.menuOpen=false;await this.load();}
    async setView(view) {if(this.state.view===view)return;this.state.view=view;this.state.menuOpen=false;await this.load();}
    get currentDepartmentLabel() {return (this.departments.find(d=>d.key===this.state.department)||this.departments[0]).label;}
    get deliveryDriverOptions() {
        const list = this.state.drawer.detail?.delivery?.drivers || [];
        return [{ value: "", label: "Select driver (optional)…" }, ...list.map((d) => ({ value: String(d.id), label: d.name }))];
    }
    async shiftDay(delta) {if(!this.state.day)return;const d=new Date(this.state.day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+delta);await this.select("day",d.toISOString().slice(0,10));}
    async moveColumn(column,delta) {this.state.pages[column.key]=Math.max(0,column.page+delta);await this.load();}
    search(ev) {ev.preventDefault();this.state.pages={};this.state.workPage=0;this.load();}
    async clearSearch() {this.state.query="";this.state.pages={};this.state.workPage=0;await this.load();}
    get visibleFilters() {
        const allowed={orders:["requests"],purchasing:["buying"],warehouse:["receiving","dispatch"],production:["production","dispatch"],delivery:["dispatch"]};
        return this.filters.filter(f=>f.key==="all"||this.state.department==="all"||(allowed[this.state.department]||[]).includes(f.key));
    }
    cardType(row) {if(row.is_return)return "Return to CWH";return {buying:"Purchase",receiving:"Receipt",production:"Manufacturing",dispatch_prep:"Prepare dispatch",dispatch:"Delivery",delivery_trip:"Delivery trip",branch_quotation:"Branch order",branch_receipt:"Delivery review",issue_branch_receipt:"Branch backorder",requests:"Branch request",issue_purchase:"Receipt review",issue_production:"Manufacturing"}[row.kind]||row.type;}
    recordActionLabel(row) {
        return {requests:"Review request",buying:"Review purchase",receiving:"Review receipt",production:"Review manufacturing",dispatch_prep:"Prepare dispatch",dispatch:"Deliver now",delivery_trip:"Open trip",branch_quotation:"Confirm order",branch_receipt:"Review delivery",issue_branch_receipt:"Review shortage",issue_purchase:"Review purchase",issue_production:"Review manufacturing"}[row.kind]||"View record";
    }
    get quickActions() {return this.state.data?.quick_actions || [];}
    get dayLabel() {return this.state.day?new Date(this.state.day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"Work date";}
    selectTask(row) {this.state.selectedTask=row.key;this.state.detailOpen=true;}
    get personalStats() {
        const n=this.state.personal?.task_summary||{};
        return [{key:"total",label:"Total tasks",value:n.total||0,icon:"folder-invoices"},{key:"overdue",label:"Overdue",value:n.overdue||0,icon:"clock"},{key:"later",label:"Later today",value:n.later||0,icon:"calendar"},{key:"completed",label:"Completed",value:n.completed||0,icon:"checked"}];
    }
    statNumber(value) {return String(value).padStart(2,"0");}
    get selectedFacts() {
        const r=this.selectedTask;if(!r)return [];
        const party=r.kind==="buying"?"Supplier":["production","issue_production"].includes(r.kind)?"Product":"Partner / branch";
        return [{key:"party",label:party,icon:"supplier",value:r.title},{key:"status",label:"Status",icon:"checked",value:r.status||"—"},{key:"owner",label:"Assigned to",icon:"user",value:r.owner||"Unassigned"},{key:"due",label:"Scheduled",icon:"calendar",value:r.due||"No scheduled date"}];
    }
    get selectedTask() {return this.state.personal?.rows.find(r=>r.key===this.state.selectedTask)||null;}
    get nextRows() {return (this.state.personal?.rows||[]).filter(r=>r.blocked||r.overdue);}
    get laterRows() {return (this.state.personal?.rows||[]).filter(r=>!r.blocked&&!r.overdue);}
    get workGroups() {return [{key:"next",label:"Do next",rows:this.nextRows},{key:"later",label:"Later today",rows:this.laterRows}];}
    get nextInstruction() {
        const kind=this.selectedTask?.kind;
        return {buying:"Check quantities before confirming the order.",requests:"Review the branch request before approving it.",branch_quotation:"Review the branch quotation and confirm it to create the warehouse delivery.",receiving:"Check the goods and quantities against the receipt.",production:"Check ingredient availability and the manufacturing order.",dispatch_prep:"Prepare the branch items and mark Ready for Delivery when packed.",dispatch:"Assign the delivery unit/driver, load the vehicle, and validate once delivered.",delivery_trip:"Review the total vehicle load, start the trip, and mark each branch stop delivered as you arrive.",branch_receipt:"Review dispatch and the linked branch receipt separately.",issue_branch_receipt:"Branch received a partial quantity and opened a backorder or shortage report. Open the sales order to review the difference and coordinate replacement or closure.",issue_purchase:"Review the receipt difference against the original order."}[kind]||"Choose a task to see your next step.";
    }
    get nextActionLabel() {const r=this.selectedTask;if(!r)return "";return {buying:"Open purchase order",requests:"Open branch request",branch_quotation:"Open quotation",receiving:"Open receipt",production:"Open manufacturing order",dispatch_prep:"Open dispatch prep",dispatch:"Open delivery",delivery_trip:"Open delivery trip",branch_receipt:"Open sales order",issue_branch_receipt:"Review sales order",issue_purchase:"Review purchase order"}[r.kind]||"Open record";}
    roleIcon(row) {return {requests:"folder-invoices",buying:"purchase-order",branch_quotation:"folder-invoices",receiving:"supplier",production:"factory",dispatch_prep:"open-box",dispatch:"supplier",delivery_trip:"supplier",branch_receipt:"open-box",issue_branch_receipt:"clock",issue_purchase:"folder-invoices"}[row.kind]||"checked";}
    async selectWorkMode(mode) {this.state.workMode=mode;this.state.workPage=0;await this.load();}
    async selectPersonalStage(key) {this.state.personalStage=(this.state.personalStage===key&&key!=="total")?"total":key;this.state.workPage=0;await this.load();}
    async moveWorkPage(delta) {this.state.workPage=Math.max(0,this.state.workPage+delta);await this.load();}
    get exception() {const rows=this.state.board?.columns?.flatMap(c=>c.rows||[])||[];return rows.find(r=>r.blocked)||rows.find(r=>r.overdue)||null;}
    get boardStages() {
        const art={needs:"total",progress:"overdue",waiting:"later",done:"completed"};
        return (this.state.board?.columns||[]).map(c=>({...c,art:art[c.key]}));
    }
    get selectedBoardColumns() {return (this.state.board?.columns||[]).filter(c=>c.key===this.state.selectedStage);}
    selectStage(key) {if(this.boardStages.some(c=>c.key===key))this.state.selectedStage=key;}
    departmentIcon(key) {return {all:"user-group-man-man",orders:"folder-invoices",purchasing:"purchase-order",warehouse:"open-box",production:"factory",delivery:"supplier"}[key];}
    get count() {return this.state.board?.columns?.reduce((n,c)=>n+c.total,0)||0;}
    taskHeading(row) {
        if(row.is_return)return `Return to CWH · ${row.title}`;
        const labels={requests:"Review branch request",buying:"Confirm purchase",branch_quotation:"Confirm branch order",receiving:"Receive supplier delivery",production:"Prepare kitchen batch",dispatch_prep:"Prepare dispatch",dispatch:"Deliver to branch",delivery_trip:"Delivery trip",branch_receipt:"Verify receipt",issue_branch_receipt:"Branch short receipt",issue_purchase:"Review receipt difference"};
        return ["dispatch_prep","dispatch","delivery_trip","branch_quotation","branch_receipt","issue_branch_receipt"].includes(row.kind)?`${labels[row.kind]} · ${row.title}`:labels[row.kind]||row.type;
    }
    assetKey(row) {
        const kind=row?.kind || row?.bucket;
        if(kind==="receiving")return "02-receiving-supplier-goods";
        if(["production","issue_production"].includes(kind)) {
            if(row.native_state==="done")return "05-production-completed";
            if(["progress","to_close"].includes(row.native_state))return "04-production-in-progress";
            return "03-production-preparation";
        }
        if(kind==="dispatch_prep")return "06-dispatch-ready";
        if(kind==="dispatch"||kind==="delivery_trip")return row.native_state==="done"||row.status==="Out for Delivery"?"07-dispatch-in-transit":"06-dispatch-ready";
        if(["branch_quotation","branch_receipt","issue_branch_receipt","issue_purchase","requests","issues"].includes(kind))return "08-awaiting-confirmation";
        return "01-purchase-fresh-ingredients";
    }
    illustration(row,large=false) {
        const key=this.assetKey(row);
        const hasDetail=["01-purchase-fresh-ingredients","05-production-completed","06-dispatch-ready","08-awaiting-confirmation"].includes(key);
        return `/somot_cwh_dashboard/static/src/img/semi3d/${key}${large&&hasDetail?"-detail":""}.webp`;
    }
    onImageError(ev,row) {const fallback=this.illustration(row);if(ev.target.getAttribute("src")!==fallback)ev.target.src=fallback;}
    async open(row) {
        if(this.state.opening)return;this.state.opening=row.key;
        try {const act=await this.orm.call("somot.pantry.today","open_record",[],{kind:row.kind,record_id:row.id,company_id:this.state.data.company.id,warehouse_id:this.state.warehouse?Number(this.state.warehouse):null});this.closeDrawer();await this.action.doAction(act);}
        catch(e){this.notification.add(e.data?.message||e.message,{type:"danger"});}finally{this.state.opening=null;}
    }
    get drawerRecordType(){return ({'sale.order':'Order details','purchase.order':'Purchase details','stock.picking':'Transfer details','mrp.production':'Production details','stock.picking.batch':'Delivery trip','somot.cwh.order.request':'Branch request'})[this.state.drawer.detail?.model] || 'Task details';}
    get drawerHeroIcon(){return this.icon(this.state.drawer.detail?.model==='mrp.production'?'factory':this.state.drawer.detail?.model==='stock.picking'?'supplier':'shop');}
    drawerNumber(value){return Number(value||0).toLocaleString('en-US',{maximumFractionDigits:3});}
    drawerLineName(line){return (line.title||line.name||'').replace(/^\[[^\]]+\]\s*/,'').replace(/^UAT-\d{8}\s+/,'');}
    drawerLineImage(line){return line.image_url || this.icon('open-box');}
    drawerLineImageError(ev){const fallback=this.icon('open-box');if(ev.target.getAttribute('src')!==fallback)ev.target.src=fallback;}
    drawerLinePercent(line){const r=line.receipt;return r&&r.ordered>0?Math.max(0,Math.min(100,100*r.received/r.ordered)):0;}
    drawerLineSecondary(line){if(line.receipt)return '';const value=(line.qty_secondary||'').trim();return value.toLowerCase()===(line.badge||'').toLowerCase()?'':value;}
    async openDrawer(row) {
        if(!row)return;
        const d=this.state.drawer;
        d.open=true; d.loading=true; d.acting=false; d.error=""; d.row=row; d.detail=null; d.confirmAction=null;
        try {
            const detail=await this.orm.call("somot.pantry.today","task_detail",[],{
                kind:row.kind, record_id:row.id,
                company_id:this.state.data.company.id,
                warehouse_id:this.state.warehouse?Number(this.state.warehouse):null,
            });
            if(d.row?.key!==row.key || !d.open)return;
            d.detail=detail;
            if(detail.delivery) {
                d.deliveryMethod=detail.delivery.method||"inhouse";
                d.driverId=detail.delivery.driver_id?String(detail.delivery.driver_id):"";
                d.driverNote=detail.delivery.driver_note||"";
            }
        } catch(e) {
            if(d.open)d.error=e.data?.message||e.message||"Could not load task details.";
        } finally {
            if(d.row?.key===row.key)d.loading=false;
        }
    }
    closeDrawer() {
        const d=this.state.drawer;
        d.open=false; d.loading=false; d.acting=false; d.error=""; d.confirmAction=null;
    }
    updateApprovedQty(line, ev) {
        const val=Number(ev.target.value);
        if(!Number.isNaN(val) && val>=0) line.approved_qty=Math.min(val, line.max_qty);
    }
    get readyDispatchRows() {
        const needs=(this.state.board?.columns||[]).find(c=>c.key==="needs")?.rows||[];
        return needs.filter(r=>r.kind==="dispatch");
    }
    isTripSelected(id) { return this.state.tripSelection.includes(id); }
    toggleTripSelect(id) {
        const list=this.state.tripSelection;
        const idx=list.indexOf(id);
        if(idx>=0)list.splice(idx,1); else list.push(id);
    }
    selectAllReadyForTrip() {
        this.state.tripSelection=this.readyDispatchRows.map(r=>r.id);
    }
    clearTripSelection() { this.state.tripSelection=[]; }
    async createTripFromSelection() {
        const ids=[...this.state.tripSelection];
        if(!ids.length || this.state.creatingTrip)return;
        this.state.creatingTrip=true;
        try {
            const res=await this.orm.call("somot.pantry.today","create_delivery_trip",[],{
                picking_ids:ids, delivery_method:"inhouse",
                company_id:this.state.data.company.id,
                warehouse_id:this.state.warehouse?Number(this.state.warehouse):null,
            });
            this.state.tripSelection=[];
            if(res?.message)this.notification.add(res.message,{type:"success"});
            await this.load();
            if(res?.id) {
                await this.openDrawer({key:`stock.picking.batch:${res.id}`, kind:"delivery_trip", id:res.id, reference:res.reference, title:res.reference});
            }
        } catch(e) {
            this.notification.add(e.data?.message||e.message||"Could not create delivery trip.",{type:"danger"});
        } finally {
            this.state.creatingTrip=false;
        }
    }
    async triggerStopAction(actionKey, stop, confirmed=false) {
        if(actionKey==="deliver_stop" && !confirmed) {
            this.state.drawer.confirmAction={
                key:"deliver_stop", tone:"primary", stopId:stop.id,
                confirm:`Confirm delivered to ${stop.branch} (${stop.reference})? This validates that branch's delivery transfer.`,
            };
            return;
        }
        await this.triggerDrawerAction({key:actionKey, extraPayload:{picking_id:stop.id}}, true);
    }
    async triggerDrawerAction(act, confirmed=false) {
        const d=this.state.drawer;
        if(d.acting || !d.detail)return;
        if(act.confirm && !confirmed) {
            d.confirmAction=act;
            return;
        }
        d.confirmAction=null;
        d.acting=true;
        d.error="";
        try {
            const payload={...(act.extraPayload||{})};
            if(act.stopId) payload.picking_id=act.stopId;
            if(d.detail.delivery?.editable) {
                payload.method=d.deliveryMethod;
                payload.driver_id=d.driverId?Number(d.driverId):false;
                payload.driver_note=d.driverNote||"";
            }
            if(act.key==="approve" && d.detail.lines?.some(l=>l.editable)) {
                payload.lines=d.detail.lines.filter(l=>l.editable).map(l=>({id:l.id,approved_qty:Number(l.approved_qty||0)}));
            }
            const res=await this.orm.call("somot.pantry.today","task_action",[],{
                kind:d.detail.kind, record_id:d.detail.id, action_key:act.key, payload,
                company_id:this.state.data.company.id,
                warehouse_id:this.state.warehouse?Number(this.state.warehouse):null,
            });
            if(res?.message)this.notification.add(res.message,{type:res.warning?"warning":"success"});
            if(res?.wizard_action) {
                this.closeDrawer();
                await this.action.doAction(res.wizard_action);
                await this.load();
            } else if(res?.close_drawer) {
                this.closeDrawer();
                await this.load();
            } else {
                await this.load();
                await this.openDrawer(d.row);
            }
        } catch(e) {
            d.error=e.data?.message||e.message||"Action could not be completed.";
        } finally {
            d.acting=false;
        }
    }
    async createWork(kind) {
        this.state.menuOpen=false;
        try {const act=await this.orm.call("somot.pantry.today","open_new",[],{kind,company_id:this.state.data.company.id,warehouse_id:this.state.warehouse?Number(this.state.warehouse):null});await this.action.doAction(act);}
        catch(e){this.notification.add(e.data?.message||e.message,{type:"danger"});}
    }
    milestoneText(step) {return step.state==="done"?"Complete":step.state==="pending"?"Pending":"Unknown";}
    get workspaceTitle() {return this.state.view === "personal" ? "My Task" : "Daily Work";}
    get previousPageName() {
        const crumbs = this.env.config?.breadcrumbs || [];
        return crumbs.length >= 2 ? (crumbs[crumbs.length - 2]?.name || "") : "";
    }
    toggleSidebar() {
        this.env.bus.trigger("SOMOT:SECONDARY:TOGGLE");
    }
    goBack() {
        const crumbs = this.env.config?.breadcrumbs || [];
        if (crumbs.length >= 2 && this.env.config?.historyBack) {
            return this.env.config.historyBack();
        }
        if (window.history.length > 1) {
            window.history.back();
            return;
        }
        return this.action.doAction(
            this.state.view === "personal"
                ? "somot_cwh_dashboard.action_pantry_today"
                : "somot_theme.action_workspace_home"
        );
    }
}
registry.category("actions").add("somot_cwh_dashboard.pantry_today",PantryToday);

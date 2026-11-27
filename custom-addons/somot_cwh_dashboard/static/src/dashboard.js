/** @odoo-module **/
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
import { Component, onWillStart, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { RevenueBarChart } from "@somot_revenue_control/revenue_chart";
export class CwhDashboard extends Component {
 static template="somot_cwh_dashboard.Overview";
 static path="cwh-sales";
 static displayName="Central Ware House";
 static components={RevenueBarChart,AnimatedAmount};static props=["*"];
 setup(){this.orm=useService("orm");this.action=useService("action");this.notification=useService("notification");this.state=useState({data:null,from:"",to:"",branch:"",busy:false,error:"",stockUnit:""});const owner=this;this.picker=useDateTimePicker({target:"cwh-date-range",get pickerProps(){return {type:"date",range:true,value:[owner.state.from?deserializeDate(owner.state.from):false,owner.state.to?deserializeDate(owner.state.to):false]};},onApply:values=>{if(values?.[0]&&values?.[1]){owner.state.from=values[0].toISODate();owner.state.to=values[1].toISODate();}}});this.applied={};onWillStart(()=>this.load());}
 moneyLabel(value){return dashboardMoney(value);}
 get rangeLabel(){return this.state.from&&this.state.to?deserializeDate(this.state.from).toFormat("dd LLL yyyy")+" - "+deserializeDate(this.state.to).toFormat("dd LLL yyyy"):"Select period";}
 async load(){if(this.state.busy)return;this.state.busy=true;this.state.error="";try{const args={date_from:this.state.from||null,date_to:this.state.to||null,branch_id:this.state.branch?Number(this.state.branch):null};const data=await this.orm.call("somot.cwh.dashboard","overview",[],args);this.live=data;this.applied={...args,date_from:data.dateFrom,date_to:data.dateTo};this.state.from=data.dateFrom;this.state.to=data.dateTo;this.state.data=data;}catch(e){this.state.error=e.message||"Unable to load sales.";}finally{this.state.busy=false;}}
 async open(kind,id=null){try{await this.action.doAction(await this.orm.call("somot.cwh.dashboard","open_records",[],{...this.applied,kind,record_id:id}));}catch(e){this.notification.add(e.message,{type:"danger"});}}
 label(type,value){const maps={state:{draft:"Quotation",sent:"Quotation Sent",sale:"Confirmed"},delivery:{pending:"Pending",partial:"Partial",started:"Started",full:"Delivered",no:"Not required"},invoice:{'to invoice':"To Invoice",invoiced:"Invoiced",no:"Not Ready",upselling:"Upselling"}};return maps[type]?.[value]||value||"—";}
 get stockUnits(){return [...new Set((this.state.data?.warehouse?.products||[]).map(p=>p.uom))].sort();}
 stockChart(kind){const warehouse=this.state.data?.warehouse;const unit=this.stockUnits.includes(this.state.stockUnit)?this.state.stockUnit:this.stockUnits[0];const rows=(kind==='value'?warehouse?.locations:warehouse?.products)||[];const values=rows.filter(p=>kind==='value'?p.value>0:p.uom===unit&&p.quantity>0).map(p=>({...p,total:kind==='value'?p.value:p.quantity,res:kind==='value'?p.reservedValue:p.reserved}));const max=Math.max(1,...values.map(p=>p.total));const step=565/Math.max(1,values.length);const format=v=>new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1}).format(v);return {label:kind==='value'?'Available and reserved inventory value by location':'Available and reserved inventory quantity in '+(unit||''),ticks:Array.from({length:5},(_,i)=>({y:250-i*55,label:format(max*i/4)})),bars:values.map((p,i)=>{const res=Math.max(0,Math.min(p.total,p.res));const available=p.total-res;return {id:p.id,x:60+step*i+step*.2,width:step*.6,availableY:250-available/max*220,availableH:available/max*220,reservedY:250-p.total/max*220,reservedH:res/max*220,label:p.name.length>23?p.name.slice(0,22)+'…':p.name,description:p.name+' — Available: '+this.stockNumber(available)+'; Reserved: '+this.stockNumber(res)+' '+(kind==='value'?this.state.data.currency:unit)};})};}
 stockNumber(value){return Number(value).toLocaleString(undefined,{maximumFractionDigits:2});}
 get totalSales(){return this.state.data?.metrics.find(m=>m.key==="revenue")?.value||"—";}
}
registry.category("actions").add("somot_cwh_dashboard.overview",CwhDashboard);

// Handle bookmarks/reloads from the old native /odoo/dashboards URL too.
class LegacyCwhDashboard extends CwhDashboard {static path="dashboards";}
registry.category("actions").add("action_spreadsheet_dashboard",LegacyCwhDashboard,{force:true});

// Dedicated native stock dashboard; do not route this through the CWH sales view.
import { addSpreadsheetActionLazyLoader } from "@spreadsheet/assets_backend/spreadsheet_action_loader";
addSpreadsheetActionLazyLoader("somot_cwh_dashboard.warehouse_metrics","warehouse-metrics","Warehouse Metrics");

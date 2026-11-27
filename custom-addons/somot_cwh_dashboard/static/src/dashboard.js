/** @odoo-module **/
import { CwhLocationMap } from "./location_map";
import { RevenueBarChart } from "@somot_revenue_control/revenue_chart";
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
import { Component, onWillStart, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
export class CwhDashboard extends Component {
 static template="somot_cwh_dashboard.Overview";
 static path="cwh-sales";
 static displayName="Central Ware House";
 static components={AnimatedAmount,CwhLocationMap,RevenueBarChart};static props=["*"];
 setup(){this.orm=useService("orm");this.action=useService("action");this.notification=useService("notification");this.state=useState({data:null,business:null,from:"",to:"",branch:"",busy:false,error:"",stockUnit:""});const owner=this;this.picker=useDateTimePicker({target:"cwh-date-range",get pickerProps(){return {type:"date",range:true,value:[owner.state.from?deserializeDate(owner.state.from):false,owner.state.to?deserializeDate(owner.state.to):false]};},onApply:values=>{if(values?.[0]&&values?.[1]){owner.state.from=values[0].toISODate();owner.state.to=values[1].toISODate();}}});this.applied={};onWillStart(()=>this.load());}
 moneyLabel(value){return dashboardMoney(value);}
 get rangeLabel(){return this.state.from&&this.state.to?deserializeDate(this.state.from).toFormat("dd LLL yyyy")+" - "+deserializeDate(this.state.to).toFormat("dd LLL yyyy"):"Select period";}
 async load(){
  if(this.state.busy)return;this.state.busy=true;this.state.error="";
  try{
   const args={date_from:this.state.from||null,date_to:this.state.to||null,branch_id:this.state.branch?Number(this.state.branch):null};
   const data=await this.orm.call("somot.cwh.dashboard","overview",[],args);
   const applied={...args,date_from:data.dateFrom,date_to:data.dateTo};
   let business;
   try{business=await this.orm.call("somot.cwh.dashboard","business_overview",[],applied);}
   catch(error){business={available:false,reason:error.message||"Financial results could not be loaded."};}
   this.live=data;this.applied=applied;this.state.from=data.dateFrom;this.state.to=data.dateTo;this.state.data=data;this.state.business=business;
  }catch(e){this.state.error=e.message||"Unable to load CWH results.";}
  finally{this.state.busy=false;}
 }
 async open(kind,id=null){try{await this.action.doAction(await this.orm.call("somot.cwh.dashboard","open_records",[],{...this.applied,kind,record_id:id}));}catch(e){this.notification.add(e.message,{type:"danger"});}}
 async openBusiness(kind='pnl',id=null){try{await this.action.doAction(await this.orm.call("somot.cwh.dashboard","open_business",[],{...this.applied,kind,record_id:id}));}catch(e){this.notification.add(e.message,{type:"danger"});}}
 get orderCount(){return this.state.data?.metrics.find(m=>m.key==='orders')?.value||'0';}
 label(type,value){const maps={state:{draft:"Quotation",sent:"Quotation Sent",sale:"Confirmed"},delivery:{pending:"Pending",partial:"Partial",started:"Started",full:"Delivered",no:"Not required"},invoice:{'to invoice':"To Invoice",invoiced:"Invoiced",no:"Not Ready",upselling:"Upselling"}};return maps[type]?.[value]||value||"—";}
 get mapData(){return {...this.state.data,selectedBranchId:this.applied.branch_id||null};}
 openMapLocation(location){return this.open(location.warehouse?'orders':'branch',location.warehouse?null:location.partnerId);}
 get heatDays(){const days=(this.state.data?.days||[]).slice(-30);const max=Math.max(1,...days.map(d=>d.count));return days.map(d=>({...d,label:Number(d.date.slice(-2)),level:d.count?Math.max(1,Math.ceil(d.count/max*4)):0}));}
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

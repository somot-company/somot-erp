/** @odoo-module **/
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "./dashboard_money";
import { Component, onWillStart, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { RevenueBarChart } from "./revenue_chart";
export class RevenueOverview extends Component {
 static template="somot_revenue_control.Overview";
 static props=["*"];
 static components={RevenueBarChart,AnimatedAmount};
 setup(){this.orm=useService("orm");this.action=useService("action");this.state=useState({rows:[],period:"",unit:"",dateFrom:"",dateTo:"",appliedFrom:"",appliedTo:"",error:"",busy:false,chartRows:[],chartPreset:"15",chartFrom:"",chartTo:"",chartCurrency:"",chartMetric:"gross_sales",chartError:"",chartBusy:false});const owner=this;this.rangePicker=useDateTimePicker({target:"revenue-date-range",get pickerProps(){return {type:"date",range:true,value:[owner.state.dateFrom?deserializeDate(owner.state.dateFrom):false,owner.state.dateTo?deserializeDate(owner.state.dateTo):false]};},onApply:values=>{if(Array.isArray(values)&&values[0]&&values[1]){owner.state.dateFrom=values[0].toISODate();owner.state.dateTo=values[1].toISODate();}}});this.chartPicker=useDateTimePicker({target:"revenue-chart-custom",get pickerProps(){return {type:"date",range:true,value:[owner.state.chartFrom?deserializeDate(owner.state.chartFrom):false,owner.state.chartTo?deserializeDate(owner.state.chartTo):false]};},onApply:values=>{if(Array.isArray(values)&&values[0]&&values[1]){owner.state.chartPreset="custom";owner.state.chartFrom=values[0].toISODate();owner.state.chartTo=values[1].toISODate();owner.loadChart();}}});onWillStart(()=>this.load());}
 get appliedRangeLabel(){const {appliedFrom,appliedTo}=this.state;return appliedFrom&&appliedTo?deserializeDate(appliedFrom).toFormat("dd LLL yyyy")+" - "+deserializeDate(appliedTo).toFormat("dd LLL yyyy"):"Select dates";}
 get hasPendingPeriod(){return Boolean(this.state.appliedFrom&&(this.state.dateFrom!==this.state.appliedFrom||this.state.dateTo!==this.state.appliedTo));}
 get rangeLabel(){if(!this.state.dateFrom||!this.state.dateTo)return "Select dates";const a=deserializeDate(this.state.dateFrom),b=deserializeDate(this.state.dateTo);return a.toFormat("dd LLL yyyy")+" - "+b.toFormat("dd LLL yyyy");}
 async load(){if(this.state.busy)return;this.state.busy=true;this.state.error="";try{const data=await this.orm.call("res.company","somot_overview_workspace",[],{date_from:this.state.dateFrom||null,date_to:this.state.dateTo||null});this.liveRows=JSON.parse(JSON.stringify(data.rows));Object.assign(this.state,data,{appliedFrom:data.dateFrom,appliedTo:data.dateTo});await this.loadChart();}catch(e){this.state.error=e.message;}finally{this.state.busy=false;}}
 async setChartPreset(preset){this.state.chartPreset=preset;await this.loadChart();}
 async loadChart(){const seq=this.chartRequest=(this.chartRequest||0)+1;this.state.chartBusy=true;this.state.chartError="";try{let end=this.state.chartTo,start=this.state.chartFrom;if(this.state.chartPreset!=="custom"){end=this.state.appliedTo;const date=new Date(end+"T00:00:00Z");date.setUTCDate(date.getUTCDate()-Number(this.state.chartPreset)+1);start=date.toISOString().slice(0,10);}const data=await this.orm.call("res.company","somot_overview_workspace",[],{date_from:start,date_to:end});if(seq!==this.chartRequest)return;Object.assign(this.state,{chartRows:data.rows,chartFrom:start,chartTo:end});}catch(e){if(seq===this.chartRequest)this.state.chartError=e.message;}finally{if(seq===this.chartRequest)this.state.chartBusy=false;}}
 get chartUnits(){const ids=new Set(this.rows.map(r=>r.id));return this.state.chartRows.filter(r=>ids.has(r.id));}
 get chartCurrencies(){return [...new Set(this.chartUnits.map(r=>r.currency_name))];}
 get selectedChartCurrency(){return this.chartCurrencies.includes(this.state.chartCurrency)?this.state.chartCurrency:this.chartCurrencies[0]||"PHP";}
 get chartDays(){const days=new Map();if(!this.state.chartFrom||!this.state.chartTo)return [];const cursor=new Date(this.state.chartFrom+"T00:00:00Z"),end=new Date(this.state.chartTo+"T00:00:00Z");while(cursor<=end){const date=cursor.toISOString().slice(0,10);days.set(date,{date,in_amount:0,out_amount:0});cursor.setUTCDate(cursor.getUTCDate()+1);}for(const row of this.chartUnits.filter(r=>r.currency_name===this.selectedChartCurrency)){for(const day of row.days||[]){if(days.has(day.date))days.get(day.date).in_amount+=day[this.state.chartMetric]||0;}}return [...days.values()];}
 get rows(){const unit=this.state.rows.find(r=>String(r.id)===this.state.unit);return this.state.rows.filter(r=>!unit||r.id===unit.id||(unit.is_restaurant_group&&(r.parent_path||"").split("/").includes(String(unit.id))));}
 get tableRows(){return this.rows.filter(r=>!r.is_restaurant_group);}
 get orderedUnits(){const rank=r=>r.is_restaurant_group?0:/central warehouse|cwh/i.test(r.name)?1:2;return [...this.state.rows].sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));}
 unitLabel(row){return row.is_restaurant_group?"Restaurant All Branches":/central warehouse|cwh/i.test(row.name)?"CWH":row.name;}
 get cwhOnly(){return this.rows.length>0 && this.rows.every(r=>r.is_cwh);}
 get metrics(){return [{key:"gross_sales",label:"Gross Sales",tone:"gross",icon:"banknotes"},{key:"total_deduction",label:"Total Deduction",tone:"deduction",icon:"billing"},{key:"net_sales",label:"Net Sales",tone:"net",icon:"bar-chart"},{key:"expected",label:"Net Settlement",tone:"settlement",icon:"money-transfer"},{key:"received",label:"Reconciled Receipts",tone:"received",icon:"bank-cards"}].map(m=>({...m,label:this.cwhOnly?({gross_sales:"Posted Sales",total_deduction:"Credit Notes",net_sales:"Net Posted Sales",expected:"Invoiced Value"}[m.key]||m.label):m.label,values:this.totals(m.key)}));}
 totals(key){const groups=new Map();for(const r of this.rows){const a=groups.get(r.currency_id)||{value:0,sample:r,unavailable:false};a.value+=r[key]||0;a.unavailable ||= Boolean(r.access_required || r.unavailable_metrics?.includes(key));groups.set(r.currency_id,a);}return [...groups.entries()].map(([id,a])=>({id,value:a.unavailable?"—":dashboardMoney(this.format(a.value,a.sample,key))}));}
 format(value,row,key){const symbol=row.currency_name==="VND"?"₫":row.currency_name==="PHP"?"₱":row.currency_name;return new Intl.NumberFormat(symbol==="₫"?"vi-VN":"en-PH",{minimumFractionDigits:symbol==="₫"?0:2,maximumFractionDigits:symbol==="₫"?0:2}).format(value)+" "+symbol;}
 get pending(){return this.rows.reduce((a,r)=>a+r.pending_count,0);}
 get changed(){return this.rows.reduce((a,r)=>a+r.needs_attention,0);}
 async open(row,report=false){return this.openUnits([row.id],report);}
 async openSelected(report=false){return this.openUnits(this.rows.map(r=>r.id),report);}
 async openUnits(ids,report){if(!ids.length)return;return this.action.doAction(await this.orm.call("res.company","somot_overview_open",[],{unit_ids:ids,report,date_from:this.state.appliedFrom||null,date_to:this.state.appliedTo||null}));}
}
registry.category("actions").add("somot_revenue_control.overview",RevenueOverview);

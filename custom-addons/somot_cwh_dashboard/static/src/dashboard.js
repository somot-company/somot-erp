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
 setup(){this.orm=useService("orm");this.action=useService("action");this.notification=useService("notification");this.state=useState({data:null,business:null,selectedCustomer:null,quantityUnit:"",demo:false,from:"",to:"",branch:"",busy:false,error:"",stockUnit:""});const owner=this;this.picker=useDateTimePicker({target:"cwh-date-range",get pickerProps(){return {type:"date",range:true,value:[owner.state.from?deserializeDate(owner.state.from):false,owner.state.to?deserializeDate(owner.state.to):false]};},onApply:values=>{if(values?.[0]&&values?.[1]){owner.state.from=values[0].toISODate();owner.state.to=values[1].toISODate();}}});this.applied={};onWillStart(()=>this.load());}
 moneyLabel(value){return dashboardMoney(value);}
 get appliedRangeLabel(){const data=this.state.data;return data?.dateFrom&&data?.dateTo?deserializeDate(data.dateFrom).toFormat("dd LLL yyyy")+" - "+deserializeDate(data.dateTo).toFormat("dd LLL yyyy"):"Select period";}
 get hasPendingPeriod(){const data=this.state.data;return Boolean(data&&(this.state.from!==data.dateFrom||this.state.to!==data.dateTo));}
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
   this.state.selectedCustomer=null;this.live=data;this.applied=applied;this.state.from=data.dateFrom;this.state.to=data.dateTo;this.state.data=data;this.realBusiness=business;this.state.demo=Boolean(business.available&&business.uiDemoAllowed&&(this.demoChoice??true));this.state.business=this.state.demo?this.demoBusiness(business):business;
  }catch(e){this.state.error=e.message||"Unable to load CWH results.";}
  finally{this.state.busy=false;}
 }
 async open(kind,id=null){if(this.state.demo)return;try{await this.action.doAction(await this.orm.call("somot.cwh.dashboard","open_records",[],{...this.applied,kind,record_id:id}));}catch(e){this.notification.add(e.message,{type:"danger"});}}
 async openBusiness(kind='pnl',id=null){if(this.state.demo)return;try{await this.action.doAction(await this.orm.call("somot.cwh.dashboard","open_business",[],{...this.applied,kind,record_id:id}));}catch(e){this.notification.add(e.message,{type:"danger"});}}
 toggleDemo(){this.state.demo=!this.state.demo;this.demoChoice=this.state.demo;this.state.selectedCustomer=null;this.state.business=this.state.demo?this.demoBusiness(this.realBusiness):this.realBusiness;}
 demoBusiness(real){
  const amounts=[186400,112600,73800,29400,44400];
  const money=n=>new Intl.NumberFormat('en-PH',{style:'currency',currency:real.currency}).format(n);
  const metrics=real.metrics.map((m,i)=>({...m,amount:amounts[i],value:money(amounts[i]),change:[12.4,8.1,19.6,4.2,24.8][i],margin:i===2?39.6:i===4?23.8:null,note:'UI demo · sample only',negative:false}));
  const names=['Pioneer Center','Catholic Trade','Unimart','Ayala Mall','UST'];
  const sales=[48200,36400,42000,31800,28000];
  const customers=names.map((name,i)=>({id:'demo-'+i,name,amount:sales[i],value:money(sales[i]),invoices:8+i,orderCount:[12,9,11,8,7][i],fullyInvoiced:[7,6,8,5,4][i],notFullyInvoiced:[5,3,3,3,3][i],share:Math.round(sales[i]/186.4)/10,percent:sales[i]/482})).sort((a,b)=>b.amount-a.amount);
  const expenses=[['Labor',18400],['Rental',6200],['Utilities',3200],['Other Expenses',1600]].map(([label,amount],i)=>({key:'demo-'+i,label,amount,value:money(amount),share:Math.round(amount/29.4)/10,percent:amount/184}));
  const trend=real.trend.map((d,i)=>({...d,in_amount:i%4===0?0:4200+(i*1739%9600),has_data:i%4!==0}));
  const trendTotal=trend.reduce((sum,d)=>sum+d.in_amount,0);
  if(trendTotal){let allocated=0;const populated=trend.filter(d=>d.has_data);populated.forEach((d,i)=>{d.in_amount=i===populated.length-1?186400-allocated:Math.round(d.in_amount/trendTotal*186400);allocated+=d.in_amount;});}
  const treasury=real.treasury.map((t,i)=>({...t,value:money([142000,101200,44400,21800][i]),note:'UI demo · sample only'}));
  const productNames=['Pho Broth Pack','Rice Noodles Pack','Banh Mi Bread Pack','Beef Slices Pack','Spring Rolls Pack','Pork Marinade Pack','Chicken Stock Pack','Fish Sauce Bottle','Coffee Concentrate','Pickled Vegetables'];
  const productAmounts=[37000,29600,25100,21400,18100,16200,12800,10100,9100,7000];
  const products=productNames.map((name,i)=>({id:'demo-product-'+i,name,quantity:[185,296,502,107,181,108,128,101,91,140][i],uom:'Units',amount:productAmounts[i],value:money(productAmounts[i])}));
  const ranked=(rows,key)=>rows.map(r=>({...r})).sort((a,b)=>b[key]-a[key]).map(r=>({...r,percent:r[key]/Math.max(...rows.map(x=>x[key]),1)*100}));
  const categories=[['Meal Prep',65000],['Broths',48200],['Bakery',39500],['Sauces',21900],['Beverages',11800]].map(([name,amount],i)=>({id:'demo-category-'+i,name,amount,value:money(amount)}));
  const topSales={productCount:10,netRevenue:186400,netRevenueDisplay:money(186400),quantityGroups:[{id:'demo-units',name:'Units',rows:ranked(products,'quantity')}],revenue:ranked(products,'amount'),categories:ranked(categories,'amount')};
  return {...real,totalOrderCount:47,fullyInvoiced:30,notFullyInvoiced:17,metrics,customers,expenses,trend,treasury,topSales,provisional:false,reviews:[],scopeNote:'UI DEMO — sample figures for layout only; no accounting records are created.'};
 }
 get orderCount(){return this.state.data?.metrics.find(m=>m.key==='orders')?.value||'0';}
 label(type,value){const maps={state:{draft:"Quotation",sent:"Quotation Sent",sale:"Confirmed"},delivery:{pending:"Pending",partial:"Partial",started:"Started",full:"Delivered",no:"Not required"},invoice:{'to invoice':"To Invoice",invoiced:"Invoiced",no:"Not Ready",upselling:"Upselling"}};return maps[type]?.[value]||value||"—";}
 get topSales(){return this.state.business?.topSales||{productCount:0,netRevenueDisplay:'—',quantityGroups:[],revenue:[],categories:[]};}
 get quantityGroup(){return this.topSales.quantityGroups.find(g=>String(g.id)===this.state.quantityUnit)||this.topSales.quantityGroups[0];}
 get salesRankings(){
  const decorate=rows=>rows.slice(0,5).map(r=>({...r,tier:r.percent>=67?'high':r.percent>=34?'medium':'low'}));
  return [{key:'quantity',label:'Top 5 by Quantity',icon:'purchase-order',rows:decorate((this.quantityGroup?.rows||[]).map(r=>({...r,display:this.stockNumber(r.quantity)+' '+r.uom})))},{key:'revenue',label:'Top 5 by Net Revenue',icon:'banknotes',rows:decorate(this.topSales.revenue.map(r=>({...r,display:this.moneyLabel(r.value)})))}];
 }
 get trendKpis(){
  const business=this.state.business;const days=business?.trend||[];
  const recorded=days.filter(d=>Number.isFinite(d.in_amount)&&(d.has_data===true||(d.has_data===undefined&&d.in_amount!==0)));
  const money=value=>new Intl.NumberFormat('en-PH',{style:'currency',currency:business.currency}).format(value);
  const total=recorded.reduce((sum,d)=>sum+d.in_amount,0);
  const positive=recorded.filter(d=>d.in_amount>0);const peak=positive.reduce((best,d)=>!best||d.in_amount>best.in_amount?d:best,null);
  const peakDate=peak?new Intl.DateTimeFormat('en',{day:'2-digit',month:'short',timeZone:'UTC'}).format(new Date(peak.date+'T00:00:00Z')):'—';
  return [{key:'average',label:'Average / Day',value:recorded.length&&days.length?this.moneyLabel(money(total/days.length)):'—',detail:'Calendar days in selected period'},
   {key:'peak',label:'Highest Day',value:peak?this.moneyLabel(money(peak.in_amount)):'—',detail:peakDate},
   {key:'active',label:'Days with Sales',value:positive.length+'/'+days.length,detail:'Days with positive recognized sales'}];
 }
 get distributionRows(){return this.state.business?.available?this.state.business.customers:[];}
 get distributionSelected(){return this.distributionRows.find(row=>row.id===this.state.selectedCustomer);}
 selectCustomer(customer){this.state.selectedCustomer=this.state.selectedCustomer===customer.id?null:customer.id;}
 selectMapCustomer(location){const row=this.distributionRows.find(c=>c.id===location.partnerId||c.name===location.name);if(location.warehouse)this.state.selectedCustomer=null;else if(row)this.state.selectedCustomer=row.id;}
 get distributionKpis(){const b=this.state.business;if(!b?.available)return [];
  const selected=this.distributionSelected;const total=this.distributionRows.reduce((sum,r)=>sum+r.amount,0);const amount=selected?selected.value:new Intl.NumberFormat('en-PH',{style:'currency',currency:b.currency}).format(total);
  const share=selected?selected.share:b.metrics.find(m=>m.key==='net_sales')?.amount?this.distributionRows.reduce((sum,r)=>sum+r.amount,0)/b.metrics.find(m=>m.key==='net_sales').amount*100:null;
  return [{label:'Total Net Sales',value:this.moneyLabel(amount)},{label:'Confirmed Orders',value:String(selected?selected.orderCount:b.totalOrderCount||0).padStart(2,'0')},{label:'Sales Contribution',value:share===null?'—':Number(share).toFixed(1)+'%'},{label:'Fully Invoiced',value:String(selected?selected.fullyInvoiced:b.fullyInvoiced||0)},{label:'Not Fully Invoiced',value:String(selected?selected.notFullyInvoiced:b.notFullyInvoiced||0)}];
 }
 get invoiceProgress(){const full=Number(this.distributionKpis[3]?.value)||0,pending=Number(this.distributionKpis[4]?.value)||0,total=full+pending;return {full,pending,total,percent:total?Math.round(full/total*100):0};}
 get mapData(){return {...this.state.data,selectedBranchId:this.applied.branch_id||null,salesDistribution:this.state.business?.available?{customers:this.distributionRows,selected:this.state.selectedCustomer,total:this.distributionKpis[0]?.value,orders:this.state.business.totalOrderCount,demo:this.state.demo}:null};}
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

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
 setup(){this.orm=useService("orm");this.action=useService("action");this.notification=useService("notification");this.state=useState({data:null,business:null,selectedCustomer:null,hoveredCostGroup:null,hoveredCategory:null,topSalesTab:"revenue",opsTab:"attention",quantityUnit:"",demo:false,from:"",to:"",branch:"",busy:false,error:"",stockUnit:""});const owner=this;this.picker=useDateTimePicker({target:"cwh-date-range",get pickerProps(){return {type:"date",range:true,value:[owner.state.from?deserializeDate(owner.state.from):false,owner.state.to?deserializeDate(owner.state.to):false]};},onApply:values=>{if(values?.[0]&&values?.[1]){owner.state.from=values[0].toISODate();owner.state.to=values[1].toISODate();}}});this.applied={};onWillStart(()=>this.load());}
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
  const expenses=[['labor','Labor Costs',18400],['rental','Rental',6200],['utilities','Utilities',3200],['other_expense','Other Expenses',1600]].map(([key,label,amount])=>({key,label,amount,value:money(amount),share:Math.round(amount/29.4)/10,percent:amount/184}));
  const cogsBreakdown=[['cogs_processed','Processed Products',52400],['cogs_vegetables','Vegetables',21800],['cogs_beverages','Beverages',14600],['cogs_groceries','Groceries',11200],['cogs_condiments','Condiments',7400],['cogs_packaging','Take-out Materials',5200]].map(([key,label,amount])=>({key,label,amount,value:money(amount),share:Math.round(amount/1126*10)/10}));
  const trend=real.trend.map((d,i)=>({...d,in_amount:i%4===0?0:4200+(i*1739%9600),has_data:i%4!==0}));
  const trendTotal=trend.reduce((sum,d)=>sum+d.in_amount,0);
  if(trendTotal){let allocated=0;const populated=trend.filter(d=>d.has_data);populated.forEach((d,i)=>{d.in_amount=i===populated.length-1?186400-allocated:Math.round(d.in_amount/trendTotal*186400);allocated+=d.in_amount;});}
  const treasury=real.treasury.map((t,i)=>({...t,value:money([142000,101200,44400,21800][i]),note:'UI demo · sample only'}));
  const productNames=['Pho Broth Pack','Rice Noodles Pack','Banh Mi Bread Pack','Beef Slices Pack','Spring Rolls Pack','Pork Marinade Pack','Chicken Stock Pack','Fish Sauce Bottle','Coffee Concentrate','Pickled Vegetables'];
  const productAmounts=[37000,29600,25100,21400,18100,16200,12800,10100,9100,7000];
  const products=productNames.map((name,i)=>({id:'demo-product-'+i,name,quantity:[185,296,502,107,181,108,128,101,91,140][i],uom:'Units',amount:productAmounts[i],value:money(productAmounts[i])}));
  const ranked=(rows,key)=>rows.map(r=>({...r})).sort((a,b)=>b[key]-a[key]).map(r=>({...r,percent:r[key]/Math.max(...rows.map(x=>x[key]),1)*100}));
  const categories=[['Meal Prep',65000,54200],['Broths',48200,43500],['Bakery',39500,41800],['Sauces',21900,18400],['Beverages',11800,9600]].map(([name,amount,prevAmount],i)=>({id:'demo-category-'+i,name,amount,value:money(amount),prevAmount,prevValue:money(prevAmount),change:Math.round((amount-prevAmount)/prevAmount*1000)/10}));
  const topSales={productCount:10,netRevenue:186400,netRevenueDisplay:money(186400),quantityGroups:[{id:'demo-units',name:'Units',rows:ranked(products,'quantity')}],revenue:ranked(products,'amount'),categories:ranked(categories,'amount')};
  return {...real,totalExpenses:142000,totalExpensesDisplay:money(142000),totalExpensesChange:7.2,cogsBreakdown,totalOrderCount:47,fullyInvoiced:30,notFullyInvoiced:17,metrics,customers,expenses,trend,treasury,topSales,provisional:false,reviews:[],scopeNote:'UI DEMO — sample figures for layout only; no accounting records are created.'};
 }
 get orderCount(){return this.state.data?.metrics.find(m=>m.key==='orders')?.value||'0';}
 label(type,value){const maps={state:{draft:"Quotation",sent:"Quotation Sent",sale:"Confirmed"},delivery:{pending:"Pending",partial:"Partial",started:"Started",full:"Delivered",no:"Not required"},invoice:{'to invoice':"To Invoice",invoiced:"Invoiced",no:"Not Ready",upselling:"Upselling"}};return maps[type]?.[value]||value||"—";}
 get topSales(){return this.state.business?.topSales||{productCount:0,netRevenueDisplay:'—',quantityGroups:[],revenue:[],categories:[]};}
 get quantityGroup(){return this.topSales.quantityGroups.find(g=>String(g.id)===this.state.quantityUnit)||this.topSales.quantityGroups[0];}
 get salesRankings(){
  const revRows=this.topSales.revenue||[];
  const revBase=this.topSales.netRevenue||revRows.reduce((s,r)=>s+(r.amount||0),0);
  const qtyRows=this.quantityGroup?.rows||[];
  const qtyBase=qtyRows.reduce((s,r)=>s+(r.quantity||0),0);
  const decorate=(rows,valFn,base)=>rows.slice(0,8).map(r=>({
   ...r,
   tier:r.percent>=67?'high':r.percent>=34?'medium':'low',
   share:base>0?Math.round((valFn(r)||0)/base*1000)/10:null,
  }));
  return [
   {key:'revenue',label:'Top 8 by Net Revenue',icon:'banknotes',rows:decorate(revRows.map(r=>({...r,display:this.moneyLabel(r.value)})),r=>r.amount,revBase)},
   {key:'quantity',label:'Top 8 by Quantity',icon:'purchase-order',rows:decorate(qtyRows.map(r=>({...r,display:this.stockNumber(r.quantity)+' '+r.uom})),r=>r.quantity,qtyBase)},
  ];
 }
 get activeTopSalesRanking(){
  return this.salesRankings.find(r=>r.key===this.state.topSalesTab)||this.salesRankings[0];
 }
 compactAxisMoney(value){
  const cur=this.state.business?.currency||'PHP';
  const sym=cur==='VND'?'₫':cur==='PHP'?'₱':cur+' ';
  const abs=Math.abs(Number(value||0));
  if(abs<0.01)return sym+'0';
  if(abs>=1e9)return sym+(value/1e9).toFixed(1)+'B';
  if(abs>=1e6)return sym+(value/1e6).toFixed(1)+'M';
  if(abs>=1e3)return sym+(value/1e3).toFixed(abs>=1e4?0:1)+'K';
  return sym+Math.round(value);
 }
 get categoryMixChart(){
  const palette=[
   {solid:'#009b0f',soft:'#b6eac3'},
   {solid:'#0ea5e9',soft:'#bae6fd'},
   {solid:'#f59e0b',soft:'#fde68a'},
   {solid:'#6366f1',soft:'#c7d2fe'},
   {solid:'#f43f5e',soft:'#fecdd3'},
  ];
  const rows=(this.topSales.categories||[]).slice(0,5);
  const total=rows.reduce((s,r)=>s+(r.amount||0),0);
  const rawMax=Math.max(...rows.flatMap(r=>[Number(r.amount||0),Number(r.prevAmount||0)]),1);
  const rough=rawMax/4;
  const mag=Math.pow(10,Math.floor(Math.log10(Math.max(rough,1))));
  const norm=rough/mag;
  const mult=norm<=1?1:norm<=2?2:norm<=2.5?2.5:norm<=5?5:10;
  const step=mult*mag;
  const niceMax=step*4;
  const ticks=[0,1,2,3,4].map(i=>({
   idx:i,
   pct:i*25,
   leftStyle:`left:${i*25}%`,
   label:i===0?'0':this.compactAxisMoney(step*i),
   align:i===0?'is-start':i===4?'is-end':'is-mid',
  }));
  const hovered=this.state.hoveredCategory;
  const items=rows.map((r,i)=>{
   const pal=palette[i%palette.length];
   const curAmt=Math.max(0,Number(r.amount||0));
   const prevAmt=Math.max(0,Number(r.prevAmount||0));
   const curPct=curAmt>0?Math.min(100,Math.max(2,Math.round(curAmt/niceMax*1000)/10)):0;
   const prevPct=prevAmt>0?Math.min(100,Math.max(2,Math.round(prevAmt/niceMax*1000)/10)):0;
   const chg=r.change!==undefined&&r.change!==null?Number(r.change):(prevAmt>0?Math.round((curAmt-prevAmt)/prevAmt*1000)/10:null);
   const isHovered=hovered===r.id;
   return {
    ...r,
    color:pal.solid,
    lightColor:pal.soft,
    display:this.moneyLabel(r.value),
    prevDisplay:r.prevValue?this.moneyLabel(r.prevValue):'—',
    share:total>0?Math.round(curAmt/total*1000)/10:0,
    curBarStyle:`width:${curPct}%;background:${pal.solid}`,
    prevBarStyle:`width:${prevPct}%;background:${pal.soft}`,
    hasCur:curAmt>0,
    hasPrev:prevAmt>0,
    change:chg,
    changeLabel:chg===null?'New':`${chg>=0?'+':''}${chg}%`,
    changeTone:chg===null?'neutral':(chg>=0?'pos':'neg'),
    isHovered,
    isDim:Boolean(hovered&&!isHovered),
   };
  });
  return {items,ticks,hasItems:items.length>0};
 }
 get topSalesCategories(){return this.categoryMixChart.items;}
 get activeHoveredCategory(){
  if(!this.state.hoveredCategory)return null;
  return this.categoryMixChart.items.find(c=>c.id===this.state.hoveredCategory)||null;
 }
 get costStructure(){
  const b=this.state.business;if(!b?.available)return null;
  const palette=['#009b0f','#0ea5e9','#f59e0b','#6366f1','#f43f5e','#14b8a6','#8b5cf6'];
  const validIcons=new Set(['cogs_processed','cogs_bread','cogs_vegetables','cogs_beverages','cogs_groceries','cogs_condiments','cogs_packaging','cogs_other','labor','rental','utilities','marketing','depreciation','management_fee','other_expense']);
  const cogsMetric=b.metrics.find(m=>m.key==='total_cogs');
  const opexMetric=b.metrics.find(m=>m.key==='total_opex');
  const decorate=rows=>{
   const sum=rows.reduce((s,r)=>s+Math.abs(r.amount||0),0);
   return rows.map((r,i)=>({
    ...r,
    color:palette[i%palette.length],
    icon:'/somot_cwh_dashboard/static/src/img/cost-icons/'+(validIcons.has(r.key)?r.key:'other_expense')+'.png',
    display:this.moneyLabel(r.value),
    share:r.share!==null&&r.share!==undefined?r.share:(sum>0?Math.round(Math.abs(r.amount||0)/sum*1000)/10:0),
   }));
  };
  return {
   cogsTotal:cogsMetric?this.moneyLabel(cogsMetric.value):'—',
   opexTotal:opexMetric?this.moneyLabel(opexMetric.value):'—',
   cogsGroups:decorate(b.cogsBreakdown||[]),
   opexGroups:decorate(b.expenses||[]),
  };
 }
 get cashPulse(){
  const b=this.state.business;if(!b?.available)return [];
  const shortLabel={receipts:'Bank Receipts',payments:'Bank Payments',receivables:'Customer Receivables',payables:'Supplier Payables'};
  const valid=new Set(['receipts','payments','receivables','payables']);
  return (b.treasury||[]).map(item=>({
   ...item,
   shortLabel:shortLabel[item.key]||item.label,
   display:this.moneyLabel(item.value),
   icon:'/somot_cwh_dashboard/static/src/img/pulse-icons/'+(valid.has(item.key)?item.key:'receipts')+'.png',
  }));
 }
 get operationsHero(){return this.state.demo ? null : this.state.business?.operations;}
 get heroTrend(){return this.operationsHero?.trend || this.state.business?.trend || [];}
 get trendKpis(){
  const business=this.state.business;const days=this.heroTrend;
  const recorded=days.filter(d=>Number.isFinite(d.in_amount)&&(d.has_data===true||(d.has_data===undefined&&d.in_amount!==0)));
  const money=value=>new Intl.NumberFormat('en-PH',{style:'currency',currency:business.currency}).format(value);
  const total=recorded.reduce((sum,d)=>sum+d.in_amount,0);
  const positive=recorded.filter(d=>d.in_amount>0);const peak=positive.reduce((best,d)=>!best||d.in_amount>best.in_amount?d:best,null);
  const peakDate=peak?new Intl.DateTimeFormat('en',{day:'2-digit',month:'short',timeZone:'UTC'}).format(new Date(peak.date+'T00:00:00Z')):'—';
  return [{key:'average',label:'Average / Day',value:recorded.length&&days.length?this.moneyLabel(money(total/days.length)):'—',detail:'Calendar days in selected period'},
   {key:'peak',label:'Highest Day',value:peak?this.moneyLabel(money(peak.in_amount)):'—',detail:peakDate},
   {key:'active',label:'Days with Sales',value:positive.length+'/'+days.length,detail:this.operationsHero?'Days with confirmed sales orders':'Days with positive recognized sales'}];
 }
 get profitCard(){
  const b=this.state.business;if(!b?.available)return null;
  const byKey=k=>b.metrics.find(m=>m.key===k);
  const ebit=byKey('ebit'),sales=byKey('net_sales'),cogs=byKey('total_cogs'),opex=byKey('total_opex');
  const ops=this.operationsHero;
  const fmt=v=>v===null||v===undefined?'—':this.moneyLabel(new Intl.NumberFormat('en-PH',{style:'currency',currency:b.currency}).format(v));
  const expMap=Object.fromEntries((b.expenses||[]).map(e=>[e.key,e.amount||0]));
  const cogsAmt=cogs?.amount??null,opexAmt=opex?.amount??null;
  const laborAmt=expMap.labor||0,rentalAmt=expMap.rental||0,utilitiesAmt=expMap.utilities||0;
  const otherAmt=(b.expenses||[]).filter(e=>!['labor','rental','utilities'].includes(e.key)).reduce((s,e)=>s+(e.amount||0),0);
  const totalExp=ops?.totalCost??(b.totalExpenses!==undefined?b.totalExpenses:(cogsAmt!==null&&opexAmt!==null?cogsAmt+opexAmt:(opexAmt!==null?opexAmt:null)));
  const salesAmount=ops?.orderAmount??sales?.amount;
  const ratio=totalExp!==null&&salesAmount?Math.round(totalExp/salesAmount*1000)/10:null;
  const expChange=b.totalExpensesChange!==undefined?b.totalExpensesChange:opex?.change??null;
  const rawGroups=[
   {key:'total_cogs',label:ops?'Goods Received at PO Cost':'Cost of Goods Sold',amount:Math.max(0,ops?.purchaseAmount??cogsAmt??0),color:'#009b0f',kind:ops?null:'total_cogs',cat:null},
   {key:'labor',label:'Labor Costs',amount:Math.max(0,laborAmt),color:'#0ea5e9',kind:'category',cat:'labor'},
   {key:'rental',label:'Rental',amount:Math.max(0,rentalAmt),color:'#f59e0b',kind:'category',cat:'rental'},
   {key:'utilities',label:'Utilities',amount:Math.max(0,utilitiesAmt),color:'#6366f1',kind:'category',cat:'utilities'},
   {key:'other',label:'Other Operating',amount:Math.max(0,otherAmt),color:'#f43f5e',kind:'total_opex',cat:null},
  ];
  const groupSum=rawGroups.reduce((s,g)=>s+g.amount,0);
  const C=2*Math.PI*42;let acc=0;
  const groups=rawGroups.map(g=>{
   const share=groupSum>0?Math.round(g.amount/groupSum*1000)/10:0;
   const segLen=groupSum>0?(g.amount/groupSum)*C:0;
   const gap=segLen>4?2.4:0;
   const dash=Math.max(0,segLen-gap);
   const offset=-acc;acc+=segLen;
   return {...g,share,value:fmt(g.amount),dasharray:`${dash.toFixed(2)} ${(C-dash).toFixed(2)}`,dashoffset:offset.toFixed(2)};
  });
  const activeGroup=groups.find(g=>g.key===this.state.hoveredCostGroup)||null;
  return {
   title:ops?'Provisional Surplus / Deficit':'Operating Profit',
   value:ops?this.moneyLabel(ops.balance):(ebit?this.moneyLabel(ebit.value):'—'),
   negative:ops?ops.balanceAmount<0:Boolean(ebit?.negative),
   change:ops?null:ebit?.change??null,
   note:ops?'Confirmed orders less received purchases and posted expenses. Inventory balances excluded.':ebit?.note||'',
   margin:ops?null:ebit?.margin??null,
   kpis:[
    {key:'total',label:ops?'Total Recorded Costs':'Total Expenses',value:totalExp!==null?fmt(totalExp):'—',tone:'neutral'},
    ops?{key:'vs',label:'Posted Operating Expenses',value:this.moneyLabel(ops.operatingExpenses),tone:'neutral'}:
     {key:'vs',label:'vs Previous Period',value:expChange!==null?(expChange>0?'+':'')+expChange+'%':'—',tone:expChange===null||expChange===0?'neutral':expChange<0?'favorable':'unfavorable'},
    {key:'ratio',label:'Expense Ratio',value:ratio!==null?ratio+'%':'—',tone:'neutral'},
   ],
   groups,hasDonutData:groupSum>0,
   centerLabel:activeGroup?activeGroup.label:'Total Costs',
   centerValue:activeGroup?activeGroup.share+'%':(ratio!==null?ratio+'%':'—'),
   centerSub:activeGroup?activeGroup.value:(totalExp!==null?fmt(totalExp):'No data'),
  };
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

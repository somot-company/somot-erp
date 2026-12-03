/** @odoo-module **/
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "./dashboard_money";
import { Component, onWillStart, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { RevenueBarChart } from "./revenue_chart";

const CHANNEL_META = {
 dinein: { label: "Dine-in", color: "#009b0f", order: 0 },
 grabfood: { label: "GrabFood", color: "#0ea5e9", order: 1 },
 foodpanda: { label: "Foodpanda", color: "#f43f5e", order: 2 },
 online: { label: "Online Order", color: "#f59e0b", order: 3 },
 other: { label: "Other Channel", color: "#787774", order: 4 },
};

const DEDUCTION_GROUP_META = {
 sales_deduction: { label: "Channel Commissions", shortLabel: "Commissions", badge: "Commission", color: "#f59e0b", tone: "amber", icon: "/somot_theme/static/src/img/glass/exchange.png", order: 0 },
 marketing: { label: "Marketing & Ads", shortLabel: "Marketing", badge: "Marketing", color: "#6366f1", tone: "indigo", icon: "/somot_theme/static/src/img/glass/bar-chart.png", order: 1 },
 sales_expense: { label: "Sales Expenses & Discounts", shortLabel: "Sales Expenses", badge: "Sales Expense", color: "#f43f5e", tone: "rose", icon: "/somot_theme/static/src/img/glass/shopping-bag.png", order: 2 },
 tax_pending: { label: "Tax / VAT Pending", shortLabel: "Tax Pending", badge: "Tax Pending", color: "#787774", tone: "neutral", icon: "/somot_theme/static/src/img/glass/document.png", order: 3 },
};

const DEDUCTION_FIELD_LABELS = {
 channelCommission: "Channel Commission",
 orderCommission: "Order Commission",
 commission: "Platform Commission",
 adsFee: "Ads Fee",
 marketingSuccessFee: "Marketing Success Fee",
 marketing: "Marketing",
 merchantDiscount: "Merchant Discount",
 adjustmentFee: "Adjustment Fee",
 otherBaFees: "Other Platform (BA) Fees",
 discount: "Platform / Order Discount",
 marketingFee: "Platform Marketing Fee",
 others: "Other Platform Fees",
 tax: "Platform / Tax Deduction",
 productDiscount: "Product Discount",
 invoiceDiscount: "Invoice Discount",
 discount100: "100% / Comp Discount",
 seniorCitizenDiscount: "Senior Citizen Discount",
 pwdDiscount: "PWD Discount",
 otherDiscount: "Other Discount",
 bankCardFee: "Bank Card / MDR Fee",
 ayalaGrabDineOut: "Ayala Grab Dine-Out",
 vatAdjustment: "VAT Adjustment",
 reviewedNetSettlementAdjustment: "Reviewed Settlement Adjustment",
 sales_expense: "Sales Expenses",
};

function formatFieldLabel(field) {
 if (DEDUCTION_FIELD_LABELS[field]) return DEDUCTION_FIELD_LABELS[field];
 return String(field || "Other")
  .replace(/([a-z])([A-Z])/g, "$1 $2")
  .replace(/[_-]+/g, " ")
  .replace(/\b\w/g, (c) => c.toUpperCase());
}

export class RevenueOverview extends Component {
 static template="somot_revenue_control.Overview";
 static props=["*"];
 static components={RevenueBarChart,AnimatedAmount};

 setup(){
  this.orm=useService("orm");
  this.action=useService("action");
  this.state=useState({
   rows:[],period:"",unit:"",dateFrom:"",dateTo:"",appliedFrom:"",appliedTo:"",
   error:"",busy:false,pnl:null,pnlBusy:false,hoveredCostGroup:null,
   expenseGroupTab:"all",uiDemoAllowed:false,demo:false,
  });
  const owner=this;
  this.rangePicker=useDateTimePicker({
   target:"revenue-date-range",
   get pickerProps(){
    return {type:"date",range:true,value:[owner.state.dateFrom?deserializeDate(owner.state.dateFrom):false,owner.state.dateTo?deserializeDate(owner.state.dateTo):false]};
   },
   onApply:values=>{
    if(Array.isArray(values)&&values[0]&&values[1]){
     owner.state.dateFrom=values[0].toISODate();
     owner.state.dateTo=values[1].toISODate();
    }
   },
  });
  onWillStart(()=>this.load());
 }

 moneyLabel(value){return dashboardMoney(value);}
 get appliedRangeLabel(){const {appliedFrom,appliedTo}=this.state;return appliedFrom&&appliedTo?deserializeDate(appliedFrom).toFormat("dd LLL yyyy")+" - "+deserializeDate(appliedTo).toFormat("dd LLL yyyy"):"Select dates";}
 get hasPendingPeriod(){return Boolean(this.state.appliedFrom&&(this.state.dateFrom!==this.state.appliedFrom||this.state.dateTo!==this.state.appliedTo));}
 get rangeLabel(){if(!this.state.dateFrom||!this.state.dateTo)return "Select dates";const a=deserializeDate(this.state.dateFrom),b=deserializeDate(this.state.dateTo);return a.toFormat("dd LLL yyyy")+" - "+b.toFormat("dd LLL yyyy");}

 async load(){
  if(this.state.busy)return;
  this.state.busy=true;this.state.error="";
  try{
   const data=await this.orm.call("res.company","somot_overview_workspace",[],{date_from:this.state.dateFrom||null,date_to:this.state.dateTo||null});
   const filteredRows=(data.rows||[]).filter(r=>!r.is_cwh&&!/central warehouse|\bcwh\b/i.test(r.name||""));
   Object.assign(this.state,data,{rows:filteredRows,appliedFrom:data.dateFrom,appliedTo:data.dateTo,uiDemoAllowed:Boolean(data.uiDemoAllowed)});
   if(this.state.unit&&!filteredRows.some(r=>String(r.id)===this.state.unit)){
    this.state.unit="";
   }
   await this.loadPnl();
  }catch(e){
   this.state.error=e.message;
  }finally{
   this.state.busy=false;
  }
 }

 async loadPnl(){
  const seq=this.pnlReq=(this.pnlReq||0)+1;
  this.state.pnlBusy=true;
  try{
   const pnl=await this.orm.call("res.company","somot_overview_pnl",[],{
    date_from:this.state.appliedFrom||this.state.dateFrom||null,
    date_to:this.state.appliedTo||this.state.dateTo||null,
    unit_id:this.state.unit?Number(this.state.unit):null,
   });
   if(seq!==this.pnlReq)return;
   this.realPnl=pnl;
   this.state.uiDemoAllowed=Boolean(this.state.uiDemoAllowed||pnl?.uiDemoAllowed);
   const defaultDemo=Boolean(this.state.uiDemoAllowed&&!pnl?.hasActivity);
   this.state.demo=Boolean(this.state.uiDemoAllowed&&(this.demoChoice??defaultDemo));
   this.state.pnl=this.state.demo?this.demoPnl(pnl):pnl;
  }catch(e){
   if(seq===this.pnlReq)this.state.pnl={available:false,reason:e.message};
  }finally{
   if(seq===this.pnlReq)this.state.pnlBusy=false;
  }
 }

 async onUnitChange(){
  this.state.hoveredCostGroup=null;
  this.state.expenseGroupTab="all";
  await this.loadPnl();
 }

 toggleDemo(){
  this.state.demo=!this.state.demo;
  this.demoChoice=this.state.demo;
  this.state.hoveredCostGroup=null;
  this.state.expenseGroupTab="all";
  this.state.pnl=this.state.demo?this.demoPnl(this.realPnl):this.realPnl;
 }

 demoPnl(real){
  const currency=real?.currency||this.selectedCurrency||"PHP";
  const money=n=>new Intl.NumberFormat(currency==="VND"?"vi-VN":"en-PH",{style:"currency",currency}).format(n);
  const netSales=1428600;
  const totalCogs=482400;
  const labor=318200;
  const rental=164000;
  const marketingSales=154400;
  const other=48600;
  const totalExpenses=totalCogs+labor+rental+marketingSales+other;
  const ebit=netSales-totalExpenses;
  const startStr=this.state.appliedFrom||"2026-11-01";
  const endStr=this.state.appliedTo||"2026-11-30";
  const sDate=new Date(startStr+"T00:00:00Z");
  const eDate=new Date(endStr+"T00:00:00Z");
  const countDays=Math.max(15,Math.min(31,Math.round((eDate-sDate)/86400000)+1));
  const trend=[];
  let acc=0;
  const rawWeights=[];
  for(let i=0;i<countDays;i++){
   const d=new Date(eDate);
   d.setUTCDate(eDate.getUTCDate()-(countDays-1-i));
   const w=i%7===0?0:36000+((i*13907)%28000);
   rawWeights.push({date:d.toISOString().slice(0,10),w,has_data:w>0});
  }
  const sumW=rawWeights.reduce((s,x)=>s+x.w,0)||1;
  const populated=rawWeights.filter(x=>x.has_data);
  rawWeights.forEach(x=>{
   let amt=0;
   if(x.has_data){
    const isLast=x===populated[populated.length-1];
    amt=isLast?netSales-acc:Math.round(x.w/sumW*netSales);
    acc+=amt;
   }
   trend.push({date:x.date,in_amount:amt,out_amount:0,has_data:x.has_data});
  });
  const totalOpex=labor+rental+marketingSales+other;
  const cogsBreakdown=[
   ["cogs_processed","Processed Products",148200],
   ["cogs_bread","Bread",96400],
   ["cogs_vegetables","Vegetables",78600],
   ["cogs_beverages","Beverages",62800],
   ["cogs_groceries","Groceries",44200],
   ["cogs_condiments","Condiments",30400],
   ["cogs_packaging","Take-out Materials",21800],
  ].map(([key,label,amount])=>({key,label,amount,value:money(amount),share:Math.round(amount/totalCogs*1000)/10}));
  const expenses=[
   ["labor","Labor Costs",318200],
   ["rental","Rental",164000],
   ["sales_expense","Sales Expenses",101000],
   ["marketing","Marketing",53400],
   ["utilities","Utilities",28600],
   ["other_expense","Other Expenses",20000],
  ].map(([key,label,amount])=>({key,label,amount,value:money(amount),share:Math.round(amount/totalOpex*1000)/10}));
  return {
   available:true,uiDemoAllowed:true,currency,hasActivity:true,
   netSales,netSalesDisplay:money(netSales),netSalesChange:11.8,
   ebit,ebitDisplay:money(ebit),ebitNegative:false,ebitChange:18.4,ebitMargin:Math.round(ebit/netSales*1000)/10,
   totalCogs,cogsTotalDisplay:money(totalCogs),
   totalOpex,opexTotalDisplay:money(totalOpex),
   cogsBreakdown,expenses,
   totalExpenses,totalExpensesDisplay:money(totalExpenses),totalExpensesChange:6.2,expenseRatio:Math.round(totalExpenses/netSales*1000)/10,
   provisional:false,note:"UI demo · sample only",
   groups:[
    {key:"total_cogs",label:"Cost of Goods Sold",amount:totalCogs,value:money(totalCogs),color:"#009b0f"},
    {key:"labor",label:"Labor Costs",amount:labor,value:money(labor),color:"#0ea5e9"},
    {key:"rental",label:"Rental",amount:rental,value:money(rental),color:"#f59e0b"},
    {key:"marketing_sales",label:"Marketing & Sales",amount:marketingSales,value:money(marketingSales),color:"#6366f1"},
    {key:"other",label:"Other Operating",amount:other,value:money(other),color:"#f43f5e"},
   ],
   trend,
  };
 }

 get rows(){const unit=this.state.rows.find(r=>String(r.id)===this.state.unit);return this.state.rows.filter(r=>!r.is_cwh&&(!unit||r.id===unit.id||(unit.is_restaurant_group&&(r.parent_path||"").split("/").includes(String(unit.id)))));}
 get tableRows(){return this.rows.filter(r=>!r.is_restaurant_group&&!r.is_cwh);}
 get orderedUnits(){const rank=r=>r.is_restaurant_group?0:1;return [...this.state.rows].filter(r=>!r.is_cwh).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));}
 unitLabel(row){return row.is_restaurant_group?"Restaurant All Branches":row.name;}
 get selectedCurrency(){return this.state.pnl?.currency||this.tableRows[0]?.currency_name||"PHP";}
 format(value,currency){const cur=currency||this.selectedCurrency;const sym=cur==="VND"?"₫":cur==="PHP"?"₱":cur;return new Intl.NumberFormat(sym==="₫"?"vi-VN":"en-PH",{minimumFractionDigits:sym==="₫"?0:2,maximumFractionDigits:sym==="₫"?0:2}).format(value)+" "+sym;}
 fmtMoney(value,currency){const cur=currency||this.selectedCurrency;return this.moneyLabel(new Intl.NumberFormat(cur==="VND"?"vi-VN":"en-PH",{style:"currency",currency:cur}).format(value));}

 get fallbackTrendDays(){
  if(!this.state.appliedFrom||!this.state.appliedTo)return [];
  const days=new Map();
  const cursor=new Date(this.state.appliedFrom+"T00:00:00Z");
  const end=new Date(this.state.appliedTo+"T00:00:00Z");
  while(cursor<=end){
   const date=cursor.toISOString().slice(0,10);
   days.set(date,{date,in_amount:0,out_amount:0,has_data:false});
   cursor.setUTCDate(cursor.getUTCDate()+1);
  }
  const cur=this.selectedCurrency;
  for(const row of this.tableRows.filter(r=>r.currency_name===cur)){
   for(const d of row.days||[]){
    if(days.has(d.date)){
     const item=days.get(d.date);
     item.in_amount+=d.net_sales||0;
     item.has_data=true;
    }
   }
  }
  return [...days.values()];
 }

 get salesHeroCard(){
  const p=this.state.pnl;
  const currency=this.selectedCurrency;
  const days=(p?.available&&Array.isArray(p.trend)&&p.trend.length)?p.trend:this.fallbackTrendDays;
  const recorded=days.filter(d=>Number.isFinite(d.in_amount)&&(d.has_data===true||(d.has_data===undefined&&d.in_amount!==0)));
  const totalTrend=recorded.reduce((s,d)=>s+d.in_amount,0);
  const positive=recorded.filter(d=>d.in_amount>0);
  const peak=positive.reduce((best,d)=>!best||d.in_amount>best.in_amount?d:best,null);
  const peakDate=peak?new Intl.DateTimeFormat("en",{day:"2-digit",month:"short",timeZone:"UTC"}).format(new Date(peak.date+"T00:00:00Z")):"—";
  const netDisplay=p?.available?this.moneyLabel(p.netSalesDisplay):this.moneyLabel(this.format(this.tableRows.filter(r=>r.currency_name===currency).reduce((s,r)=>s+(r.net_sales||0),0),currency));
  return {
   title:"Net Sales",
   value:netDisplay,
   change:p?.available?p.netSalesChange:null,
   note:p?.available?(p.provisional?"Provisional":"Comparison not available"):"Selected period",
   currency,
   trend:days,
   kpis:[
    {key:"average",label:"Average / Day",value:recorded.length&&days.length?this.fmtMoney(totalTrend/days.length,currency):"—",detail:"Calendar days in selected period"},
    {key:"peak",label:"Highest Day",value:peak?this.fmtMoney(peak.in_amount,currency):"—",detail:peakDate},
    {key:"active",label:"Days with Sales",value:`${positive.length}/${days.length}`,detail:"Days with positive recognized sales"},
   ],
  };
 }

 get profitCard(){
  const p=this.state.pnl;
  const rawGroups=p?.available&&Array.isArray(p.groups)?p.groups:[
   {key:"total_cogs",label:"Cost of Goods Sold",amount:0,value:"—",color:"#009b0f"},
   {key:"labor",label:"Labor Costs",amount:0,value:"—",color:"#0ea5e9"},
   {key:"rental",label:"Rental",amount:0,value:"—",color:"#f59e0b"},
   {key:"marketing_sales",label:"Marketing & Sales",amount:0,value:"—",color:"#6366f1"},
   {key:"other",label:"Other Operating",amount:0,value:"—",color:"#f43f5e"},
  ];
  const groupSum=rawGroups.reduce((s,g)=>s+Math.max(0,g.amount||0),0);
  const C=2*Math.PI*42;
  let acc=0;
  const groups=rawGroups.map(g=>{
   const amt=Math.max(0,g.amount||0);
   const share=groupSum>0?Math.round(amt/groupSum*1000)/10:0;
   const segLen=groupSum>0?(amt/groupSum)*C:0;
   const gap=segLen>4?2.4:0;
   const dash=Math.max(0,segLen-gap);
   const offset=-acc;acc+=segLen;
   return {...g,amount:amt,share,value:this.moneyLabel(g.value),dasharray:`${dash.toFixed(2)} ${(C-dash).toFixed(2)}`,dashoffset:offset.toFixed(2)};
  });
  const activeGroup=groups.find(g=>g.key===this.state.hoveredCostGroup)||null;
  const expChange=p?.available?p.totalExpensesChange:null;
  const ratio=p?.available?p.expenseRatio:null;
  const totalExpDisplay=p?.available?this.moneyLabel(p.totalExpensesDisplay):"—";
  return {
   title:"Operating Result",
   value:p?.available?this.moneyLabel(p.ebitDisplay):"—",
   negative:Boolean(p?.available&&p.ebitNegative),
   margin:p?.available?p.ebitMargin:null,
   change:p?.available?p.ebitChange:null,
   note:p?.available?(p.note||""):(p?.reason||"Company P&L unavailable"),
   kpis:[
    {key:"total",label:"Total Expenses",value:totalExpDisplay,tone:"neutral"},
    {key:"vs",label:"vs Previous Period",value:expChange!==null?(expChange>0?"+":"")+expChange+"%":"—",tone:expChange===null||expChange===0?"neutral":expChange<0?"favorable":"unfavorable"},
    {key:"ratio",label:"Expense Ratio",value:ratio!==null?ratio+"%":"—",tone:"neutral"},
   ],
   groups,
   hasDonutData:groupSum>0,
   centerLabel:activeGroup?activeGroup.label:"Total Costs",
   centerValue:activeGroup?activeGroup.share+"%":(ratio!==null?ratio+"%":"—"),
   centerSub:activeGroup?activeGroup.value:(totalExpDisplay!=="—"?totalExpDisplay:"No data"),
  };
 }

 get channelBreakdown(){
  const cur=this.selectedCurrency;
  let raw=[];
  if(this.state.demo){
   raw=[
    {channel:"dinein",gross_sales:814200,commission:0,net_sales:814200,marketing:0,sales_expense:42100,expected:772100,total_deduction:42100,count:124},
    {channel:"grabfood",gross_sales:512400,commission:108400,net_sales:404000,marketing:38600,sales_expense:36200,expected:329200,total_deduction:183200,count:118},
    {channel:"foodpanda",gross_sales:214800,commission:46200,net_sales:168600,marketing:14800,sales_expense:19400,expected:134400,total_deduction:80400,count:92},
    {channel:"online",gross_sales:46800,commission:5000,net_sales:41800,marketing:0,sales_expense:3300,expected:38500,total_deduction:8300,count:34},
   ];
  }else{
   const byChannel=new Map();
   for(const row of this.tableRows.filter(r=>r.currency_name===cur)){
    for(const ch of row.channels||[]){
     const key=ch.channel||"other";
     const acc=byChannel.get(key)||{channel:key,gross_sales:0,commission:0,net_sales:0,marketing:0,sales_expense:0,expected:0,total_deduction:0,count:0};
     acc.gross_sales+=ch.gross_sales||0;
     acc.commission+=ch.commission||0;
     acc.net_sales+=ch.net_sales||0;
     acc.marketing+=ch.marketing||0;
     acc.sales_expense+=ch.sales_expense||0;
     acc.expected+=ch.expected||0;
     acc.total_deduction+=ch.total_deduction||0;
     acc.count+=ch.count||0;
     byChannel.set(key,acc);
    }
   }
   raw=[...byChannel.values()];
  }
  const totals=raw.reduce((s,c)=>({
   gross_sales:s.gross_sales+c.gross_sales,
   commission:s.commission+c.commission,
   net_sales:s.net_sales+c.net_sales,
   marketing:s.marketing+c.marketing,
   sales_expense:s.sales_expense+c.sales_expense,
   expected:s.expected+c.expected,
   total_deduction:s.total_deduction+c.total_deduction,
   count:s.count+c.count,
  }),{gross_sales:0,commission:0,net_sales:0,marketing:0,sales_expense:0,expected:0,total_deduction:0,count:0});
  const rows=raw
   .map(c=>{
    const meta=CHANNEL_META[c.channel]||CHANNEL_META.other;
    const share=totals.net_sales>0?Math.round(c.net_sales/totals.net_sales*1000)/10:0;
    const dedRate=c.gross_sales>0?Math.round(c.total_deduction/c.gross_sales*1000)/10:0;
    return {
     key:c.channel,label:meta.label,color:meta.color,order:meta.order,count:c.count,
     share,dedRate,
     grossDisplay:this.fmtMoney(c.gross_sales,cur),
     commissionDisplay:this.fmtMoney(c.commission,cur),
     netDisplay:this.fmtMoney(c.net_sales,cur),
     marketingDisplay:this.fmtMoney(c.marketing,cur),
     salesExpenseDisplay:this.fmtMoney(c.sales_expense,cur),
     expectedDisplay:this.fmtMoney(c.expected,cur),
     deductionDisplay:this.fmtMoney(c.total_deduction,cur),
     netSales:c.net_sales,
    };
   })
   .sort((a,b)=>b.netSales-a.netSales||a.order-b.order);
  const totalDedRate=totals.gross_sales>0?Math.round(totals.total_deduction/totals.gross_sales*1000)/10:0;
  return {
   rows,
   totalGross:totals.gross_sales,
   totals:{
    grossDisplay:this.fmtMoney(totals.gross_sales,cur),
    commissionDisplay:this.fmtMoney(totals.commission,cur),
    netDisplay:this.fmtMoney(totals.net_sales,cur),
    marketingDisplay:this.fmtMoney(totals.marketing,cur),
    salesExpenseDisplay:this.fmtMoney(totals.sales_expense,cur),
    expectedDisplay:this.fmtMoney(totals.expected,cur),
    deductionDisplay:this.fmtMoney(totals.total_deduction,cur),
    dedRate:totalDedRate,
   },
  };
 }

 get deductionBreakdown(){
  const cur=this.selectedCurrency;
  const totalGross=this.channelBreakdown.totalGross;
  let raw=[];
  if(this.state.demo){
   raw=[
    {group:"sales_deduction",source_field:"channelCommission",amount:92600,channels:["grabfood"]},
    {group:"sales_deduction",source_field:"commission",amount:46200,channels:["foodpanda"]},
    {group:"sales_deduction",source_field:"orderCommission",amount:20800,channels:["grabfood","online"]},
    {group:"marketing",source_field:"adsFee",amount:34200,channels:["grabfood","foodpanda"]},
    {group:"marketing",source_field:"marketingSuccessFee",amount:19200,channels:["grabfood"]},
    {group:"sales_expense",source_field:"merchantDiscount",amount:28400,channels:["grabfood"]},
    {group:"sales_expense",source_field:"seniorCitizenDiscount",amount:18600,channels:["dinein"]},
    {group:"sales_expense",source_field:"bankCardFee",amount:14200,channels:["dinein"]},
    {group:"sales_expense",source_field:"discount",amount:12400,channels:["foodpanda","online"]},
    {group:"sales_expense",source_field:"pwdDiscount",amount:9300,channels:["dinein"]},
    {group:"sales_expense",source_field:"marketingFee",amount:7000,channels:["foodpanda"]},
    {group:"sales_expense",source_field:"otherBaFees",amount:5200,channels:["grabfood"]},
    {group:"sales_expense",source_field:"adjustmentFee",amount:2600,channels:["grabfood"]},
    {group:"sales_expense",source_field:"others",amount:3300,channels:["foodpanda","online"]},
   ];
  }else{
   const merged=new Map();
   for(const row of this.tableRows.filter(r=>r.currency_name===cur)){
    for(const item of row.deduction_components||[]){
     const grp=item.group||"sales_expense";
     const sf=item.source_field||"other";
     const key=`${grp}::${sf}`;
     const acc=merged.get(key)||{group:grp,source_field:sf,amount:0,channels:new Set()};
     acc.amount+=Number(item.amount||0);
     for(const ch of item.channels||[])acc.channels.add(ch);
     merged.set(key,acc);
    }
   }
   raw=[...merged.values()].map(x=>({...x,channels:[...x.channels]}));
  }
  const totalDed=raw.reduce((s,i)=>s+i.amount,0);
  const allItems=raw
   .filter(i=>Math.abs(i.amount)>0.0001)
   .map(i=>{
    const gmeta=DEDUCTION_GROUP_META[i.group]||DEDUCTION_GROUP_META.sales_expense;
    const shareDed=totalDed>0?Math.round(i.amount/totalDed*1000)/10:0;
    const shareGross=totalGross>0?Math.round(i.amount/totalGross*1000)/10:0;
    return {
     key:`${i.group}:${i.source_field}`,
     label:formatFieldLabel(i.source_field),
     sourceField:i.source_field,
     group:i.group,
     groupBadge:gmeta.badge,
     groupTone:gmeta.tone,
     color:gmeta.color,
     channelBadges:(i.channels||[]).map(ch=>({key:ch,label:(CHANNEL_META[ch]||CHANNEL_META.other).label,color:(CHANNEL_META[ch]||CHANNEL_META.other).color})),
     amount:i.amount,
     display:this.fmtMoney(i.amount,cur),
     shareDed,
     shareGross,
    };
   })
   .sort((a,b)=>b.amount-a.amount);

  const groupKeys=["sales_deduction","marketing","sales_expense"];
  if(allItems.some(i=>i.group==="tax_pending"))groupKeys.push("tax_pending");
  const groups=groupKeys.map(gk=>{
   const meta=DEDUCTION_GROUP_META[gk];
   const items=allItems.filter(i=>i.group===gk);
   const amount=items.reduce((s,i)=>s+i.amount,0);
   return {
    key:gk,label:meta.label,shortLabel:meta.shortLabel,color:meta.color,tone:meta.tone,
    iconUrl:meta.icon,hasAmount:Math.abs(amount)>0.0001,
    itemCount:items.length,amount,
    display:this.fmtMoney(amount,cur),
    shareDed:totalDed>0?Math.round(amount/totalDed*1000)/10:0,
    shareGross:totalGross>0?Math.round(amount/totalGross*1000)/10:0,
   };
  });

  const activeTab=this.state.expenseGroupTab;
  const filteredItems=activeTab==="all"?allItems:allItems.filter(i=>i.group===activeTab);
  const filteredTotal=filteredItems.reduce((s,i)=>s+i.amount,0);
  const filteredShareDed=totalDed>0?Math.round(filteredTotal/totalDed*1000)/10:0;
  const filteredShareGross=totalGross>0?Math.round(filteredTotal/totalGross*1000)/10:0;
  const effectiveRate=totalGross>0?Math.round(totalDed/totalGross*1000)/10:0;

  return {
   groups,
   allItems,
   filteredItems,
   totalDisplay:this.fmtMoney(totalDed,cur),
   filteredTotalDisplay:this.fmtMoney(filteredTotal,cur),
   filteredShareDed,
   filteredShareGross,
   effectiveRate,
  };
 }

 setExpenseGroupTab(tab){
  this.state.expenseGroupTab=this.state.expenseGroupTab===tab&&tab!=="all"?"all":tab;
 }

 get costStructure(){
  const p=this.state.pnl;
  if(!p?.available)return null;
  const palette=["#009b0f","#0ea5e9","#f59e0b","#6366f1","#f43f5e","#14b8a6","#8b5cf6"];
  const validIcons=new Set(["cogs_processed","cogs_bread","cogs_vegetables","cogs_beverages","cogs_groceries","cogs_condiments","cogs_packaging","cogs_other","labor","rental","utilities","marketing","depreciation","management_fee","other_expense"]);
  const iconAlias={sales_expense:"marketing"};
  const decorate=rows=>{
   const sum=rows.reduce((s,r)=>s+Math.abs(r.amount||0),0);
   return rows.map((r,i)=>{
    const iconKey=validIcons.has(r.key)?r.key:(iconAlias[r.key]||"other_expense");
    return {
     ...r,
     color:palette[i%palette.length],
     icon:`/somot_cwh_dashboard/static/src/img/cost-icons/${iconKey}.png`,
     display:this.moneyLabel(r.value),
     share:r.share!==null&&r.share!==undefined?r.share:(sum>0?Math.round(Math.abs(r.amount||0)/sum*1000)/10:0),
    };
   });
  };
  return {
   cogsTotal:p.cogsTotalDisplay?this.moneyLabel(p.cogsTotalDisplay):"—",
   opexTotal:p.opexTotalDisplay?this.moneyLabel(p.opexTotalDisplay):"—",
   cogsGroups:decorate(p.cogsBreakdown||[]),
   opexGroups:decorate(p.expenses||[]),
  };
 }

 async open(row,report=false){if(this.state.demo)return;return this.openUnits([row.id],report);}
 async openSelected(report=false){if(this.state.demo)return;return this.openUnits(this.rows.map(r=>r.id),report);}
 async openUnits(ids,report){if(!ids.length)return;return this.action.doAction(await this.orm.call("res.company","somot_overview_open",[],{unit_ids:ids,report,date_from:this.state.appliedFrom||null,date_to:this.state.appliedTo||null}));}
 async openPnl(){if(this.state.demo)return;return this.action.doAction(await this.orm.call("res.company","somot_overview_open_pnl",[],{date_from:this.state.appliedFrom||null,date_to:this.state.appliedTo||null,unit_id:this.state.unit?Number(this.state.unit):null}));}
}
registry.category("actions").add("somot_revenue_control.overview",RevenueOverview);

/** @odoo-module **/
import { Component, useState, onWillStart, onWillUpdateProps } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { patch } from "@web/core/utils/patch";
import { DashboardKanbanRenderer } from "@account/views/account_dashboard_kanban/account_dashboard_kanban_renderer";
import { MovementChart } from "./movement_chart";
import { AnimatedAmount } from "./animated_amount";
export class CashOverview extends Component {
 static components = { MovementChart, AnimatedAmount };
 static template = "somot_cash_dashboard.Overview";
 static props = ["domain", "context"];
 setup() {
  this.orm=useService("orm"); this.action=useService("action");
  this.state=useState({data:null, from:"", to:"", journal:"", currency:"", busy:false, hero:null, businessScope:"", bankCurrency:"", balanceMenu:false, attentionTab:"review", movementCurrency:"", board:null, expenseMode:"needs_action", expandedColumns:[], boardBusy:false});
  this.request=0;
  const owner=this;
  this.rangePicker=useDateTimePicker({
   target:"cash-date-range",
   get pickerProps(){return {type:"date",range:true,value:[owner.state.from?deserializeDate(owner.state.from):false,owner.state.to?deserializeDate(owner.state.to):false]};},
   onApply:values=>{if(Array.isArray(values)&&values[0]&&values[1]){owner.state.from=values[0].toISODate();owner.state.to=values[1].toISODate();}}
  });
  onWillStart(()=>this.load());
  onWillUpdateProps(async p=>{if(JSON.stringify(p)!==JSON.stringify(this.props)){if(JSON.stringify(p.context?.allowed_company_ids)!==JSON.stringify(this.props.context?.allowed_company_ids)){this.state.businessScope="";this.state.expandedColumns=[];}await this.load(p);}});
 }
 async load(props=this.props) {

  const seq=++this.request; const boardSeq=(this.boardRequest||0)+1;this.boardRequest=boardSeq;this.state.boardBusy=false;this.state.busy=true;
  try {
   const [hero,board,data]=await Promise.all([
    this.orm.call("account.journal","somot_finance_hero",[],{date_from:this.state.from||false,date_to:this.state.to||false,scope_id:this.state.businessScope||false,context:props.context}),
    this.orm.call("account.journal","somot_expense_workspace",[],{date_from:this.state.from||false,date_to:this.state.to||false,scope_id:this.state.businessScope||false,mode:this.state.expenseMode,context:props.context}),
    this.orm.call("account.journal","somot_cash_overview",[],{journal_domain:props.domain||[],date_from:this.state.from||false,date_to:this.state.to||false,journal_id:this.state.journal||false,currency_id:this.state.currency||false,context:props.context})
   ]);
   if(seq===this.request){this.state.hero=hero;if(boardSeq===this.boardRequest)this.state.board=board;this.state.data=data;this.state.from=data.date_from;this.state.to=data.date_to;}
  } finally {if(seq===this.request)this.state.busy=false;}
 }
 async setExpenseMode(mode){
  this.state.expenseMode=mode;this.state.expandedColumns=[];

  const seq=(this.boardRequest||0)+1;this.boardRequest=seq;this.state.boardBusy=true;
  try {
   const board=await this.orm.call("account.journal","somot_expense_workspace",[],{date_from:this.state.hero?.date_from||this.state.data?.date_from,date_to:this.state.hero?.date_to||this.state.data?.date_to,scope_id:this.state.businessScope||false,mode,context:this.props.context});
   if(seq===this.boardRequest)this.state.board=board;
  }finally{if(seq===this.boardRequest)this.state.boardBusy=false;}
 }
 get expenseMoneyRows(){return Math.max(1,...(this.state.board?.groups||[]).map(g=>g.money.length));}
 expenseMoneyLabel(label){return {"Open payables":"Open Payables","Awaiting settlement":"To Settle","Source costs · confirmed":"Confirmed Costs"}[label]||label;}
 expenseGroupMoneyLabel(key){return key==="petty"?"To Settle":key==="sales"?"Confirmed Costs":"Open Payables";}
 expenseGroupLabel(key){return {purchases:"Purchases",operating:"Operations",petty:"Petty Cash",sales:"Sales & Marketing"}[key]||key;}
 expenseStatusLabel(item){return {"Not due":"Not Due","Due today":"Due Today","Missing document":"Missing Doc","Review due date":"Check Due Date","Awaiting payment":"Unpaid","Awaiting confirmation":"To Confirm","Payment in progress":"In Payment","Awaiting approval":"To Approve","Awaiting replenishment":"To Replenish","Bank settlement":"To Settle","Source changed":"Changed","Return to correct":"Returned","Confirmation access required":"Access Required","Review source":"To Review","Review draft":"Draft","Partially paid":"Partial","Ready to submit":"Draft"}[item.status]||item.status;}
 expenseBasisLabel(item){return {"Outstanding":"Due","Available credit":"Credit","Bill total":"Bill Total","Credit note total":"Credit Total","Settlement balance":"To Settle","Expense batch total":"Batch Total","Source costs — confirmed":"Confirmed","Source cost estimate":"Estimate"}[item.basis]||item.basis;}
 visibleExpenseItems(group){return this.state.expandedColumns.includes(group.key)?group.items:group.items.slice(0,3);}
 toggleExpenseGroup(key){this.state.expandedColumns=this.state.expandedColumns.includes(key)?this.state.expandedColumns.filter(k=>k!==key):[...this.state.expandedColumns,key];}
 async openExpenseItem(item){
  if(!item.id)return;
  if(item.bill_ids?.length>1){
   await this.action.doAction({type:"ir.actions.act_window",name:item.title,res_model:"account.move",views:this.state.board?.bill_views?.length?this.state.board.bill_views:[[false,"list"],[false,"form"]],search_view_id:this.state.board?.bill_search_view_id||false,domain:[["id","in",item.bill_ids]],target:"current",context:this.expenseBillContext(item.move_type)},{onClose:()=>this.load()});
   return;
  }
  await this.action.doAction({type:"ir.actions.act_window",name:item.title,res_model:item.model,res_id:item.id,views:[[item.view_id||false,"form"]],target:"current",context:{...this.props.context,form_view_initial_mode:item.initial_mode||"view"}},{onClose:()=>this.load()});
 }
 expenseBillContext(moveType="in_invoice"){
  const context={...this.props.context,default_move_type:moveType||"in_invoice",display_account_trust:true};
  for(const key of Object.keys(context))if(key.startsWith("search_default_"))delete context[key];
  delete context.default_journal_id;delete context.journal_id;
  return context;
 }
 async openExpenseBills(create=false){
  if(!this.state.board)return;
  const b=this.state.board;
  const context={...this.expenseBillContext(),default_company_id:b.default_company_id};
  const action={type:"ir.actions.act_window",name:create?"New Vendor Bill":"Vendor Bills",res_model:"account.move",views:create?[[false,"form"]]:(b.bill_views?.length?b.bill_views:[[false,"list"],[false,"form"]]),search_view_id:b.bill_search_view_id||false,target:"current",context};
  if(!create)action.domain=[["company_id","in",b.scope_ids],["move_type","in",["in_invoice","in_refund"]],["date",">=",b.date_from],["date","<=",b.date_to]];
  await this.action.doAction(action,{onClose:()=>this.load()});
 }
 chooseBankCurrency(id){this.state.bankCurrency=id.toString();this.state.balanceMenu=false;}
 balanceMenuKey(event){if(event.key==='Escape'){this.state.balanceMenu=false;event.stopPropagation();}else if(event.key==='ArrowDown'){event.preventDefault();this.state.balanceMenu=true;}}
 balanceMenuBlur(event){if(!event.currentTarget.contains(event.relatedTarget))this.state.balanceMenu=false;}
 bankBadgeKey(name){const key=String(name||'').toLowerCase();return ['tpbank','gcash','bpi','bdo','pnb'].find(bank=>key.replace(/[^a-z]/g,'').includes(bank))||'other';}
 bankShortName(name){const key=this.bankBadgeKey(name);return {tpbank:'TPBank',gcash:'GCash',bpi:'BPI',bdo:'BDO',pnb:'PNB'}[key]||name;}
 bankDisplayName(row){if(row.account_label)return row.account_label;return {bpi:'Bank of the Philippine Islands',bdo:'BDO Unibank',pnb:'Philippine National Bank',gcash:'GCash',tpbank:'TPBank'}[row.logo]||row.name;}
 get selectedBankBalance(){const totals=this.state.data?.totals||[];return totals.find(x=>String(x.id)===this.state.bankCurrency)||totals[0]||null;}
 get appliedRangeLabel(){return this.formatRange(this.state.data?.date_from,this.state.data?.date_to);}
 get hasPendingPeriod(){const data=this.state.data;return Boolean(data&&(this.state.from!==data.date_from||this.state.to!==data.date_to));}
 get rangeLabel(){return this.formatRange(this.state.from,this.state.to);}
 formatRange(from,to){
  if(!from||!to)return "Select date range";
  if(from.slice(0,7)===to.slice(0,7))return deserializeDate(from).toFormat("dd")+" – "+deserializeDate(to).toFormat("dd MMM yyyy");
  return deserializeDate(from).toFormat("dd MMM yyyy")+" – "+deserializeDate(to).toFormat("dd MMM yyyy");
 }
 async openSupplierPayables(){
  if(!this.state.hero?.available)return;
  await this.action.doAction({type:"ir.actions.act_window",name:"Supplier Payables — Open Bills",res_model:"account.move",views:[[false,"list"],[false,"form"]],domain:this.state.hero.supplier_payable_domain||[["id","=",0]],context:{...this.props.context,default_move_type:"in_invoice"}});
 }
 async openPendingCollections(){
  if(!this.state.hero?.available)return;
  await this.action.doAction({type:"ir.actions.act_window",name:"Pending Collections — Not Yet Reconciled",res_model:"somot.revenue.expectation",views:[[false,"list"],[false,"form"]],domain:[["id","in",this.state.hero.pending_collection_ids||[]]],context:this.props.context});
 }
 async openHeroReport(){
  if(!this.state.hero?.report_id)return;
  await this.action.doAction({type:"ir.actions.act_window",name:"Company P&L",res_model:"somot.pnl.report",res_id:this.state.hero.report_id,views:[[false,"form"]],target:"current",context:this.props.context});
 }
 async openHeroSales(){
  if(!this.state.hero?.available)return;
  await this.action.doAction({type:"ir.actions.act_window",name:"Daily Revenue",res_model:"somot.revenue.day",views:[[false,"list"],[false,"form"]],domain:[["branch_id","in",this.state.hero.scope_ids],["date",">=",this.state.hero.date_from],["date","<=",this.state.hero.date_to],["is_sample","=",false]],context:this.props.context});
 }
 get selectedMovement(){const totals=this.state.data?.totals||[];return totals.find(t=>String(t.id)===this.state.movementCurrency)||totals[0]||null;}
 get flowDays(){return this.selectedMovement?this.movementDays(this.selectedMovement):[];}
 get flowSeriesScale(){return Math.max(1,...this.flowDays.flatMap(d=>[d.in_amount||0,d.out_amount||0]));}
 flowSeriesPoints(field){const days=this.flowDays;return days.map((d,i)=>({x:days.length===1?500:12+i*976/(days.length-1),y:200-(d[field]||0)/this.flowSeriesScale*180}));}
 flowSmooth(field){const points=this.flowSeriesPoints(field);if(!points.length)return '';let path=`M${points[0].x},${points[0].y}`;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=(b.x-a.x)/3;path+=` C${a.x+dx},${a.y} ${b.x-dx},${b.y} ${b.x},${b.y}`;}return path;}
 flowSeriesArea(field){const points=this.flowSeriesPoints(field);return points.length?this.flowSmooth(field)+` L${points.at(-1).x},200 L${points[0].x},200 Z`:'';}
 flowSeriesY(day,field){return 200-(day[field]||0)/this.flowSeriesScale*180;}
 flowSeriesAxis(factor){return new Intl.NumberFormat('en-PH',{notation:'compact',maximumFractionDigits:1}).format(this.flowSeriesScale*factor);}
 get flowPoints(){const days=this.flowDays;return days.map((d,i)=>({x:days.length===1?500:12+i*976/(days.length-1),y:110-((d.amount??(d.positive?d.width:-d.width))||0)/this.flowScale*90}));}
 get flowPath(){return this.flowPoints.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ');}
 get flowArea(){const p=this.flowPoints;if(!p.length)return '';return this.flowPath+' L'+p[p.length-1].x+',110 L'+p[0].x+',110 Z';}
 get flowScale(){return Math.max(1,...this.flowDays.map(d=>Math.abs(d.amount??d.width??0)));}
 flowHeight(day){return Math.max(0,Math.abs(day.amount??day.width??0)/this.flowScale*90);}
 flowDate(value){return value?deserializeDate(value).toFormat('dd MMM'):'';}
 flowAxis(sign){return new Intl.NumberFormat('en-PH',{notation:'compact',maximumFractionDigits:1}).format(this.flowScale*sign);}
 barHeight(day){return Math.max(2,day.width*0.44);}
 movementDays(total){return total.days.slice(-14);}
 get pendingBankCount(){return (this.state.data?.rows||[]).filter(row=>row.pending).length;}
 get missingOpening(){return (this.state.data?.totals||[]).filter(t=>t.unknown).map(t=>t.currency+": "+t.unknown+" bank"+(t.unknown===1?"":"s")).join(" · ");}
 async openRecentTransactions() {

  await this.action.doAction({type:'ir.actions.act_window',name:'Reconciled Bank Transactions',res_model:'account.bank.statement.line',views:[[false,'list'],[false,'form']],target:'current',domain:[['journal_id','in',(this.state.data?.rows||[]).map(row=>row.id)],['is_reconciled','=',true],['move_id.state','=','posted'],['date','>=',this.state.data?.date_from],['date','<=',this.state.data?.date_to]],context:this.props.context});
 }
 async openRecentTransaction(transaction) {
  if(!transaction.move_id)return;
  await this.action.doAction({type:'ir.actions.act_window',name:'Bank Transaction',res_model:'account.move',res_id:transaction.move_id,views:[[false,'form']],target:'current',context:this.props.context});
 }
 reviewBanks(){document.getElementById("somot-cash-bank-accounts")?.scrollIntoView({behavior:"smooth",block:"start"});}
 async open(id, mode) {

  const method=mode==="import"?"import_account_statement":"open_action";
  const context={...this.props.context, active_model:"account.journal", active_id:id, active_ids:[id], default_journal_id:id, journal_id:id, search_default_journal_id:id};
  const action=await this.orm.call("account.journal",method,[[id]],{context});
  if(mode!=="import" && action.res_model==="account.bank.statement.line") {
   action.domain=[["journal_id","=",id]];
   if(mode==="reconcile") {
    action.domain.push(["is_reconciled","=",false]);
    if(this.state.data?.date_from)action.domain.push(["date",">=",this.state.data.date_from]);
    if(this.state.data?.date_to)action.domain.push(["date","<=",this.state.data.date_to]);
   }
  }
  await this.action.doAction(action,{additionalContext:context,onClose:()=>this.load()});
 }
}
patch(DashboardKanbanRenderer, {components:{...DashboardKanbanRenderer.components,CashOverview}});

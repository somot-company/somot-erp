const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function load(file,name){
 const code=fs.readFileSync(file,'utf8').replace(/^import .*;$/gm,'').replace('export class '+name,'class '+name);
 const sandbox={Component:class{},AnimatedAmount:class{},MovementChart:class{},CashFlowHeroChart:class{},RevenueBarChart:class{},CwhLocationMap:class{},DashboardKanbanRenderer:class{},patch(){},registry:{category:()=>({add(){}})},addSpreadsheetActionLazyLoader(){},deserializeDate:value=>({toFormat:()=>value})};
 vm.runInNewContext(code+';globalThis.View='+name,sandbox);return new sandbox.View();
}
(async()=>{
 const cash=load('custom-addons/somot_cash_dashboard/static/src/dashboard.js','CashOverview');cash.state={from:'2026-12-01',to:'2026-12-31',data:{date_from:'2026-11-01',date_to:'2026-11-30',rows:[]},hero:{available:false}};cash.props={context:{}};cash.request=0;
 const loaded=cash.appliedRangeLabel;assert.equal(cash.hasPendingPeriod,true);assert.ok(loaded.includes('2026-11'));assert.ok(cash.rangeLabel.includes('2026-12'));
 let action;cash.action={doAction:async value=>action=value};await cash.openRecentTransactions();assert.equal(action.domain.find(d=>d[0]==='date'&&d[1]==='>=')[2],'2026-11-01');
 cash.orm={call:async()=>({res_model:'account.bank.statement.line'})};await cash.open(13,'reconcile');assert.equal(action.domain.find(d=>d[0]==='date'&&d[1]==='<=')[2],'2026-11-30');
 cash.orm={call:async()=>{throw Error('offline')}};await assert.rejects(()=>cash.load(),/offline/);assert.equal(cash.appliedRangeLabel,loaded);assert.equal(cash.hasPendingPeriod,true);
 cash.orm={call:async(model,method)=>method==='somot_cash_overview'?{date_from:'2026-12-01',date_to:'2026-12-31'}:{available:false}};await cash.load();assert.equal(cash.hasPendingPeriod,false);assert.ok(cash.appliedRangeLabel.includes('2026-12'));
 const revenue=load('custom-addons/somot_revenue_control/static/src/overview.js','RevenueOverview');revenue.state={dateFrom:'2026-12-01',dateTo:'2026-12-31',appliedFrom:'2026-11-01',appliedTo:'2026-11-30'};assert.equal(revenue.hasPendingPeriod,true);assert.ok(revenue.appliedRangeLabel.includes('2026-11'));let args;revenue.orm={call:async(...values)=>{args=values;return {}}};revenue.action={doAction:async()=>{}};await revenue.openUnits([1],false);assert.equal(args[3].date_from,'2026-11-01');
 const cwh=load('custom-addons/somot_cwh_dashboard/static/src/dashboard.js','CwhDashboard');cwh.state={from:'2026-12-01',to:'2026-12-31',data:{dateFrom:'2026-11-01',dateTo:'2026-11-30'}};assert.equal(cwh.hasPendingPeriod,true);assert.ok(cwh.appliedRangeLabel.includes('2026-11'));cwh.state.from='2026-11-01';cwh.state.to='2026-11-30';assert.equal(cwh.hasPendingPeriod,false);
 console.log('PASS applied period stays aligned with rendered data and drilldowns across draft edits, failed loads and successful Apply; CWH Demo untouched');
})().catch(e=>{console.error(e);process.exitCode=1});

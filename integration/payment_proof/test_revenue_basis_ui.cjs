const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_revenue_control/static/src/overview.js'),'utf8').replace(/^import .*;$/gm,'').replace('export class RevenueOverview','class RevenueOverview')+'\nglobalThis.View=RevenueOverview';
const sandbox={Component:class{},AnimatedAmount:class{},RevenueBarChart:class{},Dropdown:class{},DropdownItem:class{},SomotCalendarPicker:class{},buildRosePieSlices:()=>[],registry:{category:()=>({add(){}})}};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_revenue_control/static/src/dashboard_money.js'),'utf8').replace('export function','function'),sandbox);
vm.runInContext(src,sandbox);
const view=new sandbox.View();
view.state={unit:'',appliedFrom:'2026-11-01',appliedTo:'2026-11-02',pnl:null,rows:[
 {id:1,name:'Central Warehouse',is_cwh:true,currency_name:'PHP',net_sales:6400,expected:6000,received:0,unavailable_metrics:['received'],days:[{date:'2026-11-01',net_sales:6400}]},
 {id:2,name:'Restaurants',is_restaurant_group:true,currency_name:'PHP',net_sales:100,expected:90},
 {id:3,name:'Branch',parent_path:'2/3/',currency_name:'PHP',net_sales:100,expected:90,prior_expected:60,received:100,days:[{date:'2026-11-01',net_sales:100}],channels:[{channel:'dinein',gross_sales:60,net_sales:50,expected:60},{channel:'grabfood',gross_sales:60,net_sales:50,expected:30}]}]};
assert.equal(view.rows.some(r=>r.is_cwh),false);assert.equal(view.orderedUnits.some(r=>r.is_cwh),false);
assert.equal(view.tableRows.length,1);assert.equal(view.tableRows[0].id,3);
assert.equal(view.fallbackTrendDays[0].in_amount,100);assert.equal(view.fallbackTrendDays[1].has_data,false);
// The hero card reports settlements (expected receipts) of the listed branches, not net sales.
assert.equal(view.salesHeroCard.title,'Net Settlements');assert.equal(view.salesHeroCard.value,'₱90.00');
view.state.unit='2';assert.equal(view.tableRows.length,1);
view.state.pnl={available:true,netSalesDisplay:'₱120.00',currency:'PHP',netSalesChange:20,trend:[{date:'2026-11-01',in_amount:120,has_data:true}]};
assert.equal(view.salesHeroCard.value,'₱90.00');
assert.equal(view.salesHeroCard.trend.length,1);assert.equal(view.salesHeroCard.trend[0].in_amount,120);
// Change and average on the settlements card are settlements too: 90 against 60, over the days shown.
assert.equal(view.salesHeroCard.change,50);assert.equal(view.salesHeroCard.averageDisplay,'₱90.00');
const card=view.revenueKpiCards.find(c=>c.key==='sales');
assert.equal(card.value,'₱90.00');assert.equal(card.trend.label,'50%');assert(card.footer.startsWith('Avg ₱90.00/day'));
assert.deepEqual(Array.from(card.segments,s=>s.pct),[66.7,33.3]);
// The P&L sheet's "Net sales" line is the P&L figure, matching the lines below it.
Object.assign(view.state.pnl,{netSales:120,totalCogs:20,cogsTotalDisplay:'₱20.00'});
assert.equal(view.sheetResultData.salesDisplay,'₱120.00');assert.equal(view.sheetResultData.grossDisplay,'₱100.00');
// No comparison without a usable prior period, and never net sales in place of settlements.
view.state.rows[2].prior_expected=0;assert.equal(view.salesHeroCard.change,null);
delete view.state.rows[2].prior_expected;assert.equal(view.salesHeroCard.change,null);
view.state.rows=[];assert.equal(view.salesHeroCard.value,'—');assert.equal(view.salesHeroCard.averageDisplay,'—');
console.log('PASS revenue UI: settlements card on one basis, CWH excluded, parent totals not double counted, explicit P&L and missing dates retained');

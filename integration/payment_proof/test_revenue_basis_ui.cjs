const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_revenue_control/static/src/overview.js'),'utf8').replace(/^import .*;$/gm,'').replace('export class RevenueOverview','class RevenueOverview')+'\nglobalThis.View=RevenueOverview';
const sandbox={Component:class{},AnimatedAmount:class{},RevenueBarChart:class{},Dropdown:class{},DropdownItem:class{},SomotCalendarPicker:class{},registry:{category:()=>({add(){}})}};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_revenue_control/static/src/dashboard_money.js'),'utf8').replace('export function','function'),sandbox);
vm.runInContext(src,sandbox);
const view=new sandbox.View();
view.state={unit:'',appliedFrom:'2026-11-01',appliedTo:'2026-11-02',pnl:null,rows:[
 {id:1,name:'Central Warehouse',is_cwh:true,currency_name:'PHP',net_sales:6400,expected:6000,received:0,unavailable_metrics:['received'],days:[{date:'2026-11-01',net_sales:6400}]},
 {id:2,name:'Restaurants',is_restaurant_group:true,currency_name:'PHP',net_sales:100,expected:90},
 {id:3,name:'Branch',parent_path:'2/3/',currency_name:'PHP',net_sales:100,expected:90,received:100,days:[{date:'2026-11-01',net_sales:100}]}]};
assert.equal(view.rows.some(r=>r.is_cwh),false);assert.equal(view.orderedUnits.some(r=>r.is_cwh),false);
assert.equal(view.tableRows.length,1);assert.equal(view.tableRows[0].id,3);
assert.equal(view.fallbackTrendDays[0].in_amount,100);assert.equal(view.fallbackTrendDays[1].has_data,false);
// The hero card reports settlements (expected receipts) of the listed branches, not net sales.
assert.equal(view.salesHeroCard.title,'Net Settlements');assert.equal(view.salesHeroCard.value,'₱90.00');
view.state.unit='2';assert.equal(view.tableRows.length,1);
view.state.pnl={available:true,netSalesDisplay:'₱120.00',currency:'PHP',netSalesChange:20,trend:[{date:'2026-11-01',in_amount:120,has_data:true}]};
assert.equal(view.salesHeroCard.value,'₱90.00');
assert.equal(view.salesHeroCard.trend.length,1);assert.equal(view.salesHeroCard.trend[0].in_amount,120);
// Without branch rows the card falls back to the explicit P&L figure.
view.state.rows=[];assert.equal(view.salesHeroCard.value,'₱120.00');assert.equal(view.salesHeroCard.change,20);
console.log('PASS revenue UI: CWH excluded, parent totals not double counted, explicit P&L and missing dates retained');

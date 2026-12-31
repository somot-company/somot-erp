const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const base=path.join(__dirname,'../../custom-addons');const observers=[],calls=[];
class IO{constructor(callback){this.callback=callback;observers.push(this);}observe(){}unobserve(){}disconnect(){this.dead=true;}}
function node(card=false){const classes=new Set(),listeners=new Map();return {dataset:{},classes,closest:()=>null,contains:()=>false,matches:()=>card,classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},querySelectorAll:()=>[],addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener:k=>listeners.delete(k),dispatchEvent:event=>listeners.get(event.type)?.(),animate:(frames,options)=>{const a={cancel(){}};calls.push({frames,options,a});return a;}};}
const header=node(),cards=[node(true),node(true)],panel=node();const root=node();
root.querySelector=()=>header;root.querySelectorAll=s=>s.includes('.sf-top-financials')?cards:[panel];
root.addEventListener=()=>{};root.removeEventListener=()=>{};
const timers=new Map();let timerId=0;
// Motion switch off (no sm-motion-on class): the default reveal path is under test here.
const sandbox={performance:{now:()=>0},document:{documentElement:{classList:{contains:()=>false}}},cancelAnimationFrame:()=>{},
 setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),
 window:{innerHeight:800,matchMedia:()=>({matches:false})},IntersectionObserver:IO,CustomEvent:class{constructor(type){this.type=type;}}};vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(base+'/somot_theme/static/src/dashboard_motion.js','utf8').replace(/export /g,''),sandbox);
const motion=sandbox.createDashboardMotion(root),io=observers.at(-1);
io.callback([header,...cards].map(target=>({target,isIntersecting:true})));assert.equal(calls.length,3);assert.equal(calls[1].options.delay,60);assert.equal(calls[2].options.delay,120);assert(panel.classes.has('sm-dashboard-pending'));
calls[1].a.onfinish();assert.equal(cards[0].dataset.smKpiRevealed,'1');
io.callback([{target:panel,isIntersecting:true}]);assert.equal(calls.length,4);calls[3].a.onfinish();io.callback([{target:panel,isIntersecting:true}]);assert.equal(calls.length,4);
assert(timers.size>0);motion.destroy();assert(io.dead);assert.equal(timers.size,0);assert(!panel.classes.has('sm-dashboard-pending'));
// Charts wait both for viewport entry and the surrounding panel's completed reveal.
vm.runInContext(fs.readFileSync(base+'/somot_revenue_control/static/src/chart_visibility.js','utf8').replace(/^.*@odoo-module.*$/gm,'').replace(/export /g,''),sandbox);
const chartPanel=node();chartPanel.closest=()=>root;const host={closest:()=>chartPanel};let renders=0;
const stop=sandbox.whenChartVisible(host,()=>renders++);const chartIO=observers.at(-1);assert.equal(renders,0);chartIO.callback([{isIntersecting:true}]);assert.equal(renders,0);
chartPanel.dispatchEvent({type:'somot:panel-revealed'});assert.equal(renders,1);stop();sandbox.whenChartVisible(host,()=>renders++);assert.equal(renders,2);
const beforeReduced=calls.length;sandbox.window.matchMedia=()=>({matches:true});const noMotion=sandbox.createDashboardMotion(root);assert.equal(calls.length,beforeReduced);assert(!panel.classes.has('sm-dashboard-pending'));noMotion.destroy();
console.log('PASS KPI stagger/count event, offscreen sections once-only/cleanup, chart visibility+panel gate and immediate data updates');

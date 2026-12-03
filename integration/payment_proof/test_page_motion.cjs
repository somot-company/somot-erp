const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_theme/static/src/page_motion.js'),'utf8').replace(/^import .*;$/gm,'').replace(/export /g,'')+'\nglobalThis.Motion=SoMotPageMotion;';
let reduced=false;const handlers={},mounts=[],unmounts=[],calls=[];const action={currentController:{jsId:'list-1'}};
function el(top,contains=()=>false){return {getBoundingClientRect:()=>({top,bottom:top+20,left:0,width:800,height:20}),closest:()=>null,matches:selector=>selector.includes("tr.o_data_row"),contains,animate:(frames,options)=>{calls.push({element:top,frames,options});return {cancel(){}}}};}
const rows=Array.from({length:2000},(_,i)=>el(70+i*25));const panel=el(40,e=>rows.includes(e));const header=el(0);
const root={isConnected:true,closest:()=>null,querySelector:()=>null,querySelectorAll:s=>s.startsWith('tbody')?rows:[header,panel]};
const manager={querySelector:()=>root};
let timerId=0,frameId=0;const timers=new Map(),frames=new Map(),observers=[];
class Observer{constructor(callback){this.callback=callback;this.disconnected=false;observers.push(this);}observe(){}disconnect(){this.disconnected=true;}}
const sandbox={dashboardRoot:()=>null,createDashboardMotion(){},MutationObserver:Observer,setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>{const id=++frameId;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),Component:class{},Notebook:class{},DiscussContent:class{},patch(){},xml:()=>'',WebClient:{components:{}},useService:()=>action,useBus:(bus,key,fn)=>handlers[key]=fn,onMounted:fn=>mounts.push(fn),onWillUnmount:fn=>unmounts.push(fn),useEffect(){},window:{innerHeight:800,matchMedia:()=>({matches:reduced})},document:{querySelector:()=>manager}};
vm.createContext(sandbox);vm.runInContext(src,sandbox);
const animations=new Set();sandbox.playPageReveal(root,animations);
assert.equal(calls.length,18);assert(sandbox.pageMotionPlan(root).some(p=>p.element===panel&&p.kind==='container'));
assert.equal(calls.filter(c=>c.options.duration===520).length,16);assert(calls.every(c=>c.options.duration+c.options.delay<=1240));
assert(calls.every(c=>Object.keys(c.frames[0]).every(k=>['opacity','transform','clipPath'].includes(k))));
assert(calls[0].options.delay===0);assert(calls[1].frames[0].clipPath.includes('100%'));assert(!('transform' in calls[1].frames[0]));assert(calls[2].options.delay>calls[1].options.delay);assert(calls[2].frames[0].opacity===0);assert(calls[2].frames[0].transform.includes('-14px'));
for(const animation of [...animations])animation.onfinish();assert.equal(animations.size,0);
reduced=true;sandbox.playPageReveal(root,animations);assert.equal(calls.length,18);reduced=false;
sandbox.playPageReveal({...root,querySelector:()=>({})},animations);assert.equal(calls.length,18);
const motion=new sandbox.Motion();motion.env={bus:{}};motion.setup();mounts[0]();const first=calls.length;handlers['ACTION_MANAGER:UI-UPDATED']();assert.equal(calls.length,first);
action.currentController={jsId:'form-2'};handlers['ACTION_MANAGER:UI-UPDATED']();assert(calls.length>first);unmounts[0]();
// Simulate the race: controller mounts before its root, then header, then async rows.
let liveRoot=null,lateRows=[];
const lazy={...root,querySelector:s=>s.includes('.o_data_row')&&lateRows.length?lateRows[0]:null,querySelectorAll:s=>s.startsWith('tbody')?lateRows:[header]};
const before=calls.length;const pending=sandbox.revealWhenReady(()=>liveRoot,new Set());const watcher=observers.at(-1);
assert.equal(calls.length,before);liveRoot=lazy;watcher.callback();assert.equal(calls.length,before+1);
lateRows=[el(90)];watcher.callback();assert.equal(calls.length,before+2);watcher.callback();assert.equal(calls.length,before+2);
for(const fn of [...frames.values()])fn();assert.equal(calls.length,before+2);
const settle=[...timers.values()].find(t=>t.ms===220);assert(settle);settle.fn();assert(watcher.disconnected);
lateRows.push(el(120));watcher.callback();assert.equal(calls.length,before+2);pending.stop();
const expired=sandbox.revealWhenReady(()=>null,new Set());const last=observers.at(-1);[...timers.values()].find(t=>t.ms===6000).fn();assert(last.disconnected);expired.stop();
const overlapElement=el(150),overlapRoot={...root,querySelectorAll:s=>s.startsWith('tbody')?[]:[overlapElement]};
const owner=new Set();sandbox.playPageReveal(overlapRoot,owner,new WeakSet());const once=calls.length;sandbox.playPageReveal(overlapRoot,new Set(),new WeakSet());assert.equal(calls.length,once);for(const animation of [...owner])animation.onfinish();
assert(src.includes('.o-mail-DiscussSidebarChannel'));assert(src.includes('.o-mail-Message'));assert(src.includes('this.thread?.localId'));assert(!src.includes('.o-mail-Composer'));
console.log('PASS ordered reveal plus delayed root/async rows, once-only elements, settle/deadline observer cleanup and navigation guards');

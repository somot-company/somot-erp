const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let mounted,unmount,observer;
class FakeObserver {constructor(cb){this.cb=cb;observer=this;}observe(el){this.el=el;}disconnect(){this.disconnected=true;}}
const host={};
const sandbox={Component:class{},AnimatedAmount:class{},useState:s=>s,useRef:()=>({el:host}),onMounted:cb=>{mounted=cb;},onWillUnmount:cb=>{unmount=cb;},onWillStart(){},useService:()=>({}),useDateTimePicker:()=>({}),IntersectionObserver:FakeObserver,registry:{category:()=>({add(){}})},addSpreadsheetActionLazyLoader(){}};
vm.createContext(sandbox);
let src=fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_cwh_dashboard/static/src/dashboard.js'),'utf8').replace(/^import .*;$/gm,'').replace('export class CwhDashboard','class CwhDashboard');
vm.runInContext(src+';globalThis.View=CwhDashboard;',sandbox);
const view=new sandbox.View();view.setup();
assert.equal(view.state.sceneVisible,false);assert.equal(view.state.scenePlaying,true);
mounted();assert.equal(observer.el,host);
observer.cb([{isIntersecting:true}]);assert.equal(view.state.sceneVisible,true);
observer.cb([{isIntersecting:false}]);assert.equal(view.state.sceneVisible,false);
view.state.data={flow:[{key:'delivered',count:1},{key:'quotations',count:0}],metrics:[{key:'orders',value:'3'}]};
assert.equal(view.sceneCount('quotations'),0);assert.equal(view.sceneCount('delivered'),1);assert.equal(view.sceneCount('orders'),'3');assert.equal(view.sceneCount('unknown'),0);
unmount();assert.equal(observer.disconnected,true);
console.log('PASS warehouse scene: offscreen gating, lifecycle cleanup and real-count fallbacks');

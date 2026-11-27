const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
class Node {
 constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.classList={toggle(){}};}
 setAttribute(k,v){this.attrs[k]=String(v);}
 appendChild(n){if(n.parent){n.parent.children.splice(n.parent.children.indexOf(n),1);}this.children.push(n);n.parent=this;return n;}
 append(...nodes){nodes.forEach(n=>this.appendChild(n));}
 insertBefore(n,ref){if(n===ref)return;if(n.parent)n.parent.children.splice(n.parent.children.indexOf(n),1);let i=this.children.indexOf(ref);if(i<0)i=this.children.length;this.children.splice(i,0,n);n.parent=this;}
 replaceChildren(){this.children=[];}
 set innerHTML(html){this.ids={};for(const [,id]of html.matchAll(/\bid="([^"]+)"/g)){this.ids[id]=new Node();this.appendChild(this.ids[id]);}}
 getElementById(id){return this.ids[id];}
}
let root,observer,frames=new Map(),next=0,events=new Map(),opened=[];
const document={hidden:false,createElementNS:(ns,tag)=>new Node(tag),createElement:tag=>new Node(tag),addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:(k,fn)=>{assert.equal(events.get(k),fn);events.delete(k);}};
const sandbox={document,matchMedia:()=>({matches:false}),requestAnimationFrame:cb=>{frames.set(++next,cb);return next;},cancelAnimationFrame:id=>frames.delete(id),IntersectionObserver:class{constructor(cb){this.cb=cb;observer=this;}observe(el){this.el=el;}disconnect(){this.done=true;}}};
vm.createContext(sandbox);
const src=fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_cwh_dashboard/static/src/delivery_hub/engine.js'),'utf8').replace('export function mountDeliveryHub','function mountDeliveryHub');
vm.runInContext(src+';globalThis.mount=mountDeliveryHub;',sandbox);
const data={dateFrom:'2026-11-01',dateTo:'2026-11-30',branches:[{id:22,name:'Pioneer Center',partnerId:32},{id:23,name:'Catholic Trade',partnerId:33},{id:24,name:'Unimart',partnerId:34},{id:25,name:'Ayala Mall',partnerId:35},{id:26,name:'UST',partnerId:36}],topBranches:[{id:32,count:2,delivered:1}]};
const host={attachShadow:()=>{root=new Node();return root;}};
let cleanup=sandbox.mount(host,{data,onOpenBranch:id=>opened.push(id),onOpenWarehouse:()=>opened.push('warehouse')});
assert.equal(root.getElementById('metrics').children.length,5);
assert.equal(root.getElementById('metrics').children[0].children[2].textContent,'2 orders · 1 delivered');
assert.equal(root.getElementById('metrics').children[1].children[2].textContent,'0 orders · 0 delivered');
root.getElementById('metrics').children[0].onclick();assert.deepEqual(opened,[32]);
root.getElementById('labels').children[0].onclick();assert.deepEqual(opened,[32,'warehouse']);
assert.equal(root.getElementById('objects').children.filter(n=>n.attrs['data-somot-vehicle']).length,1);
assert.equal(frames.size,0);observer.cb([{isIntersecting:true}]);assert.equal(frames.size,1);
function step(now){const [id,cb]=frames.entries().next().value;frames.delete(id);cb(now);}
for(let i=0;i<10;i++)step(i*16);
root.getElementById('play').onclick();assert.equal(frames.size,0);root.getElementById('play').onclick();assert.equal(frames.size,1);
observer.cb([{isIntersecting:false}]);assert.equal(frames.size,0);
cleanup();assert.equal(events.size,0);assert.equal(root.children.length,0);assert.equal(observer.done,true);
data.selectedBranchId=23;cleanup=sandbox.mount(host,{data,onOpenBranch:id=>opened.push(id),onOpenWarehouse(){}});let count=opened.length;root.getElementById('metrics').children[0].onclick();assert.equal(opened.length,count);cleanup();
console.log('PASS v04 engine: single vehicle, actual branch counts/native links, filter isolation, pause/offscreen and teardown');

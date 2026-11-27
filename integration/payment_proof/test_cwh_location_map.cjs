const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let mount,unmount,created=[],removed=false,disconnected=0,fit;
class Node{constructor(){this.children=[];this.listeners={};}append(...n){this.children.push(...n);}addEventListener(name,fn){this.listeners[name]=fn;}}
const L={map:()=>({invalidateSize(){},fitBounds(points){fit=points;},remove(){removed=true;}}),layerGroup:()=>({addTo(){return this;},clearLayers(){created=[];}}),divIcon:o=>o,tileLayer:()=>({addTo(){return this;},on(){return this;},remove(){}}),marker:(position,options)=>{const m={position,options,addTo(){return this;},bindPopup(p){this.popup=p;return this;},bindTooltip(){return this;}};created.push(m);return m;}};
const sandbox={Component:class{},useRef:()=>({el:{}}),useState:s=>s,onMounted:cb=>mount=cb,onWillUnmount:cb=>unmount=cb,useEffect(){},loadJS:async()=>{},loadCSS:async()=>{},dashboardMoney:s=>s,window:{L},document:{createElement:()=>new Node()},IntersectionObserver:class{observe(){}disconnect(){disconnected++;}},ResizeObserver:class{observe(){}disconnect(){disconnected++;}}};
vm.createContext(sandbox);const src=fs.readFileSync(path.join(__dirname,'../../custom-addons/somot_cwh_dashboard/static/src/location_map.js'),'utf8').replace(/^import .*;$/gm,'').replace('export function','function').replace('export class','class');vm.runInContext(src+';globalThis.View=CwhLocationMap;globalThis.summary=locationSummary;',sandbox);
(async()=>{let opened;
const warehouse={id:1,name:'Pantry',partnerId:11,lat:14.5,lng:121,warehouse:true};const branch={id:2,name:'Branch <safe>',partnerId:22,lat:14.6,lng:121.1,warehouse:false};const data={mapConfiguration:{key:'test-key',locations:[warehouse,branch]},topBranches:[{id:22,count:3,delivered:1,display:'681 PHP'}],metrics:[{key:'orders',value:'4'},{key:'revenue',value:'900 PHP'}],flow:[{key:'delivered',count:2}]};
assert.equal(sandbox.summary(data,warehouse).count,4);assert.equal(sandbox.summary(data,branch).delivered,1);
const view=new sandbox.View();view.props={data,onOpenLocation:l=>opened=l.id};view.setup();mount();await view.initialize();
assert.equal(created.length,2);assert.equal(fit.length,2);assert.equal(created[1].popup.children[0].textContent,'Branch <safe>');created[1].popup.children.at(-1).listeners.click();assert.equal(opened,2);
view.props.data={...data,selectedBranchId:9};view.renderMarkers();assert.equal(created[1].popup.children.length,2);assert.equal(created[1].popup.children[1].textContent,'Outside selected branch filter');
unmount();assert.equal(removed,true);assert.equal(disconnected,3);
console.log('PASS CWH map: native marker actions, filtered counts, safe text, fit bounds and observer/map teardown');
})().catch(e=>{console.error(e);process.exitCode=1;});

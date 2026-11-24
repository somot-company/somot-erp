const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const base=path.join(__dirname,'../../custom-addons/somot_theme/static/src');
const source=fs.readFileSync(path.join(base,'mobile_menu.js'),'utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const classes=new Set();const events=[];const callbacks={};const mounts=[],unmounts=[];const ui={isSmall:true};let back=0;
const keys=['mail.messaging_menu','mail.activity_menu','SwitchCompanyMenu','web.user_menu'];const items=Object.fromEntries(keys.map(key=>[key,{Component:class{}}]));
const viewport={height:800,addEventListener(){},removeEventListener(){}};
const action={currentController:{config:{historyBack(){back++;}}}};
const sandbox={Component:class{},useState:x=>x,useService:name=>name==='ui'?ui:action,useBus:(bus,event,callback)=>callbacks[event]=callback,
useExternalListener(){},useEffect(){},onMounted:f=>mounts.push(f),onWillUnmount:f=>unmounts.push(f),WebClient:{components:{}},registry:{category(){return {get:(key,fallback)=>items[key]||fallback}}},
window:{visualViewport:viewport,innerHeight:800},document:{documentElement:{clientHeight:800},activeElement:{matches:()=>true},body:{classList:{contains:c=>classes.has(c),remove:c=>classes.delete(c)}}}};
vm.createContext(sandbox);vm.runInContext(source+';globalThis.Menu=SoMotMobileMenu',sandbox);
const menu=new sandbox.Menu();menu.env={bus:{trigger:event=>events.push(event)}};menu.setup();mounts[0]();
assert.equal(menu.messaging,items[keys[0]]);assert.equal(menu.activities,items[keys[1]]);assert.equal(menu.companyMenu,items[keys[2]]);assert.equal(menu.userMenu,items[keys[3]]);
assert.equal(menu.controls,'somot-app-sidebar');menu.toggle();assert.equal(events.pop(),'SOMOT:SHELL:TOGGLE');
classes.add('somot-revenue-nav-active');assert.equal(menu.controls,'somot-revenue-navigation');menu.toggle();assert.equal(events.pop(),'SOMOT:SECONDARY:TOGGLE');
classes.add('somot-revenue-nav-mobile');callbacks['SOMOT:SHELL:STATE']();assert.equal(menu.expanded,true);
menu.toggleAccount();assert.equal(menu.state.accountOpen,true);assert.equal(events.pop(),'SOMOT:SECONDARY:CLOSE');
classes.delete('somot-revenue-nav-mobile');menu.back();assert.equal(back,1);assert.equal(menu.state.accountOpen,false);
viewport.height=500;menu.updateKeyboard();assert.equal(menu.state.keyboardOpen,true);viewport.height=800;menu.updateKeyboard();assert.equal(menu.state.keyboardOpen,false);
ui.isSmall=false;menu.toggle();menu.toggleAccount();menu.back();assert.equal(events.length,0);assert.equal(back,1);
const xml=fs.readFileSync(path.join(base,'mobile_menu.xml'),'utf8');assert(xml.includes('t-if="ui.isSmall"'));assert(xml.includes('!this.ui.isSmall'));
for(const key of keys)assert(xml.includes(key));assert(xml.includes('messaging.Component'));assert(xml.includes('activities.Component'));
const css=fs.readFileSync(path.join(base,'scss/mobile_menu.scss'),'utf8');assert(css.includes('@media screen and (max-width: 767px)'));assert(css.includes('safe-area-inset-bottom'));assert(css.includes('safe-area-inset-right'));assert(css.includes('padding-bottom:var(--sm-mobile-dock-height)'));
unmounts[0]();console.log('Bottom navigation: native controls, menu/account/back, keyboard and desktop exclusion passed');

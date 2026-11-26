const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const base=path.join(__dirname,'../../custom-addons/somot_theme/static/src');
const source=fs.readFileSync(path.join(base,'mobile_menu.js'),'utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const classes=new Set();const events=[];const callbacks={};const mounts=[],unmounts=[];const ui={isSmall:true};let back=0;
const keys=['mail.messaging_menu','mail.activity_menu','SwitchCompanyMenu','web.user_menu'];const items=Object.fromEntries(keys.map(key=>[key,{Component:class{}}]));
const viewport={height:800,addEventListener(){},removeEventListener(){}};
const apps=[{id:1,name:"Discuss",xmlid:"mail.menu_root",actionID:11},{id:2,name:"Inventory",actionID:22}];const selected=[];const pwa={isScopedApp:false};const menus={getApps:()=>apps,getCurrentApp:()=>apps[0],getMenuAsTree:id=>apps.find(a=>a.id===id),selectMenu:async target=>selected.push(target.id)};
const mailStore={globalCounter:3,discuss:{isActive:false,activeTab:"notification",thread:undefined},chatHub:{opened:[]}};
const action={currentController:{config:{historyBack(){back++;}}}};
const bodyStyle=new Map();
const sandbox={ChatWindow:class{},DiscussContent:class{},patch:(target,extension)=>Object.assign(target,extension),requestAnimationFrame:()=>1,cancelAnimationFrame(){},firstActionMenu:node=>node,Component:class{},useState:x=>x,useService:name=>({ui,action,menu:menus,pwa,"mail.store":mailStore})[name],useBus:(bus,event,callback)=>callbacks[event]=callback,
useExternalListener(){},useRef:()=>({el:null}),useEffect(){},onMounted:f=>mounts.push(f),onWillUnmount:f=>unmounts.push(f),WebClient:{components:{}},registry:{category(){return {get:(key,fallback)=>items[key]||fallback}}},
window:{visualViewport:viewport,innerHeight:800},document:{documentElement:{clientHeight:800,style:{setProperty(){},removeProperty(){}}},activeElement:{matches:()=>true},body:{style:{setProperty:(key,value)=>bodyStyle.set(key,value),removeProperty:key=>bodyStyle.delete(key)},classList:{contains:c=>classes.has(c),remove:c=>classes.delete(c)}}}};
vm.createContext(sandbox);vm.runInContext(source+';globalThis.Menu=SoMotMobileMenu;globalThis.MobileChat=ChatWindow.prototype',sandbox);
const menu=new sandbox.Menu();menu.env={bus:{trigger:event=>events.push(event)}};menu.setup();mounts[0]();
assert.equal(menu.messaging,items[keys[0]]);assert.equal(menu.activities,items[keys[1]]);assert.equal(menu.companyMenu,items[keys[2]]);assert.equal(menu.userMenu,items[keys[3]]);
assert.equal(menu.controls,'somot-app-sidebar');menu.toggle();assert.equal(menu.state.appsOpen,true);assert.equal(events.length,0);
classes.add('somot-revenue-nav-active');assert.equal(menu.controls,'somot-revenue-navigation');menu.toggle();assert.equal(menu.state.appsOpen,false);assert.equal(events.length,0);
classes.add('somot-revenue-nav-mobile');callbacks['SOMOT:SHELL:STATE']();assert.equal(menu.expanded,true);
menu.toggleAccount();assert.equal(menu.state.accountOpen,"profile");assert.equal(events.pop(),'SOMOT:SECONDARY:CLOSE');
classes.delete('somot-revenue-nav-mobile');menu.back();assert.equal(back,1);assert.equal(menu.state.accountOpen,false);
viewport.height=500;menu.updateKeyboard();assert.equal(menu.state.keyboardOpen,true);viewport.height=800;menu.updateKeyboard();assert.equal(menu.state.keyboardOpen,false);
ui.isSmall=false;menu.toggle();menu.toggleAccount();menu.back();assert.equal(events.length,0);assert.equal(back,1);
const xml=fs.readFileSync(path.join(base,'mobile_menu.xml'),'utf8');assert(xml.includes('t-if="ui.isSmall"'));assert(xml.includes('!this.ui.isSmall'));
for(const key of keys)assert(xml.includes(key));assert(!xml.includes('messaging.Component'));assert(xml.includes('activities.Component'));assert(xml.includes('sm-mobile-apps-grid'));assert(xml.includes('<span>Apps</span>'));
// Owl only accepts these template event modifiers; unsupported ones blank the client.
for(const event of xml.matchAll(/\bt-on-[\w-]+((?:\.[\w-]+)*)=/g))for(const modifier of event[1].split('.').filter(Boolean))assert(['stop','capture','prevent','self','synthetic'].includes(modifier),`Unsupported Owl event modifier: ${modifier}`);
const css=fs.readFileSync(path.join(base,'scss/mobile_menu.scss'),'utf8');assert(css.includes('@media screen and (max-width: 767px)'));assert(css.includes('safe-area-inset-bottom'));assert(css.includes('safe-area-inset-right'));assert(css.includes('padding-bottom:var(--sm-mobile-dock-height)'));
const scales=[];const railItems=[0,140,280].map((left,index)=>({dataset:{appId:String(index+1)},getBoundingClientRect:()=>({left,width:80}),style:{setProperty:(key,value)=>{if(key==='--sm-app-scale')scales[index]=Number(value)}}}));
menu.appsRail.el={getBoundingClientRect:()=>({left:0,width:360}),querySelectorAll:()=>railItems};menu.updateRail();assert.equal(menu.focusedApp,2);assert(scales[1]>scales[0]&&scales[1]>scales[2]);assert.equal(selected.length,0);menu.appsRail.el=null;
ui.isSmall=true;menu.toggle();assert.equal(menu.state.appsOpen,true);callbacks['ACTION_MANAGER:UI-UPDATED']();assert.equal(menu.state.appsOpen,true);const oldController=action.currentController;action.currentController={jsId:'different-page'};callbacks['ACTION_MANAGER:UI-UPDATED']();assert.equal(menu.state.appsOpen,false);action.currentController=oldController;
viewport.height=844;viewport.offsetTop=0;menu.dock.el={getBoundingClientRect:()=>({bottom:800})};menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-bottom-offset'),'0px');assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'844px');
sandbox.window.navigator={standalone:true};sandbox.window.innerWidth=390;sandbox.window.screen={width:390,height:900};menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'900px');
sandbox.window.navigator.standalone=false;menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'844px');
sandbox.window.navigator.standalone=true;menu.state.keyboardOpen=true;viewport.height=500;menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'500px');menu.state.keyboardOpen=false;sandbox.window.navigator.standalone=false;
viewport.offsetTop=180;menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-conversation-top'),'180px');viewport.offsetTop=0;
viewport.height=800;menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-bottom-offset'),'0px');menu.dock.el=null;
// Keyboard animation must resize the conversation, not the entire app canvas.
menu.mailStore.discuss.isActive=true;menu.mailStore.discuss.thread={model:'discuss.channel'};
viewport.height=800;menu.syncViewport();
menu.state.keyboardOpen=true;viewport.height=480;menu.syncViewport();
assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'800px');
assert.equal(bodyStyle.get('--sm-mobile-conversation-height'),'480px');
// iOS fires focusout before its closing animation has finished.
menu.state.keyboardOpen=false;viewport.height=550;menu.syncViewport();
assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'800px');
assert.equal(bodyStyle.get('--sm-mobile-conversation-height'),'550px');
viewport.height=760;menu.syncViewport();assert.equal(bodyStyle.get('--sm-mobile-viewport-height'),'800px');
viewport.height=800;menu.syncViewport();menu.mailStore.discuss.thread=undefined;menu.mailStore.discuss.isActive=false;

assert.equal(menu.railApps.length,10);assert.equal(new Set(menu.railApps.map(entry=>entry.key)).size,10);
let offset=0;const loops=[0,2,4].map((cycle,index)=>({dataset:{appId:'1',cycle:String(cycle)},getBoundingClientRect:()=>({left:140+index*200-offset,width:80}),style:{setProperty(){}}}));
menu.appsRail.el={getBoundingClientRect:()=>({left:0,width:360}),querySelectorAll:()=>loops,querySelector:()=>loops[1],scrollBy:({left})=>offset+=left};const stateBeforeScroll=JSON.stringify(menu.state);menu.updateRail();assert.equal(offset,0);assert.equal(JSON.stringify(menu.state),stateBeforeScroll);menu.updateRail(true);assert.equal(offset,200);assert.equal(menu.focusedApp,1);assert.equal(selected.length,0);
offset=400;menu.railDragging=true;menu.updateRail(true);assert.equal(offset,400);menu.railDragging=false;menu.updateRail(true);assert.equal(offset,200);menu.appsRail.el=null;
let idleWrites=0;const idleButton={dataset:{appId:'1',cycle:'2'},getBoundingClientRect:()=>({left:140,width:80}),style:{setProperty(){idleWrites++;}}};menu.appsRail.el={getBoundingClientRect:()=>({left:0,width:360}),querySelectorAll:()=>[idleButton]};menu.updateRail();const firstWrites=idleWrites;menu.updateRail();menu.updateRail(true);assert.equal(idleWrites,firstWrites);assert.equal(firstWrites,1);menu.appsRail.el=null;
ui.isSmall=true;menu.toggleAccount('company');assert.equal(menu.state.accountOpen,'company');menu.toggleAccount('profile');assert.equal(menu.state.accountOpen,'profile');menu.closePanels();
assert.equal(menu.apps.length,2);pwa.isScopedApp=true;assert.equal(menu.apps.length,1);assert.equal(menu.railApps.length,1);pwa.isScopedApp=false;ui.isSmall=true;menu.state.appsOpen=true;menu.openApp(apps[1]).then(async()=>{assert.deepEqual(selected,[2]);assert.equal(menu.state.appsOpen,false);assert.equal(menu.state.busy,false);assert.equal(menu.messagesCounter,3);await menu.openMessages();assert.equal(selected.at(-1),1);assert.equal(mailStore.discuss.activeTab,'chat');mailStore.discuss.isActive=true;mailStore.discuss.thread={id:10};let closed=0;mailStore.chatHub.opened=[{close:async()=>{closed++;mailStore.chatHub.opened=[];}}];const before=selected.length;await menu.openMessages();assert.equal(closed,1);assert.equal(mailStore.discuss.thread,undefined);assert.equal(selected.length,before);await menu.openMessages();assert.equal(selected.length,before);assert.equal(menu.messagesActive,true);menu.toggleAccount('profile');assert.equal(menu.messagesActive,false);menu.toggle();assert.equal(menu.messagesActive,false);menu.onTasksClicked();assert.equal(menu.messagesActive,false);await menu.openMessages();assert.equal(menu.messagesActive,true);
ui.isSmall=false;await menu.openMessages();assert.equal(selected.length,before);
ui.isSmall=true;let returned=0;const gesture=Object.assign({env:{services:{ui}}},sandbox.MobileChat,{somotBackToChats(){returned++;}});const touch=(x,y)=>({touches:[{clientX:x,clientY:y}],target:{closest:()=>false},cancelable:true,preventDefault(){}});
gesture.somotSwipeStart(touch(10,100));gesture.somotSwipeMove(touch(100,110));gesture.somotSwipeEnd({changedTouches:[{clientX:110,clientY:110}]});assert.equal(returned,1);
gesture.somotSwipeStart(touch(100,100));gesture.somotSwipeEnd({changedTouches:[{clientX:220,clientY:100}]});assert.equal(returned,1);
gesture.somotSwipeStart(touch(10,100));gesture.somotSwipeMove(touch(20,200));gesture.somotSwipeEnd({changedTouches:[{clientX:110,clientY:200}]});assert.equal(returned,1);
let chatClosed=0;const conversation=Object.assign({env:{services:{ui,'mail.store':mailStore}},props:{chatWindow:{close:async()=>chatClosed++}}},sandbox.MobileChat);mailStore.discuss.isActive=true;mailStore.discuss.thread={id:10};await conversation.somotBackToChats();assert.equal(chatClosed,1);assert.equal(mailStore.discuss.thread,undefined);assert.equal(mailStore.discuss.activeTab,'chat');ui.isSmall=false;await conversation.somotBackToChats();assert.equal(chatClosed,1);
unmounts[0]();console.log('Mobile navigation: scoped Apps grid/native selection, account/back, keyboard and desktop exclusion passed');}).catch(error=>{console.error(error);process.exitCode=1;});

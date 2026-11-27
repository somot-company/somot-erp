/** @odoo-module **/
import { iconsaxIcon } from "./iconsax";
import { Component, onMounted, onWillUnmount, useEffect, useExternalListener, useState } from "@odoo/owl";
import { useBus, useService } from "@web/core/utils/hooks";
import { browser } from "@web/core/browser/browser";
import { user } from "@web/core/user";
import { patch } from "@web/core/utils/patch";
import { WebClient } from "@web/webclient/webclient";
import { NavBar } from "@web/webclient/navbar/navbar";

export function firstActionMenu(node){
 if(node.actionID)return node;
 for(const child of node.childrenTree||[]){const found=firstActionMenu(child);if(found)return found;}
 return null;
}
export function isSystemApp(app){return /base\.(menu_administration|menu_management)|base_setup/.test(app.xmlid||"") || /^(settings|apps|administration)$/i.test(app.name);}

export class SoMotSidebar extends Component {
 static template="somot_theme.Sidebar";static props={};
 setup(){
  this.menu=useService("menu");this.action=useService("action");this.pwa=useService("pwa");this.ui=useState(useService("ui"));
  let collapsed=false;try{collapsed=browser.localStorage.getItem("somot.sidebar.collapsed")==="1";}catch{}
  this.state=useState({collapsed,mobileOpen:false,query:"",appId:0,revision:0,busy:false,tooltip:null});
  this.userName=user.name||"";
  useBus(this.env.bus,"MENUS:APP-CHANGED",()=>this.syncNavigation());
  useBus(this.env.bus,"ACTION_MANAGER:UI-UPDATED",()=>this.syncNavigation());
  useBus(this.env.bus,"SOMOT:SHELL:TOGGLE",()=>this.toggle());
  useExternalListener(window,"keydown",event=>{if(event.key==="Escape"){this.state.mobileOpen=false;this.state.tooltip=null;}});
  useEffect(()=>{if(!this.ui.isSmall)this.state.mobileOpen=false;},()=>[this.ui.isSmall]);
  onMounted(()=>{document.body.classList.add("somot-shell-active");this.syncNavigation();});
  useEffect(()=>{
   document.body.classList.toggle("somot-shell-collapsed",this.state.collapsed);
   document.body.classList.toggle("somot-shell-mobile-open",this.state.mobileOpen);
   this.env.bus.trigger("SOMOT:SHELL:STATE",{expanded:this.ui.isSmall?this.state.mobileOpen:!this.state.collapsed});
  },()=>[this.state.collapsed,this.state.mobileOpen,this.ui.isSmall]);
  onWillUnmount(()=>document.body.classList.remove("somot-shell-active","somot-shell-collapsed","somot-shell-mobile-open"));
 }
 get apps(){this.state.revision;const apps=this.menu.getApps();return this.pwa.isScopedApp?apps.filter(app=>app.id===this.currentApp?.id):apps;}
 get groups(){
  const groups=[{name:"Main Menu",apps:[]},{name:"Finance",apps:[]},{name:"Operations",apps:[]},{name:"System",apps:[]}];
  for(const app of this.apps){
   if(!this.appMatches(app))continue;
   const key=((app.xmlid||"")+" "+(app.name||"")).toLowerCase();
   let index=2;
   if(isSystemApp(app))index=3;
   else if(/petty|expense|account|invoic|asset/.test(key))index=1;
   else if(/discuss|mail\.|dashboard|spreadsheet|revenue/.test(key))index=0;
   groups[index].apps.push(app);
  }
  return groups.filter(group=>group.apps.length);
 }
 get currentApp(){this.state.revision;return this.menu.getCurrentApp();}
 get initials(){return this.userName.trim().split(/\s+/).slice(0,2).map(s=>s[0]||"").join("").toUpperCase();}
 get tooltipStyle(){return this.state.tooltip?`left:${this.state.tooltip.x}px;top:${this.state.tooltip.y}px`:"";}
 syncNavigation(){const app=this.menu.getCurrentApp();if(this.state.appId!==(app?.id||0)){this.state.query="";this.state.appId=app?.id||0;}this.state.tooltip=null;this.state.mobileOpen=false;this.state.revision++;}
 toggle(){this.state.tooltip=null;if(this.ui.isSmall){this.state.mobileOpen=!this.state.mobileOpen;return;}this.state.collapsed=!this.state.collapsed;try{browser.localStorage.setItem("somot.sidebar.collapsed",this.state.collapsed?"1":"0");}catch{}}
 appMatches(app){return !this.state.query.trim()||app.name.toLowerCase().includes(this.state.query.trim().toLowerCase());}
 appActive(app){return this.currentApp?.id===app.id;}
 showTooltip(event,app){if((!this.state.collapsed && !this.currentApp?.id)||this.ui.isSmall)return;const rect=event.currentTarget.getBoundingClientRect();this.state.tooltip={id:app.id,label:app.name,x:rect.right+10,y:rect.top+rect.height/2};}
 hideTooltip(){this.state.tooltip=null;}
 iconImage(app){
  const key=((app.xmlid||"")+" "+(app.name||"")).toLowerCase();
  let name;
  if(/petty|expense/.test(key)) name="banknotes";
  else if(/revenue/.test(key)) name="bar-chart";
  else if(/account|invoic/.test(key)) name="billing";
  else if(/purchase/.test(key)) name="purchase-order";
  else if(/sale/.test(key)) name="shop";
  else if(/stock|inventory/.test(key)) name="open-box";
  else if(/mrp|manufactur/.test(key)) name="factory";
  else if(/mail|discuss/.test(key)) name="chat";
  else if(/employee|contact|hr\./.test(key)) name="conference";
  else if(/calendar/.test(key)) name="calendar";
  else if(/dashboard|spreadsheet|report/.test(key)) name="dashboard";
  else if(/asset/.test(key)) name="folder-invoices";
  else if(isSystemApp(app)) name=/menu_management|^apps$/.test(key)?"dashboard":"settings";
  return iconsaxIcon(name||"dashboard",this.menu.getCurrentApp()?.id===app.id);
 }
 iconPath(app){
  const key=(app.xmlid||app.name||"").toLowerCase();
  if(/base\.menu_management/.test(key))return "M3 3h7v7H3V3Z M14 3h7v7h-7V3Z M3 14h7v7H3v-7Z M14 14h7v7h-7v-7Z";
  if(isSystemApp(app))return "M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6";
  if(/account|invoic|revenue/.test(key))return "M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 7h6M9 11h6M9 15h3";
  if(/purchase|sale/.test(key))return "M5 7h14l1 14H4L5 7Z M9 7V5a3 3 0 0 1 6 0v2";
  if(/stock|inventory|product/.test(key))return "M3 7l9-5 9 5v10l-9 5-9-5V7Z M3 7l9 5 9-5M12 12v10M7 4.8l10 5.5";
  if(/mail|discuss/.test(key))return "M4 4h16v12H9l-5 4V4Z M8 8h8M8 12h5";
  if(/calendar/.test(key))return "M4 5h16v16H4V5Z M8 2v6M16 2v6M4 10h16";
  if(/employee|contact|hr/.test(key))return "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.9 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z";
  return "M3 3h7v7H3V3Z M14 3h7v7h-7V3Z M3 14h7v7H3v-7Z M14 14h7v7h-7v-7Z";
 }
 async openApp(id){if(this.state.busy)return;const app=this.menu.getMenuAsTree(id);if(!app)return;const target=firstActionMenu(app);if(target){this.state.busy=true;try{await this.menu.selectMenu(target);this.syncNavigation();}finally{this.state.busy=false;}}}
}
WebClient.components={...WebClient.components,SoMotSidebar};
patch(NavBar.prototype,{
 setup(){super.setup(...arguments);this.somotCommands=useService("command");this.somotNav=useState({revision:0,expanded:true});useEffect(()=>{this.adapt();},()=>[this.somotNav.expanded]);useBus(this.env.bus,"ACTION_MANAGER:UI-UPDATED",()=>this.somotNav.revision++);useBus(this.env.bus,"SOMOT:SHELL:STATE",({detail})=>this.somotNav.expanded=detail.expanded);},
 somotSearch(){this.somotCommands.openMainPalette();},
 somotSectionActive(section){this.somotNav.revision;const id=this.actionService.currentController?.action.id;const visit=node=>(id&&node.actionID===id)||(node.childrenTree||[]).some(visit);return Boolean(visit(section));}
});

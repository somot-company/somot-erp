/** @odoo-module **/
import { iconsaxIcon } from "./iconsax";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { View } from "@web/views/view";
import { patch } from "@web/core/utils/patch";
import { Component, useState, useRef, useEffect, onWillRender, onWillUnmount, useExternalListener } from "@odoo/owl";
import { useService, useBus } from "@web/core/utils/hooks";
import { browser } from "@web/core/browser/browser";
import { NavBar } from "@web/webclient/navbar/navbar";
import { SoMotSidebar, firstActionMenu } from "./shell";
import { WebClient } from "@web/webclient/webclient";
export function revenueNavPilot(app){return Boolean(app?.id);}
export function flattenMenu(node,parents=[]){const rows=[];if(node.actionID)rows.push({id:node.id,name:node.name,actionID:node.actionID,path:parents.join(" / ")});for(const child of node.childrenTree||[])rows.push(...flattenMenu(child,[...parents,node.name]));return rows;}
export function applicationDescription(app){const key=((app.xmlid||"")+" "+app.name).toLowerCase();if(/discuss|mail\./.test(key))return "Team messages & conversations";if(/revenue/.test(key))return "Daily revenue & reconciliation";if(/petty/.test(key))return "Branch funds & cash expenses";if(/dashboard|spreadsheet/.test(key))return "CWH sales & business insights";if(/expense/.test(key))return "Claims & reimbursements";if(/account|invoic/.test(key))return "Bills, payments & accounting";if(/purchase/.test(key))return "Supplier orders & purchasing";if(/sale/.test(key))return "Quotations & customer orders";if(/stock|inventory/.test(key))return "Stock, deliveries & transfers";if(/mrp|manufactur/.test(key))return "Production orders & materials";if(/employee|hr\./.test(key))return "Employee records & payroll";if(/link|track/.test(key))return "Track links & campaign activity";if(/setting|administration/.test(key))return "Workspace configuration";if(/menu_management|^apps$/.test(key))return "Manage installed applications";return "Open your tools & records";}
export function breadcrumbMenuGroup(tree,actionId,menuId=null){
 const entries=[];const visit=(node,parents)=>{if(node.actionID)entries.push({id:node.id,name:node.name,actionID:node.actionID,parents});for(const child of node.childrenTree||[])visit(child,[...parents,node.name]);};
 for(const child of tree.childrenTree||[])visit(child,[]);
 if(tree.actionID&&!entries.some(e=>e.actionID===tree.actionID))entries.push({id:tree.id,name:tree.name,actionID:tree.actionID,parents:[]});
 const matches=menuId?entries.filter(e=>e.id===menuId):entries.filter(e=>actionId&&e.actionID===actionId);
 const names=[...new Set(matches.map(e=>e.parents.length?e.parents.join(" › "):(/p&amp;l|p&l|report/i.test(e.name)?"Reports":"Workspace")))];return names.length===1?names[0]:"";
}
export class RevenueSecondaryNav extends Component {
 static template="somot_theme.RevenueSecondaryNav";static props={};
 setup(){this.menu=useService("menu");this.action=useService("action");this.ui=useState(useService("ui"));this.preferences={};try{this.preferences=JSON.parse(browser.localStorage.getItem("somot.workspace.navigation")||"{}");}catch{}this.state=useState({revision:0,open:this.preferences._sidebarOpen!==false,mobileOpen:false,query:"",closed:{},selected:0,busy:false});this.normalizedApp=0;onWillRender(()=>this.syncBodyClasses());useBus(this.env.bus,"MENUS:APP-CHANGED",()=>this.sync());useBus(this.env.bus,"ACTION_MANAGER:UI-UPDATED",()=>this.sync());useBus(this.env.bus,"SOMOT:SECONDARY:TOGGLE",()=>this.toggle());useBus(this.env.bus,"SOMOT:SECONDARY:CLOSE",()=>this.state.mobileOpen=false);useExternalListener(window,"keydown",e=>{if(e.key==="Escape")this.state.mobileOpen=false;});useEffect(()=>{this.normalizeGroups();this.syncBodyClasses();this.env.bus.trigger("SOMOT:SHELL:STATE",{expanded:this.active?this.state.open:(this.ui.isSmall?document.body.classList.contains("somot-shell-mobile-open"):!document.body.classList.contains("somot-shell-collapsed"))});},()=>[this.active,this.state.open,this.state.mobileOpen,this.ui.isSmall]);onWillUnmount(()=>document.body.classList.remove("somot-revenue-nav-active","somot-revenue-nav-open","somot-revenue-nav-mobile"));}
 // Apply layout mode before Owl patches the DOM, not in the post-render effect.
 syncBodyClasses(){
  document.body.classList.toggle("somot-revenue-nav-active",this.active);
  document.body.classList.toggle("somot-revenue-nav-open",this.active&&this.state.open&&!this.ui.isSmall);
  document.body.classList.toggle("somot-revenue-nav-mobile",this.active&&this.state.mobileOpen&&this.ui.isSmall);
 }
 get active(){this.state.revision;return revenueNavPilot(this.menu.getCurrentApp());}
 get showMobileSections(){return this.action.currentController?.action?.tag !== "mail.action_discuss";}
 get mobileItems(){return this.groups.flatMap(group=>group.items.map(item=>({...item,group:group.name})));}
 get appIcon(){const app=this.menu.getCurrentApp();return app?SoMotSidebar.prototype.iconImage.call(this,app):null;}
 get appIconPath(){const app=this.menu.getCurrentApp();return app?SoMotSidebar.prototype.iconPath.call(this,app):"";}
 get title(){return this.menu.getCurrentApp()?.name||"So Mot Revenue";}
 get appDescription(){const app=this.menu.getCurrentApp();return app?applicationDescription(app):"Workspace";}
 get app3dIcon(){const app=this.menu.getCurrentApp();return app?RevenueHeaderApps.prototype.pickerIcon.call(this,app):"";}
 sync(){this.state.revision++;this.state.mobileOpen=false;this.normalizeGroups();}
 normalizeGroups(){const app=this.menu.getCurrentApp();if(!revenueNavPilot(app)||this.normalizedApp===app.id)return;this.normalizedApp=app.id;this.state.query="";this.state.selected=0;const saved=this.preferences[app.id]?.closed||{};const groups=this.groups;const actionId=this.action.currentController?.action?.id;const first=groups.find(g=>g.items.some(i=>i.actionID===actionId))||groups.find(g=>saved[g.key]===false)||groups.find(g=>g.key==="workspace")||groups[0];const closed={};for(const group of groups)closed[group.key]=group.key!==first?.key;this.state.closed=closed;}
 save(){const app=this.menu.getCurrentApp();this.preferences._sidebarOpen=Boolean(this.state.open);if(app)this.preferences[app.id]={closed:{...this.state.closed}};try{browser.localStorage.setItem("somot.workspace.navigation",JSON.stringify(this.preferences));}catch{}}
 toggle(){if(!this.active)return;if(this.ui.isSmall)this.state.mobileOpen=!this.state.mobileOpen;else this.state.open=!this.state.open;this.save();}
 groupIcon(group){const name=group.name.toLowerCase();let icon="folder-invoices";if(group.key==="workspace")icon="dashboard";else if(/customer/.test(name))icon="user-group-man-man";else if(/vendor/.test(name))icon="supplier";else if(/accounting/.test(name))icon="ledger";else if(/review/.test(name))icon="checked";else if(/asset/.test(name))icon="safe";else if(/revenue/.test(name))icon="sales-performance";else if(/cash|expense|payment|invoice|bill|finance/.test(name))icon="banknotes";else if(/history|control|activit/.test(name))icon="clock";else if(/config|setting|admin/.test(name))icon="settings";else if(/report|analys/.test(name)||group.key==="reports")icon="bar-chart";else if(/product|invent|stock/.test(name))icon="open-box";else if(/order|purchas|sales/.test(name))icon="purchase-order";else if(/employee|staff|people|recruit/.test(name))icon="conference";return iconsaxIcon(icon,group.items.some(item=>this.isCurrent(item)));}
 itemIcon(item,group){
  const name=(item.name||"").toLowerCase();
  const path=(item.path||"").toLowerCase();
  const text=name+" "+path;
  let slug="";
  // Specific menu items first to avoid duplicate icons inside the same group
  if(/home|workspace home/.test(name))slug="home";
  else if(/revenue overview|sales performance|revenue trend/.test(text))slug="combo-chart";
  else if(/central ware|warehouse/.test(name))slug="warehouse";
  else if(/financial overview|bank|treasury/.test(name))slug="bank";
  else if(/p&l|p&amp;l|profit.*loss|analys/.test(text))slug="pie-chart";
  else if(/trial balance|balance sheet|reconcil/.test(text))slug="scales";
  else if(/chart of account|account list/.test(text))slug="list";
  else if(/general ledger|journal|ledger/.test(text))slug="book";
  else if(/credit note|refund|receipt|proof/.test(text))slug="receipt";
  else if(/invoice|vendor bill|bill/.test(text))slug="bill";
  else if(/petty cash|cash|fund|payment/.test(text))slug="cash";
  else if(/expense|payroll|salary|payslip/.test(text))slug="wallet";
  else if(/delivery|transfer|shipment|picking|dispatch|logistic/.test(text))slug="truck";
  else if(/location|route|branch|map/.test(text))slug="map-marker";
  else if(/store|shop|point of sale|pos\b/.test(text))slug="shop";
  else if(/pricelist|tax|tag|category|categories|discount/.test(text))slug="price-tag";
  else if(/currenc|exchange|fiscal|rate/.test(text))slug="coins";
  else if(/quotation|sales order|order/.test(name)&&!/purchase/.test(text))slug="shopping-cart";
  else if(/purchase|rfq|procurement|request for quotation/.test(text))slug="shopping-bag";
  else if(/product|inventory|stock|uom|lot|serial|scrap/.test(text))slug="box";
  else if(/vendor|supplier|agreement/.test(text))slug="handshake";
  else if(/customer|contact|partner/.test(text))slug="user";
  else if(/employee|staff|department|team|people|recruit|hr/.test(text))slug="groups";
  else if(/calendar|schedule|period|time off|leave|date/.test(text))slug="calendar";
  else if(/history|audit|log|attendance|activity|activities|clock/.test(text))slug="clock";
  else if(/review|approv|check|validat|dispute/.test(text))slug="checkmark";
  else if(/permission|access|security|lock|privacy/.test(text))slug="lock";
  else if(/rule|automation|control|filter|sequence/.test(text))slug="sliders";
  else if(/setting|config|admin|general/.test(text))slug="settings";
  else if(/discuss|chat|channel|message/.test(text))slug="chat";
  else if(/mail|email|notification|template/.test(text))slug="mail";
  else if(/manufactur|mrp|factory|production|bom/.test(text))slug="factory";
  else if(/asset|company|companies|operation/.test(text))slug="briefcase";
  else if(/report|kpi|statistic|dashboard|overview/.test(text))slug="bar-chart";
  else if(/entry|entries|move|document|note/.test(text))slug="document";
  else{
   const g=(group?.name||"").toLowerCase();
   if(/report/.test(g))slug="bar-chart";
   else if(/config|setting/.test(g))slug="settings";
   else if(/customer/.test(g))slug="user";
   else if(/vendor|supplier/.test(g))slug="handshake";
   else if(/accounting/.test(g))slug="book";
   else if(/inventory|stock|product/.test(g))slug="box";
   else slug="document";
  }
  const weight=this.isCurrent(item)?"bold":"regular";
  return `/somot_theme/static/src/img/sf-nav/${weight}/${slug}.png`;
 }
 toggleGroup(key){const opening=Boolean(this.state.closed[key]);const closed={};for(const id of new Set([...Object.keys(this.state.closed),...this.groups.map(g=>g.key)]))closed[id]=true;if(opening)closed[key]=false;this.state.closed=closed;this.save();}
 get groups(){this.state.revision;const app=this.menu.getCurrentApp();if(!revenueNavPilot(app))return [];const tree=this.menu.getMenuAsTree(app.id);const groups=[];const quick={key:"workspace",name:"Workspace",items:[]};const reports={key:"reports",name:"Reports",items:[]};for(const node of tree.childrenTree||[]){const items=flattenMenu(node);if(!items.length)continue;if((node.childrenTree||[]).length){groups.push({key:String(node.id),name:node.name,items});}else if(/p&amp;l|p&l|report/i.test(node.name)){reports.items.push(...items);}else quick.items.push(...items);}const nodes=[quick,...groups,reports];if(tree.actionID&&!nodes.some(g=>g.items.some(i=>i.actionID===tree.actionID)))quick.items.unshift({id:tree.id,name:tree.childrenTree?.length?"Overview":tree.name,actionID:tree.actionID,path:""});const all=nodes.filter(g=>g.items.length);const q=this.state.query.trim().toLowerCase();return all.map(g=>({...g,items:g.items.filter(i=>!q||(g.name+" "+i.name+" "+i.path).toLowerCase().includes(q))})).filter(g=>g.items.length);}
 isCurrent(item){this.state.revision;const id=this.action.currentController?.action?.id;return id?item.actionID===id:item.id===this.state.selected;}
 async select(item){if(this.state.busy)return;if(/financial overview|central ware|revenue overview/i.test(item?.name||"")&&window.innerWidth>=768)document.body.classList.add("somot-dashboard-immersive");this.state.busy=true;try{await this.menu.selectMenu(item.id);this.state.selected=item.id;this.env.bus.trigger("SOMOT:NAV:SELECTED",{appId:this.menu.getCurrentApp()?.id,menuId:item.id,jsId:this.action.currentController?.jsId});this.state.mobileOpen=false;this.state.revision++;}finally{this.state.busy=false;}}
}
WebClient.components={...WebClient.components,RevenueSecondaryNav};

export class RevenueHeaderApps extends Component {
 static template="somot_theme.RevenueHeaderApps";static props={};static components={Dropdown,DropdownItem};
 setup(){this.menu=useService("menu");this.action=useService("action");this.pwa=useService("pwa");this.ui=useState(useService("ui"));this.host=useRef("header-apps");this.menuOrigin=null;useBus(this.env.bus,"SOMOT:NAV:SELECTED",({detail})=>{this.menuOrigin=detail;this.state.revision++;});useBus(this.env.bus,"ACTION_MANAGER:UI-UPDATED",()=>this.state.revision++);this.state=useState({revision:0,open:false,sidebarOpen:document.body.classList.contains("somot-revenue-nav-open"),query:"",busy:false,pickerTop:68,pickerLeft:16,pickerWidth:860,pickerColumns:3});useBus(this.env.bus,"SOMOT:SHELL:STATE",({detail})=>{if(detail&&typeof detail.expanded==="boolean")this.state.sidebarOpen=detail.expanded;});useBus(this.env.bus,"SOMOT:APPS:OPEN",({detail})=>{if(this.active){this.state.query="";this.pickerAnchor=detail?.anchor;this.positionPicker(this.pickerAnchor);if(window.innerWidth<768)this.env.bus.trigger("SOMOT:SECONDARY:CLOSE");this.state.open=true;}});useBus(this.env.bus,"MENUS:APP-CHANGED",()=>{this.state.revision++;this.state.open=false;});useExternalListener(window,"keydown",e=>{if(e.key==="Escape")this.state.open=false;});useExternalListener(window,"click",e=>{if(this.state.open&&!e.target.closest(".somot-app-title-switch, .somot-app-launcher"))this.state.open=false;});useEffect(()=>{if(!this.state.open)return;const previous=document.activeElement;const frame=requestAnimationFrame(()=>document.querySelector(".somot-app-popover header button")?.focus());return ()=>{cancelAnimationFrame(frame);if(document.activeElement===document.body||document.activeElement?.closest(".somot-app-launcher"))previous?.focus?.();};},()=>[this.state.open]);useExternalListener(window,"resize",()=>{if(this.state.open)this.positionPicker(this.pickerAnchor);});}
 toggleSidebar(){this.env.bus.trigger("SOMOT:SECONDARY:TOGGLE");}


 positionPicker(anchor){const width=window.innerWidth;const sidebar=document.querySelector(".somot-secondary-nav");const edge=sidebar?.getBoundingClientRect().right||anchor?.right||320;const left=width>=768?edge+8:12;const available=Math.max(160,width-left-16);this.state.pickerLeft=left;this.state.pickerWidth=Math.min(860,available);this.state.pickerColumns=this.state.pickerWidth>=700?3:this.state.pickerWidth>=440?2:1;this.state.pickerTop=Math.max(8,Math.min(anchor?.top||72,window.innerHeight-220));}
 closeOnBackdrop(event){if(event.target===event.currentTarget)this.state.open=false;}
 get active(){this.state.revision;return revenueNavPilot(this.menu.getCurrentApp());}
 get currentApp(){this.state.revision;return this.menu.getCurrentApp();}
 get showDiscussOptions(){this.state.revision;return this.ui.isSmall && this.action.currentController?.action?.tag === "mail.action_discuss";}
 get discussItems(){const app=this.currentApp;return app?flattenMenu(this.menu.getMenuAsTree(app.id)):[];}
 async selectDiscussItem(item){if(this.state.busy)return;this.state.busy=true;try{await this.menu.selectMenu(item.id);}finally{this.state.busy=false;}}
 get breadcrumbAppIcon(){return this.currentApp?SoMotSidebar.prototype.iconImage.call(this,this.currentApp):null;}
 get breadcrumbAppIconPath(){return this.currentApp?SoMotSidebar.prototype.iconPath.call(this,this.currentApp):'';}

 get breadcrumbGroup(){this.state.revision;const app=this.currentApp;if(!app)return "";const tree=this.menu.getMenuAsTree(app.id);const controller=this.action.currentController;const origin=this.menuOrigin;const inTrail=origin?.jsId&&(controller?.jsId===origin.jsId||(controller?.config?.breadcrumbs||[]).some(b=>b?.jsId===origin.jsId));if(origin?.appId===app.id&&inTrail)return breadcrumbMenuGroup(tree,null,origin.menuId);return breadcrumbMenuGroup(tree,controller?.action?.id);}
 get currentActionName(){this.state.revision;return this.action.currentController?.action?.name||"";}
 get apps(){const apps=this.menu.getApps();return this.pwa.isScopedApp?apps.filter(a=>a.id===this.menu.getCurrentApp()?.id):apps;}
 get shortcuts(){const apps=this.apps.filter(a=>!/base\.(menu_administration|menu_management)/.test(a.xmlid||""));const current=this.menu.getCurrentApp();const result=apps.slice(0,8);if(current&&!result.some(a=>a.id===current.id)){result.splice(7,1,current);}return result;}
 get pickerStyle(){return `top:${this.state.pickerTop}px !important;left:${this.state.pickerLeft}px !important;width:${this.state.pickerWidth}px !important;max-height:calc(100dvh - ${this.state.pickerTop+16}px) !important;--somot-picker-columns:${this.state.pickerColumns}`;}

 get filteredApps(){const q=this.state.query.trim().toLowerCase();return this.apps.filter(a=>!q||a.name.toLowerCase().includes(q));}
 isCurrent(app){this.state.revision;return this.menu.getCurrentApp()?.id===app.id;}
 pickerDescription(app){return applicationDescription(app);}
 pickerIcon(app){const key=((app.xmlid||"")+" "+app.name).toLowerCase();let name="notes";if(/base\.menu_management/.test(key)||app.name.toLowerCase()==="apps")return "/somot_theme/static/src/img/3d-stickle-200/apps-selected.png";if(/discuss|mail\./.test(key))name="discuss-selected";else if(/revenue/.test(key))name="analytics";else if(/petty/.test(key))name="petty-selected";else if(/expense/.test(key))name="wallet";else if(/account|invoic/.test(key))name="invoicing-selected";else if(/purchase/.test(key))name="notes";else if(/sale/.test(key))name="shopping";else if(/stock|inventory/.test(key))name="box";else if(/manufactur|mrp/.test(key))name="toolkit";else if(/employee|hr\./.test(key))name="employees-selected";else if(/setting|administration/.test(key))name="settings-selected";else if(/dashboard|spreadsheet/.test(key))name="dashboard";else if(/link|track/.test(key))name="clipboard";else if(/menu_management|^apps$/.test(key))name="toolkit";return "/somot_theme/static/src/img/3d-stickle-200/"+name+".png";}
 icon(app){return SoMotSidebar.prototype.iconImage.call(this,app);}
 path(app){return SoMotSidebar.prototype.iconPath.call(this,app);}
 async select(app){if(this.state.busy)return;const target=firstActionMenu(this.menu.getMenuAsTree(app.id));if(!target)return;this.state.busy=true;try{await this.menu.selectMenu(target);this.state.open=false;}finally{this.state.busy=false;}}
}
NavBar.components={...NavBar.components,RevenueHeaderApps};

// Operational workspaces show real empty states instead of Odoo's fictional sample rows.
patch(View.prototype, {
 async loadView(props) {
  if (document.body.classList.contains("somot-shell-active")) {
   props={...props,useSampleModel:false};
   if (props.globalState) props.globalState={...props.globalState,useSampleModel:false};
  }
  return super.loadView(props);
 },
});

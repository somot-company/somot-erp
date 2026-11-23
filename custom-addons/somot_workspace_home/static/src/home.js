/** @odoo-module **/
import { Component, useState, useRef, useEffect } from "@odoo/owl";
import { useService, useBus } from "@web/core/utils/hooks";
import { registry } from "@web/core/registry";
import { patch } from "@web/core/utils/patch";
import { loadJS } from "@web/core/assets";
import { user } from "@web/core/user";
import { WebClient } from "@web/webclient/webclient";
import { SwitchCompanyMenu } from "@web/webclient/switch_company_menu/switch_company_menu";
import { UserMenu } from "@web/webclient/user_menu/user_menu";
import { RevenueHeaderApps, RevenueSecondaryNav, applicationDescription } from "@somot_theme/secondary_nav";
import { firstActionMenu } from "@somot_theme/shell";
let animationRuntime;
function lottieRuntime(){if(window.lottie)return Promise.resolve(window.lottie);if(!animationRuntime)animationRuntime=loadJS('/somot_theme/static/lib/lottie/lottie.min.js').then(()=>window.lottie).catch(e=>{animationRuntime=null;throw e;});return animationRuntime;}
export class WorkspaceHome extends Component {
 static template="somot_workspace_home.Home";static path="workspace";static displayName="So Mot Workspace";static props=["*"];
 static components={SwitchCompanyMenu,UserMenu};
 setup(){this.menu=useService("menu");this.action=useService("action");this.pwa=useService("pwa");this.notification=useService("notification");this.animation=useRef("animation");this.search=useRef("search");this.state=useState({query:"",revision:0,busy:false,animationFailed:false});this.name=user.name||"Team";this.dateLabel=new Intl.DateTimeFormat('en',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:user.context?.tz||undefined}).format(new Date());useBus(this.env.bus,'MENUS:APP-CHANGED',()=>this.state.revision++);useEffect(()=>{document.body.classList.add('somot-workspace-home');return ()=>document.body.classList.remove('somot-workspace-home');},()=>[]);useEffect(()=>{let cancelled=false,instance;const motion=window.matchMedia('(prefers-reduced-motion: reduce)');const visibility=()=>{if(!instance)return;if(document.hidden||motion.matches)instance.pause();else instance.play();};lottieRuntime().then(runtime=>{if(cancelled||!this.animation.el)return;instance=runtime.loadAnimation({container:this.animation.el,renderer:'svg',loop:true,autoplay:!motion.matches,path:'/somot_theme/static/src/img/login-analysis.json',rendererSettings:{preserveAspectRatio:'xMidYMid meet'}});instance.addEventListener('DOMLoaded',()=>{if(motion.matches)instance.goToAndStop(0,true);});document.addEventListener('visibilitychange',visibility);motion.addEventListener('change',visibility);}).catch(()=>{if(!cancelled)this.state.animationFailed=true;});return ()=>{cancelled=true;document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',visibility);instance?.destroy();};},()=>[]);}
 get apps(){this.state.revision;const apps=this.menu.getApps();return this.pwa.isScopedApp?apps.filter(a=>a.id===this.menu.getCurrentApp()?.id):apps;}
 get filteredApps(){const q=this.state.query.trim().toLowerCase();return this.apps.filter(a=>!q||a.name.toLowerCase().includes(q));}
 get gridStyle(){return `--sw-app-rows:${Math.max(1,Math.ceil(this.filteredApps.length/3))};--sw-app-rows-mobile:${Math.max(1,Math.ceil(this.filteredApps.length/2))}`;}
 appDescription(app){return applicationDescription(app);}
 icon(app){return RevenueHeaderApps.prototype.pickerIcon.call(this,app);}
 async open(app){if(this.state.busy)return;const target=firstActionMenu(this.menu.getMenuAsTree(app.id));if(!target)return;this.state.busy=true;try{await this.menu.selectMenu(target);}catch(e){this.notification.add(e.message||'Unable to open application',{type:'danger'});}finally{this.state.busy=false;}}
 clearSearch(){this.state.query="";this.search.el?.focus();}
}
registry.category('actions').add('somot_workspace_home.home',WorkspaceHome);
patch(WebClient.prototype,{_loadDefaultApp(){if(this.env.services.pwa?.isScopedApp)return super._loadDefaultApp(...arguments);return this.actionService.doAction('somot_workspace_home.action_workspace',{clearBreadcrumbs:true});}});
patch(RevenueSecondaryNav.prototype,{goWorkspace(){return this.action.doAction('somot_workspace_home.action_workspace',{clearBreadcrumbs:true});}});

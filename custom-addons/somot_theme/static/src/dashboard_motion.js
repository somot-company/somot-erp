/** @odoo-module **/
const ROOTS='.somot-cash-overview.sf-consolidated-finance,.sm-cwh-dashboard,.sm-revenue-workspace';
export function dashboardRoot(root){return root?.matches?.(ROOTS)?root:root?.querySelector(ROOTS);}
export function createDashboardMotion(root){
 const registered=new WeakSet(),revealed=new WeakSet(),nodes=new Set(),animations=new Set();
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 root.classList.add('sm-dashboard-motion');
 function complete(element){
  element.dataset.smPanelRevealed='1';element.dispatchEvent(new CustomEvent('somot:panel-revealed'));
  if(element.matches('.sf-bank-hero,.sf-metric,.cwh-kpi,.sm-revenue-kpi')){
   element.dataset.smKpiRevealed='1';element.dispatchEvent(new CustomEvent('somot:kpi-revealed'));
  }
  for(const [index,bar] of [...element.querySelectorAll('.cwh-bar-stack')].slice(0,24).entries()){
   if(reduced)continue;
   bar.style.transformBox='view-box';bar.style.transformOrigin='0px 250px';
   const a=bar.animate([{transform:'scaleY(0)'},{transform:'scaleY(1)'}],{duration:650,delay:Math.min(index*25,240),easing:'cubic-bezier(.22,.75,.25,1)',fill:'backwards'});
   animations.add(a);a.onfinish=()=>{animations.delete(a);a.cancel();};
  }
 }
 function reveal(element){
  if(revealed.has(element))return;revealed.add(element);observer?.unobserve(element);
  element.classList.remove('sm-dashboard-pending');
  if(reduced||!element.animate){complete(element);return;}
  const card=element.dataset.smMotionKind==='card';
  const a=element.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:card?320:400,delay:card?Number(element.dataset.smMotionIndex)*60:0,easing:'cubic-bezier(.22,.75,.25,1)',fill:'backwards'});
  animations.add(a);a.onfinish=()=>{animations.delete(a);a.cancel();complete(element);};
 }
 const observer=!reduced&&typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)reveal(entry.target);},{threshold:.08}):null;
 function register(element,kind,index=0){
  if(!element||registered.has(element))return;registered.add(element);nodes.add(element);
  element.dataset.smMotionKind=kind;element.dataset.smMotionIndex=String(index);
  if(observer){element.classList.add('sm-dashboard-pending');observer.observe(element);}else reveal(element);
 }
 function refresh(){
  register(root.querySelector('.sf-heading,.cwh-toolbar,.sm-revenue-toolbar'),'header');
  [...root.querySelectorAll('.sf-top-financials>.sf-bank-hero,.sf-financial-stack>.sf-metric,.cwh-kpi,.sm-revenue-kpi')].forEach((el,index)=>register(el,'card',index+1));
  const panels=[...root.querySelectorAll('.sc-opening-warning,.sc-grid-recent,.sc-grid-movement,.sf-cash-panel,.sf-needs-panel,.sf-expense-workspace,.sc-grid-banks,.cwh-panel,.sm-revenue-chart-panel,.sm-revenue-comparison')];
  for(const panel of panels)if(!panels.some(parent=>parent!==panel&&parent.contains(panel)))register(panel,'panel');
 }
 refresh();
 return {root,refresh,destroy(){observer?.disconnect();for(const a of animations)a.cancel();animations.clear();for(const el of nodes)el.classList.remove('sm-dashboard-pending');root.classList.remove('sm-dashboard-motion');}};
}

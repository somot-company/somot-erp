/** @odoo-module **/
const entered=new WeakSet();
export function whenChartVisible(host,render){
 let observer,panel,stopped=false;
 const draw=()=>{if(stopped)return;entered.add(host);render();};
 const ready=()=>{
  observer?.disconnect();
  panel=host.closest('.sc-grid-movement,.cwh-panel,.sm-revenue-chart-panel');
  if(panel?.closest('.sm-dashboard-motion')&&!panel.dataset.smPanelRevealed)panel.addEventListener('somot:panel-revealed',draw,{once:true});
  else draw();
 };
 if(entered.has(host)||window.matchMedia('(prefers-reduced-motion: reduce)').matches||typeof IntersectionObserver==='undefined')draw();
 else {observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))ready();},{threshold:.08});observer.observe(host);}
 return ()=>{stopped=true;observer?.disconnect();panel?.removeEventListener('somot:panel-revealed',draw);};
}

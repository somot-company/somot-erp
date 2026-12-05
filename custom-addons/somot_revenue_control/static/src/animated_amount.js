/** @odoo-module **/
import { dashboardMoney } from "./dashboard_money";
import { Component, useRef, useEffect, xml } from "@odoo/owl";

// Presentation only: retain currency signs, grouping, decimals and multi-currency strings.
export function countupFormatter(value) {
 const tokens=[];
 const skeleton=value.replace(/\d(?:[\d.,\u00a0\u202f ]*\d)?/g, raw=>{
  const last=Math.max(raw.lastIndexOf('.'),raw.lastIndexOf(','));
  const fraction=last>=0?raw.slice(last+1):'';
  const decimals=/^\d{1,2}$/.test(fraction)?fraction.length:0;
  const decimalMark=decimals?raw[last]:'';
  const integer=decimals?raw.slice(0,last):raw;
  const group=(integer.match(/[^\d]/)||[])[0]||'';
  const amount=Number(raw.replace(/[^\d]/g,''))/10**decimals;
  if(!Number.isFinite(amount))return raw;
  const index=tokens.length;tokens.push({amount,decimals,decimalMark,group});
  return `{{amount-${index}}}`;
 });
 return progress=>{
  if(progress>=1)return value;
  return skeleton.replace(/\{\{amount-(\d+)\}\}/g,(_,index)=>{
   const item=tokens[Number(index)];
   const number=(item.amount*Math.max(0,progress)).toFixed(item.decimals);
   const [integer,fraction]=number.split('.');
   const grouped=item.group?integer.replace(/\B(?=(\d{3})+(?!\d))/g,item.group):integer;
   return grouped+(item.decimals?item.decimalMark+fraction:'');
  });
 };
}
export class AnimatedAmount extends Component {
 static props={value:String};
 static template=xml`<span class="sf-countup-value" t-att-aria-label="formattedValue" t-att-title="formattedValue"><span t-ref="amount" aria-hidden="true" t-esc="formattedValue"/></span>`;
 get formattedValue(){return dashboardMoney(this.props.value);}
 setup(){
  this.amount=useRef("amount");
  useEffect(()=>{
   const element=this.amount.el,value=this.formattedValue;
   if(window.matchMedia("(prefers-reduced-motion: reduce)").matches || !/\d/.test(value)){element.textContent=value;return;}
   const render=countupFormatter(value);let frame=0;
   const start=()=>{
    cancelAnimationFrame(frame);const began=performance.now();element.textContent=render(0);
    const tick=now=>{const progress=Math.min(1,(now-began)/700);element.textContent=render(1-(1-progress)**3);if(progress<1)frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);
   };
   const card=element.closest('.sf-bank-hero,.sf-metric,.cwh-kpi,.sm-revenue-kpi,.cwh-sales-trend');
   const dashboard=element.closest('.sf-consolidated-finance,.sm-cwh-dashboard,.sm-revenue-workspace');
   if(dashboard&&card&&!card.dataset.smKpiRevealed){element.textContent=render(0);card.addEventListener('somot:kpi-revealed',start,{once:true});}
   else start();
   return ()=>{cancelAnimationFrame(frame);card?.removeEventListener('somot:kpi-revealed',start);};
  },()=>[this.props.value]);
 }
}

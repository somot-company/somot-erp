import * as React from "react";
import {createRoot, type Root} from "react-dom/client";
import {Bar, BarChart, Area, AreaChart, Rectangle, CartesianGrid, XAxis, YAxis} from "recharts";
import {ChartContainer, ChartTooltip, ChartTooltipContent} from "./chart";
import styles from "./movement.css";
import {revenueSeries} from "./revenue_series.mjs";

type Day = {date:string; in_amount:number; out_amount:number; has_data?:boolean};
type Props = {variant?:string;hideNotes?:boolean;placeholders?:boolean;days:Day[]; currency:string; net?:string; currencies?:{id:string;currency:string}[]; onCurrencyChange?:(id:string)=>void};
const config = {
 in_amount:{label:"Money In",color:"#00B14F"},
 out_amount:{label:"Money Out",color:"#FFAD79"},
};
const dateLabel = (date:string) => new Intl.DateTimeFormat("en",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
const money = (value:number,currency:string) => new Intl.NumberFormat(currency==="VND"?"vi-VN":"en-PH",{style:"currency",currency,maximumFractionDigits:currency==="VND"?0:2}).format(value);
export function selectDays(days:Day[],range:string) {
 const sorted=days.filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d.date)).slice().sort((a,b)=>a.date.localeCompare(b.date));
 if(range==="all" || !sorted.length)return sorted;
 const end=Date.parse(sorted[sorted.length-1].date+"T00:00:00Z");
 const start=end-(Number(range)-1)*86400000;
 return sorted.filter(d=>Date.parse(d.date+"T00:00:00Z")>=start);
}
function Movement({days,currency,net,currencies=[],onCurrencyChange}:Props) {
 const [range,setRange]=React.useState("all");
 const [visible,setVisible]=React.useState({in_amount:true,out_amount:true});
 const id=React.useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const data=React.useMemo(()=>selectDays(days,range),[days,range]);
 const reduceMotion=typeof matchMedia!=="undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
 return <div className="movement-card">
  <div className="movement-tools">
   <div className="currency-switch" role="group" aria-label="Movement currency">
    {currencies.map(item=><button key={item.id} type="button" aria-pressed={item.currency===currency} onClick={()=>onCurrencyChange?.(item.id)}>{item.currency}</button>)}
   </div>
   <div className="range-switch" role="group" aria-label="Chart date window">
    {[["7","7 days"],["30","30 days"],["all","All"]].map(([value,label])=><button key={value} type="button" aria-pressed={range===value} onClick={()=>setRange(value)}>{label}</button>)}
   </div>
  </div>
  <div className="movement-summary">
   <span className="movement-period">{data.length?`${dateLabel(data[0].date)} – ${dateLabel(data[data.length-1].date)}`:"Selected period"}</span>
   <div className="movement-net"><span>Net movement · selected period</span><strong>{net||"—"}</strong></div>
  </div>
  {data.length?<ChartContainer config={config} className="sm-chart-container" initialDimension={{width:500,height:260}}>
   <AreaChart accessibilityLayer data={data} margin={{top:12,right:12,bottom:0,left:0}}>
    <defs>
     <linearGradient id={id+"-in"} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#00B14F" stopOpacity={.22}/><stop offset="100%" stopColor="#00B14F" stopOpacity={.015}/></linearGradient>
     <linearGradient id={id+"-out"} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FFAD79" stopOpacity={.18}/><stop offset="100%" stopColor="#FFAD79" stopOpacity={.015}/></linearGradient>
    </defs>
    <CartesianGrid vertical={false} stroke="#e5ebe7" strokeDasharray="3 5"/>
    <XAxis dataKey="date" axisLine={false} tickLine={false} tickMargin={12} minTickGap={35} tickFormatter={dateLabel}/>
    <YAxis axisLine={false} tickLine={false} width={48} tickCount={4} tickMargin={8} tickFormatter={v=>new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}).format(v)}/>
    <ChartTooltip cursor={{stroke:"#b5c6bb",strokeDasharray:"3 4"}} content={<ChartTooltipContent className="sm-chart-tooltip" labelClassName="sm-tooltip-date" labelFormatter={(_,payload)=>dateLabel(payload[0].payload.date)} formatter={(value,name,item)=><div className="sm-tooltip-row"><i style={{background:config[item.dataKey as keyof typeof config]?.color}}/><span>{config[item.dataKey as keyof typeof config]?.label||name}</span><strong>{money(Number(value),currency)}</strong></div>}/>}/>
    <Area dataKey="in_amount" name="in_amount" type="monotone" hide={!visible.in_amount} stroke="#00B14F" fill={`url(#${id}-in)`} strokeWidth={2.5} fillOpacity={1} dot={data.length===1} activeDot={{r:4,stroke:"#fff",strokeWidth:2}} isAnimationActive={!reduceMotion} animationBegin={160} animationDuration={850} animationEasing="ease-out"/>
    <Area dataKey="out_amount" name="out_amount" type="monotone" hide={!visible.out_amount} stroke="#FFAD79" fill={`url(#${id}-out)`} strokeWidth={2.5} fillOpacity={1} dot={data.length===1} activeDot={{r:4,stroke:"#fff",strokeWidth:2}} isAnimationActive={!reduceMotion} animationBegin={160} animationDuration={850} animationEasing="ease-out"/>
   </AreaChart>
  </ChartContainer>:<div className="movement-empty">No statement activity in this period.</div>}
  <div className="movement-legend" role="group" aria-label="Visible chart series">
   {Object.entries(config).map(([key,value])=><button type="button" key={key} aria-pressed={visible[key]} onClick={()=>setVisible(v=>({...v,[key]:!v[key]}))}><i style={{background:value.color}}/>{value.label}</button>)}
  </div>
 </div>;
}
function RevenueBars({days,currency,placeholders=false,hideNotes=false}:Props) {
 const first=React.useRef(true);const initial=first.current;React.useEffect(()=>{first.current=false;},[]);
 const id=React.useId().replace(/:/g,"");
 const reduceMotion=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 const hasData=days.some(d=>d.in_amount!==0);
 const missing=(d:Day)=>placeholders&&(d.has_data===false||(d.has_data===undefined&&d.in_amount===0));
 return <div className="movement-chart" aria-label="Daily revenue bar chart" title={placeholders?"Gray bars: no recorded data; placeholders have no monetary value":undefined}>
 {hasData||(placeholders&&days.length)?<ChartContainer config={{in_amount:{label:"Revenue",color:"#006b47"}}} className="sm-chart-container" initialDimension={{width:500,height:300}}>
 <BarChart accessibilityLayer data={days} margin={{top:16,right:8,left:0,bottom:8}}>
 <defs><linearGradient id={id+"-revenue"} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#006b47"/><stop offset="100%" stopColor="#28aa76"/></linearGradient></defs>
 <CartesianGrid vertical={false} stroke="#e5ebe7" strokeDasharray="3 5"/>
 <XAxis dataKey="date" axisLine={false} tickLine={false} minTickGap={24} tickFormatter={dateLabel}/>
 <YAxis axisLine={false} tickLine={false} width={48} tickFormatter={v=>new Intl.NumberFormat("en",{notation:"compact"}).format(v)}/>
 <ChartTooltip cursor={false} content={(props:any)=>props.payload?.length&&!missing(props.payload[0].payload)?<ChartTooltipContent {...props} labelFormatter={(_,payload)=>dateLabel(payload[0].payload.date)} formatter={value=><strong>{money(Number(value),currency)}</strong>}/>:null}/>
 <Bar dataKey="in_amount" fill={`url(#${id}-revenue)`} radius={[5,5,0,0]} maxBarSize={30} isAnimationActive={!reduceMotion&&!initial} animationDuration={600} shape={(props:any)=>missing(props.payload)?<Rectangle x={props.x} y={props.y-(24+props.index%4*9)} width={props.width} height={24+props.index%4*9} fill="#e4e8e6" radius={[5,5,0,0]} pointerEvents="none" aria-hidden="true"/>:<Rectangle {...props} className={initial&&!reduceMotion?"sm-bar-enter":undefined} style={{animationDelay:`${Math.min(props.index*24,240)}ms`}}/>}/>
 </BarChart></ChartContainer>:<div className="movement-empty">No confirmed revenue in this period.</div>}
 {!hideNotes&&placeholders&&days.some(missing)&&<div className="movement-placeholder-note" style={{fontSize:12,color:"#7b8982",padding:"8px 12px"}}>▰ Gray bars: no recorded data · visual placeholders only · no monetary value</div>}
 </div>;
}
function RevenueHero(props:Props){
 const [desktop,setDesktop]=React.useState(()=>typeof matchMedia==="function"&&matchMedia("(min-width:768px)").matches);
 React.useEffect(()=>{const media=matchMedia("(min-width:768px)");const update=()=>setDesktop(media.matches);media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
 const id=React.useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion:reduce)").matches;
 const data=React.useMemo(()=>revenueSeries(props.days),[props.days]);
 if(!desktop)return <RevenueBars {...props}/>;
 return <div className="movement-chart revenue-hero-chart" aria-label="Daily recognized net sales area chart">
 {data.some(d=>d.in_amount!==null)?<ChartContainer config={{in_amount:{label:"Net Sales",color:"#f3ffe4"}}} className="sm-chart-container" initialDimension={{width:500,height:300}}>
 <AreaChart accessibilityLayer data={data} margin={{top:14,right:12,bottom:8,left:0}}>
 <defs><linearGradient id={id+"-sales"} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--sm-hero-chart-fill,#edffd2)" stopOpacity={.24}/><stop offset="100%" stopColor="var(--sm-hero-chart-fill,#edffd2)" stopOpacity={.01}/></linearGradient></defs>
 <CartesianGrid vertical={false} stroke="var(--sm-hero-chart-grid,#ffffff)" strokeOpacity={.16} strokeDasharray="4 4"/>
 <XAxis dataKey="date" axisLine={false} tickLine={false} tickMargin={10} minTickGap={30} tick={{fill:"var(--sm-hero-chart-tick,#e6f6df)",fontSize:12}} tickFormatter={dateLabel}/>
 <YAxis axisLine={false} tickLine={false} width={48} tickCount={5} tick={{fill:"var(--sm-hero-chart-tick,#e6f6df)",fontSize:12}} tickFormatter={v=>new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}).format(v)}/>
 <ChartTooltip cursor={{stroke:"var(--sm-hero-chart-stroke,#eaffcf)",strokeOpacity:.5,strokeDasharray:"3 4"}} content={({active,payload}:any)=>{const day=payload?.[0]?.payload;return active&&day&&day.in_amount!==null?<div className="hero-sales-tooltip"><span>{dateLabel(day.date)}</span><strong>{money(day.in_amount,props.currency)}</strong></div>:null;}}/>
 <Area type="monotone" dataKey="in_amount" name="Net Sales" connectNulls={true} stroke="var(--sm-hero-chart-stroke,#f3ffe4)" strokeWidth={2.8} fill={`url(#${id}-sales)`} dot={data.filter(d=>d.in_amount!==null).length===1?{r:3,fill:"var(--sm-hero-chart-stroke,#f3ffe4)"}:false} activeDot={{r:5,fill:"var(--sm-hero-chart-stroke,#f3ffe4)",stroke:"var(--sm-hero-chart-dot-ring,#e0ffbd)",strokeWidth:3}} isAnimationActive={!reduced} animationDuration={850} animationEasing="ease-out"/>
 </AreaChart></ChartContainer>:<div className="movement-empty">No recorded net sales in this period.</div>}
 </div>;
}
class ChartBoundary extends React.Component<React.PropsWithChildren,{failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<div className="movement-empty" role="status">Chart could not be displayed. Refresh to retry.</div>:this.props.children;}
}
const roots=new WeakMap<HTMLElement,Root>();
export function render(host:HTMLElement,props:Props & {kind?:string}) {
 let root=roots.get(host);
 if(!root){
  const shadow=host.shadowRoot||host.attachShadow({mode:"open"});
  const css=document.createElement("style");css.textContent=styles;shadow.append(css);
  const node=document.createElement("div");node.className="sm-chart-root";shadow.append(node);
  root=createRoot(node);roots.set(host,root);
 }
 root.render(<ChartBoundary>{props.kind==="revenue"?(props.variant==="hero"?<RevenueHero {...props}/>:<RevenueBars {...props}/>):<Movement key={props.currency} {...props}/>}</ChartBoundary>);
}
export function unmount(host:HTMLElement){const root=roots.get(host);if(root){root.unmount();roots.delete(host);host.shadowRoot?.replaceChildren();}}

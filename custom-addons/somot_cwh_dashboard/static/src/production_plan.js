/** @odoo-module **/
import { Component, onWillStart, useState, useRef, useEffect } from '@odoo/owl';
import { registry } from '@web/core/registry';
import { useService } from '@web/core/utils/hooks';
import { Layout } from '@web/search/layout';
import { Dropdown } from '@web/core/dropdown/dropdown';
import { DropdownItem } from '@web/core/dropdown/dropdown_item';
import { iconsaxIcon } from '@somot_theme/iconsax';
import { SomotCalendarPicker } from '@somot_theme/reui_calendar';
import { SomotSelect } from '@somot_theme/reui_select';
import { ProductionScheduleIsland } from './production_schedule_island';

function _monthRangeForIso(iso) {
    const [y, m, d] = (iso || '').split('-').map(Number);
    const base = (y && m && d) ? new Date(y, m - 1, d, 12, 0, 0) : new Date();
    const first = new Date(base.getFullYear(), base.getMonth(), 1, 12, 0, 0);
    const last = new Date(base.getFullYear(), base.getMonth() + 1, 0, 12, 0, 0);
    const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const startDow = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - startDow);
    const endDow = (last.getDay() + 6) % 7;
    const gridEnd = new Date(last);
    gridEnd.setDate(last.getDate() + (6 - endDow));
    return { from: fmt(gridStart), to: fmt(gridEnd) };
}

export class ProductionPlan extends Component {
    static template='somot_cwh_dashboard.ProductionPlan';
    static components={Layout,Dropdown,DropdownItem,SomotCalendarPicker,SomotSelect,ProductionScheduleIsland}; static props=['*'];
    setup(){
        this.orm=useService('orm');this.action=useService('action');this.notification=useService('notification');
        this.state=useState({tab:['schedule','boms'].includes(this.props.action?.params?.tab)?this.props.action.params.tab:'today',scheduleView:'month',day:'',dateFrom:'',dateTo:'',scheduleRev:0,data:null,uiDemoAllowed:false,demo:false,preview:[],boms:[],selected:null,query:'',stageFilter:'all',detailOpen:false,busy:true,error:'',modal:false,recipeDetail:null,libraryGroup:'all',libraryLayout:'grid',libraryPage:0,librarySize:12,
            form:{bom:'p867',qty:20,owner:'An',start:'09:30',due:'12:30'},detail:false});
        this.sequence=0;this.owners=['Mai','An','Linh'];
        this.hours=Array.from({length:11},(_,i)=>String(i+8).padStart(2,'0')+':00');
        this.scheduleDetailRef=useRef('scheduleDetail');
        useEffect(()=>{if(this.state.tab==='schedule'&&this.state.detailOpen)this.scheduleDetailRef.el?.querySelector('button')?.focus();},()=>[this.state.tab,this.state.detailOpen]);
        onWillStart(async()=>{await this.load();if(this.state.uiDemoAllowed)await this.loadPreview();});
    }
    icon(n){return iconsaxIcon(n,false);}
    async load(){const seq=++this.sequence;this.state.busy=true;this.state.error='';try{
        const kwargs={day:this.state.day||null};
        if(this.state.tab==='schedule'){
            const rng=(this.state.dateFrom&&this.state.dateTo)?{from:this.state.dateFrom,to:this.state.dateTo}:_monthRangeForIso(this.state.day||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(new Date()));
            kwargs.date_from=rng.from;kwargs.date_to=rng.to;
        }
        const d=await this.orm.call('somot.production.plan','workspace',[],kwargs);
        if(seq!==this.sequence)return;this.state.data=d;this.state.day=d.day;this.state.dateFrom=d.date_from||d.day;this.state.dateTo=d.date_to||d.day;
        this.state.uiDemoAllowed=Boolean(d.uiDemoAllowed);
        if(!this.state.uiDemoAllowed)this.state.demo=false;
        else if(this.state.selected===null)this.state.demo=d.rows.length===0;
        if(!d.rows.some(r=>r.id===this.state.selected))this.state.selected=d.rows[0]?.id||null;
        this.state.scheduleRev++;
    }catch(e){this.state.error=e.data?.message||e.message;}finally{if(seq===this.sequence)this.state.busy=false;}}
    async loadPreview(){if(!this.state.uiDemoAllowed)return;try{
        this.state.boms=await this.orm.call('somot.production.plan','preview_recipes',[],{});
        const baseDay=this.state.day||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(new Date());
        const shiftIso=(delta)=>{const [y,m,d]=baseDay.split('-').map(Number);const dt=new Date(y,m-1,d+delta,12,0,0);return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;};
        const seed=[
            ['p734','Nem Rán',320,'Mai',0,'10:00','12:00','progress'],
            ['p867','Pork Rib',20,'An',0,'09:30','12:30','ready'],
            ['p636','Sa Tế [200g]',5,'Linh',0,'12:00','14:00','waiting'],
            ['N06','Mother Sauce',10.8,'Mai',0,'08:00','09:30','done'],
            ['p844','Peanut Sauce',12,'An',1,'13:00','15:00','planned'],
            ['p866','Pork BBQ',10,'Linh',1,'14:00','16:00','planned'],
            ['p734','Nem Rán',280,'Mai',2,'08:30','11:00','ready'],
            ['p867','Pork Rib',18,'An',3,'09:00','12:00','planned'],
            ['N06','Mother Sauce',12,'Mai',-1,'08:00','10:00','done'],
            ['p844','Peanut Sauce',15,'Linh',-2,'11:00','13:00','done'],
            ['p866','Pork BBQ',14,'An',5,'10:00','13:00','planned'],
        ];
        this.state.preview=seed.map(([key,name,qty,owner,dayOffset,start,due,stage],i)=>{
            const b=this.state.boms.find(x=>x.key===key)||this.state.boms[0];
            const iso=shiftIso(dayOffset);
            return {id:'demo'+i,reference:'MO/000'+(41+i),name,qty,owner,owner_id:false,start:`${iso}T${start}`,due:`${iso}T${due}`,end:`${iso}T${due}`,stage,shortage:stage==='waiting',
                image_url:b?.image_url||false,unit:b?.unit||'kg',produced:stage==='done'?qty:stage==='progress'?Math.round(qty*0.5):0,bom_id:key,
                components:(b?.components||[]).map((c,j)=>({...c,id:j,qty:c.qty*qty/(b?.batch||1),forecast:stage==='waiting'&&j===0?0:c.qty*qty/(b?.batch||1)})),
                pickings:[],source:'CWHN/Pre-Production',destination:'CWHN/Stock'};});
        if(this.state.demo)this.state.selected='demo1';
        this.state.scheduleRev++;
    }catch(e){this.notification.add('Design preview could not load. Real manufacturing data remains available.',{type:'warning'});}}
    get baseRows(){return (this.state.demo?this.state.preview:this.state.data?.rows||[]).filter(r=>(r.name+' '+r.reference+' '+r.owner).toLowerCase().includes(this.state.query.toLowerCase()));}
    get rows(){
        const base=this.baseRows, f=this.state.stageFilter;
        if(f==='all')return base;
        if(f==='scheduled')return base.filter(r=>['progress','ready','planned'].includes(r.stage));
        return base.filter(r=>r.stage===f);
    }
    get productionStats(){
        const base=this.baseRows;
        return [
            {key:'total',filter:'all',label:'Total tasks',value:base.length},
            {key:'overdue',filter:'waiting',label:'Need materials',value:base.filter(r=>r.stage==='waiting').length},
            {key:'later',filter:'scheduled',label:'Scheduled',value:base.filter(r=>['progress','ready','planned'].includes(r.stage)).length},
            {key:'completed',filter:'done',label:'Completed',value:base.filter(r=>r.stage==='done').length},
        ];
    }
    statNumber(value){return String(value||0).padStart(2,'0');}
    selectedIllustration(r){
        if(!r)return '/somot_cwh_dashboard/static/src/img/semi3d/03-production-preparation.webp';
        if(r.image_url)return r.image_url;
        if(r.stage==='done')return '/somot_cwh_dashboard/static/src/img/semi3d/05-production-completed-detail.webp';
        if(r.stage==='progress')return '/somot_cwh_dashboard/static/src/img/semi3d/04-production-in-progress.webp';
        return '/somot_cwh_dashboard/static/src/img/semi3d/03-production-preparation.webp';
    }
    get stageFilters(){
        const base=this.baseRows;
        const defs=[['all','All'],['waiting','Need materials'],['progress','In production'],['ready','Ready'],['planned','Planned'],['done','Done']];
        return defs.map(([key,label])=>({key,label,count:key==='all'?base.length:base.filter(r=>r.stage===key).length})).filter(f=>f.key==='all'||f.count>0||this.state.stageFilter===f.key);
    }
    get todayGroups(){
        const rows=this.rows;
        if(this.state.stageFilter!=='all'){
            const active=this.stageFilters.find(f=>f.key===this.state.stageFilter);
            return [{key:this.state.stageFilter,label:active?.label||'Production',rows}];
        }
        const urgent=rows.filter(r=>['waiting','progress'].includes(r.stage));
        const later=rows.filter(r=>!['waiting','progress'].includes(r.stage));
        const out=[];
        if(urgent.length)out.push({key:'next',label:'Do next',rows:urgent});
        if(later.length)out.push({key:'later',label:urgent.length?'Later today':'Today’s production',rows:later});
        return out;
    }
    get selected(){return this.rows.find(r=>r.id===this.state.selected)||this.rows[0]||null;}
    get boms(){return (this.state.demo?this.state.boms:this.state.data?.boms||[]).filter(b=>(b.name+' '+(b.code||'')).toLowerCase().includes(this.state.query.trim().toLowerCase()));}
    get libraryBase(){return this.state.demo?[...this.state.boms].sort((a,b)=>a.library_order-b.library_order):this.state.data?.boms||[];}
    libraryGroup(b){
        if(b.library_group)return b.library_group;
        const n=(b.category+' '+b.name).toLowerCase();
        if(/shrimp|seafood|fish fillet|tôm|hải sản/.test(n)&&!/sauce|paste|sate|sa tế/.test(n))return 'seafood';
        if(/sauce|oil|sate|satay|xốt|sốt|dầu|nước màu/.test(n))return 'sauces';
        if(/spice|garlic|coffee|gia vị|tỏi|cà phê/.test(n))return 'spices';
        if(/pork|beef|chicken|duck|pate|thịt|bò|gà|vịt|sườn/.test(n))return 'meat';
        if(/spring roll|pudding|fried rice|pickled|nem|dồi|đồ chua/.test(n))return 'semi';
        return 'other';
    }
    get libraryGroups(){
        return [['all','All Recipes'],['sauces','Sauces & Oils'],['spices','Spices'],['meat','Meat'],['seafood','Seafood'],['semi','Semi-finished'],['other','Other']]
            .map(([key,label])=>({key,label,count:this.libraryBase.filter(b=>key==='all'||this.libraryGroup(b)===key).length}))
            .filter(g=>g.key==='all'||g.count>0);
    }
    libraryGroupLabel(b){return ({sauces:'Sauces & Oils',spices:'Spices',meat:'Meat',seafood:'Seafood',semi:'Semi-finished',other:'Other'})[this.libraryGroup(b)];}
    get libraryFiltered(){const query=this.state.query.trim().toLowerCase();return this.libraryBase.filter(b=>(this.state.libraryGroup==='all'||this.libraryGroup(b)===this.state.libraryGroup)&&(b.name+' '+(b.code||'')).toLowerCase().includes(query));}
    get libraryPageCount(){return Math.max(1,Math.ceil(this.libraryFiltered.length/this.state.librarySize));}
    get libraryPageIndex(){return Math.min(this.state.libraryPage,this.libraryPageCount-1);}
    get libraryItems(){return this.libraryFiltered.slice(this.libraryPageIndex*this.state.librarySize,(this.libraryPageIndex+1)*this.state.librarySize);}
    get libraryPages(){return Array.from({length:this.libraryPageCount},(_,i)=>i);}
    get libraryRange(){const total=this.libraryFiltered.length;return total?`${this.libraryPageIndex*this.state.librarySize+1}–${Math.min((this.libraryPageIndex+1)*this.state.librarySize,total)}`:'0';}
    selectLibraryGroup(key){this.state.libraryGroup=key;this.state.libraryPage=0;}
    clearLibrary(){this.state.query='';this.selectLibraryGroup('all');}
    searchLibrary(ev){this.state.query=ev.target.value;this.state.libraryPage=0;}
    resizeLibrary(ev){this.state.librarySize=Number(ev.target.value);this.state.libraryPage=0;}
    setLibrarySize(val){this.state.librarySize=Number(val)||12;this.state.libraryPage=0;}
    get librarySizeOptions(){return [{value:12,label:'12 / page'},{value:24,label:'24 / page'},{value:48,label:'48 / page'}];}
    get previewBomOptions(){return (this.state.boms||[]).map(b=>({value:b.key,label:this.shortName(b.name),hint:b.unit||''}));}
    get previewOwnerOptions(){return this.owners.map(o=>({value:o,label:o}));}
    setPreviewOwner(val){if(this.state.demo&&this.selected)this.selected.owner=val;}
    libraryImage(b){return b.image_url || this.icon('factory');}
    libraryCode(b){return b.code || (this.state.demo ? b.key : `BOM #${b.id}`);}
    importBoms(){return this.action.doAction({type:'ir.actions.client',tag:'import',params:{active_model:'mrp.bom',context:{allowed_company_ids:[this.state.data.company.id],default_company_id:this.state.data.company.id,default_type:'normal'}}});}
    manageBoms(){return this.action.doAction({type:'ir.actions.act_window',name:'Bills of Materials',res_model:'mrp.bom',views:[[false,'list'],[false,'form']],domain:[['company_id','in',[false,this.state.data.company.id]],['type','=','normal']],context:{default_company_id:this.state.data.company.id,default_type:'normal'}});}
    newBom(){return this.action.doAction({type:'ir.actions.act_window',name:'New BOM',res_model:'mrp.bom',views:[[false,'form']],context:{default_company_id:this.state.data.company.id,default_type:'normal'}});}
    exportLibrary(){
        const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
        const rows=[['Recipe','Reference','Group','Batch output','Unit','Ingredients'],...this.libraryFiltered.map(b=>[b.name,this.libraryCode(b),this.libraryGroupLabel(b),b.batch||b.qty,b.unit,b.components.length])];
        const file=new Blob(['\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
        const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=this.state.demo?'bom-library-preview.csv':'bom-library.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    get groups(){return [...new Set(this.rows.map(r=>r.owner))].map(name=>{
        const lanes=[];const rows=this.rows.filter(r=>r.owner===name&&this.onDay(r)).sort((a,b)=>this.clock(a.start).localeCompare(this.clock(b.start))).map(r=>{
            const start=this.clock(r.start),end=this.clock(r.end||r.due);let lane=lanes.findIndex(last=>last<=start);
            if(lane<0)lane=lanes.length;lanes[lane]=end;return {...r,_lane:lane};
        });return {name,rows,height:146+Math.max(0,lanes.length-1)*88};});}
    get dayLabel(){return this.state.day?new Date(this.state.day+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'';}
    get summary(){const rows=this.baseRows;return `${rows.length} batches · ${rows.filter(r=>r.stage==='progress').length} in production · ${rows.filter(r=>r.stage==='waiting').length} need materials`;}
    get picks(){return this.baseRows.filter(r=>['ready','waiting'].includes(r.stage));}
    get selectedBom(){const r=this.selected;return r?(this.state.demo?this.state.boms.find(b=>b.key===r.bom_id):this.state.data?.boms.find(b=>b.id===r.bom_id)):null;}
    get materials(){
        const r=this.selected;if(!r)return [];
        return r.components.map(c=>({...c,short:c.forecast<c.qty&&r.stage!=='done'})).sort((a,b)=>Number(b.short)-Number(a.short));
    }
    get materialSummary(){
        const list=this.materials;const short=list.filter(c=>c.short).length;
        return {total:list.length,short,ready:list.length-short};
    }
    get nowLineLeft(){
        const now=new Date();
        const todayIso=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila'}).format(now);
        if(!this.state.demo&&this.state.day&&this.state.day!==todayIso)return null;
        const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',hour:'2-digit',minute:'2-digit',hour12:false}).format(now).split(':').map(Number);
        const hr=parts[0]+parts[1]/60;
        if(hr<8||hr>18)return null;
        return `${((hr-8)*10).toFixed(2)}%`;
    }
    get hasSelectedPhoto(){return Boolean(this.selected&&(this.selected.bom_id==='p867'||this.selected.product_id===867));}
    setStageFilter(key){this.state.stageFilter=this.state.stageFilter===key&&key!=='all'?'all':key;}
    clearQuery(){this.state.query='';}
    get previewBom(){return this.state.boms.find(b=>b.key===this.state.form.bom);}
    shortName(name){return name.split(' - ')[0];}
    qty(n){return Number(n||0).toLocaleString('en-US',{maximumFractionDigits:4});}
    _packSpec(unit,name=''){
        const u=String(unit||'').trim(), ul=u.toLowerCase(), n=String(name||'');
        const uPcs=u.match(/(\d+(?:\.\d+)?)\s*(?:pieces?|pcs)\b/i);
        if(uPcs)return {factor:Number(uPcs[1]),unit:'pcs'};
        const uMetric=u.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i);
        if(uMetric)return {factor:Number(uMetric[1]),unit:uMetric[2].toLowerCase()==='l'?'L':uMetric[2].toLowerCase()};
        const isPkg=/^(bottle|can|galoon|gallon|pack|jar|roll|box|bag|units?)$/.test(ul);
        if(!isPkg)return null;
        // Owner-confirmed packaging specs (2026-12-18) when BOM lines still use packaging UoMs.
        const confirmed=[
            [/nam\s*ngu\s*fish\s*sauce|nước\s*mắm\s*nam\s*ngư/i,'bottle',5,'L'],
            [/pure\s*calamansi|nước\s*cốt\s*tắc/i,'bottle',1000,'ml'],
            [/peanut\s*butter|bơ\s*đậu\s*phộng/i,'unit',1300,'g'],
            [/margarine|bơ\s*thực\s*vật\s*tường\s*an/i,'unit',800,'g'],
            [/five\s*spice\s*powder|ngũ\s*vị\s*hương/i,'pack',500,'g'],
            [/kim\s*nga\s*cinnamon|quế\s*khúc\s*kim\s*nga/i,'pack',500,'g'],
            [/kim\s*nga\s*star\s*anise|bông\s*hồi/i,'pack',500,'g'],
        ];
        for(const [re,kind,factor,base] of confirmed){
            if((kind==='unit'?ul.startsWith('unit'):ul===kind)&&re.test(n))return {factor,unit:base};
        }
        if(ul.startsWith('unit')&&/\bper\s*kilo\b|mỗi\s*ký/i.test(n))return {factor:1,unit:'kg'};
        if(ul.startsWith('unit'))return null;
        const m=n.match(/(?:^|[\s(])(\d+(?:\.\d+)?)\s*(kg|g|ml|l)(?=[\s)\-/,]|$)/i);
        if(m)return {factor:Number(m[1]),unit:m[2].toLowerCase()==='l'?'L':m[2].toLowerCase()};
        return null;
    }
    convertMeasure(n,unit,name=''){
        let val=Number(n||0), u=String(unit||'').trim(), converted=false;
        const origText=`${this.qty(val)} ${u}`.trim();
        const spec=this._packSpec(u,name);
        if(spec&&spec.factor>0){val=val*spec.factor;u=spec.unit;converted=true;}
        const ul=u.toLowerCase();
        if(['kilogram','kilograms','kg'].includes(ul)){
            if(val>0&&val<1){val=val*1000;u='g';converted=true;}else u='kg';
        }else if(['g','gram','grams'].includes(ul)){
            if(val>=1000){val=val/1000;u='kg';converted=true;}else u='g';
        }else if(['l','litter','liters','litre','litres'].includes(ul)){
            if(val>0&&val<1){val=val*1000;u='ml';converted=true;}else u='L';
        }else if(['ml','milliliter','milliliters'].includes(ul)){
            if(val>=1000){val=val/1000;u='L';converted=true;}else u='ml';
        }else if(['pieces','piece','pcs'].includes(ul)){u='pcs';}
        const decimals=!converted?4:['g','ml','pcs'].includes(u)?2:3;
        const rounded=Math.round(val*Math.pow(10,decimals))/Math.pow(10,decimals);
        const text=`${Number(rounded).toLocaleString('en-US',{maximumFractionDigits:decimals})} ${u}`.trim();
        return {text,converted,origText};
    }
    measure(n,unit,name=''){return this.convertMeasure(n,unit,name).text;}
    measureHint(n,unit,name=''){const r=this.convertMeasure(n,unit,name);return r.converted?`ERP unit: ${r.origText}`:'';}
    clock(s){return s?s.slice(-5):'No deadline';}
    onDay(r){return this.state.demo||r.start?.slice(0,10)===this.state.day;}
    barStyle(r){const hour=s=>{const [h,m]=this.clock(s).split(':').map(Number);return Number.isFinite(h)?h+m/60:8;};
        const a=Math.max(8,Math.min(17.6,hour(r.start)));const b=Math.max(a+.6,Math.min(18,hour(r.end||r.due)));
        return `left:${(a-8)*10}%;width:${Math.min(100-(a-8)*10,(b-a)*10)}%;top:${35+(r._lane||0)*88}px;`;}
    stageLabel(r){return {planned:'Planned',ready:'Ready',waiting:'Waiting materials',progress:'In production',done:'Done'}[r.stage]||r.stage;}
    stageIcon(r){return {planned:'calendar',ready:'checked',waiting:'clock',progress:'factory',done:'checked'}[r.stage];}
    chooseKey(ev,r){if(ev.key==='Enter')this.choose(r);}
    choose(r,ev=null){if(this.state.tab==='schedule')this.scheduleTrigger=ev?.currentTarget;this.state.selected=r.id;this.state.detailOpen=true;}
    closeScheduleDetail(){this.state.detailOpen=false;if(this.scheduleTrigger?.isConnected)this.scheduleTrigger.focus();}
    scheduleDetailKeydown(ev){
        if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();this.closeScheduleDetail();return;}
        if(ev.key!=='Tab')return;
        const nodes=[...this.scheduleDetailRef.el.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(e=>e.getClientRects().length);
        if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];
        if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus();}
        else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus();}
    }
    setDemoMode(flag){if(!this.state.uiDemoAllowed||this.state.demo===flag)return;this.toggleDemo();}
    toggleDemo(){if(!this.state.uiDemoAllowed)return;this.state.demo=!this.state.demo;this.state.query='';this.state.stageFilter='all';this.state.libraryGroup='all';this.state.libraryPage=0;this.state.selected=this.state.demo?'demo1':this.state.data?.rows[0]?.id||null;}
    async changeDay(ev){this.state.day=ev.target.value;await this.load();}
    async setDay(iso){if(!iso)return;this.state.day=iso;await this.load();}
    async openRecord(model,id){await this.action.doAction({type:'ir.actions.act_window',res_model:model,res_id:id,views:[[false,'form']],target:'current',context:{somot_production_plan:true}});}
    async newProduction(bom=null){if(this.state.demo){if(bom){this.state.form.bom=bom.key;this.state.form.qty=bom.batch;}this.state.modal=true;return;}
        await this.action.doAction({type:'ir.actions.act_window',name:'New production',res_model:'mrp.production',views:[[false,'form']],target:'current',context:{somot_production_plan:true,default_date_start:new Date(this.state.day+'T08:00:00').toISOString().slice(0,19).replace('T',' '),default_date_deadline:new Date(this.state.day+'T17:00:00').toISOString().slice(0,19).replace('T',' '),default_company_id:this.state.data.company.id,
            default_picking_type_id:this.state.data.picking_type,...(bom?{default_bom_id:bom.id,default_product_id:bom.product_id,default_product_qty:bom.qty}:{})}});}
    async openSelected(){const r=this.selected;if(!r)return;if(this.state.demo)this.state.detail=true;else await this.openRecord('mrp.production',r.id);}
    async openBom(b){this.state.recipeDetail=b;}
    async openNativeBom(b){this.state.recipeDetail=null;await this.openRecord('mrp.bom',b.id);}
    planRecipe(b){this.state.recipeDetail=null;this.newProduction(b);}
    createPreview(ev){ev.preventDefault();const f=this.state.form,b=this.previewBom;if(!b||Number(f.qty)<=0)return;
        if(f.due<=f.start){this.notification.add('Finish time must be after start time.',{type:'warning'});return;}
        const r={id:'demo'+Date.now(),reference:'MO/PREVIEW-'+String(this.state.preview.length+1).padStart(3,'0'),name:this.shortName(b.name),qty:Number(f.qty),unit:b.unit,
            owner:f.owner,start:f.start,end:f.due,due:f.due,stage:'planned',produced:0,bom_id:b.key,image_url:b.image_url,
            components:b.components.map((c,j)=>({...c,id:j,qty:c.qty*Number(f.qty)/b.batch,forecast:c.qty*Number(f.qty)/b.batch})),pickings:[],source:'CWHN/Pre-Production',destination:'CWHN/Stock'};
        this.state.preview.push(r);this.state.selected=r.id;this.state.modal=false;this.state.tab='today';this.notification.add('Preview plan created. No production data was changed.',{type:'success'});}
    async editSelected(){if(this.state.demo){this.state.detail=true;}else await this.openSelected();}
    advancePreview(){const r=this.selected;if(!r||!this.state.demo)return;r.stage={planned:'ready',waiting:'ready',ready:'progress',progress:'done',done:'done'}[r.stage];if(r.stage==='done')r.produced=r.qty;this.notification.add('Preview updated in Today and Schedule.',{type:'success'});}
    get advanceLabel(){return {planned:'Prepare materials',waiting:'Mark materials ready',ready:'Start production',progress:'Complete preview batch',done:'Completed'}[this.selected?.stage];}
    changePreviewOwner(ev){if(this.state.demo&&this.selected)this.selected.owner=ev.target.value;}

    // === INTERACTIVE REACT + @dnd-kit SCHEDULE ISLAND HANDLERS ===
    get scheduleRows(){return this.state.demo?this.state.preview:(this.state.data?.rows||[]);}
    get scheduleBoms(){return this.state.demo?this.state.boms:(this.state.data?.boms||[]);}
    get scheduleOwners(){
        if(this.state.demo)return this.owners.map((name,i)=>({id:i+1,name}));
        return this.state.data?.owners||[];
    }
    onScheduleViewMode = (mode) => {
        this.state.scheduleView = mode;
        this.state.scheduleRev++;
    };
    onScheduleNavigateDay = async (day, dateFrom, dateTo, nextMode = null) => {
        const rangeChanged = dateFrom !== this.state.dateFrom || dateTo !== this.state.dateTo;
        this.state.day = day;
        this.state.dateFrom = dateFrom;
        this.state.dateTo = dateTo;
        if (nextMode) this.state.scheduleView = nextMode;
        this.state.scheduleRev++;
        if (rangeChanged && !this.state.demo) {
            await this.load();
        }
    };
    onScheduleSelectBatch = (batch) => {
        this.state.selected = batch.id;
        this.state.detailOpen = true;
        this.state.scheduleRev++;
    };
    onScheduleReschedule = async (batchId, targetDay, startHour = null, ownerId = null, ownerName = null) => {
        if (this.state.demo) {
            const item = this.state.preview.find((r) => r.id === batchId);
            if (!item || item.stage === 'done') return;
            const curSh = startHour !== null ? startHour : (Number(this.clock(item.start).split(':')[0]) || 8);
            const pad = (n) => String(Math.floor(n)).padStart(2, '0');
            const shStr = `${pad(curSh)}:${pad((curSh % 1) * 60)}`;
            const ehStr = `${pad(Math.min(18, curSh + 2))}:${pad((curSh % 1) * 60)}`;
            item.start = `${targetDay}T${shStr}`;
            item.end = `${targetDay}T${ehStr}`;
            item.due = `${targetDay}T${ehStr}`;
            if (ownerName) item.owner = ownerName;
            this.state.scheduleRev++;
            this.notification.add(`Preview rescheduled to ${targetDay}`, { type: 'success' });
            return;
        }
        try {
            await this.orm.call('somot.production.plan', 'reschedule_order', [batchId, targetDay], {
                start_hour: startHour,
                owner_id: ownerId,
            });
            this.notification.add(`Batch rescheduled to ${targetDay}`, { type: 'success' });
            await this.load();
        } catch (e) {
            this.notification.add(e.data?.message || e.message || 'Could not reschedule batch', { type: 'danger' });
        }
    };
    onScheduleMoveStage = async (batchId, targetStage, qtyProduced = null) => {
        if (this.state.demo) {
            const item = this.state.preview.find((r) => r.id === batchId);
            if (!item) return;
            item.stage = targetStage;
            item.shortage = false;
            if (targetStage === 'done') item.produced = qtyProduced !== null ? Number(qtyProduced) : item.qty;
            else if (targetStage === 'progress' && !item.produced) item.produced = Math.round(item.qty * 0.4);
            this.state.scheduleRev++;
            this.notification.add(`Preview moved to ${this.stageLabel(item)}`, { type: 'success' });
            return;
        }
        try {
            const res = await this.orm.call('somot.production.plan', 'move_stage', [batchId, targetStage], {
                qty_produced: qtyProduced,
            });
            if (res?.action) {
                await this.action.doAction(res.action, { onClose: () => this.load() });
                return;
            }
            this.notification.add('Production batch status updated', { type: 'success' });
            await this.load();
        } catch (e) {
            this.notification.add(e.data?.message || e.message || 'Could not update batch stage', { type: 'danger' });
            throw e;
        }
    };
    onScheduleCreateBatchPlan = async (items) => {
        if (this.state.demo) {
            const pad = (n) => String(Math.floor(n)).padStart(2, '0');
            for (const spec of items) {
                const b = this.state.boms.find((x) => String(x.key || x.id) === String(spec.bom_id)) || this.state.boms[0];
                const sh = `${pad(spec.start_hour)}:${pad((spec.start_hour % 1) * 60)}`;
                const eh = `${pad(Math.min(19, spec.start_hour + (spec.duration_hours || 2)))}:${pad((spec.start_hour % 1) * 60)}`;
                this.state.preview.push({
                    id: 'demo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                    reference: 'MO/PLAN-' + String(this.state.preview.length + 1).padStart(3, '0'),
                    name: b ? this.shortName(b.name) : 'Batch',
                    qty: Number(spec.qty || 1),
                    unit: b?.unit || 'kg',
                    owner: spec.owner_name || this.owners[0],
                    owner_id: false,
                    start: `${spec.date}T${sh}`,
                    end: `${spec.date}T${eh}`,
                    due: `${spec.date}T${eh}`,
                    stage: 'planned',
                    shortage: false,
                    produced: 0,
                    bom_id: b?.key || b?.id,
                    image_url: b?.image_url || false,
                    components: (b?.components || []).map((c, j) => ({ ...c, id: j, qty: c.qty * Number(spec.qty || 1) / (b?.batch || 1), forecast: c.qty * Number(spec.qty || 1) / (b?.batch || 1) })),
                    pickings: [],
                    source: 'CWHN/Pre-Production',
                    destination: 'CWHN/Stock',
                });
            }
            this.state.scheduleRev++;
            this.notification.add(`Generated ${items.length} preview draft batch(es).`, { type: 'success' });
            return;
        }
        try {
            const res = await this.orm.call('somot.production.plan', 'create_batch_plan', [items], {});
            this.notification.add(`Scheduled ${res.created_count} Draft production batch(es).`, { type: 'success' });
            await this.load();
        } catch (e) {
            this.notification.add(e.data?.message || e.message || 'Could not generate batches', { type: 'danger' });
            throw e;
        }
    };
    onScheduleCopyPeriod = async (sourceFrom, sourceTo, targetStart) => {
        if (this.state.demo) {
            const src = this.state.preview.filter((r) => {
                const d = (r.start || '').slice(0, 10);
                return d >= sourceFrom && d <= sourceTo;
            });
            if (!src.length) {
                this.notification.add('No preview orders found in that source period.', { type: 'warning' });
                return;
            }
            const toMs = (s) => new Date(s + 'T12:00:00').getTime();
            const deltaDays = Math.round((toMs(targetStart) - toMs(sourceFrom)) / 86400000);
            const items = src.map((r) => {
                const dt = new Date((r.start || '').slice(0, 10) + 'T12:00:00');
                dt.setDate(dt.getDate() + deltaDays);
                const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                const sh = Number(this.clock(r.start).split(':')[0]) || 8;
                return { bom_id: r.bom_id, qty: r.qty, date: iso, start_hour: sh, duration_hours: 2, owner_name: r.owner };
            });
            await this.onScheduleCreateBatchPlan(items);
            return;
        }
        try {
            const res = await this.orm.call('somot.production.plan', 'copy_period_plan', [sourceFrom, sourceTo, targetStart], {});
            this.notification.add(
                res.created_count ? `Copied ${res.created_count} Draft batch(es) into schedule.` : 'No orders with BOMs found in that source window.',
                { type: res.created_count ? 'success' : 'warning' }
            );
            await this.load();
        } catch (e) {
            this.notification.add(e.data?.message || e.message || 'Could not copy schedule', { type: 'danger' });
            throw e;
        }
    };
    onScheduleConfirmRange = async (dateFrom, dateTo) => {
        if (this.state.demo) {
            let n = 0;
            for (const r of this.state.preview) {
                const d = (r.start || '').slice(0, 10);
                if (r.stage === 'planned' && d >= dateFrom && d <= dateTo) {
                    r.stage = 'ready';
                    n++;
                }
            }
            this.state.scheduleRev++;
            this.notification.add(`Confirmed ${n} preview batch(es).`, { type: 'success' });
            return;
        }
        try {
            const res = await this.orm.call('somot.production.plan', 'confirm_range', [dateFrom, dateTo], {});
            this.notification.add(`Confirmed ${res.confirmed_count} planned manufacturing order(s).`, { type: 'success' });
            await this.load();
        } catch (e) {
            this.notification.add(e.data?.message || e.message || 'Could not confirm orders', { type: 'danger' });
        }
    };
    onScheduleRefresh = () => this.load();
    onScheduleToggleDemo = () => {
        this.toggleDemo();
        this.state.scheduleRev++;
    };
    get workspaceTitle() {
        return { today: 'Production Plan', schedule: 'Production Schedule', boms: 'BOM Library' }[this.state.tab] || 'Production Plan';
    }
    get previousPageName() {
        const crumbs = this.env.config?.breadcrumbs || [];
        return crumbs.length >= 2 ? (crumbs[crumbs.length - 2]?.name || '') : '';
    }
    toggleSidebar = () => {
        this.env.bus.trigger('SOMOT:SECONDARY:TOGGLE');
    };
    goBack = () => {
        const crumbs = this.env.config?.breadcrumbs || [];
        if (crumbs.length >= 2 && this.env.config?.historyBack) {
            return this.env.config.historyBack();
        }
        if (window.history.length > 1) {
            window.history.back();
            return;
        }
        return this.action.doAction('somot_cwh_dashboard.action_pantry_today');
    };
}
registry.category('actions').add('somot_cwh_dashboard.production_plan',ProductionPlan);

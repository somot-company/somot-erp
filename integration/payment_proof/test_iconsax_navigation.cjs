const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const base=path.join(__dirname,'../../custom-addons/somot_theme/static/src');
 const source=fs.readFileSync(base+'/iconsax.js','utf8');
 const {iconsaxIcon}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const meta=JSON.parse(fs.readFileSync(base+'/img/iconsax/SOURCES.json','utf8'));
 for(const name of [...Object.keys(meta.aliases),'unknown'])for(const active of [false,true]){
  const url=iconsaxIcon(name,active);assert(url.includes(active?'/bold/':'/twotone/'));
  const file=path.join(base,url.split('/static/src/')[1].split('?')[0]);const svg=fs.readFileSync(file,'utf8');
  assert(svg.includes('<svg'));assert(!/<script|https?:|onload=/.test(svg.replace('http://www.w3.org/2000/svg','')));
 }
 assert(fs.readFileSync(base+'/img/iconsax/twotone/chart.svg','utf8').includes('opacity="0.4"'));
 for(const file of fs.readdirSync(base+'/img/iconsax/twotone')){const widths=[...fs.readFileSync(base+'/img/iconsax/twotone/'+file,'utf8').matchAll(/stroke-width="([^"]+)"/g)];assert(widths.every(m=>m[1]==='2'));}
 assert(iconsaxIcon('chat',false).includes('/twotone/sms.svg'));assert(iconsaxIcon('chat',true).includes('/bold/sms.svg')); 
 const nav=fs.readFileSync(base+'/secondary_nav.js','utf8');
 // The sidebar now marks the current app and page itself instead of the enclosing group.
 const body=nav.match(/^ isCurrent\(item\)\s*\{([\s\S]*?)\n \}/m)[1];const isCurrent=new Function('item',body);
 const at=(id,selected=0)=>({state:{revision:0,selected},action:{currentController:id?{action:{id}}:null}});
 assert.equal(isCurrent.call(at(640),{id:1,actionID:640}),true);assert.equal(isCurrent.call(at(640),{id:1,actionID:641}),false);
 assert.equal(isCurrent.call(at(null,7),{id:7,actionID:640}),true);
 const tpl=fs.readFileSync(base+'/secondary_nav.xml','utf8');
 for(const row of ['app','item'])assert(tpl.includes(`t-att-aria-current="${row}.isCurrent ? 'page' : undefined"`));
 for(const slug of ['bold','regular'])assert(fs.existsSync(base+'/img/sf-nav/'+slug));
 console.log('PASS Iconsax semantic mapping, active variants, TwoTone alpha and local safe SVG assets');
})();

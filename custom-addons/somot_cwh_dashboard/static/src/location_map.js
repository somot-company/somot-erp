/** @odoo-module **/
import { Component,onMounted,onWillUnmount,useEffect,useRef,useState } from "@odoo/owl";
import { loadJS,loadCSS } from "@web/core/assets";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
export function locationSummary(data,location){
 const financial=data.salesDistribution;
 if(financial){const row=financial.customers.find(c=>c.id===location.partnerId||c.name===location.name);return {financial:true,demo:financial.demo,selected:row?.id===financial.selected,outside:!location.warehouse&&!row,count:location.warehouse?financial.orders:row?.orderCount||0,share:row?.share,value:location.warehouse?financial.total:row?.value};}
 const outside=!location.warehouse&&!!data.selectedBranchId&&data.selectedBranchId!==location.id;
 const row=(data.topBranches||[]).find(b=>b.id===location.partnerId);
 return {outside,count:location.warehouse?Number(data.metrics.find(m=>m.key==='orders')?.value||0):row?.count||0,delivered:location.warehouse?data.flow.find(m=>m.key==='delivered')?.count||0:row?.delivered||0,value:location.warehouse?data.metrics.find(m=>m.key==='revenue')?.value:row?.display};
}
export class CwhLocationMap extends Component {
 static template="somot_cwh_dashboard.LocationMap";
 static props={data:Object,onOpenLocation:Function,onSelectLocation:{type:Function,optional:true}};
 setup(){this.host=useRef('map');this.state=useState({error:''});this.dead=false;
 onMounted(()=>{this.observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))this.initialize();},{threshold:.05});this.observer.observe(this.host.el);});
 useEffect(()=>{if(this.map)this.renderMarkers();},()=>[this.props.data]);
 onWillUnmount(()=>{this.dead=true;this.observer?.disconnect();this.resize?.disconnect();this.map?.remove();});}
 async initialize(){if(this.map||this.loading||this.dead)return;this.loading=true;
 try{await Promise.all([loadCSS('/somot_cwh_dashboard/static/lib/leaflet/leaflet.css'),loadJS('/somot_cwh_dashboard/static/lib/leaflet/leaflet.js')]);if(this.dead)return;
 this.L=window.L;const isHud=typeof window!=="undefined"&&window.innerWidth>=768&&!!this.host.el.closest(".cwh-distribution");this.map=this.L.map(this.host.el,{scrollWheelZoom:false,zoomControl:false});this.L.control.zoom({position:isHud?"topright":"topleft"}).addTo(this.map);this.markers=this.L.layerGroup().addTo(this.map);this.setStyle();this.renderMarkers();this.fitAll();this.observer.disconnect();this.resize=new ResizeObserver(()=>{if(!this.dead)this.map.invalidateSize({pan:false});});this.resize.observe(this.host.el);
 }catch{if(!this.dead)this.state.error='Unable to load the map. Please refresh to try again.';}finally{this.loading=false;}}
 setStyle(){if(!this.map)return;this.state.error='';this.tileErrors=0;if(this.tiles)this.tiles.remove();
 const key=this.props.data.mapConfiguration.key;
 this.tiles=this.L.tileLayer('https://maps.geoapify.com/v1/tile/positron/{z}/{x}/{y}.png?apiKey='+encodeURIComponent(key),{maxZoom:20,attribution:'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> | © <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(this.map);
 this.tiles.on('tileerror',()=>{if(++this.tileErrors>=3&&!this.dead)this.state.error='Map tiles could not load. Check the connection or map configuration.';});}
 renderMarkers(){const {data}=this.props;this.markers.clearLayers();for(const location of data.mapConfiguration.locations){
 const summary=locationSummary(data,location),pin=document.createElement('span');pin.className='sm-map-pin '+(location.warehouse?'is-warehouse':'')+(summary.selected?' is-selected':'');
 if(location.warehouse){pin.textContent='W';}else{const logo=document.createElement('img');logo.src='/somot_theme/static/src/img/logo-gold.png';logo.alt='';pin.append(logo);}
 const icon=this.L.divIcon({className:'sm-map-marker',html:pin,iconSize:[44,44],iconAnchor:[22,44],popupAnchor:[0,-44]});
 const popup=document.createElement('div');popup.className='sm-map-popup';const name=document.createElement('strong');name.textContent=location.warehouse?'Warehouse / Pantry':location.name;popup.append(name);
 const status=document.createElement('p');status.textContent=summary.outside?'Outside selected branch filter':summary.financial?summary.count+' orders'+(summary.share!=null?' · '+summary.share+'% of sales':'')+(summary.demo?' · UI demo':''):summary.count+' orders · '+summary.delivered+' delivered';popup.append(status);
 if(!summary.outside&&summary.value){const amount=document.createElement('p');amount.className='sm-map-value';amount.textContent=dashboardMoney(summary.value);popup.append(amount);}
 if(!summary.outside&&!summary.demo){const button=document.createElement('button');button.type='button';button.textContent='View orders ↗';button.addEventListener('click',()=>this.props.onOpenLocation(location));popup.append(button);}
 const marker=this.L.marker([location.lat,location.lng],{icon,title:location.name,alt:location.name,keyboard:true}).addTo(this.markers).bindPopup(popup);
 const tooltip=document.createElement('span');tooltip.textContent=location.warehouse?'Warehouse / Pantry':location.name;marker.on('click',()=>this.props.onSelectLocation?.(location));if(summary.selected)marker.openPopup();marker.bindTooltip(tooltip,{direction:'top',offset:[0,-40]});}}
 fitAll(){if(!this.map)return;const points=this.props.data.mapConfiguration.locations.map(p=>[p.lat,p.lng]);if(!points.length)return;const isHud=typeof window!=="undefined"&&window.innerWidth>=768&&!!this.host.el?.closest(".cwh-distribution");this.map.fitBounds(points,isHud?{paddingTopLeft:[300,44],paddingBottomRight:[44,64],maxZoom:14,animate:false}:{padding:[40,40],maxZoom:14,animate:false});}
}

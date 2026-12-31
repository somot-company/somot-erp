/** @odoo-module **/
import { whenChartVisible } from "./chart_visibility";
import { Component, useRef, useEffect, useState, onWillUnmount, xml } from "@odoo/owl";
import { loadJS } from "@web/core/assets";
export class RevenueBarChart extends Component {
 static props={variant:{type:String,optional:true},days:Array,currency:String,placeholders:{type:Boolean,optional:true},hideNotes:{type:Boolean,optional:true},stretch:{type:Boolean,optional:true}};
 static template=xml`<div class="sm-revenue-chart"><div t-ref="chart" t-att-class="props.stretch?'sm-chart-fill':''" t-att-style="props.stretch?'min-height:260px':'min-height:300px'"/><p t-if="state.failed" role="status">Chart could not load. Refresh to retry.</p></div>`;
 setup(){this.host=useRef("chart");this.state=useState({failed:false});this.revision=0;useEffect(()=>{const rev=++this.revision,host=this.host.el;
  host.classList.toggle("sm-chart-light", Boolean(host.closest(".sm-luma-workspace")));
  const stop=whenChartVisible(host,()=>loadJS("/somot_cash_dashboard/static/lib/movement-chart/movement-chart.js?v=358319fd664c").then(()=>{if(rev!==this.revision||!host.isConnected)return;this.runtime=window.SomotMovementChart;this.runtime.render(host,{kind:"revenue",variant:this.props.variant,currency:this.props.currency,placeholders:this.props.placeholders||false,hideNotes:this.props.hideNotes||false,days:this.props.days.map(d=>({...d}))});this.state.failed=false;}).catch(()=>{if(rev===this.revision)this.state.failed=true;}));return stop;},()=>[this.props.variant,JSON.stringify(this.props.days),this.props.currency,this.props.placeholders,this.props.hideNotes]);onWillUnmount(()=>{++this.revision;if(this.runtime&&this.host.el)this.runtime.unmount(this.host.el);});}
}

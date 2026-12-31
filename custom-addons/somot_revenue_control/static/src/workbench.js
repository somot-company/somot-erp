/** @odoo-module **/
import { Component, onWillStart, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { SomotSelect } from "@somot_theme/reui_select";
export class RevenueWorkbench extends Component {
 static template = "somot_revenue_control.Workbench";
 static components = { SomotCalendarPicker, SomotSelect };
 static props = ["*"];
 setup() {
  this.orm=useService("orm"); this.action=useService("action"); this.notification=useService("notification");
  this.state=useState({rows:[],branches:[],total:0,offset:0,selected:0,detail:null,busy:false,loading:true,error:"",kind:"transfer",query:"",branch:"",status:"waiting",start:"",end:"",bankQuery:"",allDates:false});
  this.onSourceDateRange = async ({ from, to }) => {
   this.state.start = from || "";
   this.state.end = to || "";
   await this.load();
  };
  const scope=this.props.action?.params || {};
  if(scope.branch_id)this.state.branch=String(scope.branch_id);
  if(scope.date){this.state.start=scope.date;this.state.end=scope.date;}
  this.requestId=0;
  onWillStart(()=>this.load());
 }
 isBranchSelected(id){return String(id) === String(this.state.branch);}
 get kindOptions(){return [{value:"transfer",label:"Dine-in Bank Transfers"},{value:"settlement",label:"Cash / Card / Delivery"}];}
 get branchOptions(){return [{value:"",label:"All branches"},...(this.state.branches||[]).map(b=>({value:String(b.id),label:b.name}))];}
 get statusOptions(){return [{value:"waiting",label:"Not received"},{value:"progress",label:"In progress / Partial"},{value:"linked",label:"Fully linked"},{value:"all",label:"All sources"}];}
 get pageEnd(){return Math.min(this.state.offset+50,this.state.total);}
 get sourceModel(){return this.state.kind === "transfer" ? "somot.revenue.receipt" : "somot.revenue.expectation";}
 async filterChanged(field,value){this.state[field]=value;if(field === "kind"){this.state.selected=0;this.state.detail=null;}await this.load();}
 money(value) {return new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(value);}
 async load(offset=0,keep=false) {
  const token=++this.requestId; this.state.loading=true; this.state.error="";
  try {
   const s=this.state; if(s.start && s.end && s.start > s.end){throw new Error("End date must be on or after start date.");} const result=await this.orm.call(this.sourceModel,"workbench_sources",[],{filters:{query:s.query,branch:s.branch,status:s.status,start:s.start,end:s.end},offset});
   if(token!==this.requestId)return;
   Object.assign(this.state,result);
   const id=keep&&s.selected?s.selected:result.rows[0]?.id;
   if(id) await this.select(id); else {this.state.selected=0;this.state.detail=null;}
  } catch(e){this.state.error=e.message||"Unable to load sources.";} finally {if(token===this.requestId)this.state.loading=false;}
 }
 async select(id) {
  this.state.selected=id; const selected=id; const model=this.sourceModel; const token=(this.detailRequest||0)+1; this.detailRequest=token;
  this.state.detail=null;
  try {const detail=await this.orm.call(this.sourceModel,"workbench_detail",[[id]],{query:this.state.bankQuery,all_dates:this.state.allDates});if(this.state.selected===selected && this.sourceModel===model && this.detailRequest===token)this.state.detail=detail;}
  catch(e){this.state.error=e.message||"Unable to load bank transactions.";}
 }
 async search(event){event.preventDefault();await this.load();}
 async bankSearch(event){event.preventDefault();if(this.state.selected)await this.select(this.state.selected);}
 async mutate(method,id) {
  if(this.state.busy)return;this.state.busy=true;this.state.error="";
  try {await this.orm.call(this.sourceModel,method,[[this.state.selected],id]);await this.load(this.state.offset,true);}
  catch(e){this.state.error=e.message||"The action could not be completed. Refresh and try again.";}
  finally{this.state.busy=false;}
 }
 openSource(){this.action.doAction({type:"ir.actions.act_window",res_model:this.sourceModel,res_id:this.state.selected,views:[[false,"form"]],target:"new"});}
 openBankEntry(id){this.action.doAction({type:"ir.actions.act_window",res_model:"account.bank.statement.line",res_id:id,views:[[false,"form"]],target:"new"});}
}
registry.category("actions").add("somot_revenue_workbench",RevenueWorkbench);

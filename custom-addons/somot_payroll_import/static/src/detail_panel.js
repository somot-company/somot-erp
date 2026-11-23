/** @odoo-module **/
import { useState, onWillUnmount, useEffect } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { X2ManyField, x2ManyField } from "@web/views/fields/x2many/x2many_field";
import { formatFloat } from "@web/views/fields/formatters";
const FIELDS=['employee_name','employee_code','company_id','basic','source_gross','allowance','overtime','night','night_ot','holiday','adjustment','tardiness','half_day','undertime','absent','sss','philhealth','pagibig','withholding','authority_deduct','unearned_allowance','cash_advance','sss_er','philhealth_er','pagibig_er','wd_regular_amount','thirteenth_accrued','thirteenth_paid','gross','deductions','net','difference','issue','raw_details'];
export class PayrollDetailTable extends X2ManyField {
 static template="somot_payroll_import.DetailTable";
 setup(){
  super.setup();this.orm=useService('orm');this.panel=useState({id:null,data:null,busy:false,error:''});this.detailRequest=0;
  onWillUnmount(()=>this.detailRequest++);
  useEffect(()=>{const ids=this.list.records.map(r=>r.resId);if(this.panel.id && !ids.includes(this.panel.id)){this.detailRequest++;this.panel.id=null;this.panel.data=null;}},()=>[this.list.records.map(r=>r.resId).join(',')]);
 }
 async openRecord(record){
  if(!record.resId)return;const request=++this.detailRequest;this.panel.id=record.resId;this.panel.data=null;this.panel.error='';this.panel.busy=true;
  try{const [data]=await this.orm.read('somot.payroll.preview.line',[record.resId],FIELDS,{context:this.props.context});if(request===this.detailRequest)this.panel.data=data;}
  catch(error){if(request===this.detailRequest)this.panel.error='Unable to load this payroll row. Check company selection and payroll access.';}
  finally{if(request===this.detailRequest)this.panel.busy=false;}
 }
 closePanel(){this.detailRequest++;this.panel.id=null;this.panel.data=null;this.panel.error='';this.panel.busy=false;}
 get sections(){
  const d=this.panel.data;if(!d)return [];
  const row=(label,key)=>({label,value:d[key]||0,key});
  return [
   {key:'earnings',title:'Earnings',note:'HR Gross Pay already includes attendance adjustments. Other earnings are included in the period total.',rows:[row('HR Basic Pay (reference)','basic'),row('HR Gross Pay after attendance','source_gross'),row('Allowances','allowance'),row('Adjusted Earnings','adjustment'),row('Period Earnings','gross')]},
   {key:'premiums',title:'Premiums (reference)',note:'Already included in HR Gross Pay; not added again.',rows:[row('Overtime','overtime'),row('Night Differential','night'),row('Night Differential OT','night_ot'),row('Holiday Pay','holiday')]},
   {key:'attendance',title:'Attendance (reference)',note:'Already reflected in HR Gross Pay. These amounts are not deducted a second time.',rows:[row('Tardiness','tardiness'),row('Undertime','undertime'),row('Absent','absent'),row('Half Day','half_day')]},
   {key:'deductions',title:'Employee Deductions',rows:[row('SSS — employee','sss'),row('PhilHealth — employee','philhealth'),row('Pag-IBIG — employee','pagibig'),row('Withholding Tax','withholding'),row('Authority To Deduct','authority_deduct'),row('Unearned Allowances','unearned_allowance'),row('Cash Advance','cash_advance'),row('Total Deductions','deductions')]},
   {key:'employer',title:'Employer Contributions',note:'Source amounts only. EC is not calculated in this preview.',rows:[row('SSS — employer','sss_er'),row('PhilHealth — employer','philhealth_er'),row('Pag-IBIG — employer','pagibig_er')]},
   {key:'thirteenth',title:'13th Month',note:'Accrual for this period = WD Regular Amount ÷ 12. This is separate from Net Pay.',rows:[row('WD Regular Amount','wd_regular_amount'),row('Period Accrual','thirteenth_accrued')]}
  ];
 }
 money(value){return '₱\u00a0'+formatFloat(value||0,{digits:[16,2],trailingZeros:true});}
 get expectedNet(){const d=this.panel.data;return d?(d.net||0)+(d.difference||0):0;}
 get paidProvided(){try{return Object.hasOwn(JSON.parse(this.panel.data?.raw_details||'{}'),'13th Month Paid');}catch{return false;}}
}
registry.category('fields').add('somot_payroll_detail_table',{...x2ManyField,component:PayrollDetailTable});

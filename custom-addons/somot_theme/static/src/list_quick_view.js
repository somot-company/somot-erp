/** @odoo-module **/
import { useState, onWillUnmount } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { useService } from "@web/core/utils/hooks";
import { ListRenderer } from "@web/views/list/list_renderer";
import { formatMonetary } from "@web/views/fields/formatters";
const SPECS={
 "sale.order":{lines:"order_line",model:"sale.order.line",qty:"product_uom_qty"},
 "purchase.order":{lines:"order_line",model:"purchase.order.line",qty:"product_qty"},
 "account.move":{lines:"invoice_line_ids",model:"account.move.line",qty:"quantity"},
};
patch(ListRenderer.prototype,{
 setup(){super.setup(...arguments);this.smPreviewOrm=useService("orm");this.smQuickView=useState({key:null,loading:false,error:null,data:null});this.smPreviewRequest=0;onWillUnmount(()=>{this.smPreviewRequest++;});},
 smCanQuickView(record){return !(record.resModel==="account.move"&&record.data.move_type==="entry")&&!this.env.inDialog&&this.props.list.model.root===this.props.list&&!this.props.archInfo.noOpen&&(!!SPECS[record.resModel]||record.resModel==="account.bank.statement.line");},
 async onCellClicked(record,column,ev,newWindow){
  if(this.smCanQuickView(record)&&!newWindow&&!ev.target.special_click&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.target.closest("button,input,a,select,textarea,[role='button']")&&!this.props.list.selection.length&&!this.editedRecord&&!this.isInlineEditable(record)){
   return this.smToggleQuickView(record);
  }
  return super.onCellClicked(...arguments);
 },
 smCloseQuickView(){this.smPreviewRequest++;this.smQuickView.key=null;this.smQuickView.data=null;},
 smOpenFull(record){return this.props.openRecord(record,{newWindow:false});},
 smMoney(value,currency){return formatMonetary(value,{currencyId:currency});},
 async smToggleQuickView(record){
  if(this.smQuickView.key===record.id){this.smCloseQuickView();return;}
  const request=++this.smPreviewRequest;
  Object.assign(this.smQuickView,{key:record.id,loading:true,error:null,data:null});
  try{
   const context=this.props.list.context;
   let data;
   if(record.resModel==="account.bank.statement.line"){
    const [bank]=await this.smPreviewOrm.read(record.resModel,[record.resId],["move_id","company_id"],{context});
    const [company]=await this.smPreviewOrm.read("res.company",[bank.company_id[0]],["currency_id"],{context});
    const [move]=await this.smPreviewOrm.read("account.move",[bank.move_id[0]],["line_ids"],{context});
    const lines=await this.smPreviewOrm.read("account.move.line",move.line_ids.slice(0,50),["account_id","partner_id","name","debit","credit"],{context});
    data={kind:"ledger",currency:company.currency_id?.[0],lines:lines.map(x=>({id:x.id,name:x.name,account:x.account_id?.[1]||"",partner:x.partner_id?.[1]||"",debit:x.debit,credit:x.credit})),more:move.line_ids.length>50};
   }else{
    const spec=SPECS[record.resModel];
    const [doc]=await this.smPreviewOrm.read(record.resModel,[record.resId],[spec.lines,"currency_id","amount_untaxed","amount_tax","amount_total"],{context});
    const ids=doc[spec.lines];
    const lines=await this.smPreviewOrm.read(spec.model,ids.slice(0,50),["name",spec.qty,"price_unit","price_subtotal","display_type"],{context});
    data={kind:"items",currency:doc.currency_id?.[0],untaxed:doc.amount_untaxed,tax:doc.amount_tax,total:doc.amount_total,more:ids.length>50,
     lines:lines.filter(x=>!x.display_type||x.display_type==="product").map(x=>({id:x.id,name:x.name,qty:x[spec.qty],price:x.price_unit,subtotal:x.price_subtotal}))};
   }
   if(request===this.smPreviewRequest)this.smQuickView.data=data;
  }catch(error){if(request===this.smPreviewRequest)this.smQuickView.error="Could not load this preview. Open details to review the document.";}
  finally{if(request===this.smPreviewRequest)this.smQuickView.loading=false;}
 }
});

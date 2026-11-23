/** @odoo-module **/
import { Component, xml, useExternalListener } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
class ProofCardActions extends Component {
 static template=xml`<span class="d-none"/>`;
 setup(){
  this.orm=useService("orm");this.action=useService("action");
  useExternalListener(document,"click",async ev=>{
   const link=ev.target.closest?.('a[href*="proof_edit=1"]');if(!link)return;
   const url=new URL(link.href,location.href);
   const match=url.pathname.match(/^\/odoo\/somot\.payment\.proof\/(\d+)$/);
   if(!match||url.origin!==location.origin)return;
   ev.preventDefault();ev.stopPropagation();
   if(this.opening)return;this.opening=true;
   try{await this.action.doAction(await this.orm.call("somot.payment.proof","action_quick_edit",[[Number(match[1])]]));}
   finally{this.opening=false;}
  },{capture:true});
 }
}
registry.category("main_components").add("somot_payment_proof.card_actions",{Component:ProofCardActions});

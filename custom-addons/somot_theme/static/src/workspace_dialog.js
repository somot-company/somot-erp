/** @odoo-module **/
import { useState } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { Dialog } from "@web/core/dialog/dialog";
import { ActionDialog } from "@web/webclient/actions/action_dialog";
const workspaceProp={type:Boolean,optional:true};
Dialog.props={...Dialog.props,somotWorkspace:workspaceProp,somotModel:{type:String,optional:true}};
ActionDialog.props={...ActionDialog.props,somotWorkspace:workspaceProp,somotModel:{type:String,optional:true}};
patch(Dialog.prototype,{
 setup(){super.setup(...arguments);this.somotDialogState=useState({expanded:false});},
 get somotCompactDialog(){const model=this.props.somotModel || this.props.actionProps?.resModel || this.props.actionProps?.action?.res_model || '';return /(^|[._])(wizard|import|upload)([._]|$)/.test(model) || ['somot.revenue.firebase.sync','account.payment.register','account.move.reversal','sale.advance.payment.inv','stock.backorder.confirmation','stock.immediate.transfer'].includes(model);},
 get somotWorkspaceEligible(){return Boolean(this.props.header && this.props.size!=='sm' && (this.props.somotWorkspace || this.props.actionType==='ir.actions.act_window'));},
 get contentStyle(){if(this.somotWorkspaceEligible && this.somotDialogState?.expanded)return 'top:0px;left:0px;';return super.contentStyle;},
 somotToggleWorkspace(){this.somotDialogState.expanded=!this.somotDialogState.expanded;if(this.position){this.position.left=0;this.position.top=0;}}
});

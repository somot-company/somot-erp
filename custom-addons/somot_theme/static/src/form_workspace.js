/** @odoo-module **/
import { useState, useSubEnv, onMounted, onPatched, onWillUnmount } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { FormController } from "@web/views/form/form_controller";
let headerPortalSequence=0;
patch(FormController.prototype,{
 setup(){super.setup(...arguments);this.somotFormWorkspace=useState({expanded:true});this.somotHeaderPortalId="sm-form-header-"+(++headerPortalSequence);this.somotHeaderPortal=useState({target:null});
  useSubEnv({somotHeaderTarget:this.somotWorkspaceFormEligible?"#"+this.somotHeaderPortalId:null,somotHeaderPortal:this.somotHeaderPortal});
  const refreshTarget=()=>{const selector=this.somotWorkspaceFormEligible&&document.getElementById(this.somotHeaderPortalId)?"#"+this.somotHeaderPortalId:null;if(this.somotHeaderPortal.target!==selector)this.somotHeaderPortal.target=selector;};
  onMounted(refreshTarget);onPatched(refreshTarget);onWillUnmount(()=>{this.somotHeaderPortal.target=null;});},
 get somotWorkspaceFormEligible(){return !this.env.inDialog && !this.env.parentController && !this.env.exposeController && this.props.display?.controlPanel !== false && this.props.resModel !== 'account.bank.statement.line' && ['web.FormView','somot_petty_cash.WorksheetForm','somot_petty_cash.AuditForm'].includes(this.constructor.template);},
 get className(){return {...super.className,'somot-form-workspace':this.somotWorkspaceFormEligible,'somot-form-workspace-expanded':this.somotWorkspaceFormEligible && Boolean(this.somotFormWorkspace?.expanded)};},
 get somotWorkspaceFormTitle(){return this.model.root.data.display_name || this.model.root.data.name || this.env.config.getDisplayName?.() || this.props.resModel;},
 somotToggleFormWorkspace(){this.somotFormWorkspace.expanded=!this.somotFormWorkspace.expanded;},
 somotBackFromWorkspace(){return this.env.config.historyBack();}
});

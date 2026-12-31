/** @odoo-module **/
import { useState, useSubEnv, onMounted, onPatched, onWillUnmount } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { FormController } from "@web/views/form/form_controller";
import { ControlPanel } from "@web/search/control_panel/control_panel";

let headerPortalSequence = 0;

patch(ControlPanel.prototype, {
    setup() {
        super.setup(...arguments);
        if (this.env.somotFocusPortal) {
            this.somotFocusPortal = useState(this.env.somotFocusPortal);
        }
    },
});

patch(FormController.prototype, {
    setup() {
        super.setup(...arguments);
        const seq = ++headerPortalSequence;
        this.somotHeaderPortalId = "sm-form-header-" + seq;
        this.smMorePopoverId = "sm-form-more-pop-" + seq;
        this.smMoreActionsId = "sm-form-more-actions-" + seq;
        this.smMoreSmartId = "sm-form-more-smart-" + seq;
        this.smFocusStatusId = "sm-form-status-" + seq;
        this.smFocusGearId = "sm-form-gear-" + seq;

        this.somotHeaderPortal = useState({ target: null });
        this.somotMorePortal = useState({ actionsTarget: null, smartTarget: null });
        this.somotFocusPortal = useState({ statusTarget: null, gearTarget: null });

        useSubEnv({
            somotHeaderTarget: this.somotWorkspaceFormEligible ? "#" + this.somotHeaderPortalId : null,
            somotHeaderPortal: this.somotHeaderPortal,
            somotMorePortal: this.somotMorePortal,
            somotFocusForm: this.somotWorkspaceFormEligible,
            somotFocusPortal: this.somotFocusPortal,
        });

        const refreshTargets = () => {
            const eligible = this.somotWorkspaceFormEligible;
            const hSel =
                eligible && document.getElementById(this.somotHeaderPortalId)
                    ? "#" + this.somotHeaderPortalId
                    : null;
            if (this.somotHeaderPortal.target !== hSel) {
                this.somotHeaderPortal.target = hSel;
            }
            const aSel =
                eligible && document.getElementById(this.smMoreActionsId)
                    ? "#" + this.smMoreActionsId
                    : null;
            if (this.somotMorePortal.actionsTarget !== aSel) {
                this.somotMorePortal.actionsTarget = aSel;
            }
            const sSel =
                eligible && document.getElementById(this.smMoreSmartId)
                    ? "#" + this.smMoreSmartId
                    : null;
            if (this.somotMorePortal.smartTarget !== sSel) {
                this.somotMorePortal.smartTarget = sSel;
            }
            const stSel =
                eligible && document.getElementById(this.smFocusStatusId)
                    ? "#" + this.smFocusStatusId
                    : null;
            if (this.somotFocusPortal.statusTarget !== stSel) {
                this.somotFocusPortal.statusTarget = stSel;
            }
            const gSel =
                eligible && document.getElementById(this.smFocusGearId)
                    ? "#" + this.smFocusGearId
                    : null;
            if (this.somotFocusPortal.gearTarget !== gSel) {
                this.somotFocusPortal.gearTarget = gSel;
            }
        };

        onMounted(refreshTargets);
        onPatched(refreshTargets);
        onWillUnmount(() => {
            this.somotHeaderPortal.target = null;
            this.somotMorePortal.actionsTarget = null;
            this.somotMorePortal.smartTarget = null;
            this.somotFocusPortal.statusTarget = null;
            this.somotFocusPortal.gearTarget = null;
        });
    },

    get somotWorkspaceFormEligible() {
        return (
            !this.env.inDialog &&
            !this.env.parentController &&
            !this.env.exposeController &&
            this.props.display?.controlPanel !== false &&
            this.props.resModel !== "account.bank.statement.line" &&
            [
                "web.FormView",
                "somot_petty_cash.WorksheetForm",
                "somot_petty_cash.AuditForm",
            ].includes(this.constructor.template)
        );
    },

    get className() {
        return {
            ...super.className,
            "somot-form-workspace": this.somotWorkspaceFormEligible,
        };
    },

    get somotWorkspaceFormTitle() {
        return (
            this.model.root.data.display_name ||
            this.model.root.data.name ||
            this.env.config.getDisplayName?.() ||
            this.props.resModel
        );
    },

    get somotPreviousPageName() {
        const crumbs = this.env.config?.breadcrumbs || [];
        if (crumbs.length >= 2) {
            return crumbs[crumbs.length - 2]?.name || "";
        }
        return "";
    },

    somotToggleSidebar() {
        this.env.bus.trigger("SOMOT:SECONDARY:TOGGLE");
    },

    somotBackFromWorkspace() {
        return this.env.config.historyBack();
    },

    smOnMorePopoverClick(ev) {
        if (ev?.target?.closest?.("button")) {
            const popId = this.smMorePopoverId;
            requestAnimationFrame(() => {
                const el = document.getElementById(popId);
                if (el && typeof el.hidePopover === "function") {
                    try {
                        el.hidePopover();
                    } catch {
                        // Ignore if already closed
                    }
                }
            });
        }
    },
});

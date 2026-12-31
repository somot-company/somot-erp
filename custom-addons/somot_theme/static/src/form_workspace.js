/** @odoo-module **/
import { useState, useSubEnv, onMounted, onPatched, onWillRender, onWillUnmount, toRaw } from "@odoo/owl";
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

        this.somotHeaderPortal = useState({ target: null, phone: false });
        this.somotMorePortal = useState({ actionsTarget: null, smartTarget: null });
        this.somotFocusPortal = useState({ statusTarget: null, gearTarget: null });

        useSubEnv({
            somotHeaderTarget: this.somotWorkspaceFormEligible ? "#" + this.somotHeaderPortalId : null,
            somotHeaderPortal: this.somotHeaderPortal,
            somotMorePortal: this.somotMorePortal,
            somotFocusForm: this.somotWorkspaceFormEligible,
            somotFocusPortal: this.somotFocusPortal,
        });

        // Switching between phone and desktop replaces every portal target. Drop the old
        // ones first, so nothing is mounted into an element that is about to disappear.
        let layoutChanged = false;
        onWillRender(() => {
            const header = toRaw(this.somotHeaderPortal);
            if (header.phone === this.somotPhoneForm) {
                return;
            }
            layoutChanged = true;
            header.phone = this.somotPhoneForm;
            header.target = null;
            Object.assign(toRaw(this.somotMorePortal), { actionsTarget: null, smartTarget: null });
            Object.assign(toRaw(this.somotFocusPortal), { statusTarget: null, gearTarget: null });
        });

        const refreshTargets = () => {
            const eligible = this.somotWorkspaceFormEligible;
            const hId = this.smDomId(this.somotHeaderPortalId);
            const hSel = eligible && document.getElementById(hId) ? "#" + hId : null;
            if (this.somotHeaderPortal.target !== hSel) {
                // The form body does not subscribe to this state, so redraw it with its new target.
                if (layoutChanged) {
                    layoutChanged = false;
                    this.render(true);
                }
                this.somotHeaderPortal.target = hSel;
            }
            const aId = this.smDomId(this.smMoreActionsId);
            const aSel = eligible && document.getElementById(aId) ? "#" + aId : null;
            if (this.somotMorePortal.actionsTarget !== aSel) {
                this.somotMorePortal.actionsTarget = aSel;
            }
            const sId = this.smDomId(this.smMoreSmartId);
            const sSel = eligible && document.getElementById(sId) ? "#" + sId : null;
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

    // Petty cash keeps its own toolbar, and embedded actions still need the native control panel.
    get somotPhoneForm() {
        return Boolean(
            this.env.isSmall &&
                this.somotWorkspaceFormEligible &&
                !this.env.config?.embeddedActions?.length &&
                this.constructor.template === "web.FormView"
        );
    },

    // Phone and desktop targets have different ids, so portals are rebuilt when the layout switches.
    smDomId(id) {
        return this.somotPhoneForm ? id + "-phone" : id;
    },

    get somotPhoneFormTitle() {
        return this.model.root.isNew ? "New" : this.somotWorkspaceFormTitle;
    },

    get somotRecordCount() {
        return this.env.config.pagerProps?.total || 0;
    },

    async somotStepRecord(step) {
        if (this.somotStepping) {
            return;
        }
        this.somotStepping = true;
        try {
            const { offset, limit, total, onUpdate } = toRaw(this.env.config.pagerProps);
            await onUpdate({ offset: (offset + step + total) % total, limit });
        } finally {
            this.somotStepping = false;
        }
    },

    get className() {
        return {
            ...super.className,
            "somot-form-workspace": this.somotWorkspaceFormEligible,
            "sm-phone-form": this.somotPhoneForm,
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
            const popId = this.smDomId(this.smMorePopoverId);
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

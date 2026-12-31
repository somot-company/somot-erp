/** @odoo-module **/

import { Component, useState, useEffect } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { createElement, append } from "@web/core/utils/xml";
import { FormCompiler } from "@web/views/form/form_compiler";
import { FormRenderer } from "@web/views/form/form_renderer";
import { ProductLabelSectionAndNoteField } from "@account/components/product_label_section_and_note_field/product_label_section_and_note_field";

/**
 * Stage 1 + Stage 2 — ReUI Luma Split-Pane PO Workbench
 * - Stage 1: Minimal 1-line left header -> Products table; right multi-tab Inspector (Info | Chatter).
 * - Stage 2: Compact 5-step horizontal Order Progress + diagnosis + contextual pill action buttons
 *   + linked document chips at the top of the Info tab.
 */

const PO_STATE_LABELS = {
    draft: "RFQ",
    sent: "RFQ Sent",
    "to approve": "To Approve",
    purchase: "Purchase Order",
    cancel: "Cancelled",
};

const SHORT_STEP_LABELS = {
    created: "RFQ",
    confirmed: "Confirm",
    receipt: "Receipt",
    bill: "Bill",
    paid: "Paid",
};

function buildDraftFallback(record) {
    const hasVendor = Boolean(record?.data?.partner_id);
    return {
        journey: [
            { key: "created", shortLabel: "RFQ", label: "New RFQ", status: "current", sub: "Draft not saved yet" },
            { key: "confirmed", shortLabel: "Confirm", label: "Order Confirmed", status: "upcoming", sub: "After confirmation" },
            { key: "receipt", shortLabel: "Receipt", label: "Warehouse Receipt", status: "upcoming", sub: "Scheduled after confirmation" },
            { key: "bill", shortLabel: "Bill", label: "Vendor Bill", status: "upcoming", sub: "After receipt" },
            { key: "paid", shortLabel: "Paid", label: "Payment Settled", status: "upcoming", sub: "Pending vendor bill" },
        ],
        nextStep: {
            tone: "is-neutral",
            kicker: "NEW RFQ",
            note: hasVendor
                ? "Add product lines on the left, then confirm this order."
                : "Select a Vendor below and add products to create this RFQ.",
            actionType: "save_new",
            actionLabel: "Save Draft RFQ",
        },
        capabilities: {
            canWrite: true,
            canConfirm: false,
            canApprove: false,
            canReceive: false,
            canCreateBill: false,
            canCancel: false,
            canSendRfq: false,
        },
        pickings: [],
        invoices: [],
    };
}

export class PoWorkbenchProgress extends Component {
    static template = "somot_purchase_workspace.PoWorkbenchProgress";
    static props = {
        record: { type: Object },
        wbState: { type: Object },
        mode: { type: String, optional: true },
    };

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.notification = useService("notification");
        this.reqSeq = 0;

        if ((this.props.mode || "steps") === "steps") {
            useEffect(
                () => {
                    const rec = this.props.record;
                    const resId = rec?.resId || 0;
                    if (!resId) {
                        this.props.wbState.detail = null;
                        this.props.wbState.busy = false;
                        return;
                    }
                    this.fetchDetail(resId);
                },
                () => [
                    this.props.record?.resId,
                    this.props.record?.data?.state,
                    this.props.record?.data?.receipt_status,
                    this.props.record?.data?.invoice_status,
                    this.props.record?.data?.locked,
                ],
            );
        }
    }

    get mode() {
        return this.props.mode || "steps";
    }

    get state() {
        return this.props.wbState;
    }

    async fetchDetail(resId) {
        const seq = ++this.reqSeq;
        this.state.busy = true;
        try {
            const detail = await this.orm.call("purchase.order", "somot_workspace_detail", [Number(resId)]);
            if (seq !== this.reqSeq) return;
            this.state.detail = detail;
        } catch {
            // Silent fallback to record state if user lacks detail access
        } finally {
            if (seq === this.reqSeq) {
                this.state.busy = false;
            }
        }
    }

    get viewData() {
        const d = this.state.detail;
        if (!d) {
            return buildDraftFallback(this.props.record);
        }
        const journey = (d.journey || []).map((st) => ({
            ...st,
            shortLabel: SHORT_STEP_LABELS[st.key] || st.label,
        }));
        const canSendRfq = Boolean(d.capabilities?.canWrite && ["draft", "sent"].includes(d.state));
        return {
            ...d,
            journey,
            capabilities: {
                ...(d.capabilities || {}),
                canSendRfq,
            },
        };
    }

    get currentStepInfo() {
        const steps = this.viewData.journey || [];
        if (this.state.activeStepKey) {
            const picked = steps.find((s) => s.key === this.state.activeStepKey);
            if (picked) return picked;
        }
        return (
            steps.find((s) => s.status === "blocked") ||
            steps.find((s) => s.status === "current") ||
            steps[steps.length - 1] ||
            null
        );
    }

    get stepCounterLabel() {
        const steps = this.viewData.journey || [];
        if (!steps.length) return "";
        const idx = steps.findIndex((s) => s.status === "blocked" || s.status === "current");
        if (idx >= 0) {
            return `Step ${idx + 1} of ${steps.length}`;
        }
        return "Completed";
    }

    get isPrimaryCta() {
        const t = this.viewData.nextStep?.actionType;
        return ["confirm", "approve", "receive", "create_bill", "save_new"].includes(t);
    }

    get showSendRfqBtn() {
        const v = this.viewData;
        return Boolean(v.capabilities?.canSendRfq && v.nextStep?.actionType !== "send_rfq");
    }

    get showCreateBillBtn() {
        const v = this.viewData;
        return Boolean(v.capabilities?.canCreateBill && v.nextStep?.actionType !== "create_bill");
    }

    get showCancelBtn() {
        return Boolean(this.viewData.capabilities?.canCancel);
    }

    get showSecondaryRow() {
        return this.showSendRfqBtn || this.showCreateBillBtn || this.showCancelBtn;
    }

    get linkedDocsCount() {
        const v = this.viewData;
        return (v.pickings?.length || 0) + (v.invoices?.length || 0);
    }

    get docsPopoverId() {
        const rid = this.props.record?.id || this.props.record?.resId || "0";
        return `sm-po-docs-${String(rid).replace(/[^a-zA-Z0-9_-]/g, "")}`;
    }

    get linkedDocsSummary() {
        const p = this.viewData.pickings?.length || 0;
        const i = this.viewData.invoices?.length || 0;
        const parts = [];
        if (p) parts.push(`${p} receipt${p > 1 ? "s" : ""}`);
        if (i) parts.push(`${i} bill${i > 1 ? "s" : ""}`);
        return parts.length ? `Linked documents: ${parts.join(", ")}` : "Linked documents";
    }

    pickingTone(state) {
        if (state === "done") return "is-brand";
        if (state === "cancel") return "is-danger";
        if (state === "assigned") return "is-info";
        return "is-warn";
    }

    billTone(inv) {
        if (inv.state === "cancel") return "is-danger";
        if (["paid", "in_payment"].includes(inv.paymentState)) return "is-brand";
        if (inv.state === "draft") return "is-neutral";
        return "is-warn";
    }

    async openRelatedFromPopover(model, recordId) {
        const el = document.getElementById(this.docsPopoverId);
        if (el && typeof el.hidePopover === "function") {
            try {
                el.hidePopover();
            } catch {
                // Ignore if already closed
            }
        }
        return this.openRelated(model, recordId);
    }

    selectStep(key) {
        this.state.activeStepKey = this.state.activeStepKey === key ? null : key;
    }

    async _ensureSaved() {
        const rec = this.props.record;
        if (rec && (rec.dirty || rec.isNew)) {
            const ok = await rec.save();
            if (!ok) return false;
        }
        return Boolean(this.props.record?.resId);
    }

    async runPrimary() {
        const ns = this.viewData.nextStep;
        if (!ns || this.state.actionBusy) return;
        if (ns.actionType === "save_new") {
            this.state.actionBusy = true;
            try {
                const saved = await this._ensureSaved();
                if (saved) {
                    await this.fetchDetail(this.props.record.resId);
                }
            } finally {
                this.state.actionBusy = false;
            }
            return;
        }
        if (ns.actionType === "open_bill" && ns.targetId) {
            return this.openRelated("account.move", ns.targetId);
        }
        if (ns.actionType === "open_form") {
            return;
        }
        return this.runAction(ns.actionType);
    }

    async runAction(actionName) {
        if (this.state.actionBusy) return;
        this.state.actionBusy = true;
        try {
            const saved = await this._ensureSaved();
            if (!saved) return;
            const resId = Number(this.props.record.resId);
            const res = await this.orm.call("purchase.order", "somot_workspace_action", [resId, actionName]);
            if (res?.message) {
                this.notification.add(res.message, { type: "success" });
            }
            if (res?.action) {
                await this.action.doAction(res.action);
                return;
            }
            if (res?.reload) {
                await this.props.record.load();
                await this.fetchDetail(resId);
            }
        } catch (e) {
            this.notification.add(e.data?.message || e.message || "Action failed.", { type: "danger" });
        } finally {
            this.state.actionBusy = false;
        }
    }

    async openRelated(model, recordId) {
        await this.action.doAction({
            type: "ir.actions.act_window",
            res_model: model,
            res_id: Number(recordId),
            views: [[false, "form"]],
            target: "current",
        });
    }
}

patch(ProductLabelSectionAndNoteField.prototype, {
    onM2oInputKeydown(ev) {
        if (ev?.target?.closest?.(".sm-po-wb-root, .sm-luma-wb-root")) {
            // Excel-mode PO Workbench: pressing Enter commits & jumps to next/new product line
            // via ListRenderer.editNextRecord instead of opening an inline note textarea.
            // Alt+Enter (or clicking the subtle ≡ icon) remains available if a description is needed.
            if (ev.altKey && ev.key === "Enter" && this.showLabelVisibilityToggler) {
                this.switchLabelVisibility();
                ev.stopPropagation();
                ev.preventDefault();
            }
            return;
        }
        return super.onM2oInputKeydown(ev);
    },
});

patch(FormRenderer.prototype, {
    setup() {
        super.setup(...arguments);
        this.smPoWorkbench = useState({
            tab: "info",
            busy: false,
            actionBusy: false,
            detail: null,
            activeStepKey: null,
        });
        this.smPoProgressComponent = PoWorkbenchProgress;
    },

    get smPoPanelMenuId() {
        const rid = this.props.record?.id || this.props.record?.resId || "0";
        return `sm-po-panel-menu-${String(rid).replace(/[^a-zA-Z0-9_-]/g, "")}`;
    },

    smSetPoTab(tab) {
        this.smPoWorkbench.tab = tab;
        const el = document.getElementById(this.smPoPanelMenuId);
        if (el && typeof el.hidePopover === "function") {
            try {
                el.hidePopover();
            } catch {
                // Ignore if already closed
            }
        }
    },

    get smPoVendorName() {
        const val = this.props.record?.data?.partner_id;
        if (!val) return "";
        if (typeof val === "object" && "display_name" in val) {
            return val.display_name || "";
        }
        if (Array.isArray(val) && val.length >= 2) {
            return val[1] || "";
        }
        return "";
    },

    get smPoStateLabel() {
        const st = this.props.record?.data?.state || "draft";
        if (st === "purchase" && this.props.record?.data?.locked) {
            return "Locked";
        }
        return PO_STATE_LABELS[st] || st;
    },

    get smPoDocIdentity() {
        const st = this.props.record?.data?.state || "draft";
        if (st === "purchase" || st === "done") {
            return { kind: "po", label: "Purchase Order" };
        }
        if (st === "cancel") {
            return { kind: "cancelled", label: "Cancelled PO" };
        }
        return { kind: "rfq", label: "Request for Quotation" };
    },

    get smPoStateTone() {
        const st = this.props.record?.data?.state || "draft";
        if (st === "purchase") return "is-brand";
        if (st === "cancel") return "is-danger";
        return "is-warn";
    },

    smFocusPoVendor() {
        this.smPoWorkbench.tab = "info";
        requestAnimationFrame(() => {
            const input = document.querySelector(
                ".sm-po-wb-info [name='partner_id'] input, .sm-po-wb-info .o_field_res_partner_many2one input",
            );
            if (input && typeof input.focus === "function") {
                input.focus();
            }
        });
    },
});

patch(FormCompiler.prototype, {
    compile(key, params) {
        const res = super.compile(key, params);
        const arch = typeof key === "string" ? this.templates && this.templates[key] : key;
        if (!arch || !arch.classList || !arch.classList.contains("sm-luma-po-form")) {
            return res;
        }

        const sheetBgXml = res.querySelector(".o_form_sheet_bg");
        const sheetXml = sheetBgXml && sheetBgXml.querySelector(".o_form_sheet");
        const chatterHookXml = res.querySelector(".o-mail-Form-chatter");
        const parentXml = sheetBgXml && sheetBgXml.parentNode;

        if (!sheetBgXml || !sheetXml || !chatterHookXml || !parentXml) {
            return res;
        }

        const primaryGroupXml = Array.from(sheetXml.children).find(
            (child) => child.tagName === "OuterGroup",
        );
        if (!primaryGroupXml) {
            return res;
        }

        parentXml.classList.add("sm-po-wb-root");
        parentXml.setAttribute("t-att-data-po-state", "__comp__.smPoStateTone");

        // Left Wide Workspace Column Hero Row (52px):
        // - Left: [Colored Icon + Document Type / ★ Record Code] pinned at top-left
        // - Right: Horizontal 5-step Order Journey progress track moving with the Products table
        let titleXml = sheetXml.querySelector(":scope > .oe_title");
        let leftCodeH1 = null;
        if (!titleXml) {
            titleXml = createElement("div", {
                class: "oe_title sm-hero-journey-only",
                "t-if": "!__comp__.env.inDialog",
            });
            sheetXml.prepend(titleXml);
        }
        titleXml.setAttribute("t-att-data-po-state", "__comp__.smPoStateTone");
        titleXml.classList.add("sm-hero-journey-only");
        const h1Node = titleXml.querySelector(":scope > h1");
        if (h1Node) {
            const h1Fallback = createElement("t", { "t-if": "__comp__.env.inDialog" });
            h1Fallback.appendChild(h1Node.cloneNode(true));
            titleXml.replaceChild(h1Fallback, h1Node);
            leftCodeH1 = h1Node;
        }

        const poHeroId = createElement("div", {
            class: "sm-po-wb-hero-id",
            "t-if": "!__comp__.env.inDialog",
        });
        const poIdWrap = createElement("div", {
            class: "sm-doc-identity is-stacked",
            "t-att-data-doc-kind": "__comp__.smPoDocIdentity.kind",
        });
        const poIdIco = createElement("span", { class: "sm-doc-ico", "aria-hidden": "true" });
        const poIdStack = createElement("div", { class: "sm-doc-stack" });
        const poIdLbl = createElement("span", {
            class: "sm-doc-label",
            "t-esc": "__comp__.smPoDocIdentity.label",
        });
        append(poIdStack, poIdLbl);
        if (leftCodeH1) {
            const poCodeRow = createElement("div", { class: "sm-doc-code" });
            append(poCodeRow, leftCodeH1);
            append(poIdStack, poCodeRow);
        }
        append(poIdWrap, poIdIco);
        append(poIdWrap, poIdStack);
        append(poHeroId, poIdWrap);
        titleXml.prepend(poHeroId);

        const progressHost = createElement("div", {
            class: "sm-po-wb-head-progress",
            "t-if": "!__comp__.env.inDialog",
        });
        const progressMount = createElement("t", {
            "t-component": "__comp__.smPoProgressComponent",
            record: "__comp__.props.record",
            wbState: "__comp__.smPoWorkbench",
            mode: "'steps'",
        });
        append(progressHost, progressMount);
        append(titleXml, progressHost);

        // Wrap <Notebook> so linked doc chips & next-step CTA mount cleanly on the right of its 54px header
        const notebookXml = Array.from(sheetXml.children).find(
            (child) => child.tagName === "Notebook" || child.classList?.contains("o_notebook"),
        );
        if (notebookXml) {
            const nbWrap = createElement("div", { class: "sm-po-wb-nb-wrap" });
            sheetXml.replaceChild(nbWrap, notebookXml);
            append(nbWrap, notebookXml);

            const cardActionsHost = createElement("div", {
                class: "sm-po-wb-card-actions",
                "t-if": "!__comp__.env.inDialog",
            });
            const cardActionsMount = createElement("t", {
                "t-component": "__comp__.smPoProgressComponent",
                record: "__comp__.props.record",
                wbState: "__comp__.smPoWorkbench",
                mode: "'actions'",
            });
            append(cardActionsHost, cardActionsMount);
            append(nbWrap, cardActionsHost);
        }

        // Preserve original <OuterGroup> inside sheet ONLY when opened in a modal dialog
        const dialogFallback = createElement("t", { "t-if": "__comp__.env.inDialog" });
        dialogFallback.appendChild(primaryGroupXml.cloneNode(true));
        sheetXml.replaceChild(dialogFallback, primaryGroupXml);

        // Right Inspector Column (416px): Full-height unified Luma Card
        // with [Order Details | Chatter] picker inside its 54px header
        const asideXml = createElement("aside", {
            class: "sm-po-wb-aside",
            "t-if": "!__comp__.env.inDialog",
            "aria-label": "Order inspector",
        });

        const leftFrame = createElement("section", {
            class: "sm-reui-frame sm-po-left-frame",
            "t-att-class": "{ 'is-sticky-pane': __comp__.smPoWorkbench.tab === 'chatter' }",
            "aria-label": "Order details and activity",
        });

        const leftHead = createElement("div", { class: "sm-reui-frame-head" });
        const pickerWrap = createElement("div", { class: "sm-left-panel-wrap" });

        const pickerBtn = createElement("button", {
            type: "button",
            class: "sm-left-panel-picker",
            "t-att-popovertarget": "__comp__.smPoPanelMenuId",
            "t-att-data-panel": "__comp__.smPoWorkbench.tab",
        });
        const pickerIco = createElement("span", { class: "sm-left-panel-ico", "aria-hidden": "true" });
        const pickerLbl = createElement("span", {
            class: "sm-left-panel-lbl",
            "t-esc": "__comp__.smPoWorkbench.tab === 'chatter' ? 'Chatter' : 'Order Details'",
        });
        const pickerChev = createElement("span", { class: "sm-left-panel-chev", "aria-hidden": "true" });
        append(pickerBtn, pickerIco);
        append(pickerBtn, pickerLbl);
        append(pickerBtn, pickerChev);

        const pickerMenu = createElement("div", {
            "t-att-id": "__comp__.smPoPanelMenuId",
            popover: "auto",
            class: "sm-left-panel-menu",
        });

        for (const opt of [
            { key: "info", label: "Order Details" },
            { key: "chatter", label: "Chatter" },
        ]) {
            const itemBtn = createElement("button", {
                type: "button",
                "t-att-class": `'sm-left-panel-opt' + (__comp__.smPoWorkbench.tab === '${opt.key}' ? ' is-active' : '')`,
                "t-att-data-panel": `'${opt.key}'`,
                "t-on-click": `() => __comp__.smSetPoTab('${opt.key}')`,
            });
            const iIco = createElement("span", { class: "sm-left-panel-ico", "aria-hidden": "true" });
            const iLbl = createElement("span", { class: "sm-left-panel-opt-lbl" });
            iLbl.textContent = opt.label;
            const iChk = createElement("span", { class: "sm-left-panel-opt-chk", "aria-hidden": "true" });
            append(itemBtn, iIco);
            append(itemBtn, iLbl);
            append(itemBtn, iChk);
            append(pickerMenu, itemBtn);
        }

        append(pickerWrap, pickerBtn);
        append(pickerWrap, pickerMenu);
        append(leftHead, pickerWrap);
        append(leftFrame, leftHead);

        const detailsPanel = createElement("div", {
            class: "sm-reui-frame-panel sm-po-details-panel sm-po-wb-info",
            role: "tabpanel",
            "t-att-class": "{ 'd-none': __comp__.smPoWorkbench.tab !== 'info' }",
        });
        append(detailsPanel, primaryGroupXml);
        append(leftFrame, detailsPanel);

        const chatterPanel = createElement("div", {
            class: "sm-reui-frame-panel sm-po-chatter-panel sm-po-wb-chatter",
            role: "tabpanel",
            "t-att-class": "{ 'd-none': __comp__.smPoWorkbench.tab !== 'chatter' }",
        });
        chatterHookXml.removeAttribute("t-attf-class");
        chatterHookXml.classList.add("sm-po-wb-chatter-host");
        parentXml.replaceChild(asideXml, chatterHookXml);
        append(chatterPanel, chatterHookXml);
        append(leftFrame, chatterPanel);

        append(asideXml, leftFrame);

        return res;
    },
});

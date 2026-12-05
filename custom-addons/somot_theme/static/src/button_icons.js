/** @odoo-module **/

// Semantic vector icon enhancer for working action buttons across So Mot ERP.
// Purely sets data-sm-btn-icon so CSS ::before masks render crisp icons without
// mutating OWL-managed child DOM nodes or click listeners.

const WORK_BTN_SEL = [
    ".o_control_panel_main_buttons button",
    ".o_list_buttons button",
    ".o-kanban-button-new",
    ".o_list_button_add",
    ".o_form_button_create",
    ".o_button_upload_bill",
    ".o_statusbar_buttons button",
    ".sm-compact-statusbar-buttons button",
    ".sm-form-actions-menu button",
    ".modal-footer button",
    ".o_form_sheet button.btn",
    ".sf-v3-dock button.btn-primary",
    ".cwh-space-dock button.btn-primary",
    ".sm-revenue-dock button.btn-primary",
    ".sm-revenue-dock button.btn-secondary",
    ".sf-v3-primary-pill",
    ".sf-v3-expense-card .cwh-ops-link",
].join(",");

const SKIP_SEL = [
    ".dropdown-toggle",
    ".oe_stat_button",
    ".o_arrow_button",
    ".btn-close",
    "[role='tab']",
    "[role='switch']",
    ".sm-form-more",
    ".o_pager_previous",
    ".o_pager_next",
    ".o_form_button_save",
    ".o_form_button_cancel",
    ".o_switch_view",
].join(",");

const NAME_RULES = [
    [/^(action_post|button_confirm|action_confirm|button_validate|action_approve|button_set_checked|action_confirm_management|action_confirm_amount|action_review)$/, "check"],
    [/^(action_register_payment|action_force_register_payment|action_somot_bill_ho_payment|action_record_payment)$/, "pay"],
    [/^(action_invoice_sent|action_quotation_send|action_rfq_send)$/, "send"],
    [/^(button_draft|action_reverse|action_reset|action_reset_amount|action_reopen_management|action_reverse_payment)$/, "undo"],
    [/^(button_cancel)$/, "cancel"],
    [/^(action_invoice_print|print_quotation)$/, "print"],
    [/^(button_export_pdf|button_export_xlsx)$/, "download"],
    [/^(button_export_html|preview_invoice|action_preview|action_open_management_report|action_somot_revenue_report|action_somot_daily_revenue|action_open_oca)$/, "eye"],
    [/^(action_import|action_import_preview|action_import_transfer_file)$/, "upload"],
    [/^(action_create|action_accounting|action_somot_add_source)$/, "plus"],
    [/^(action_match|action_allocate|action_allocate_from_bank|action_somot_reconcile_sources|action_open_bank_matching|action_somot_link_suggestion)$/, "link"],
    [/^(action_sync_sales|action_load_bills|action_somot_refresh_suggestions)$/, "refresh"],
    [/^(button_hash|action_toggle_block_payment)$/, "lock"],
    [/^(action_delete_proof|action_somot_remove)$/, "trash"],
];

const LABEL_RULES = [
    [/^(new|create|add)\b|^\+\s*new\b/, "plus"],
    [/^(confirm|post|validate|approve|apply|done|mark\s+reviewed|reviewed|mark\s+as\s+todo|verify)\b/, "check"],
    [/^(pay|register\s+payment|ho\s+payment|record\s+.*payment|settle|replenish)\b/, "pay"],
    [/^(send|submit)\b/, "send"],
    [/^(upload|import)\b/, "upload"],
    [/^(export|download)\b/, "download"],
    [/^print\b/, "print"],
    [/^(reset|reopen|reverse|credit\s+note|return)\b/, "undo"],
    [/^(cancel|discard|close)\b/, "cancel"],
    [/^(delete|remove)\b/, "trash"],
    [/^(preview|view|open|review)\b/, "eye"],
    [/^(match|reconcile|allocate|link)\b/, "link"],
    [/^(sync|refresh|load)\b/, "refresh"],
    [/^save\b/, "save"],
    [/^(lock|unlock|block|unblock)\b/, "lock"],
    [/^(receive|deliver|dispatch)\b/, "receive"],
];

function resolveIcon(btn) {
    if (
        btn.matches(".o_list_button_add, .o-kanban-button-new, .o_form_button_create, .sf-v3-primary-pill")
    ) {
        return "plus";
    }
    if (btn.matches(".o_button_upload_bill")) {
        return "upload";
    }
    if (btn.getAttribute("special") === "cancel") {
        return "cancel";
    }
    const name = (btn.getAttribute("name") || "").trim();
    if (name) {
        for (const [re, icon] of NAME_RULES) {
            if (re.test(name)) {
                return icon;
            }
        }
    }
    const label = (btn.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!label || label.length > 48) {
        return "";
    }
    for (const [re, icon] of LABEL_RULES) {
        if (re.test(label)) {
            return icon;
        }
    }
    return "";
}

function enhanceButton(btn) {
    if (!(btn instanceof HTMLButtonElement)) {
        return;
    }
    if (btn.matches(SKIP_SEL) || btn.querySelector("i, svg, img")) {
        if (btn.hasAttribute("data-sm-btn-icon")) {
            btn.removeAttribute("data-sm-btn-icon");
        }
        return;
    }
    const icon = resolveIcon(btn);
    if (icon) {
        if (btn.getAttribute("data-sm-btn-icon") !== icon) {
            btn.setAttribute("data-sm-btn-icon", icon);
        }
    } else if (btn.hasAttribute("data-sm-btn-icon")) {
        btn.removeAttribute("data-sm-btn-icon");
    }
}

function scanRoot(root) {
    const body = document.body;
    if (!body || !body.classList.contains("somot-shell-active") || body.classList.contains("somot-workspace-home")) {
        return;
    }
    if (!(root instanceof Element || root instanceof Document)) {
        return;
    }
    if (root instanceof HTMLButtonElement && root.matches(WORK_BTN_SEL)) {
        enhanceButton(root);
    }
    const buttons = root.querySelectorAll(WORK_BTN_SEL);
    for (const btn of buttons) {
        enhanceButton(btn);
    }
}

const pendingRoots = new Set();
let rafId = 0;

function flushScan() {
    rafId = 0;
    for (const root of pendingRoots) {
        if (root.isConnected) {
            scanRoot(root);
        }
    }
    pendingRoots.clear();
}

function queueRoot(node) {
    if (node instanceof Element) {
        pendingRoots.add(node);
    } else if (document.body) {
        pendingRoots.add(document.body);
    }
    if (!rafId) {
        rafId = requestAnimationFrame(flushScan);
    }
}

function initButtonIcons() {
    if (window.__somotButtonIconsInit) {
        return;
    }
    window.__somotButtonIconsInit = true;

    const start = () => {
        if (!document.body) {
            return;
        }
        scanRoot(document.body);
        const observer = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.type === "childList") {
                    for (const node of m.addedNodes) {
                        if (node instanceof Element) {
                            queueRoot(node);
                        }
                    }
                } else if (m.type === "characterData" && m.target.parentElement) {
                    const btn = m.target.parentElement.closest("button");
                    if (btn) {
                        queueRoot(btn);
                    }
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
}

initButtonIcons();

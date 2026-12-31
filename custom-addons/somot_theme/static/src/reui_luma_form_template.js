/** @odoo-module **/

import { useState, onMounted, onPatched, onWillUnmount } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { createElement, append } from "@web/core/utils/xml";
import { FormCompiler } from "@web/views/form/form_compiler";
import { FormRenderer } from "@web/views/form/form_renderer";
import { ListRenderer } from "@web/views/list/list_renderer";
import { FloatField } from "@web/views/fields/float/float_field";
import { formatFloat } from "@web/views/fields/formatters";
import { registry } from "@web/core/registry";

/**
 * Universal SO MOT ReUI Luma Split-Pane Form Template
 *
 * Applies the exact PO Workbench visual standard across all standard Odoo form views:
 * - Seamless #FCFCFB outer canvas (Control Panel + gutters)
 * - Unified #F8F8F8 soft surface (Luma Card shells/headers, segmented switch, 16px borderless inputs,
 *   table headers, alternating even rows, active Excel cell, pinned bottom footers)
 * - Pure #FFFFFF flush 24px inner card panels
 * - Equal-height 2-column CSS Grid (416px Left Inspector | 1fr Right Workspace) with locked
 *   52px top title/switch row + 54px uniform card headers
 * - Automatically adapts across all Odoo form archetypes:
 *     1. Split-Notebook (Sales, Invoices/Bills, Transfers, MO, BOM, Contacts, Products, Employees)
 *        — moves ALL OuterGroup & InnerGroup sections (e.g. Branch & Allocation, Direct Supplier
 *          Ordering) + profile headers (res.partner mb8, product options) into Left Details card
 *        — promotes .o_attachment_preview (Bills/Invoices/Payments) into a clean "Preview" tab!
 *     2. Split-Chatter (Payments, Scrap, etc. without Notebook)
 *     3. Single-Card (simple master/config forms without Notebook or Chatter)
 * - Safely opts out of dialogs, subviews, Settings, wizards, Petty Cash worksheets, and PO Workbench.
 */

const EXCLUDED_FORM_CLASSES = [
    "sm-luma-po-form",
    "sm-no-luma-wb",
    "o_form_nosheet",
    "o_base_settings",
    "somot-petty-entry",
    "somot-petty-worksheet",
    "somot-petty-audit-form",
    "sm-structured-wizard",
    "sm-trial-step-form",
];

/* ============================================================================
   1. CLEAN QUANTITY FORMATTING: trim unnecessary trailing zeros on high-precision
      UoM / quantity float fields (digits >= 3, e.g. 1.00000000 -> 1, 0.00250000 -> 0.0025)
      while preserving 2-decimal monetary/price fields (15.00, 0.00) and full DB precision.
   ============================================================================ */
function isHighPrecisionFloat(field, propsDigits) {
    const digits = propsDigits || field?.digits;
    return Array.isArray(digits) && Number(digits[1]) >= 3;
}

/* somot_c10_float_formatter: trim trailing zeros in Kanban/List/Form for Product Unit (digits >= 3) */
const _smFmtReg = registry.category("formatters");
if (_smFmtReg.contains("float")) {
    const _origFloatFmt = _smFmtReg.get("float");
    _smFmtReg.add(
        "float",
        (value, options = {}) => {
            if (isHighPrecisionFloat(options?.field, options?.digits)) {
                return _origFloatFmt(value, { ...options, trailingZeros: false });
            }
            return _origFloatFmt(value, options);
        },
        { force: true },
    );
}

patch(FloatField.prototype, {
    get formattedValue() {
        const field = this.props.record?.fields?.[this.props.name];
        if (
            this.props.formatNumber &&
            !(this.props.inputType === "number" && !this.props.readonly && this.value) &&
            isHighPrecisionFloat(field, this.props.digits)
        ) {
            const options = {
                digits: this.props.digits,
                minDigits: this.props.minDigits,
                field,
                trailingZeros: false,
            };
            if (this.props.humanReadable && !this.state.hasFocus) {
                return formatFloat(this.value, {
                    ...options,
                    humanReadable: true,
                    decimals: this.props.decimals,
                });
            }
            return formatFloat(this.value, { ...options, humanReadable: false });
        }
        return super.formattedValue;
    },
});

/* ============================================================================
   2. LUMA FLUID AUTO-FIT TABLE + < > HEADER SCROLL ARROWS (BOTH PO & UNIVERSAL FORMS)
      - By default, columns fluidly auto-fit 100% inside the card at ANY zoom or resize.
      - If the user drags a column resize handle (.o_resize) wider than the card,
        preserve their custom widths and display floating < > scroll buttons on the header!
   ============================================================================ */
const COL_WEIGHTS = {
    product_id: 2.6,
    name: 2.4,
    account_id: 1.4,
    analytic_distribution: 1.15,
    asset_profile_id: 1.1,
    tax_ids: 1.1,
    date_planned: 1.1,
    product_qty: 0.9,
    quantity: 0.9,
    product_uom_qty: 0.9,
    qty_received: 0.85,
    qty_invoiced: 0.85,
    product_uom_id: 0.9,
    product_uom: 0.9,
    price_unit: 1.05,
    price_subtotal: 1.2,
    price_total: 1.2,
};

/* Readable minimum pixel floor per column so PO/Bill/SO columns never collapse to ".." at 1280px */
const COL_MIN_PX = {
    product_id: 200,
    name: 160,
    account_id: 140,
    analytic_distribution: 110,
    tax_ids: 96,
    date_planned: 108,
    product_qty: 86,
    quantity: 86,
    product_uom_qty: 86,
    qty_received: 82,
    qty_invoiced: 78,
    product_uom_id: 88,
    product_uom: 88,
    price_unit: 102,
    price_subtotal: 118,
    price_total: 118,
};

function getFixedColPx(th) {
    if (th.classList.contains("o_handle_cell")) return 28;
    if (th.classList.contains("o_list_actions_header")) return 38;
    if (th.classList.contains("o_list_record_selector")) return 34;
    if (th.classList.contains("o_list_open_form_view")) return 32;
    if (!th.dataset.name && !th.textContent.trim()) return 32;
    return 0;
}

patch(ListRenderer.prototype, {
    setup() {
        super.setup(...arguments);
        this._smUserResized = false;
        this._smResizeObs = null;
        this._smNavPrev = null;
        this._smNavNext = null;
        this._smScrollCleanup = null;
        this._smRafId = 0;

        const scheduleSync = () => {
            if (this._smRafId) cancelAnimationFrame(this._smRafId);
            this._smRafId = requestAnimationFrame(() => {
                this._smRafId = 0;
                this._smSyncLumaTable();
            });
        };

        onMounted(() => {
            const table = this.tableRef?.el;
            if (!table || !table.closest(".sm-po-wb-root, .sm-luma-wb-root")) {
                return;
            }
            const scroller = table.closest(".o_list_renderer");
            const host = table.closest(".o_field_x2many_list") || scroller;
            if (!scroller || !host) return;

            this._smMountScrollArrows(host, scroller);

            const onPointerDown = (ev) => {
                if (ev.target?.closest?.(".o_resize")) {
                    this._smUserResized = true;
                    const onUp = () => {
                        window.removeEventListener("pointerup", onUp, true);
                        window.removeEventListener("mouseup", onUp, true);
                        scheduleSync();
                    };
                    window.addEventListener("pointerup", onUp, true);
                    window.addEventListener("mouseup", onUp, true);
                }
            };
            const onScroll = () => this._smUpdateScrollArrows(scroller);

            table.addEventListener("pointerdown", onPointerDown, true);
            scroller.addEventListener("scroll", onScroll, { passive: true });
            window.addEventListener("resize", scheduleSync, { passive: true });

            if (typeof ResizeObserver !== "undefined") {
                this._smResizeObs = new ResizeObserver(() => scheduleSync());
                this._smResizeObs.observe(scroller);
            }

            this._smScrollCleanup = () => {
                table.removeEventListener("pointerdown", onPointerDown, true);
                scroller.removeEventListener("scroll", onScroll);
                window.removeEventListener("resize", scheduleSync);
            };
            scheduleSync();
        });

        onPatched(() => {
            const table = this.tableRef?.el;
            if (table && table.closest(".sm-po-wb-root, .sm-luma-wb-root")) {
                scheduleSync();
            }
        });

        onWillUnmount(() => {
            if (this._smRafId) cancelAnimationFrame(this._smRafId);
            if (this._smResizeObs) {
                this._smResizeObs.disconnect();
                this._smResizeObs = null;
            }
            if (this._smScrollCleanup) {
                this._smScrollCleanup();
                this._smScrollCleanup = null;
            }
            if (this._smNavPrev) {
                this._smNavPrev.remove();
                this._smNavPrev = null;
            }
            if (this._smNavNext) {
                this._smNavNext.remove();
                this._smNavNext = null;
            }
        });
    },

    getFormattedValue(column, record) {
        const fieldName = column?.name;
        const field = fieldName && record?.fields?.[fieldName];
        if (
            field?.type === "float" &&
            column?.options?.enable_formatting !== false &&
            isHighPrecisionFloat(field, column?.options?.digits)
        ) {
            const val = record.data[fieldName];
            if (val === false || val === undefined || val === null) {
                return "";
            }
            return formatFloat(val, {
                digits: column?.options?.digits || field.digits,
                field,
                trailingZeros: false,
            });
        }
        return super.getFormattedValue(column, record);
    },

    _smMountScrollArrows(host, scroller) {
        if (this._smNavPrev && this._smNavNext) return;
        host.classList.add("sm-tbl-nav-host");

        const mkBtn = (dir, label, svgPath) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `sm-tbl-nav-btn is-${dir} d-none`;
            btn.setAttribute("aria-label", label);
            btn.setAttribute("title", label);
            btn.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${svgPath}"/></svg>`;
            btn.addEventListener("click", (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                scroller.scrollBy({
                    left: dir === "prev" ? -240 : 240,
                    behavior: "smooth",
                });
            });
            host.appendChild(btn);
            return btn;
        };

        this._smNavPrev = mkBtn("prev", "Scroll columns left", "M10 3.5L5.5 8L10 12.5");
        this._smNavNext = mkBtn("next", "Scroll columns right", "M6 3.5L10.5 8L6 12.5");
    },

    _smUpdateScrollArrows(scroller) {
        if (!this._smNavPrev || !this._smNavNext) return;
        const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
        if (maxScroll <= 3) {
            this._smNavPrev.classList.add("d-none");
            this._smNavNext.classList.add("d-none");
            return;
        }
        this._smNavPrev.classList.toggle("d-none", scroller.scrollLeft <= 2);
        this._smNavNext.classList.toggle("d-none", scroller.scrollLeft >= maxScroll - 2);
    },

    _smSyncLumaTable() {
        const table = this.tableRef?.el;
        if (!table) return;
        const scroller = table.closest(".o_list_renderer");
        if (!scroller) return;

        const containerW = scroller.clientWidth;
        if (containerW < 120) return;

        if (!this._smUserResized) {
            const ths = Array.from(table.querySelectorAll(":scope > thead > tr > th")).filter(
                (th) => th.offsetParent !== null,
            );
            if (ths.length) {
                let fixedSum = 0;
                const flexCols = [];
                for (const th of ths) {
                    const fx = getFixedColPx(th);
                    if (fx > 0) {
                        fixedSum += fx;
                        th.style.width = `${fx}px`;
                        th.style.maxWidth = `${fx}px`;
                    } else {
                        const name = th.dataset.name || "";
                        const weight = COL_WEIGHTS[name] || 1.0;
                        const minPx = COL_MIN_PX[name] || 92;
                        flexCols.push({ th, weight, minPx });
                    }
                }
                const avail = Math.max(160, containerW - fixedSum);
                const minSum = flexCols.reduce((s, c) => s + c.minPx, 0);
                const totalW = flexCols.reduce((s, c) => s + c.weight, 0) || 1;
                if (avail >= minSum) {
                    const extra = avail - minSum;
                    let assigned = 0;
                    flexCols.forEach((c, idx) => {
                        const share =
                            idx === flexCols.length - 1
                                ? Math.max(0, extra - assigned)
                                : Math.floor((extra * c.weight) / totalW);
                        assigned += share;
                        const px = c.minPx + share;
                        c.th.style.minWidth = `${c.minPx}px`;
                        c.th.style.width = `${px}px`;
                        c.th.style.maxWidth = `${px}px`;
                    });
                    table.style.width = `${containerW}px`;
                } else {
                    /* Preserve readable minimum widths and expose < > header scroll arrows */
                    let sumPx = fixedSum;
                    flexCols.forEach((c) => {
                        sumPx += c.minPx;
                        c.th.style.minWidth = `${c.minPx}px`;
                        c.th.style.width = `${c.minPx}px`;
                        c.th.style.maxWidth = `${c.minPx}px`;
                    });
                    table.style.width = `${sumPx}px`;
                }
            }
        }

        this._smUpdateScrollArrows(scroller);
    },
});

patch(FormRenderer.prototype, {
    setup() {
        super.setup(...arguments);
        this.smLumaWb = useState({
            tab: "info",
        });
    },

    get smLumaPanelMenuId() {
        const rid = this.props.record?.id || this.props.record?.resId || "0";
        return `sm-luma-panel-menu-${String(rid).replace(/[^a-zA-Z0-9_-]/g, "")}`;
    },

    smSetLumaWbTab(tab) {
        this.smLumaWb.tab = tab;
        const el = document.getElementById(this.smLumaPanelMenuId);
        if (el && typeof el.hidePopover === "function") {
            try {
                el.hidePopover();
            } catch {
                // Ignore if already closed
            }
        }
    },

    get smLumaDocIdentity() {
        const model = this.props.record?.resModel || "";
        const data = this.props.record?.data || {};
        const st = data.state || "";

        if (model === "sale.order") {
            if (st === "sale" || st === "done") return { kind: "so", label: "Sales Order" };
            if (st === "cancel") return { kind: "cancelled", label: "Cancelled Order" };
            return { kind: "so-quote", label: "Quotation" };
        }
        if (model === "account.move") {
            const mt = data.move_type || "entry";
            if (st === "cancel") return { kind: "cancelled", label: "Cancelled Entry" };
            if (mt === "in_invoice") {
                return st === "draft"
                    ? { kind: "bill-draft", label: "Draft Bill" }
                    : { kind: "bill", label: "Vendor Bill" };
            }
            if (mt === "in_refund") {
                return st === "draft"
                    ? { kind: "bill-draft", label: "Draft Credit Note" }
                    : { kind: "bill-refund", label: "Vendor Credit Note" };
            }
            if (mt === "out_invoice") {
                return st === "draft"
                    ? { kind: "inv-draft", label: "Draft Invoice" }
                    : { kind: "inv", label: "Customer Invoice" };
            }
            if (mt === "out_refund") {
                return { kind: "bill-refund", label: "Credit Note" };
            }
            return st === "draft"
                ? { kind: "journal-draft", label: "Draft Journal" }
                : { kind: "journal", label: "Journal Entry" };
        }
        if (model === "stock.picking") {
            const code = data.picking_type_code || "";
            const name = String(data.name || "").toUpperCase();
            if (st === "cancel") return { kind: "cancelled", label: "Cancelled Transfer" };
            if (code === "incoming" || name.includes("/IN/")) {
                return { kind: "wh-in", label: "Warehouse Receipt" };
            }
            if (code === "outgoing" || name.includes("/OUT/")) {
                return { kind: "wh-out", label: "Delivery Order" };
            }
            return { kind: "wh-int", label: "Warehouse Transfer" };
        }
        if (model === "mrp.production") {
            return { kind: "mo", label: "Manufacturing" };
        }
        if (model === "mrp.bom") {
            return { kind: "bom", label: "Bill of Materials" };
        }
        if (model === "product.template" || model === "product.product") {
            return { kind: "product", label: "Product" };
        }
        if (model === "res.partner") {
            return { kind: "partner", label: "Contact" };
        }
        if (model === "account.payment") {
            return { kind: "inv", label: "Payment" };
        }
        const fallback = this.env.config?.getDisplayName?.() || model.split(".").pop() || "Document";
        const cleanLabel = fallback.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        return { kind: "doc", label: cleanLabel };
    },

    get smLumaRecordTitle() {
        const rec = this.props.record;
        const data = rec?.data || {};
        const resId = rec?.resId || data.id || 0;
        const clean = (v) => {
            if (v === false || v === null || v === undefined) return "";
            const s = String(v).trim();
            return !s || s.toLowerCase() === "false" ? "" : s;
        };
        const raw =
            clean(data.display_name) ||
            clean(data.name) ||
            clean(this.env.config?.getDisplayName?.());
        if (resId && (!raw || raw === "New" || raw === "/")) {
            return `Draft #${resId}`;
        }
        return raw || "New";
    },
});

function isExcludedForm(arch, res, params) {
    if (params && params.isSubView) {
        return true;
    }
    if (!arch || !arch.classList) {
        return true;
    }
    for (const cls of EXCLUDED_FORM_CLASSES) {
        if (arch.classList.contains(cls)) {
            return true;
        }
    }
    if (res.querySelector("footer")) {
        return true;
    }
    return false;
}

function getDirectChildrenBefore(parent, stopNode) {
    const out = [];
    for (const child of Array.from(parent.children)) {
        if (child === stopNode) {
            break;
        }
        out.push(child);
    }
    return out;
}

function buildTabsHeader(tabs) {
    const tabHeader = createElement("div", { class: "sm-luma-wb-tabs-head" });
    const tabTrack = createElement("div", {
        class: "sm-luma-wb-tabs",
        role: "tablist",
        "aria-label": "Record panels",
    });

    const defaultKey = tabs[0]?.key || "info";
    const isSingle = tabs.length === 1;

    for (const t of tabs) {
        const activeExpr = isSingle
            ? "true"
            : t.key === defaultKey
              ? `(__comp__.smLumaWb.tab === '${t.key}' || ![${tabs.map((x) => `'${x.key}'`).join(",")}].includes(__comp__.smLumaWb.tab))`
              : `__comp__.smLumaWb.tab === '${t.key}'`;

        const btn = createElement("button", {
            type: "button",
            role: "tab",
            "t-att-aria-selected": `${activeExpr} ? 'true' : 'false'`,
            "t-att-class": `'sm-luma-wb-tab' + (${activeExpr} ? ' is-active' : '')`,
            "t-on-click": `() => __comp__.smSetLumaWbTab('${t.key}')`,
        });
        const lbl = createElement("span");
        lbl.textContent = t.label;
        append(btn, lbl);
        append(tabTrack, btn);
    }

    append(tabHeader, tabTrack);
    return tabHeader;
}

function buildPanelVisibilityExpr(key, tabs) {
    if (tabs.length <= 1) {
        return "''";
    }
    const defaultKey = tabs[0].key;
    if (key === defaultKey) {
        const valid = `[${tabs.map((x) => `'${x.key}'`).join(",")}]`;
        return `{ 'd-none': __comp__.smLumaWb.tab !== '${key}' && ${valid}.includes(__comp__.smLumaWb.tab) }`;
    }
    return `{ 'd-none': __comp__.smLumaWb.tab !== '${key}' }`;
}

function buildPreviewPanel(attachmentPreviewXml, tabs) {
    const previewPanel = createElement("div", {
        class: "sm-luma-wb-panel sm-luma-wb-preview",
        role: "tabpanel",
        "t-att-class": buildPanelVisibilityExpr("preview", tabs),
    });
    const previewFrame = createElement("section", {
        class: "sm-reui-frame sm-luma-preview-frame",
        "aria-label": "Document preview",
    });
    const previewHead = createElement("div", { class: "sm-reui-frame-head" });
    const previewTitle = createElement("h3", { class: "sm-reui-frame-title" });
    previewTitle.textContent = "Document Preview";
    append(previewHead, previewTitle);

    const previewBody = createElement("div", {
        class: "sm-reui-frame-panel sm-luma-preview-panel",
    });
    if (attachmentPreviewXml.parentNode) {
        attachmentPreviewXml.parentNode.removeChild(attachmentPreviewXml);
    }
    attachmentPreviewXml.classList.add("sm-luma-wb-preview-host");
    append(previewBody, attachmentPreviewXml);
    append(previewFrame, previewHead);
    append(previewFrame, previewBody);
    append(previewPanel, previewFrame);
    return previewPanel;
}

function buildChatterPanel(chatterHookXml, tabs) {
    const chatterPanel = createElement("div", {
        class: "sm-luma-wb-panel sm-luma-wb-chatter",
        role: "tabpanel",
        "t-att-class": buildPanelVisibilityExpr("chatter", tabs),
    });
    const chatterFrame = createElement("section", {
        class: "sm-reui-frame sm-luma-chatter-frame",
        "aria-label": "Activity and notes",
    });

    chatterHookXml.removeAttribute("t-attf-class");
    chatterHookXml.classList.add("sm-luma-wb-chatter-host");
    if (chatterHookXml.parentNode) {
        chatterHookXml.parentNode.removeChild(chatterHookXml);
    }
    append(chatterFrame, chatterHookXml);
    append(chatterPanel, chatterFrame);
    return chatterPanel;
}

patch(FormCompiler.prototype, {
    compile(key, params = {}) {
        const res = super.compile(key, params);
        const arch = typeof key === "string" ? this.templates && this.templates[key] : key;
        if (isExcludedForm(arch, res, params)) {
            return res;
        }

        const sheetBgXml = res.querySelector(".o_form_sheet_bg");
        const sheetXml = sheetBgXml && sheetBgXml.querySelector(".o_form_sheet");
        const parentXml = sheetBgXml && sheetBgXml.parentNode;
        if (!sheetBgXml || !sheetXml || !parentXml) {
            return res;
        }
        if (
            parentXml.classList.contains("sm-po-wb-root") ||
            parentXml.classList.contains("sm-luma-wb-root")
        ) {
            return res;
        }

        const chatterHookXml = res.querySelector(".o-mail-Form-chatter");
        const attachmentPreviewXml = res.querySelector(".o_attachment_preview");
        const sheetChildren = Array.from(sheetXml.children);
        const sheetProgressXml = sheetChildren.find((el) =>
            el.classList?.contains("sm-sheet-progress"),
        );
        const notebookXml = sheetChildren.find(
            (el) =>
                el.tagName === "Notebook" ||
                (el.tagName && el.tagName.endsWith("Notebook")) ||
                el.classList?.contains("o_notebook"),
        );
        const titleXml = sheetChildren.find(
            (el) =>
                el.classList?.contains("oe_title") ||
                el.tagName.toLowerCase() === "h1",
        );
        const avatarXml = sheetChildren.find(
            (el) =>
                el.classList?.contains("oe_avatar") ||
                (el.tagName === "Field" &&
                    ["image_1920", "avatar_128", "image_128"].includes(
                        (el.getAttribute("name") || "").replace(/['"]/g, ""),
                    )),
        );
        const allGroups = sheetChildren.filter(
            (el) => el.tagName === "OuterGroup" || el.tagName === "InnerGroup",
        );

        // Skip exotic custom sheets with neither Notebook nor Group
        if (!notebookXml && !allGroups.length) {
            return res;
        }

        // Helper: Build unified Right Inspector Luma Card ([Details | Chatter | Document Preview] picker in 54px header)
        const buildInspectorAside = ({ tabs, leftNodes = [], ariaLabel = "Record inspector" }) => {
            const hasInfo = tabs.some((t) => t.key === "info");
            const hasChatter = tabs.some((t) => t.key === "chatter");
            const hasPreview = tabs.some((t) => t.key === "preview");

            // Pure single-panel Chatter or Preview without Details: use native full-height card frame directly
            if (!hasInfo && tabs.length === 1) {
                const pureAside = createElement("aside", {
                    class: "sm-luma-wb-aside sm-luma-wb-aside-pure",
                    "t-if": "!__comp__.env.inDialog",
                    "aria-label": ariaLabel,
                });
                if (hasChatter) {
                    append(pureAside, buildChatterPanel(chatterHookXml, tabs));
                } else if (hasPreview) {
                    append(pureAside, buildPreviewPanel(attachmentPreviewXml, tabs));
                }
                return pureAside;
            }

            const asideXml = createElement("aside", {
                class: "sm-luma-wb-aside",
                "t-if": "!__comp__.env.inDialog",
                "aria-label": ariaLabel,
            });

            const leftFrame = createElement("section", {
                class: "sm-reui-frame sm-luma-left-frame",
                "t-att-class":
                    "{ 'is-sticky-pane': __comp__.smLumaWb.tab === 'chatter' || __comp__.smLumaWb.tab === 'preview' }",
                "aria-label": "Details and activity",
            });

            const leftHead = createElement("div", { class: "sm-reui-frame-head" });
            const defaultKey = tabs[0].key;
            const defaultTitle = hasInfo ? "Details" : hasChatter ? "Chatter" : "Document Preview";
            const validKeys = `[${tabs.map((x) => `'${x.key}'`).join(",")}]`;
            const activeKeyExpr = `(${validKeys}.includes(__comp__.smLumaWb.tab) ? __comp__.smLumaWb.tab : '${defaultKey}')`;
            const titleExpr = `(${activeKeyExpr} === 'chatter' ? 'Chatter' : ${activeKeyExpr} === 'preview' ? 'Document Preview' : '${defaultTitle}')`;

            if (tabs.length > 1) {
                const pickerWrap = createElement("div", { class: "sm-left-panel-wrap" });
                const pickerBtn = createElement("button", {
                    type: "button",
                    class: "sm-left-panel-picker",
                    "t-att-popovertarget": "__comp__.smLumaPanelMenuId",
                    "t-att-data-panel": activeKeyExpr,
                });
                const pickerIco = createElement("span", { class: "sm-left-panel-ico", "aria-hidden": "true" });
                const pickerLbl = createElement("span", { class: "sm-left-panel-lbl", "t-esc": titleExpr });
                const pickerChev = createElement("span", { class: "sm-left-panel-chev", "aria-hidden": "true" });
                append(pickerBtn, pickerIco);
                append(pickerBtn, pickerLbl);
                append(pickerBtn, pickerChev);

                const pickerMenu = createElement("div", {
                    "t-att-id": "__comp__.smLumaPanelMenuId",
                    popover: "auto",
                    class: "sm-left-panel-menu",
                });
                for (const t of tabs) {
                    const menuLbl =
                        t.key === "info" ? "Details" : t.key === "preview" ? "Document Preview" : "Chatter";
                    const itemBtn = createElement("button", {
                        type: "button",
                        "t-att-class": `'sm-left-panel-opt' + (${activeKeyExpr} === '${t.key}' ? ' is-active' : '')`,
                        "t-att-data-panel": `'${t.key}'`,
                        "t-on-click": `() => __comp__.smSetLumaWbTab('${t.key}')`,
                    });
                    const iIco = createElement("span", { class: "sm-left-panel-ico", "aria-hidden": "true" });
                    const iLbl = createElement("span", { class: "sm-left-panel-opt-lbl" });
                    iLbl.textContent = menuLbl;
                    const iChk = createElement("span", { class: "sm-left-panel-opt-chk", "aria-hidden": "true" });
                    append(itemBtn, iIco);
                    append(itemBtn, iLbl);
                    append(itemBtn, iChk);
                    append(pickerMenu, itemBtn);
                }
                append(pickerWrap, pickerBtn);
                append(pickerWrap, pickerMenu);
                append(leftHead, pickerWrap);
            } else {
                const leftTitle = createElement("h3", {
                    class: "sm-reui-frame-title",
                    "t-esc": `'${defaultTitle}'`,
                });
                append(leftHead, leftTitle);
            }
            append(leftFrame, leftHead);

            if (hasInfo) {
                const detailsPanel = createElement("div", {
                    class: "sm-reui-frame-panel sm-luma-details-panel sm-luma-wb-info",
                    role: "tabpanel",
                    "t-att-class": buildPanelVisibilityExpr("info", tabs),
                });
                for (const node of leftNodes) {
                    if (node.parentNode !== sheetXml) {
                        continue;
                    }
                    const fallback = createElement("t", { "t-if": "__comp__.env.inDialog" });
                    fallback.appendChild(node.cloneNode(true));
                    sheetXml.replaceChild(fallback, node);
                    append(detailsPanel, node);
                }
                append(leftFrame, detailsPanel);
            }

            if (hasChatter) {
                const chatterPanel = createElement("div", {
                    class: "sm-reui-frame-panel sm-luma-chatter-panel sm-luma-wb-chatter",
                    role: "tabpanel",
                    "t-att-class": buildPanelVisibilityExpr("chatter", tabs),
                });
                chatterHookXml.removeAttribute("t-attf-class");
                chatterHookXml.classList.add("sm-luma-wb-chatter-host");
                if (chatterHookXml.parentNode) {
                    chatterHookXml.parentNode.removeChild(chatterHookXml);
                }
                append(chatterPanel, chatterHookXml);
                append(leftFrame, chatterPanel);
            }

            if (hasPreview) {
                const previewPanel = createElement("div", {
                    class: "sm-reui-frame-panel sm-luma-preview-panel sm-luma-wb-preview",
                    role: "tabpanel",
                    "t-att-class": buildPanelVisibilityExpr("preview", tabs),
                });
                if (attachmentPreviewXml.parentNode) {
                    attachmentPreviewXml.parentNode.removeChild(attachmentPreviewXml);
                }
                attachmentPreviewXml.classList.add("sm-luma-wb-preview-host");
                append(previewPanel, attachmentPreviewXml);
                append(leftFrame, previewPanel);
            }

            append(asideXml, leftFrame);
            return asideXml;
        };

        // ARCHETYPE 1A: Hero-Header Luma Card (Forms with Notebook & NO OuterGroup/InnerGroup: Products, Employees, Chart of Accounts)
        // Left wide column: Expanded #F8F8F8 card header holds Title + Options + Avatar right above Notebook tabs;
        // Right narrow column: Full-height Chatter / Preview card.
        if (notebookXml && allGroups.length === 0) {
            const hasChatter = Boolean(chatterHookXml);
            const hasPreview = Boolean(attachmentPreviewXml);
            const hasAside = hasChatter || hasPreview;

            parentXml.classList.add(
                "sm-luma-wb-root",
                "sm-luma-wb-hero",
                hasAside ? "sm-luma-wb-split" : "sm-luma-wb-single",
            );

            const beforeNb = getDirectChildrenBefore(sheetXml, notebookXml);
            const heroCard = createElement("section", {
                class: "sm-reui-frame sm-luma-hero-card",
                "aria-label": "Record overview",
            });
            const heroHead = createElement("div", { class: "sm-luma-hero-head" });
            const heroMain = createElement("div", { class: "sm-luma-hero-main" });
            const heroMedia = createElement("div", { class: "sm-luma-hero-media" });

            if (titleXml && titleXml.parentNode === sheetXml) {
                sheetXml.removeChild(titleXml);
                append(heroMain, titleXml);
            } else {
                const synthTitle = createElement("div", {
                    class: "oe_title sm-luma-wb-synth-title",
                    "t-if": "!__comp__.env.inDialog",
                });
                const h1 = createElement("h1", { "t-esc": "__comp__.smLumaRecordTitle" });
                append(synthTitle, h1);
                append(heroMain, synthTitle);
            }

            if (sheetProgressXml && sheetProgressXml.parentNode === sheetXml) {
                sheetXml.removeChild(sheetProgressXml);
                sheetProgressXml.classList.add("sm-luma-wb-head-progress");
                append(heroMain, sheetProgressXml);
            }

            // Move options checkboxes (e.g. Sales / Expenses / Purchase) or subtitle divs into heroMain
            for (const el of beforeNb) {
                if (
                    el.parentNode !== sheetXml ||
                    el === avatarXml ||
                    el === titleXml ||
                    el === sheetProgressXml
                ) {
                    continue;
                }
                if (
                    el.tagName === "div" &&
                    !el.classList?.contains("oe_button_box") &&
                    !el.classList?.contains("alert") &&
                    (el.getAttribute("name") === "options" ||
                        el.classList?.contains("mb8") ||
                        el.classList?.contains("mb24"))
                ) {
                    sheetXml.removeChild(el);
                    append(heroMain, el);
                }
            }

            let hasMedia = false;
            if (avatarXml && avatarXml.parentNode === sheetXml) {
                sheetXml.removeChild(avatarXml);
                append(heroMedia, avatarXml);
                hasMedia = true;
            }

            append(heroHead, heroMain);
            if (hasMedia) {
                append(heroHead, heroMedia);
            }
            append(heroCard, heroHead);

            if (notebookXml.parentNode === sheetXml) {
                sheetXml.removeChild(notebookXml);
                append(heroCard, notebookXml);
            }

            append(sheetXml, heroCard);

            if (hasAside) {
                const tabs = [];
                if (hasChatter) tabs.push({ key: "chatter", label: "Chatter" });
                if (hasPreview) tabs.push({ key: "preview", label: "Preview" });

                const asideXml = buildInspectorAside({
                    tabs,
                    ariaLabel: "Activity and notes",
                });
                parentXml.insertBefore(asideXml, sheetBgXml.nextSibling);
            }

            return res;
        }

        // Left Wide Workspace Hero Row (52px):
        // - Left: [Thick Colored Icon] + [Doc Type / Record Code stack] pinned at top-left
        // - Right: Horizontal Order Journey / Statusbar progress track moving left with the Workspace card
        let leftHeroH1 = null;
        let hasExtraTitleFields = false;
        const titleBar = createElement("div", {
            class: "sm-luma-wb-titlebar sm-hero-journey-only",
        });
        const titleLeft = createElement("div", { class: "sm-luma-wb-title-left" });
        if (titleXml && titleXml.parentNode === sheetXml) {
            sheetXml.removeChild(titleXml);
            if (titleXml.tagName.toLowerCase() === "h1") {
                const fb = createElement("t", { "t-if": "__comp__.env.inDialog" });
                fb.appendChild(titleXml.cloneNode(true));
                append(titleLeft, fb);
                leftHeroH1 = titleXml;
            } else {
                const innerH1 = titleXml.querySelector(":scope > h1");
                hasExtraTitleFields = Array.from(titleXml.querySelectorAll("Field")).some(
                    (f) => {
                        if (innerH1 && innerH1.contains(f)) return false;
                        const fName = (f.getAttribute("name") || "").replace(/['"]/g, "");
                        return !["move_type", "picking_type_code", "state"].includes(fName);
                    },
                );
                if (!notebookXml && hasExtraTitleFields) {
                    // Preserve custom non-h1 interactive fields inside .oe_title on simple forms
                    titleBar.classList.remove("sm-hero-journey-only");
                    titleBar.classList.add("sm-hero-code-row");
                    append(titleLeft, titleXml);
                } else {
                    if (innerH1) {
                        const fb = createElement("t", { "t-if": "__comp__.env.inDialog" });
                        fb.appendChild(innerH1.cloneNode(true));
                        titleXml.replaceChild(fb, innerH1);
                        leftHeroH1 = innerH1;
                    }
                    const dlgOnly = createElement("t", { "t-if": "__comp__.env.inDialog" });
                    append(dlgOnly, titleXml);
                    append(titleLeft, dlgOnly);
                }
            }
        } else {
            leftHeroH1 = createElement("h1", { "t-esc": "__comp__.smLumaRecordTitle" });
        }

        if (notebookXml || !hasExtraTitleFields) {
            const heroIdHost = createElement("div", {
                class: "sm-luma-wb-hero-id",
                "t-if": "!__comp__.env.inDialog",
            });
            const idWrap = createElement("div", {
                class: "sm-doc-identity is-stacked",
                "t-att-data-doc-kind": "__comp__.smLumaDocIdentity.kind",
            });
            const idIco = createElement("span", { class: "sm-doc-ico", "aria-hidden": "true" });
            const idStack = createElement("div", { class: "sm-doc-stack" });
            const idLbl = createElement("span", {
                class: "sm-doc-label",
                "t-esc": "__comp__.smLumaDocIdentity.label",
            });
            append(idStack, idLbl);
            if (leftHeroH1) {
                const codeRow = createElement("div", { class: "sm-doc-code" });
                append(codeRow, leftHeroH1);
                append(idStack, codeRow);
            }
            append(idWrap, idIco);
            append(idWrap, idStack);
            append(heroIdHost, idWrap);
            titleLeft.prepend(heroIdHost);
        }
        append(titleBar, titleLeft);

        if (sheetProgressXml && sheetProgressXml.parentNode === sheetXml) {
            sheetXml.removeChild(sheetProgressXml);
            sheetProgressXml.classList.add("sm-luma-wb-head-progress");
            append(titleBar, sheetProgressXml);
        }

        // ARCHETYPE 1: Split-Pane with Notebook (Sales, Bills/Invoices, Transfers, MO, BOM, Contacts, Order Requests)
        // Left wide column: [Title + Icon ... Progress] + Notebook Workspace Card
        // Right narrow column (416px): Full-height [Details | Chatter | Document Preview] Inspector Card
        if (notebookXml) {
            const beforeNb = getDirectChildrenBefore(sheetXml, notebookXml);
            const leftNodes = [];
            const seen = new Set();

            const pushLeft = (el) => {
                if (el && el.parentNode === sheetXml && !seen.has(el)) {
                    seen.add(el);
                    leftNodes.push(el);
                }
            };

            // 1. Avatar / profile header block (e.g. res.partner div.mb8 containing logo + company_type + name/email/phone)
            if (avatarXml && beforeNb.includes(avatarXml)) {
                pushLeft(avatarXml);
            }
            for (const el of beforeNb) {
                if (el === avatarXml || el.tagName === "OuterGroup" || el.tagName === "InnerGroup") {
                    continue;
                }
                if (el.tagName === "div") {
                    const isProfileBlock =
                        el.classList?.contains("mb8") ||
                        el.classList?.contains("mb24") ||
                        el.getAttribute("name") === "options" ||
                        (el.querySelector && (el.querySelector(".oe_avatar") || el.querySelector("h1")));
                    if (
                        isProfileBlock &&
                        !el.classList?.contains("oe_button_box") &&
                        !el.classList?.contains("alert")
                    ) {
                        el.classList.add("sm-luma-profile-block");
                        pushLeft(el);
                    }
                }
            }

            // 2. ALL OuterGroup & InnerGroup direct children of sheetXml (both before & after Notebook)
            for (const grp of allGroups) {
                pushLeft(grp);
            }

            // 3. Move standalone Properties fields (e.g. picking_properties on stock.picking) into Right Details
            for (const el of beforeNb) {
                if (el.tagName === "Field") {
                    const fName = (el.getAttribute("name") || "").replace(/['"]/g, "");
                    const fType = (el.getAttribute("type") || "").replace(/['"]/g, "");
                    if (fType === "properties" || fName.endsWith("_properties") || fName === "properties") {
                        pushLeft(el);
                    }
                }
            }

            const hasInfo = leftNodes.length > 0;
            const hasChatter = Boolean(chatterHookXml);
            const hasPreview = Boolean(attachmentPreviewXml);

            if (hasInfo || hasChatter || hasPreview) {
                parentXml.classList.add("sm-luma-wb-root", "sm-luma-wb-split");

                const tabs = [];
                if (hasInfo) tabs.push({ key: "info", label: "Info" });
                if (hasChatter) tabs.push({ key: "chatter", label: "Chatter" });
                if (hasPreview) tabs.push({ key: "preview", label: "PDF" });

                const asideXml = buildInspectorAside({
                    tabs,
                    leftNodes,
                    ariaLabel: "Record inspector",
                });
                parentXml.insertBefore(asideXml, sheetBgXml.nextSibling);

                if (notebookXml.parentNode === sheetXml) {
                    const nbWrap = createElement("div", { class: "sm-luma-wb-nb-wrap" });
                    sheetXml.replaceChild(nbWrap, notebookXml);
                    append(nbWrap, notebookXml);
                }

                sheetXml.prepend(titleBar);
                return res;
            }
        }

        // ARCHETYPE 2 & 3: Forms WITHOUT Notebook (Payments, Scrap, Bank Statement, simple config)
        // Left wide column: [Title + Icon ... Progress] + Main Form Card
        // Right narrow column (416px): Full-height Chatter / Preview Card
        const hasChatter = Boolean(chatterHookXml);
        const hasPreview = Boolean(attachmentPreviewXml);
        const hasAside = hasChatter || hasPreview;

        parentXml.classList.add(
            "sm-luma-wb-root",
            hasAside ? "sm-luma-wb-split-chatter" : "sm-luma-wb-single",
        );

        const bodyFrame = createElement("section", {
            class: "sm-reui-frame sm-luma-sheet-card",
            "aria-label": "Details",
        });
        const bodyHead = createElement("div", {
            class: "sm-reui-frame-head",
            "t-if": "!__comp__.env.inDialog",
        });
        const bodyTitle = createElement("h3", { class: "sm-reui-frame-title" });
        bodyTitle.textContent = "Details";
        append(bodyHead, bodyTitle);
        const bodyPanel = createElement("div", {
            class: "sm-reui-frame-panel sm-luma-sheet-panel",
        });

        for (const child of Array.from(sheetXml.children)) {
            append(bodyPanel, child);
        }
        append(bodyFrame, bodyHead);
        append(bodyFrame, bodyPanel);
        append(sheetXml, titleBar);
        append(sheetXml, bodyFrame);

        if (hasAside) {
            const tabs = [];
            if (hasChatter) tabs.push({ key: "chatter", label: "Chatter" });
            if (hasPreview) tabs.push({ key: "preview", label: "Preview" });

            const asideXml = buildInspectorAside({
                tabs,
                ariaLabel: "Activity and preview",
            });
            parentXml.insertBefore(asideXml, sheetBgXml.nextSibling);
        }

        return res;
    },
});

/* ============================================================================
   WORKSPACE, DASHBOARD & RIGHT SLIDE-OVER DRAWER FLUENCY ICON TAGGER
   Applies the shared somot_theme Fluency SVG mask icons to table headers,
   drawer section titles, drawer detail labels, and card section headings
   across Financial Overview, CWH Dashboard, Revenue Dashboard & Purchase WS.
   ============================================================================ */
const WS_ICON_SCOPE_SEL = [
    ".somot-cash-overview",
    ".sm-cwh-dashboard",
    ".sm-revenue-workspace",
    ".sm-luma-workspace",
    "dialog.sm-luma-sheet",
    "dialog.sf-v3-expense-preview",
    "dialog.sf-op-preview",
].join(",");

const WS_ICON_RULES = [
    [/buy\s*from|vendor|supplier|buyer|salesperson|customer|partner|user|employee|contact/, "user"],
    [/deliver\s*to|delivery|shipping|picking|route|transfer|dispatch/, "truck"],
    [/linked\s*(?:doc|sales|purchas|order)|attachment|source\s*doc/, "link"],
    [/create\s*(?:sales|purchase|consolidated)?\s*(?:draft|po\b|so\b)/, "receipt"],
    [/journey|timeline|history|status|stage|workflow|pending|overdue|action|priority/, "clock"],
    [/sell\s*from|branch|company|unit|warehouse|location|store|premises|rent/, "building"],
    [/date|due|deadline|arrival|period|daily|pulse|schedule|lead|aging|comparison/, "calendar"],
    [/bank|cash|treasury|reconcil|liquidity|deposit|journal|ledger/, "bank"],
    [/tax|vat|deduction|ded\.|commission|discount|share|margin|rate|%|pct/, "percent"],
    [/channel|mix|marketing|ads|promo|trend|growth|performance|economics/, "trend"],
    [/billing|invoicing|payment|paid|amount|total|subtotal|untaxed|price|cost|spend|cogs|opex|expense|sales|revenue|profit|loss|bridge|settlement|net|gross|payroll|labor|budget|value|balance|residual/, "currency"],
    [/group|category|account|material|component|breakdown|driver|analytic|overview|summary|detail/, "chart"],
    [/product|item|line|goods|stock|inventory|supplies|package|bom/, "box"],
    [/qty|quantity|count|order|volume/, "qty"],
    [/uom|unit of measure|weight/, "ruler"],
    [/receipt|ref|reference|code|po\b|so\b|bill|invoice|document|origin|number/, "receipt"],
    [/email|mail/, "mail"],
    [/phone|mobile/, "phone"],
    [/address|street|city|pin/, "pin"],
    [/confirm|check|verified|complete/, "check"],
    [/note|desc|label|name|reason|memo/, "text"],
];

function pickWorkspaceIcon(rawText, fallback = "default") {
    const t = String(rawText || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!t || t === "#" || t.length < 2) return null;
    for (const [re, ico] of WS_ICON_RULES) {
        if (re.test(t)) return ico;
    }
    return fallback;
}

function hasVisualSiblingOrChild(el) {
    return Boolean(el.querySelector("svg, img, input, i.fa, .sf-fl-ico, .sm-fl-ico"));
}

function tagIconEl(el, size, fallback = "default") {
    if (!el || hasVisualSiblingOrChild(el)) return;
    const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (el._smIcoText === txt && el.dataset.smIco) return;
    const ico = pickWorkspaceIcon(txt, fallback);
    if (!ico) {
        if (el.dataset.smIco) delete el.dataset.smIco;
        el._smIcoText = txt;
        return;
    }
    el.dataset.smIco = ico;
    el.dataset.smIcoSize = size;
    el._smIcoText = txt;
}

function decorateWorkspaceIcons(root) {
    if (!root || !root.querySelectorAll) return;

    // 1. Table column headers (th)
    for (const th of root.querySelectorAll("table thead th")) {
        if (th.classList.contains("po-ws-chk-col") || th.classList.contains("po-ws-chev-col")) continue;
        if (th.querySelector("input[type='checkbox']")) continue;
        const innerSpan =
            th.querySelector(".sm-th-inner > span") ||
            th.querySelector("button.sm-luma-th-btn > span");
        if (innerSpan) {
            tagIconEl(innerSpan, "sm", "default");
        } else if (!th.querySelector("button, svg, img, input")) {
            tagIconEl(th, "sm", "default");
        }
    }

    const isDialog = root.matches("dialog");

    // 2. Right slide-over drawer section headings (h4, .po-journey-title)
    const h4Sel = isDialog
        ? "h4"
        : "dialog.sm-luma-sheet h4, dialog.sf-v3-expense-preview h4, dialog.sf-op-preview h4, .po-linked-card > h4";
    for (const h4 of root.querySelectorAll(h4Sel)) {
        if (h4.closest(".po-rcpt-party")) continue;
        tagIconEl(h4, "md", "card");
    }
    for (const pH4 of root.querySelectorAll(".po-rcpt-party > h4")) {
        tagIconEl(pH4, "xs", "card");
    }
    for (const jt of root.querySelectorAll(".po-journey-title")) {
        tagIconEl(jt, "md", "clock");
    }

    // 3. Right slide-over drawer detail labels (dt, PO receipt reference & totals labels)
    const dtSel = isDialog
        ? "dl dt"
        : "dialog.sf-v3-expense-preview dl dt, dialog.sf-op-preview dl dt, dialog.sm-luma-sheet dl dt, .po-rcpt-ref-line > span, .po-rcpt-tot-row > span";
    for (const dt of root.querySelectorAll(dtSel)) {
        tagIconEl(dt, "sm", "default");
    }

    // 4. Dashboard card section headings (h3 without an existing hero/SVG icon in header)
    for (const h3 of root.querySelectorAll("h3")) {
        if (h3.closest("dialog > header, .sf-v3-preview-header, .sm-luma-sheet-head, .po-journey-card")) continue;
        const headerWrap = h3.closest("header, .sm-luma-card-head, .sf-op-card-head, .sf-v3-card-head, .sm-luma-subhead");
        if (headerWrap && headerWrap.querySelector("img, [class*='hero-ico'], [class*='title-ico'], .sm-luma-hero-ico, .sf-hero-ico")) continue;
        if (h3.previousElementSibling && h3.previousElementSibling.matches("img, svg, [class*='ico']")) continue;
        if (h3.parentElement?.previousElementSibling?.matches("img, svg, [class*='ico']")) continue;
        tagIconEl(h3, "md", "card");
    }
}


/* ============================================================================
   COMBO A: ZERO-DOM-MUTATION 2-UP COMPACT GRID FOR LEFT DETAILS CARD
   Automatically pairs consecutive short fields (Dates, Currency, Ref, Codes)
   side-by-side inside .sm-luma-details-panel & .sm-po-details-panel using CSS
   grid-column/grid-row placement — NEVER moves or wraps OWL-managed DOM nodes.
   ============================================================================ */
const FULL_WIDTH_FIELD_NAMES = new Set([
    "partner_id",
    "picking_type_id",
    "location_id",
    "location_dest_id",
    "company_id",
    "journal_id",
    "purchase_vendor_bill_id",
    "commercial_partner_id",
    "bank_account_id",
    "partner_bank_id",
    "website",
    "email",
    "street",
    "street2",
    "name",
    "display_name",
    "analytic_distribution",
    "payment_reference",
    "somot_driver_note",
    "somot_prep_teams",
    "somot_driver_id",
    "auto_post",
    "invoice_origin",
    "backorder_id",
]);

const COMPACT_FIELD_NAMES = new Set([
    "partner_ref",
    "ref",
    "origin",
    "currency_id",
    "vat",
    "branch_code",
    "l10n_ph_branch_code",
    "rdo",
    "l10n_ph_rdo",
    "code",
    "default_code",
    "barcode",
    "phone",
    "mobile",
    "incoterm_id",
    "payment_term_id",
    "invoice_payment_term_id",
    "pricelist_id",
    "fiscal_position_id",
    "country_id",
    "state_id",
    "zip",
    "city",
    "date_order",
    "date_approve",
    "date_planned",
    "invoice_date",
    "date",
    "scheduled_date",
    "date_done",
    "date_deadline",
    "validity_date",
]);

function isVisibleCell(el) {
    if (!el || el.classList.contains("d-none") || el.classList.contains("o_invisible_modifier")) {
        return false;
    }
    if (el.classList.contains("o_wrap_label")) {
        const hasVisChild = Array.from(el.children).some(
            (c) => !c.classList.contains("d-none") && !c.classList.contains("o_invisible_modifier"),
        );
        if (!hasVisChild && !el.textContent.trim()) return false;
    }
    if (el.classList.contains("o_wrap_input") || el.classList.contains("o_cell_custom")) {
        if (!el.children.length && !el.textContent.trim()) return false;
        const onlyHidden =
            el.children.length > 0 &&
            Array.from(el.children).every(
                (c) => c.classList.contains("d-none") || c.classList.contains("o_invisible_modifier"),
            );
        if (onlyHidden) return false;
    }
    return true;
}

function isCompactInputCell(inputEl) {
    if (!inputEl) return false;
    if (
        inputEl.querySelector(
            'div[name="due_date"], .o_address_format, .o_field_text, .o_field_html, .o_field_many2many_tags, .o_field_radio, .o_field_image, .o_field_properties, .o_field_x2many, .o_field_boolean, .o_field_many2one_extra, .o_daterange_end, textarea',
        )
    ) {
        return false;
    }
    const widgets = Array.from(inputEl.querySelectorAll(".o_field_widget")).filter(
        (w) => !w.classList.contains("d-none") && !w.closest("button"),
    );
    if (widgets.length !== 1) return false;
    const w = widgets[0];
    const name = w.getAttribute("name") || "";
    if (FULL_WIDTH_FIELD_NAMES.has(name)) return false;
    if (COMPACT_FIELD_NAMES.has(name)) return true;
    return w.matches(
        ".o_field_date, .o_field_datetime, .o_field_remaining_days, .o_field_float, .o_field_integer, .o_field_monetary, .o_field_selection",
    );
}

function setGridPos(el, col, row, isHalf, isFirstRow) {
    if (el.style.gridColumn !== col) el.style.gridColumn = col;
    if (el.style.gridRow !== row) el.style.gridRow = row;
    el.classList.toggle("sm-2up-half", Boolean(isHalf));
    el.classList.toggle("sm-2up-first-row", Boolean(isFirstRow));
}

function clearGridPos(el) {
    if (el.style.gridColumn) el.style.gridColumn = "";
    if (el.style.gridRow) el.style.gridRow = "";
    el.classList.remove("sm-2up-half", "sm-2up-first-row");
}

function syncDetailsTwoUpGrid() {
    const groups = document.querySelectorAll(
        ".sm-luma-details-panel .o_inner_group, .sm-po-details-panel .o_inner_group",
    );
    for (const grp of groups) {
        const children = Array.from(grp.children);
        const visible = [];
        for (const ch of children) {
            if (isVisibleCell(ch)) {
                visible.push(ch);
            } else {
                clearGridPos(ch);
            }
        }

        const items = [];
        let idx = 0;
        while (idx < visible.length) {
            const cur = visible[idx];
            const next = visible[idx + 1];
            if (
                cur.classList.contains("o_wrap_label") &&
                next &&
                (next.classList.contains("o_wrap_input") ||
                    (next.classList.contains("o_cell_custom") && !next.classList.contains("o_wrap_label")))
            ) {
                items.push({
                    labelEl: cur,
                    inputEl: next,
                    compact: isCompactInputCell(next),
                });
                idx += 2;
            } else {
                items.push({ singleEl: cur, compact: false });
                idx += 1;
            }
        }

        let hasAnyPair = false;
        for (let k = 0; k < items.length - 1; k++) {
            if (items[k].compact && items[k + 1].compact) {
                hasAnyPair = true;
                break;
            }
        }

        if (!hasAnyPair) {
            grp.classList.remove("sm-luma-2up");
            for (const ch of visible) clearGridPos(ch);
            continue;
        }

        grp.classList.add("sm-luma-2up");
        let row = 1;
        let i = 0;
        while (i < items.length) {
            const a = items[i];
            const b = items[i + 1];
            const isFirst = row === 1;
            if (a.compact && b && b.compact) {
                setGridPos(a.labelEl, "1", String(row), true, isFirst);
                setGridPos(a.inputEl, "1", String(row + 1), true, false);
                setGridPos(b.labelEl, "2", String(row), true, isFirst);
                setGridPos(b.inputEl, "2", String(row + 1), true, false);
                row += 2;
                i += 2;
            } else if (a.labelEl && a.inputEl) {
                setGridPos(a.labelEl, "1 / -1", String(row), false, isFirst);
                setGridPos(a.inputEl, "1 / -1", String(row + 1), false, false);
                row += 2;
                i += 1;
            } else {
                setGridPos(a.singleEl, "1 / -1", String(row), false, isFirst);
                row += 1;
                i += 1;
            }
        }
    }
}


let __smDetailsPaginating = false;

function collectDetailsUnits(panel) {
    const units = [];
    const groups = [];
    const topKids = Array.from(panel.children).filter(
        (el) => el.nodeType === 1 && !el.classList.contains("d-none") && !el.classList.contains("o_invisible_modifier")
    );
    for (const child of topKids) {
        if (child.classList.contains("o_group")) {
            const innerGrps = Array.from(child.querySelectorAll(":scope > .o_inner_group"));
            if (!innerGrps.length) {
                units.push({ els: [child], parentGroup: null, outerGroup: null });
                continue;
            }
            groups.push({ outer: child, inners: innerGrps });
            for (const grp of innerGrps) {
                if (grp.classList.contains("d-none") || grp.classList.contains("o_invisible_modifier")) continue;
                const kids = Array.from(grp.children).filter(
                    (el) =>
                        el.nodeType === 1 &&
                        !el.classList.contains("d-none") &&
                        !el.classList.contains("o_invisible_modifier")
                );
                if (!kids.length) continue;

                if (grp.classList.contains("sm-luma-2up")) {
                    // Group by logical pair row (label row r + input row r+1 share one atomic unit)
                    const byRow = new Map();
                    for (const k of kids) {
                        const r = parseInt(k.style.gridRow || "0", 10);
                        const bucket = r > 0 ? Math.floor((r - 1) / 2) : 9999;
                        if (!byRow.has(bucket)) byRow.set(bucket, []);
                        byRow.get(bucket).push(k);
                    }
                    const sortedKeys = Array.from(byRow.keys()).sort((a, b) => a - b);
                    for (const bk of sortedKeys) {
                        units.push({ els: byRow.get(bk), parentGroup: grp, outerGroup: child });
                    }
                } else {
                    let i = 0;
                    while (i < kids.length) {
                        const cur = kids[i];
                        const nxt = kids[i + 1];
                        if (
                            cur.classList.contains("o_wrap_label") &&
                            nxt &&
                            (nxt.classList.contains("o_wrap_input") ||
                                (nxt.classList.contains("o_cell_custom") && !nxt.classList.contains("o_wrap_label")))
                        ) {
                            units.push({ els: [cur, nxt], parentGroup: grp, outerGroup: child });
                            i += 2;
                        } else {
                            units.push({ els: [cur], parentGroup: grp, outerGroup: child });
                            i += 1;
                        }
                    }
                }
            }
        } else {
            units.push({ els: [child], parentGroup: null, outerGroup: null });
        }
    }
    return { units, groups };
}

function ensureDetailsPagerEl(panel) {
    const frame = panel.closest(".sm-reui-frame");
    const head = frame?.querySelector(":scope > .sm-reui-frame-head");
    if (!head) return null;
    let pager = head.querySelector(":scope > .sm-card-pager[data-sm-details-pager]");
    if (!pager) {
        pager = document.createElement("div");
        pager.className = "sm-card-pager d-none";
        pager.dataset.smDetailsPager = "1";
        pager.setAttribute("role", "navigation");
        pager.setAttribute("aria-label", "Details pages");

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "sm-card-pager-btn is-prev";
        prevBtn.setAttribute("aria-label", "Previous details page");
        prevBtn.title = "Previous page";
        prevBtn.textContent = "\u2039";

        const numSpan = document.createElement("span");
        numSpan.className = "sm-card-pager-num";
        numSpan.textContent = "1 / 1";

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "sm-card-pager-btn is-next";
        nextBtn.setAttribute("aria-label", "Next details page");
        nextBtn.title = "Next page";
        nextBtn.textContent = "\u203a";

        prevBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const cur = panel._smPg || 0;
            if (cur > 0) {
                panel._smPg = cur - 1;
                paginateOneDetailsPanel(panel, true);
            }
        });
        nextBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const cur = panel._smPg || 0;
            const tot = panel._smPgTotal || 1;
            if (cur < tot - 1) {
                panel._smPg = cur + 1;
                paginateOneDetailsPanel(panel, true);
            }
        });

        pager.appendChild(prevBtn);
        pager.appendChild(numSpan);
        pager.appendChild(nextBtn);
        head.appendChild(pager);
    }
    return pager;
}

function paginateOneDetailsPanel(panel, force = false) {
    const pager = ensureDetailsPagerEl(panel);
    const isHiddenPanel =
        panel.classList.contains("d-none") ||
        window.innerWidth < 1120 ||
        !panel.closest(".sm-luma-wb-split, .sm-po-wb-aside");

    if (isHiddenPanel) {
        if (pager) pager.classList.add("d-none");
        if (window.innerWidth < 1120) {
            for (const el of panel.querySelectorAll(".sm-pg-hidden")) el.classList.remove("sm-pg-hidden");
            for (const el of panel.querySelectorAll(".sm-pg-empty")) el.classList.remove("sm-pg-empty");
        }
        return;
    }

    if (!panel._smFocusBound) {
        panel._smFocusBound = true;
        panel.addEventListener("focusin", (ev) => {
            if ((panel._smPgTotal || 1) <= 1) return;
            const tagged = ev.target?.closest?.("[data-sm-pg]");
            const pg = tagged ? Number(tagged.dataset.smPg) : NaN;
            if (Number.isInteger(pg) && pg !== (panel._smPg || 0)) {
                panel._smPg = pg;
                paginateOneDetailsPanel(panel, true);
            }
        });
    }

    const cs = getComputedStyle(panel);
    const availH = panel.clientHeight - parseFloat(cs.paddingTop || "0") - parseFloat(cs.paddingBottom || "0") - 6;
    if (availH <= 80) return;

    __smDetailsPaginating = true;
    try {
        // Unhide momentarily within same frame to measure natural geometry
        for (const el of panel.querySelectorAll(".sm-pg-hidden")) el.classList.remove("sm-pg-hidden");
        for (const el of panel.querySelectorAll(".sm-pg-empty")) el.classList.remove("sm-pg-empty");

        const { units, groups } = collectDetailsUnits(panel);
        const gap = 12;
        const pages = [[]];
        let curH = 0;

        for (const unit of units) {
            let minT = Infinity;
            let maxB = -Infinity;
            for (const el of unit.els) {
                const r = el.getBoundingClientRect();
                if (r.height <= 0 && r.width <= 0) continue;
                if (r.top < minT) minT = r.top;
                if (r.bottom > maxB) maxB = r.bottom;
            }
            if (!Number.isFinite(minT) || maxB <= minT) continue;
            const h = Math.ceil(maxB - minT);
            const nextH = pages[pages.length - 1].length ? curH + gap + h : h;
            if (nextH > availH && pages[pages.length - 1].length > 0) {
                pages.push([unit]);
                curH = h;
            } else {
                pages[pages.length - 1].push(unit);
                curH = nextH;
            }
        }

        const total = Math.max(1, pages.length);
        let active = Math.min(panel._smPg || 0, total - 1);

        // Auto-flip to page containing an invalid field if not manually forced
        if (!force && total > 1) {
            for (let p = 0; p < pages.length; p++) {
                const hasErr = pages[p].some((u) =>
                    u.els.some((el) => el.classList.contains("o_field_invalid") || el.querySelector(".o_field_invalid"))
                );
                if (hasErr) {
                    active = p;
                    break;
                }
            }
        }

        panel._smPg = active;
        panel._smPgTotal = total;

        const visibleInners = new Set();
        const visibleOuters = new Set();

        for (let p = 0; p < pages.length; p++) {
            const show = total <= 1 || p === active;
            for (const u of pages[p]) {
                for (const el of u.els) {
                    el.dataset.smPg = String(p);
                    if (!show) el.classList.add("sm-pg-hidden");
                }
                if (show) {
                    if (u.parentGroup) visibleInners.add(u.parentGroup);
                    if (u.outerGroup) visibleOuters.add(u.outerGroup);
                }
            }
        }

        if (total > 1) {
            for (const g of groups) {
                for (const inner of g.inners) {
                    if (!visibleInners.has(inner)) inner.classList.add("sm-pg-empty");
                }
                if (!visibleOuters.has(g.outer)) g.outer.classList.add("sm-pg-empty");
            }
        }

        if (pager) {
            if (total <= 1) {
                pager.classList.add("d-none");
            } else {
                pager.classList.remove("d-none");
                const numEl = pager.querySelector(".sm-card-pager-num");
                const prevEl = pager.querySelector(".is-prev");
                const nextEl = pager.querySelector(".is-next");
                if (numEl) numEl.textContent = `${active + 1} / ${total}`;
                if (prevEl) prevEl.disabled = active <= 0;
                if (nextEl) nextEl.disabled = active >= total - 1;
            }
        }
    } finally {
        __smDetailsPaginating = false;
    }
}


function isVisibleNode(el) {
    return (
        el &&
        el.nodeType === 1 &&
        !el.classList.contains("d-none") &&
        !el.classList.contains("o_invisible_modifier")
    );
}

function pairInnerGroupChildren(grp) {
    const kids = Array.from(grp.children).filter(isVisibleNode);
    const items = [];
    let i = 0;
    while (i < kids.length) {
        const cur = kids[i];
        const nxt = kids[i + 1];
        if (cur.classList.contains("o_horizontal_separator")) {
            items.push({ kind: "sep", els: [cur] });
            i += 1;
        } else if (
            cur.classList.contains("o_wrap_label") &&
            nxt &&
            (nxt.classList.contains("o_wrap_input") ||
                (nxt.classList.contains("o_cell_custom") && !nxt.classList.contains("o_wrap_label")))
        ) {
            items.push({ kind: "field", els: [cur, nxt] });
            i += 2;
        } else {
            items.push({ kind: "single", els: [cur] });
            i += 1;
        }
    }
    return items;
}

function layoutLoneGroupsInTab(pane) {
    const groups = Array.from(pane.querySelectorAll(":scope > .o_group"));
    for (const grp of groups) {
        if (!isVisibleNode(grp)) continue;
        const inners = Array.from(grp.querySelectorAll(":scope > .o_inner_group")).filter(isVisibleNode);
        if (inners.length === 1) {
            const inner = inners[0];
            inner.classList.add("sm-rt-lone-group");
            const items = pairInnerGroupChildren(inner);
            let col = 0;
            let row = 1;
            for (const item of items) {
                if (item.kind === "sep") {
                    if (col === 1) {
                        col = 0;
                        row += 2;
                    }
                    item.els[0].style.gridColumn = "1 / -1";
                    item.els[0].style.gridRow = String(row);
                    row += 1;
                } else if (item.kind === "field") {
                    const isTextarea = Boolean(item.els[1].querySelector("textarea"));
                    if (isTextarea) {
                        if (col === 1) {
                            col = 0;
                            row += 2;
                        }
                        item.els[0].style.gridColumn = "1 / -1";
                        item.els[0].style.gridRow = String(row);
                        item.els[1].style.gridColumn = "1 / -1";
                        item.els[1].style.gridRow = String(row + 1);
                        row += 2;
                    } else {
                        const c = col === 0 ? "1" : "2";
                        item.els[0].style.gridColumn = c;
                        item.els[0].style.gridRow = String(row);
                        item.els[1].style.gridColumn = c;
                        item.els[1].style.gridRow = String(row + 1);
                        if (col === 0) {
                            col = 1;
                        } else {
                            col = 0;
                            row += 2;
                        }
                    }
                } else {
                    if (col === 1) {
                        col = 0;
                        row += 2;
                    }
                    item.els[0].style.gridColumn = "1 / -1";
                    item.els[0].style.gridRow = String(row);
                    row += 1;
                }
            }
        } else {
            for (const inner of inners) {
                if (inner.classList.contains("sm-rt-lone-group")) {
                    inner.classList.remove("sm-rt-lone-group");
                    for (const ch of inner.children) {
                        ch.style.gridColumn = "";
                        ch.style.gridRow = "";
                    }
                }
            }
        }
    }
}

function collectRightTabUnits(pane) {
    const units = [];
    const groups = [];
    const topKids = Array.from(pane.children).filter(isVisibleNode);

    for (const child of topKids) {
        if (child.classList.contains("o_group")) {
            const inners = Array.from(child.querySelectorAll(":scope > .o_inner_group")).filter(isVisibleNode);
            if (!inners.length) {
                units.push({ els: [child], inners: [], outer: null });
                continue;
            }
            groups.push({ outer: child, inners });

            if (inners.length === 1) {
                // Lone 2-column group: bundle pairs on the same logical grid row
                const inner = inners[0];
                const items = pairInnerGroupChildren(inner);
                const byRow = new Map();
                for (const it of items) {
                    const r = parseInt(it.els[0].style.gridRow || "0", 10);
                    const key = r > 0 ? r : 9999;
                    if (!byRow.has(key)) byRow.set(key, []);
                    byRow.get(key).push(...it.els);
                }
                for (const k of Array.from(byRow.keys()).sort((a, b) => a - b)) {
                    units.push({ els: byRow.get(k), inners: [inner], outer: child });
                }
            } else {
                // Multi-column group (e.g., DELIVERY | TRACKING): zip row-by-row across columns
                // so left & right columns stay aligned on the same page without orphaned gaps!
                const colLists = inners.map((g) => pairInnerGroupChildren(g));
                const maxLen = Math.max(...colLists.map((l) => l.length));
                for (let idx = 0; idx < maxLen; idx++) {
                    const rowEls = [];
                    const rowInners = [];
                    for (let c = 0; c < inners.length; c++) {
                        const item = colLists[c][idx];
                        if (item) {
                            rowEls.push(...item.els);
                            rowInners.push(inners[c]);
                        }
                    }
                    if (rowEls.length) {
                        units.push({ els: rowEls, inners: rowInners, outer: child });
                    }
                }
            }
        } else {
            units.push({ els: [child], inners: [], outer: null });
        }
    }
    return { units, groups };
}

function ensureRightTabPagerEl(notebook) {
    const headers = notebook.querySelector(":scope > .o_notebook_headers");
    if (!headers) return null;
    let pager = headers.querySelector(":scope > .sm-card-pager[data-sm-rt-pager]");
    if (!pager) {
        pager = document.createElement("div");
        pager.className = "sm-card-pager sm-rt-pager d-none";
        pager.dataset.smRtPager = "1";
        pager.setAttribute("role", "navigation");
        pager.setAttribute("aria-label", "Tab pages");

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "sm-card-pager-btn is-prev";
        prevBtn.setAttribute("aria-label", "Previous tab page");
        prevBtn.title = "Previous page";
        prevBtn.textContent = "\u2039";

        const numSpan = document.createElement("span");
        numSpan.className = "sm-card-pager-num";
        numSpan.textContent = "1 / 1";

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "sm-card-pager-btn is-next";
        nextBtn.setAttribute("aria-label", "Next tab page");
        nextBtn.title = "Next page";
        nextBtn.textContent = "\u203a";

        prevBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const pane = notebook.querySelector(":scope > .tab-content > .tab-pane.active");
            if (!pane) return;
            const cur = pane._smRtPg || 0;
            if (cur > 0) {
                pane._smRtPg = cur - 1;
                paginateRightNotebook(notebook, true);
            }
        });
        nextBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const pane = notebook.querySelector(":scope > .tab-content > .tab-pane.active");
            if (!pane) return;
            const cur = pane._smRtPg || 0;
            const tot = pane._smRtPgTotal || 1;
            if (cur < tot - 1) {
                pane._smRtPg = cur + 1;
                paginateRightNotebook(notebook, true);
            }
        });

        pager.appendChild(prevBtn);
        pager.appendChild(numSpan);
        pager.appendChild(nextBtn);
        headers.appendChild(pager);
    }
    return pager;
}

function paginateRightNotebook(notebook, force = false) {
    const pager = ensureRightTabPagerEl(notebook);
    const activePane = notebook.querySelector(":scope > .tab-content > .tab-pane.active");
    const isTableTab = Boolean(
        !activePane ||
            activePane.querySelector(".o_field_x2many_list") ||
            activePane.querySelector("table.o_list_table")
    );
    const isEligible =
        window.innerWidth >= 1120 &&
        !isTableTab &&
        !notebook.closest(".sm-luma-wb-hero") &&
        Boolean(notebook.closest(".sm-luma-wb-split, .sm-luma-wb-split-chatter, .sm-po-wb-aside"));

    if (!isEligible || !activePane) {
        if (pager) pager.classList.add("d-none");
        if (activePane) {
            activePane.classList.remove("sm-rt-paginated");
            for (const el of activePane.querySelectorAll(".sm-pg-hidden")) el.classList.remove("sm-pg-hidden");
            for (const el of activePane.querySelectorAll(".sm-pg-empty")) el.classList.remove("sm-pg-empty");
        }
        return;
    }

    if (!activePane._smRtFocusBound) {
        activePane._smRtFocusBound = true;
        activePane.addEventListener("focusin", (ev) => {
            if ((activePane._smRtPgTotal || 1) <= 1) return;
            const tagged = ev.target?.closest?.("[data-sm-rt-pg]");
            const pg = tagged ? Number(tagged.dataset.smRtPg) : NaN;
            if (Number.isInteger(pg) && pg !== (activePane._smRtPg || 0)) {
                activePane._smRtPg = pg;
                paginateRightNotebook(notebook, true);
            }
        });
    }

    const cs = getComputedStyle(activePane);
    const availH = activePane.clientHeight - parseFloat(cs.paddingTop || "0") - parseFloat(cs.paddingBottom || "0") - 8;
    if (availH <= 80) return;

    __smDetailsPaginating = true;
    try {
        for (const el of activePane.querySelectorAll(".sm-pg-hidden")) el.classList.remove("sm-pg-hidden");
        for (const el of activePane.querySelectorAll(".sm-pg-empty")) el.classList.remove("sm-pg-empty");

        layoutLoneGroupsInTab(activePane);
        const { units, groups } = collectRightTabUnits(activePane);
        const gap = 14;
        const pages = [[]];
        let curH = 0;

        for (const unit of units) {
            let minT = Infinity;
            let maxB = -Infinity;
            for (const el of unit.els) {
                const r = el.getBoundingClientRect();
                if (r.height <= 0 && r.width <= 0) continue;
                if (r.top < minT) minT = r.top;
                if (r.bottom > maxB) maxB = r.bottom;
            }
            if (!Number.isFinite(minT) || maxB <= minT) continue;
            const h = Math.ceil(maxB - minT);
            const nextH = pages[pages.length - 1].length ? curH + gap + h : h;
            if (nextH > availH && pages[pages.length - 1].length > 0) {
                pages.push([unit]);
                curH = h;
            } else {
                pages[pages.length - 1].push(unit);
                curH = nextH;
            }
        }

        const total = Math.max(1, pages.length);
        let active = Math.min(activePane._smRtPg || 0, total - 1);

        if (!force && total > 1) {
            for (let p = 0; p < pages.length; p++) {
                const hasErr = pages[p].some((u) =>
                    u.els.some((el) => el.classList.contains("o_field_invalid") || el.querySelector(".o_field_invalid"))
                );
                if (hasErr) {
                    active = p;
                    break;
                }
            }
        }

        activePane._smRtPg = active;
        activePane._smRtPgTotal = total;

        const visibleInners = new Set();
        const visibleOuters = new Set();

        for (let p = 0; p < pages.length; p++) {
            const show = total <= 1 || p === active;
            for (const u of pages[p]) {
                for (const el of u.els) {
                    el.dataset.smRtPg = String(p);
                    if (!show) el.classList.add("sm-pg-hidden");
                }
                if (show) {
                    for (const inn of u.inners) visibleInners.add(inn);
                    if (u.outer) visibleOuters.add(u.outer);
                }
            }
        }

        if (total > 1) {
            activePane.classList.add("sm-rt-paginated");
            for (const g of groups) {
                for (const inn of g.inners) {
                    if (!visibleInners.has(inn)) inn.classList.add("sm-pg-empty");
                }
                if (!visibleOuters.has(g.outer)) g.outer.classList.add("sm-pg-empty");
            }
        } else {
            activePane.classList.remove("sm-rt-paginated");
        }

        if (pager) {
            if (total <= 1) {
                pager.classList.add("d-none");
            } else {
                pager.classList.remove("d-none");
                const numEl = pager.querySelector(".sm-card-pager-num");
                const prevEl = pager.querySelector(".is-prev");
                const nextEl = pager.querySelector(".is-next");
                if (numEl) numEl.textContent = `${active + 1} / ${total}`;
                if (prevEl) prevEl.disabled = active <= 0;
                if (nextEl) nextEl.disabled = active >= total - 1;
            }
        }
    } finally {
        __smDetailsPaginating = false;
    }
}

function syncRightTabsPagination() {
    if (__smDetailsPaginating) return;
    const notebooks = document.querySelectorAll(
        ".sm-luma-wb-nb-wrap > .o_notebook, .sm-po-wb-nb-wrap > .o_notebook, .sm-luma-hero-card > .o_notebook"
    );
    for (const nb of notebooks) {
        paginateRightNotebook(nb, false);
    }
}

function syncDetailsPagination() {
    if (__smDetailsPaginating) return;
    const panels = document.querySelectorAll(".sm-luma-details-panel, .sm-po-details-panel");
    for (const panel of panels) {
        paginateOneDetailsPanel(panel, false);
    }
}

(function initWorkspaceFluencyIcons() {
    if (typeof window === "undefined" || window.__smWsFluencyIconsInit) return;
    window.__smWsFluencyIconsInit = true;
    let rafId = 0;
    const run = () => {
        rafId = 0;
        if (!document.body || !document.body.classList.contains("somot-shell-active")) return;
        syncDetailsTwoUpGrid();
        syncDetailsPagination();
        syncRightTabsPagination();
        for (const btn of document.querySelectorAll(".sm-form-more-popover .sm-more-pop-list button:not(.sm-more-row, .sm-more-cog *)")) {
            const raw = (btn.querySelector(".o_stat_text")?.textContent || btn.textContent || "").replace(/\s+/g, " ").trim();
            if (btn._smPopTxt === raw && btn.dataset.smIco) continue;
            btn.dataset.smIco = pickWorkspaceIcon(raw, btn.classList.contains("oe_stat_button") ? "link" : "default") || "default";
            btn._smPopTxt = raw;
        }
        const roots = document.querySelectorAll(WS_ICON_SCOPE_SEL);
        for (const root of roots) {
            decorateWorkspaceIcons(root);
        }
    };
    const schedule = () => {
        if (__smDetailsPaginating) return;
        if (!rafId) rafId = window.requestAnimationFrame(run);
    };
    const startObserver = () => {
        if (!document.body) return;
        const mo = new MutationObserver(schedule);
        mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        window.addEventListener('resize', schedule);
        schedule();
    };
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startObserver, { once: true });
    } else {
        startObserver();
    }
})();

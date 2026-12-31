/** @odoo-module **/
import { Component, onWillStart, useEffect, useRef, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { user } from "@web/core/user";
import { router } from "@web/core/browser/router";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { SomotSelect } from "@somot_theme/reui_select";
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
import { downloadLumaCsv } from "@somot_theme/reui_csv";

const GROUP_OPTIONS = [
    { key: "partnerName", label: "Customer", smIco: "user" },
    { key: "salespersonName", label: "Salesperson", smIco: "user" },
    { key: "companyName", label: "Company / Branch", smIco: "building" },
    { key: "stateLabel", label: "Status", smIco: "clock" },
    { key: "deliveryLabel", label: "Delivery Status", smIco: "truck" },
    { key: "invoiceLabel", label: "Invoicing Status", smIco: "receipt" },
    { key: "orderMonthLabel", label: "Order Month", sortKey: "orderMonth", smIco: "calendar" },
    { key: "orderQuarter", label: "Order Quarter", smIco: "calendar" },
    { key: "orderYear", label: "Order Year", smIco: "calendar" },
];

const COLUMN_DEFS = [
    { key: "customer", label: "Customer", defaultOn: true, smIco: "user" },
    { key: "salesperson", label: "Salesperson", defaultOn: false, smIco: "user" },
    { key: "company", label: "Company", defaultOn: false, smIco: "building" },
    { key: "dateOrder", label: "Order Date", defaultOn: true, smIco: "calendar" },
    { key: "status", label: "Status", defaultOn: true, smIco: "clock" },
    { key: "delivery", label: "Delivery", defaultOn: true, smIco: "truck" },
    { key: "invoicing", label: "Invoicing", defaultOn: true, smIco: "receipt" },
    { key: "untaxed", label: "Untaxed", defaultOn: false, smIco: "currency" },
    { key: "total", label: "Total", defaultOn: true, smIco: "currency" },
];

const FILTER_ATTRS = [
    { key: "state", label: "Status", type: "multiselect", icon: "check-circle", smIco: "clock" },
    { key: "partnerId", label: "Customer", type: "multiselect", icon: "tag-top", smIco: "user" },
    { key: "deliveryStatus", label: "Delivery", type: "multiselect", icon: "calendar-check", smIco: "truck" },
    { key: "invoiceStatus", label: "Invoicing", type: "multiselect", icon: "receipt-cost", smIco: "receipt" },
    { key: "salespersonId", label: "Salesperson", type: "multiselect", icon: "ledger", smIco: "user" },
    { key: "companyId", label: "Company", type: "multiselect", icon: "table", smIco: "building" },
    { key: "amountTotal", label: "Total Amount", type: "number", icon: "coins", smIco: "currency" },
    { key: "dateOrder", label: "Order Date", type: "date", icon: "calendar", smIco: "calendar" },
    { key: "name", label: "SO Reference", type: "text", icon: "search", smIco: "hash" },
    { key: "origin", label: "Source / Origin", type: "text", icon: "open", smIco: "link" },
    { key: "productPreview", label: "Product", type: "text", icon: "filter", smIco: "box" },
];

const OPERATORS_BY_TYPE = {
    multiselect: [
        { key: "in", label: "is", multiLabel: "any of" },
        { key: "not_in", label: "is not", multiLabel: "none of" },
    ],
    text: [
        { key: "contains", label: "contains" },
        { key: "not_contains", label: "excludes" },
        { key: "eq", label: "is" },
    ],
    number: [
        { key: "gte", label: ">=" },
        { key: "lte", label: "<=" },
        { key: "gt", label: ">" },
        { key: "lt", label: "<" },
        { key: "eq", label: "=" },
    ],
    date: [
        { key: "gte", label: "after" },
        { key: "lte", label: "before" },
        { key: "eq", label: "on" },
    ],
};

function defaultColumnsState() {
    const out = {};
    for (const c of COLUMN_DEFS) out[c.key] = c.defaultOn;
    return out;
}

export class SalesWorkspace extends Component {
    static template = "somot_sales_workspace.Overview";
    static path = "sales-workspace";
    static displayName = "Sales Workspace";
    static components = { AnimatedAmount, Dropdown, DropdownItem, SomotCalendarPicker, SomotSelect };
    static props = ["*"];

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.notification = useService("notification");
        this.sheetDialog = useRef("so-sheet-dialog");
        this.searchInputRef = useRef("so-search-input");
        this.defaultViewApplied = false;
        this.ruleSeq = 1;

        this.state = useState({
            busy: false,
            error: "",
            from: "",
            to: "",
            draftCompanyIds: user.activeCompanies.map((c) => c.id),
            statusTab: "all",
            presets: [],
            customRules: [],
            ruleCombinator: "all",
            filterPopoverOpen: false,
            attrPickerOpen: false,
            attrQuery: "",
            editingRuleId: null,
            pillValQuery: "",
            groupBy: [],
            expandedGroups: {},
            visibleCols: defaultColumnsState(),
            savedViews: [],
            activeViewId: null,
            activeViewEdited: false,
            saveViewName: "",
            saveViewShared: false,
            saveViewBusy: false,
            selectedIds: [],
            query: "",
            sortKey: "dateOrder",
            sortDir: "descending",
            page: 1,
            currency: "PHP",
            multiCompany: false,
            hasIntercompanyFeatures: false,
            companies: [],
            customers: [],
            salespeople: [],
            totalMatching: 0,
            kpis: null,
            orders: [],
            selectedId: null,
            detailBusy: false,
            detailError: "",
            detail: null,
            actionBusy: false,
        });

        const owner = this;
        this.onOrderDateRangeChange = ({ from, to }) => {
            const nextFrom = from || "";
            const nextTo = to || "";
            if (nextFrom !== this.state.from || nextTo !== this.state.to) {
                this.state.from = nextFrom;
                this.state.to = nextTo;
                this.state.page = 1;
                this.load();
            }
        };

        this.picker = useDateTimePicker({
            target: "so-date-range",
            get pickerProps() {
                return {
                    type: "date",
                    range: true,
                    value: [
                        owner.state.from ? deserializeDate(owner.state.from) : false,
                        owner.state.to ? deserializeDate(owner.state.to) : false,
                    ],
                };
            },
            onApply: (values) => {
                if (Array.isArray(values) && values[0] && values[1]) {
                    const nextFrom = values[0].toISODate();
                    const nextTo = values[1].toISODate();
                    if (nextFrom !== owner.state.from || nextTo !== owner.state.to) {
                        owner.state.from = nextFrom;
                        owner.state.to = nextTo;
                        owner.state.page = 1;
                        owner.load();
                    }
                }
            },
        });

        useEffect(
            () => {
                const dlg = this.sheetDialog.el;
                if (!dlg) return;
                const open = Boolean(this.state.selectedId);
                if (open && !dlg.open) {
                    dlg.showModal();
                } else if (!open && dlg.open) {
                    dlg.close();
                }
                if (open) {
                    dlg.querySelector(".sm-luma-sheet-body")?.scrollTo(0, 0);
                }
            },
            () => [this.state.selectedId],
        );

        useEffect(
            () => {
                const onKey = (ev) => {
                    if (ev.key === "Escape") {
                        if (this.state.editingRuleId || this.state.filterPopoverOpen) {
                            this.closeAllPopovers();
                            return;
                        }
                    }
                    if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey || this.state.selectedId) return;
                    const t = ev.target;
                    if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
                    const el = this.searchInputRef.el;
                    if (!el) return;
                    ev.preventDefault();
                    el.focus();
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                };
                window.addEventListener("keydown", onKey);
                return () => window.removeEventListener("keydown", onKey);
            },
            () => [],
        );

        onWillStart(() => this.load());
    }

    closeAllPopovers() {
        this.state.filterPopoverOpen = false;
        this.state.attrPickerOpen = false;
        this.state.attrQuery = "";
        this.state.editingRuleId = null;
        this.state.pillValQuery = "";
    }

    get hasAnyOpenPopover() {
        return Boolean(this.state.filterPopoverOpen || this.state.editingRuleId);
    }

    get groupOptions() {
        return GROUP_OPTIONS.filter((g) => g.key !== "companyName" || this.state.multiCompany);
    }

    get columnDefs() {
        return COLUMN_DEFS.filter((c) => c.key !== "company" || this.state.multiCompany);
    }

    get allAttrs() {
        return FILTER_ATTRS.filter((f) => f.key !== "companyId" || this.state.multiCompany);
    }

    get availableAttrs() {
        const q = (this.state.attrQuery || "").trim().toLowerCase();
        const base = this.allAttrs;
        return q ? base.filter((f) => f.label.toLowerCase().includes(q)) : base;
    }

    get filteredPresetDefs() {
        const q = (this.state.attrQuery || "").trim().toLowerCase();
        return q ? this.presetDefs.filter((p) => p.label.toLowerCase().includes(q)) : this.presetDefs;
    }

    getAttrDef(fieldKey) {
        return FILTER_ATTRS.find((f) => f.key === fieldKey) || FILTER_ATTRS[0];
    }

    getOperatorsForField(fieldKey) {
        const def = this.getAttrDef(fieldKey);
        return OPERATORS_BY_TYPE[def.type] || OPERATORS_BY_TYPE.text;
    }

    getOptionsForField(fieldKey) {
        if (fieldKey === "partnerId") {
            return this.state.customers.map((c) => ({ value: String(c.id), label: c.name, tone: "" }));
        }
        if (fieldKey === "salespersonId") {
            return this.state.salespeople.map((s) => ({ value: String(s.id), label: s.name, tone: "" }));
        }
        if (fieldKey === "companyId") {
            return this.state.companies.map((c) => ({ value: String(c.id), label: c.name, tone: "" }));
        }
        if (fieldKey === "state") {
            return [
                { value: "draft", label: "Quotation", tone: "is-warn" },
                { value: "sent", label: "Quotation Sent", tone: "is-warn" },
                { value: "sale", label: "Sales Order", tone: "is-brand" },
                { value: "cancel", label: "Cancelled", tone: "is-danger" },
            ];
        }
        if (fieldKey === "deliveryStatus") {
            return [
                { value: "pending", label: "Not Delivered", tone: "is-warn" },
                { value: "started", label: "In Progress", tone: "is-warn" },
                { value: "partial", label: "Partial", tone: "is-warn" },
                { value: "full", label: "Delivered", tone: "is-brand" },
            ];
        }
        if (fieldKey === "invoiceStatus") {
            return [
                { value: "to invoice", label: "To Invoice", tone: "is-warn" },
                { value: "invoiced", label: "Fully Invoiced", tone: "is-brand" },
                { value: "upselling", label: "Upselling", tone: "is-warn" },
                { value: "no", label: "Nothing to Invoice", tone: "" },
            ];
        }
        return [];
    }

    getFilteredOptionsForField(fieldKey) {
        const opts = this.getOptionsForField(fieldKey);
        const q = (this.state.pillValQuery || "").trim().toLowerCase();
        return q ? opts.filter((o) => o.label.toLowerCase().includes(q)) : opts;
    }

    get presetDefs() {
        const orders = this.state.orders || [];
        const cnt = (fn) => orders.filter(fn).length;
        const defs = [
            { key: "my_sales", label: "My Sales", smIco: "user", count: cnt((o) => o.isMine) },
            { key: "starred", label: "Starred", smIco: "check", count: cnt((o) => o.starred) },
        ];
        if (this.state.hasIntercompanyFeatures) {
            defs.push({
                key: "intercompany",
                label: "Branch Intercompany",
                smIco: "building",
                count: cnt((o) => o.isIntercompany),
            });
        }
        defs.push(
            { key: "expired_quotes", label: "Expired Quotes", smIco: "clock", count: cnt((o) => o.isExpiredQuote) },
            { key: "late_deliveries", label: "Late Deliveries", smIco: "truck", count: cnt((o) => o.lateDelivery) },
            { key: "draft_invoice", label: "Draft Invoice", smIco: "receipt", count: cnt((o) => o.hasDraftInvoice) },
            { key: "warnings", label: "Warnings", smIco: "text", count: cnt((o) => o.hasWarning) },
        );
        return defs;
    }

    get activeViewLabel() {
        if (this.state.activeViewId) {
            const sv = this.state.savedViews.find((v) => v.id === this.state.activeViewId);
            if (sv) return sv.name;
        }
        const tab = this.statusTabs.find((t) => t.key === this.state.statusTab);
        if (tab && tab.key !== "all") return tab.label;
        return "All orders";
    }

    get groupSummaryLabel() {
        if (!this.state.groupBy.length) return "";
        return this.state.groupBy
            .map((k) => GROUP_OPTIONS.find((g) => g.key === k)?.label || k)
            .join(" → ");
    }

    fmtMoney(value, currency) {
        const cur = currency || this.state.currency || "PHP";
        const n = Number(value || 0);
        return dashboardMoney(
            new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
                style: "currency",
                currency: cur,
            }).format(n),
        );
    }

    fmtQty(value) {
        const n = Number(value || 0);
        return Number.isInteger(n)
            ? String(n)
            : new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(n);
    }

    fmtDate(iso) {
        if (!iso) return "—";
        try {
            return deserializeDate(iso).toFormat("dd LLL yyyy");
        } catch {
            return iso;
        }
    }

    get odooCompanies() {
        return user.allowedCompanies || [];
    }

    get hasMultipleOdooCompanies() {
        return this.odooCompanies.length > 1;
    }

    get activeOdooCompanyId() {
        return user.activeCompany?.id || null;
    }

    get odooCompanyBtnLabel() {
        const cur = user.activeCompany?.name || "Company";
        const extra = (user.activeCompanies?.length || 1) - 1;
        return extra > 0 ? `${cur} (+${extra})` : cur;
    }

    get hasCompanyDraftChanged() {
        const active = user.activeCompanies.map((c) => c.id);
        const draft = this.state.draftCompanyIds;
        if (active.length !== draft.length) return true;
        return active.some((id) => !draft.includes(id)) || draft.some((id) => !active.includes(id));
    }

    isOdooCompanyChecked(cid) {
        return this.state.draftCompanyIds.includes(cid);
    }

    toggleOdooCompanyCheck(cid) {
        const cur = [...this.state.draftCompanyIds];
        const idx = cur.indexOf(cid);
        if (idx >= 0) {
            if (cur.length <= 1) return;
            cur.splice(idx, 1);
        } else {
            cur.push(cid);
        }
        this.state.draftCompanyIds = cur;
    }

    switchToOdooCompany(cid) {
        const next = this.state.draftCompanyIds.includes(cid)
            ? [cid, ...this.state.draftCompanyIds.filter((id) => id !== cid)]
            : [cid];
        this.state.draftCompanyIds = next;
        this.applyOdooCompanies();
    }

    resetOdooCompanyDraft() {
        this.state.draftCompanyIds = user.activeCompanies.map((c) => c.id);
    }

    applyOdooCompanies() {
        if (!this.state.draftCompanyIds.length) return;
        user.activateCompanies(this.state.draftCompanyIds, {
            includeChildCompanies: false,
            reload: false,
        });
        router.pushState({}, { reload: true });
    }

    isPresetActive(key) {
        return this.state.presets.includes(key);
    }

    isRuleValueSelected(rule, val) {
        return Array.isArray(rule.values) && rule.values.includes(val);
    }

    groupOrderIndex(key) {
        const idx = this.state.groupBy.indexOf(key);
        return idx >= 0 ? idx + 1 : 0;
    }

    isColVisible(key) {
        return Boolean(this.state.visibleCols[key]);
    }

    get visibleColSpan() {
        let count = 3;
        for (const col of this.columnDefs) {
            if (this.state.visibleCols[col.key]) count += 1;
        }
        return count;
    }

    isRowSelected(id) {
        return this.state.selectedIds.includes(id);
    }

    lineProgressTag(ln, detail) {
        if (!detail || detail.state !== "sale") return "";
        const qty = Number(ln.qty || 0);
        const del = Number(ln.qtyDelivered || 0);
        if (qty > 0 && del < qty) {
            return `Del ${this.fmtQty(del)}/${this.fmtQty(qty)}`;
        }
        return "";
    }

    productInitials(name) {
        const words = String(name || "SO").trim().split(/\s+/).filter(Boolean);
        if (!words.length) return "SO";
        if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
        return (words[0][0] + words[1][0]).toUpperCase();
    }

    async runNextStepAction(ns) {
        if (!ns) return;
        if (ns.actionType === "open_form") {
            return this.openForm(this.state.selectedId);
        }
        if (ns.actionType === "open_invoice" && ns.targetId) {
            return this.openRelated("account.move", ns.targetId);
        }
        return this.runOrderAction(ns.actionType);
    }

    get rangeLabel() {
        if (this.state.from && this.state.to) {
            return (
                deserializeDate(this.state.from).toFormat("dd LLL yyyy") +
                " – " +
                deserializeDate(this.state.to).toFormat("dd LLL yyyy")
            );
        }
        return "All dates";
    }

    async load() {
        if (this.state.busy) return;
        this.state.busy = true;
        this.state.error = "";
        try {
            const res = await this.orm.call("sale.order", "somot_sales_workspace_overview", [], {
                date_from: this.state.from || null,
                date_to: this.state.to || null,
                company_id: null,
                limit: 500,
            });
            this.state.currency = res.currency || "PHP";
            this.state.multiCompany = Boolean(res.multiCompany);
            this.state.hasIntercompanyFeatures = Boolean(res.hasIntercompanyFeatures);
            this.state.companies = res.companies || [];
            this.state.customers = res.customers || [];
            this.state.salespeople = res.salespeople || [];
            this.state.savedViews = res.savedViews || [];
            this.state.totalMatching = res.totalMatching || 0;
            this.state.kpis = res.kpis || null;
            this.state.orders = res.orders || [];
            const validIds = new Set(this.state.orders.map((o) => o.id));
            this.state.selectedIds = this.state.selectedIds.filter((id) => validIds.has(id));

            if (!this.defaultViewApplied) {
                this.defaultViewApplied = true;
                const defView = this.state.savedViews.find((v) => v.isDefault);
                if (defView) this.applySavedView(defView);
            }
            if (this.state.selectedId) {
                await this.loadDetail(this.state.selectedId);
            }
        } catch (e) {
            this.state.error = e.message || "Unable to load Sales Orders.";
        } finally {
            this.state.busy = false;
        }
    }

    async clearDateRange() {
        if (!this.state.from && !this.state.to) return;
        this.state.from = "";
        this.state.to = "";
        this.state.page = 1;
        await this.load();
    }

    _buildSparkline(days) {
        const vals = (days || []).map((d) => Math.max(0, Number(d.in_amount || 0)));
        if (vals.length < 2 || vals.every((v) => v <= 0)) return null;
        const max = Math.max(...vals);
        const min = Math.min(...vals);
        const span = max - min || 1;
        const w = 200;
        const top = 4;
        const bottom = 32;
        const h = bottom - top;
        const pts = vals.map((v, i) => [
            Number(((i / (vals.length - 1)) * w).toFixed(1)),
            Number((bottom - ((v - min) / span) * h).toFixed(1)),
        ]);
        const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
        const area = `${line} L${w} ${bottom + 2} L0 ${bottom + 2} Z`;
        const [endX, endY] = pts[pts.length - 1];
        return { line, area, endX, endY };
    }

    get kpiCards() {
        const k = this.state.kpis;
        if (!k) return [];
        const cur = this.state.currency;
        const orders = this.state.orders || [];
        const byCustomer = (list) => {
            const map = new Map();
            for (const o of list) {
                const name = o.partnerName || "Other";
                map.set(name, (map.get(name) || 0) + Number(o.amountTotal || 0));
            }
            const items = [...map.entries()].sort((a, b) => b[1] - a[1]);
            const total = items.reduce((s, [, v]) => s + v, 0);
            if (total <= 0) return [];
            const palette = ["#009B0F", "#0ea5e9", "#f59e0b", "#94a3b8"];
            const top = items.slice(0, 3);
            const rest = items.slice(3).reduce((s, [, v]) => s + v, 0);
            const combined = rest > 0 ? [...top, ["Other", rest]] : top;
            return combined.map(([label, amt], i) => ({
                key: `${label}-${i}`,
                label,
                pct: Math.round((amt / total) * 1000) / 10,
                flex: Math.max(4, (amt / total) * 100),
                color: palette[i % palette.length],
            }));
        };

        const quoteOrders = orders.filter((o) => ["draft", "sent"].includes(o.state));
        const toDeliverOrders = orders.filter(
            (o) => o.state === "sale" && ["pending", "started", "partial"].includes(o.deliveryStatus),
        );
        const toInvoiceOrders = orders.filter((o) => o.state === "sale" && o.invoiceStatus === "to invoice");
        const spark = this._buildSparkline(k.sparkDays);

        return [
            {
                key: "all",
                isHero: true,
                spark,
                sparkLeft: `${k.confirmedCount} confirmed SOs`,
                sparkRight: `${k.orderCount} total`,
                label: "Confirmed Sales",
                value: this.fmtMoney(k.totalSales, cur),
                isBrand: true,
                sub: `${k.confirmedCount} SOs`,
                segments: [],
                footer: "Click to show all sales orders",
            },
            {
                key: "quote",
                isHero: false,
                label: "Quotations",
                value: this.fmtMoney(k.quoteAmount, cur),
                isBrand: false,
                sub: `${k.quoteCount} pending`,
                segments: byCustomer(quoteOrders),
                footer: `${k.quoteCount} waiting confirmation`,
            },
            {
                key: "to_deliver",
                isHero: false,
                label: "To Deliver",
                value: this.fmtMoney(k.toDeliverAmount, cur),
                isBrand: false,
                sub: `${k.toDeliverCount} SOs`,
                segments: byCustomer(toDeliverOrders),
                footer: `${k.toDeliverCount} open warehouse deliveries`,
            },
            {
                key: "to_invoice",
                isHero: false,
                label: "To Invoice",
                value: this.fmtMoney(k.toInvoiceAmount, cur),
                isBrand: false,
                sub: `${k.toInvoiceCount} SOs`,
                segments: byCustomer(toInvoiceOrders),
                footer: `${k.toInvoiceCount} ready for customer invoicing`,
            },
        ];
    }

    get statusTabs() {
        const orders = this.state.orders || [];
        const cnt = (fn) => orders.filter(fn).length;
        return [
            { key: "all", label: "All orders", smIco: "card", count: orders.length },
            { key: "quote", label: "Quotations", smIco: "receipt", count: cnt((o) => ["draft", "sent"].includes(o.state)) },
            {
                key: "to_deliver",
                label: "To Deliver",
                smIco: "truck",
                count: cnt((o) => o.state === "sale" && ["pending", "started", "partial"].includes(o.deliveryStatus)),
            },
            {
                key: "to_invoice",
                label: "To Invoice",
                smIco: "currency",
                count: cnt((o) => o.state === "sale" && o.invoiceStatus === "to invoice"),
            },
            {
                key: "done",
                label: "Completed",
                smIco: "check",
                count: cnt((o) => o.state === "sale" && o.deliveryStatus === "full" && o.invoiceStatus === "invoiced"),
            },
            { key: "cancel", label: "Cancelled", smIco: "clock", count: cnt((o) => o.state === "cancel") },
        ];
    }

    _markEdited() {
        if (this.state.activeViewId) {
            this.state.activeViewEdited = true;
        }
    }

    setStatusTab(tab) {
        this.state.statusTab = this.state.statusTab === tab && tab !== "all" ? "all" : tab;
        this.state.activeViewId = null;
        this.state.activeViewEdited = false;
        this.state.page = 1;
    }

    toggleFilterPopover() {
        const next = !this.state.filterPopoverOpen;
        this.closeAllPopovers();
        this.state.filterPopoverOpen = next;
        if (next && !this.state.customRules.length) {
            this.state.attrPickerOpen = true;
        }
    }

    openAttrPicker() {
        this.state.attrPickerOpen = true;
        this.state.attrQuery = "";
    }

    addRuleForAttr(fieldKey) {
        const def = this.getAttrDef(fieldKey);
        const ops = OPERATORS_BY_TYPE[def.type] || OPERATORS_BY_TYPE.text;
        const id = `rule-${this.ruleSeq++}`;
        const opts = def.type === "multiselect" ? this.getOptionsForField(fieldKey) : [];
        const newRule = {
            id,
            field: def.key,
            type: def.type,
            op: ops[0].key,
            values: opts.length ? [opts[0].value] : [],
            value: "",
        };
        this.state.customRules = [...this.state.customRules, newRule];
        this.state.attrPickerOpen = false;
        this.state.attrQuery = "";
        this._markEdited();
        this.state.page = 1;
        if (def.type === "multiselect" && !this.state.filterPopoverOpen) {
            this.state.editingRuleId = id;
            this.state.pillValQuery = "";
        }
    }

    changeRuleField(ruleId, nextField) {
        const def = this.getAttrDef(nextField);
        const ops = OPERATORS_BY_TYPE[def.type] || OPERATORS_BY_TYPE.text;
        const opts = def.type === "multiselect" ? this.getOptionsForField(nextField) : [];
        this.state.customRules = this.state.customRules.map((r) =>
            r.id === ruleId
                ? { ...r, field: def.key, type: def.type, op: ops[0].key, values: opts.length ? [opts[0].value] : [], value: "" }
                : r,
        );
        this._markEdited();
        this.state.page = 1;
    }

    changeRuleOp(ruleId, nextOp) {
        this.state.customRules = this.state.customRules.map((r) => (r.id === ruleId ? { ...r, op: nextOp } : r));
        this._markEdited();
        this.state.page = 1;
    }

    cycleRuleOp(ruleId) {
        const rule = this.state.customRules.find((r) => r.id === ruleId);
        if (!rule) return;
        const ops = this.getOperatorsForField(rule.field);
        const idx = ops.findIndex((o) => o.key === rule.op);
        const next = ops[(idx + 1) % ops.length];
        this.changeRuleOp(ruleId, next.key);
    }

    toggleRuleValue(ruleId, val) {
        this.state.customRules = this.state.customRules.map((r) => {
            if (r.id !== ruleId) return r;
            const cur = Array.isArray(r.values) ? r.values : [];
            const next = cur.includes(val) ? cur.filter((v) => v !== val) : [...cur, val];
            return { ...r, values: next };
        });
        this._markEdited();
        this.state.page = 1;
    }

    setRuleSingleValue(ruleId, val) {
        this.state.customRules = this.state.customRules.map((r) =>
            r.id === ruleId ? { ...r, values: val ? [val] : [] } : r,
        );
        this._markEdited();
        this.state.page = 1;
    }

    setRuleScalarValue(ruleId, val) {
        this.state.customRules = this.state.customRules.map((r) => (r.id === ruleId ? { ...r, value: val } : r));
        this._markEdited();
        this.state.page = 1;
    }

    applyQuickDate(ruleId, preset) {
        const now = new Date();
        let dt = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (preset === "last7") dt.setDate(dt.getDate() - 7);
        else if (preset === "last30") dt.setDate(dt.getDate() - 30);
        else if (preset === "thisMonth") dt = new Date(now.getFullYear(), now.getMonth(), 1);
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, "0");
        const d = String(dt.getDate()).padStart(2, "0");
        this.setRuleScalarValue(ruleId, `${y}-${m}-${d}`);
    }

    removeCustomRule(ruleId) {
        this.state.customRules = this.state.customRules.filter((r) => r.id !== ruleId);
        if (this.state.editingRuleId === ruleId) this.state.editingRuleId = null;
        this._markEdited();
        this.state.page = 1;
    }

    togglePillValueMenu(ruleId) {
        if (this.state.editingRuleId === ruleId) {
            this.state.editingRuleId = null;
            this.state.pillValQuery = "";
        } else {
            this.state.filterPopoverOpen = false;
            this.state.editingRuleId = ruleId;
            this.state.pillValQuery = "";
        }
    }

    togglePreset(key) {
        const cur = this.state.presets;
        this.state.presets = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
        this._markEdited();
        this.state.page = 1;
    }

    toggleRuleCombinator() {
        this.state.ruleCombinator = this.state.ruleCombinator === "all" ? "any" : "all";
        this._markEdited();
        this.state.page = 1;
    }

    toggleGroupBy(key) {
        const cur = this.state.groupBy;
        this.state.groupBy = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
        this.state.expandedGroups = {};
        this._markEdited();
        this.state.page = 1;
    }

    clearGroupBy() {
        this.state.groupBy = [];
        this.state.expandedGroups = {};
        this._markEdited();
        this.state.page = 1;
    }

    toggleGroupExpand(path) {
        const next = { ...this.state.expandedGroups };
        next[path] = !next[path];
        this.state.expandedGroups = next;
    }

    expandAllGroups() {
        const allPaths = {};
        const walk = (rows, groupKeys, level = 0, parentPath = "") => {
            if (level >= groupKeys.length) return;
            const key = groupKeys[level];
            const buckets = new Map();
            for (const r of rows) {
                const label = String(r[key] || "Unspecified");
                if (!buckets.has(label)) buckets.set(label, []);
                buckets.get(label).push(r);
            }
            for (const [label, items] of buckets.entries()) {
                const path = parentPath ? `${parentPath}::${label}` : label;
                allPaths[path] = true;
                walk(items, groupKeys, level + 1, path);
            }
        };
        walk(this.filteredTable.allMatched.map((o) => this._decorateRow(o)), this.state.groupBy);
        this.state.expandedGroups = allPaths;
    }

    collapseAllGroups() {
        this.state.expandedGroups = {};
    }

    toggleColumn(key) {
        this.state.visibleCols = { ...this.state.visibleCols, [key]: !this.state.visibleCols[key] };
        this._markEdited();
    }

    resetColumns() {
        this.state.visibleCols = defaultColumnsState();
    }

    setQuery(val) {
        this.state.query = val;
        this.state.page = 1;
    }

    toggleSort(key) {
        if (this.state.sortKey === key) {
            this.state.sortDir = this.state.sortDir === "descending" ? "ascending" : "descending";
        } else {
            this.state.sortKey = key;
            this.state.sortDir = ["name", "partnerName", "salespersonName", "stateLabel"].includes(key)
                ? "ascending"
                : "descending";
        }
        this.state.page = 1;
    }

    setPage(p) {
        this.state.page = Math.max(1, p);
    }

    clearFilters() {
        this.state.statusTab = "all";
        this.state.presets = [];
        this.state.customRules = [];
        this.state.groupBy = [];
        this.state.expandedGroups = {};
        this.state.query = "";
        this.state.activeViewId = null;
        this.state.activeViewEdited = false;
        this.closeAllPopovers();
        this.state.page = 1;
    }

    get decoratedRules() {
        return this.state.customRules.map((r) => {
            const def = this.getAttrDef(r.field);
            const ops = this.getOperatorsForField(r.field);
            const opDef = ops.find((o) => o.key === r.op) || ops[0];
            let opDisplay = opDef.label;
            let valuePills = [];
            let scalarDisplay = "Any";

            if (def.type === "multiselect") {
                const vals = Array.isArray(r.values) ? r.values : [];
                if (vals.length > 1 && opDef.multiLabel) opDisplay = opDef.multiLabel;
                const opts = this.getOptionsForField(r.field);
                valuePills = vals.map((v) => {
                    const found = opts.find((o) => o.value === v);
                    return { value: v, label: found ? found.label : v, tone: found ? found.tone : "" };
                });
                if (!valuePills.length) scalarDisplay = "Select…";
            } else if (def.type === "number") {
                scalarDisplay = r.value !== "" ? this.fmtMoney(Number(r.value), this.state.currency) : "Enter amount…";
            } else if (def.type === "date") {
                scalarDisplay = r.value ? this.fmtDate(r.value) : "Pick date…";
            } else {
                scalarDisplay = r.value ? r.value : "Enter text…";
            }

            return {
                ...r,
                fieldLabel: def.label,
                icon: def.icon,
                type: def.type,
                opDisplay,
                valuePills,
                scalarDisplay,
                hasSelectedValues: valuePills.length > 0,
            };
        });
    }

    get activePresetPills() {
        return this.state.presets.map((pk) => {
            const def = this.presetDefs.find((p) => p.key === pk);
            return { key: pk, label: def ? def.label : pk };
        });
    }

    _matchPreset(o, key) {
        if (key === "my_sales") return Boolean(o.isMine);
        if (key === "starred") return Boolean(o.starred);
        if (key === "intercompany") return Boolean(o.isIntercompany);
        if (key === "expired_quotes") return Boolean(o.isExpiredQuote);
        if (key === "late_deliveries") return Boolean(o.lateDelivery);
        if (key === "draft_invoice") return Boolean(o.hasDraftInvoice);
        if (key === "warnings") return Boolean(o.hasWarning);
        return true;
    }

    _matchRule(o, rule) {
        const raw = o[rule.field];
        if (rule.type === "multiselect") {
            const vals = Array.isArray(rule.values) ? rule.values : [];
            if (!vals.length) return true;
            const hit = vals.includes(String(raw ?? ""));
            return rule.op === "not_in" ? !hit : hit;
        }
        const sVal = String(rule.value ?? "").trim();
        if (!sVal) return true;
        if (rule.type === "number") {
            const a = Number(raw || 0);
            const b = Number(sVal || 0);
            if (rule.op === "gte") return a >= b;
            if (rule.op === "lte") return a <= b;
            if (rule.op === "gt") return a > b;
            if (rule.op === "lt") return a < b;
            return Math.abs(a - b) < 0.01;
        }
        if (rule.type === "date") {
            const a = String(raw || "");
            if (!a) return false;
            if (rule.op === "gte") return a >= sVal;
            if (rule.op === "lte") return a <= sVal;
            return a === sVal;
        }
        const a = String(raw || "").toLowerCase();
        const b = sVal.toLowerCase();
        if (rule.op === "not_contains") return !a.includes(b);
        if (rule.op === "eq") return a === b;
        return a.includes(b);
    }

    _decorateRow(o) {
        return {
            ...o,
            isGroup: false,
            dateOrderDisplay: this.fmtDate(o.dateOrder),
            datePlannedDisplay: this.fmtDate(o.datePlanned),
            untaxedDisplay: this.fmtMoney(o.amountUntaxed, o.currency),
            totalDisplay: this.fmtMoney(o.amountTotal, o.currency),
            stateTone:
                o.state === "sale"
                    ? "is-brand"
                    : o.state === "cancel"
                      ? "is-danger"
                      : "is-warn",
            deliveryTone:
                o.deliveryStatus === "full"
                    ? "is-brand"
                    : o.deliveryStatus === "partial" || o.deliveryStatus === "started"
                      ? "is-warn"
                      : o.isOverdue
                        ? "is-danger"
                        : "",
            invoiceTone:
                o.invoiceStatus === "invoiced"
                    ? "is-brand"
                    : o.invoiceStatus === "to invoice" || o.invoiceStatus === "upselling"
                      ? "is-warn"
                      : "",
        };
    }

    _buildGroupedItems(rows, groupKeys, level = 0, parentPath = "") {
        const key = groupKeys[level];
        const gDef = GROUP_OPTIONS.find((g) => g.key === key) || { key, label: key };
        const buckets = new Map();
        for (const r of rows) {
            const label = String(r[key] || "Unspecified");
            const sortVal = gDef.sortKey ? String(r[gDef.sortKey] || "") : label;
            if (!buckets.has(label)) {
                buckets.set(label, { label, sortVal, items: [], subtotal: 0 });
            }
            const b = buckets.get(label);
            b.items.push(r);
            if (r.state !== "cancel") b.subtotal += Number(r.amountTotal || 0);
        }
        const sortedBuckets = [...buckets.values()].sort((a, b) => {
            if (gDef.sortKey) return b.sortVal.localeCompare(a.sortVal);
            return b.subtotal - a.subtotal || a.label.localeCompare(b.label);
        });

        const out = [];
        for (const b of sortedBuckets) {
            const path = parentPath ? `${parentPath}::${b.label}` : b.label;
            const isExpanded = Boolean(this.state.expandedGroups[path]);
            const isCollapsed = !isExpanded;
            out.push({
                isGroup: true,
                key: `grp-${level}-${path}`,
                path,
                level,
                dimLabel: gDef.label,
                label: b.label,
                count: b.items.length,
                subtotalDisplay: this.fmtMoney(b.subtotal, this.state.currency),
                isCollapsed,
            });
            if (isExpanded) {
                if (level + 1 < groupKeys.length) {
                    out.push(...this._buildGroupedItems(b.items, groupKeys, level + 1, path));
                } else {
                    for (const item of b.items) out.push(item);
                }
            }
        }
        return out;
    }

    get filteredTable() {
        const orders = this.state.orders || [];
        const tab = this.state.statusTab;
        const presets = this.state.presets;
        const rules = this.state.customRules;
        const combinator = this.state.ruleCombinator;
        const q = (this.state.query || "").trim().toLowerCase();

        const matched = orders.filter((o) => {
            if (tab === "quote" && !["draft", "sent"].includes(o.state)) return false;
            if (
                tab === "to_deliver" &&
                !(o.state === "sale" && ["pending", "started", "partial"].includes(o.deliveryStatus))
            ) {
                return false;
            }
            if (tab === "to_invoice" && !(o.state === "sale" && o.invoiceStatus === "to invoice")) return false;
            if (tab === "done" && !(o.state === "sale" && o.deliveryStatus === "full" && o.invoiceStatus === "invoiced")) {
                return false;
            }
            if (tab === "cancel" && o.state !== "cancel") return false;
            for (const pk of presets) {
                if (!this._matchPreset(o, pk)) return false;
            }
            if (rules.length) {
                const ok =
                    combinator === "any"
                        ? rules.some((r) => this._matchRule(o, r))
                        : rules.every((r) => this._matchRule(o, r));
                if (!ok) return false;
            }
            if (q) {
                const hay = [
                    o.name,
                    o.partnerName,
                    o.clientOrderRef,
                    o.origin,
                    o.salespersonName,
                    o.companyName,
                    o.productPreview,
                ]
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const dir = this.state.sortDir === "ascending" ? 1 : -1;
        const sk = this.state.sortKey;
        const sorted = [...matched].sort((a, b) => {
            if (sk === "amountTotal" || sk === "amountUntaxed") {
                return (Number(a[sk] || 0) - Number(b[sk] || 0)) * dir;
            }
            return String(a[sk] || "").localeCompare(String(b[sk] || "")) * dir;
        });

        const isGrouped = this.state.groupBy.length > 0;
        let displayItems = [];
        let visibleRowIds = [];
        let page = 1;
        let pageCount = 1;
        let firstRow = sorted.length ? 1 : 0;
        let lastRow = sorted.length;

        if (isGrouped) {
            const decorated = sorted.map((o) => this._decorateRow(o));
            displayItems = this._buildGroupedItems(decorated, this.state.groupBy);
            visibleRowIds = displayItems.filter((it) => !it.isGroup).map((it) => it.id);
        } else {
            const pageSize = 15;
            pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
            page = Math.min(Math.max(1, this.state.page || 1), pageCount);
            const start = (page - 1) * pageSize;
            const pageSlice = sorted.slice(start, start + pageSize).map((o) => this._decorateRow(o));
            displayItems = pageSlice;
            visibleRowIds = pageSlice.map((it) => it.id);
            firstRow = sorted.length ? start + 1 : 0;
            lastRow = Math.min(start + pageSlice.length, sorted.length);
        }

        const filteredSum = sorted
            .filter((o) => o.state !== "cancel")
            .reduce((s, o) => s + Number(o.amountTotal || 0), 0);

        const activeFilterCount = presets.length + rules.length;
        const hasAnyActive = Boolean(activeFilterCount || isGrouped || tab !== "all" || q);
        const allVisibleSelected =
            visibleRowIds.length > 0 && visibleRowIds.every((id) => this.state.selectedIds.includes(id));

        return {
            displayItems,
            visibleRowIds,
            allVisibleSelected,
            allMatched: sorted,
            isGrouped,
            totalCount: orders.length,
            matchedCount: sorted.length,
            filteredSumDisplay: this.fmtMoney(filteredSum, this.state.currency),
            page,
            pageCount,
            firstRow,
            lastRow,
            activeFilterCount,
            hasAnyActive,
        };
    }

    get selectionSummary() {
        const ids = new Set(this.state.selectedIds);
        if (!ids.size) return null;
        const selected = (this.state.orders || []).filter((o) => ids.has(o.id));
        const total = selected.reduce((s, o) => s + Number(o.amountTotal || 0), 0);
        const confirmable = selected.filter((o) => ["draft", "sent"].includes(o.state)).length;
        return {
            count: selected.length,
            confirmable,
            totalDisplay: this.fmtMoney(total, this.state.currency),
            orders: selected,
        };
    }

    toggleRowSelection(id) {
        const cur = this.state.selectedIds;
        this.state.selectedIds = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    }

    toggleSelectAllVisible() {
        const vis = this.filteredTable.visibleRowIds;
        if (!vis.length) return;
        if (this.filteredTable.allVisibleSelected) {
            const visSet = new Set(vis);
            this.state.selectedIds = this.state.selectedIds.filter((id) => !visSet.has(id));
        } else {
            const merged = new Set([...this.state.selectedIds, ...vis]);
            this.state.selectedIds = [...merged];
        }
    }

    clearSelection() {
        this.state.selectedIds = [];
    }

    async toggleStar(orderId) {
        const target = this.state.orders.find((o) => o.id === orderId);
        if (target) target.starred = !target.starred;
        if (this.state.detail && this.state.detail.id === orderId) {
            this.state.detail.starred = !this.state.detail.starred;
        }
        try {
            const res = await this.orm.call("sale.order", "somot_sales_workspace_toggle_star", [Number(orderId)]);
            if (target) target.starred = Boolean(res.starred);
            if (this.state.detail && this.state.detail.id === orderId) {
                this.state.detail.starred = Boolean(res.starred);
            }
        } catch (e) {
            if (target) target.starred = !target.starred;
            if (this.state.detail && this.state.detail.id === orderId) {
                this.state.detail.starred = !this.state.detail.starred;
            }
            this.notification.add(e.message || "Unable to update star.", { type: "danger" });
        }
    }

    async runBulkAction(actionName) {
        if (!this.state.selectedIds.length || this.state.actionBusy) return;
        if (actionName === "export_csv") {
            const sel = this.selectionSummary?.orders || [];
            this._downloadOrdersCsv(sel, "selected-sales-orders");
            return;
        }
        this.state.actionBusy = true;
        try {
            const res = await this.orm.call("sale.order", "somot_sales_workspace_bulk_action", [
                this.state.selectedIds,
                actionName,
            ]);
            if (res?.message) this.notification.add(res.message, { type: "success" });
            if (res?.action) await this.action.doAction(res.action);
            if (res?.reload) {
                this.state.selectedIds = [];
                await this.load();
            }
        } catch (e) {
            this.notification.add(e.message || "Bulk action failed.", { type: "danger" });
        } finally {
            this.state.actionBusy = false;
        }
    }

    applySavedView(view) {
        const cfg = view?.config || {};
        this.state.statusTab = cfg.statusTab || "all";
        this.state.presets = Array.isArray(cfg.presets) ? [...cfg.presets] : [];
        this.state.customRules = Array.isArray(cfg.customRules)
            ? cfg.customRules.map((r) => ({
                  ...r,
                  values: Array.isArray(r.values) ? [...r.values] : r.value ? [String(r.value)] : [],
              }))
            : [];
        this.state.ruleCombinator = cfg.ruleCombinator === "any" ? "any" : "all";
        this.state.groupBy = Array.isArray(cfg.groupBy) ? [...cfg.groupBy] : [];
        this.state.expandedGroups = {};
        if (cfg.visibleCols && typeof cfg.visibleCols === "object") {
            this.state.visibleCols = { ...defaultColumnsState(), ...cfg.visibleCols };
        }
        if (cfg.sortKey) this.state.sortKey = cfg.sortKey;
        if (cfg.sortDir) this.state.sortDir = cfg.sortDir;
        this.state.activeViewId = view.id;
        this.state.activeViewEdited = false;
        this.closeAllPopovers();
        this.state.page = 1;
    }

    async saveCurrentView() {
        const name = (this.state.saveViewName || "").trim();
        if (!name || this.state.saveViewBusy) return;
        this.state.saveViewBusy = true;
        try {
            const config = {
                statusTab: this.state.statusTab,
                presets: [...this.state.presets],
                customRules: this.state.customRules.map((r) => ({
                    ...r,
                    values: Array.isArray(r.values) ? [...r.values] : [],
                })),
                ruleCombinator: this.state.ruleCombinator,
                groupBy: [...this.state.groupBy],
                visibleCols: { ...this.state.visibleCols },
                sortKey: this.state.sortKey,
                sortDir: this.state.sortDir,
            };
            const res = await this.orm.call("sale.order", "somot_sales_workspace_save_view", [
                name,
                config,
                false,
                Boolean(this.state.saveViewShared),
            ]);
            this.state.savedViews = res.savedViews || [];
            this.state.saveViewName = "";
            this.state.saveViewShared = false;
            const created = this.state.savedViews.find((v) => v.name === name);
            if (created) {
                this.state.activeViewId = created.id;
                this.state.activeViewEdited = false;
            }
            this.notification.add(`Saved view "${name}"`, { type: "success" });
        } catch (e) {
            this.notification.add(e.message || "Unable to save view.", { type: "danger" });
        } finally {
            this.state.saveViewBusy = false;
        }
    }

    async deleteSavedView(filterId) {
        try {
            const res = await this.orm.call("sale.order", "somot_sales_workspace_delete_view", [Number(filterId)]);
            this.state.savedViews = res.savedViews || [];
            if (this.state.activeViewId === filterId) {
                this.state.activeViewId = null;
                this.state.activeViewEdited = false;
            }
            this.notification.add("Saved view removed", { type: "info" });
        } catch (e) {
            this.notification.add(e.message || "Unable to remove saved view.", { type: "danger" });
        }
    }

    async openDrawer(orderId) {
        this.closeAllPopovers();
        this.state.selectedId = orderId;
        await this.loadDetail(orderId);
    }

    async loadDetail(orderId) {
        const req = (this.detailReq = (this.detailReq || 0) + 1);
        this.state.detailBusy = true;
        this.state.detailError = "";
        try {
            const detail = await this.orm.call("sale.order", "somot_sales_workspace_detail", [Number(orderId)]);
            if (req !== this.detailReq) return;
            this.state.detail = detail;
        } catch (e) {
            if (req === this.detailReq) {
                this.state.detailError = e.message || "Unable to load sales order details.";
            }
        } finally {
            if (req === this.detailReq) {
                this.state.detailBusy = false;
            }
        }
    }

    closeDrawer() {
        this.state.selectedId = null;
        this.state.detail = null;
        this.state.detailError = "";
    }

    onSheetBackdropClick(ev) {
        if (ev.target === this.sheetDialog.el) {
            this.closeDrawer();
        }
    }

    async runOrderAction(actionName) {
        if (!this.state.selectedId || this.state.actionBusy) return;
        this.state.actionBusy = true;
        try {
            const res = await this.orm.call("sale.order", "somot_sales_workspace_action", [
                Number(this.state.selectedId),
                actionName,
            ]);
            if (res?.message) this.notification.add(res.message, { type: "success" });
            if (res?.action) {
                if (res.action.target !== "new") {
                    this.closeDrawer();
                }
                await this.action.doAction(res.action, {
                    onClose: () => {
                        if (res.action.target === "new") {
                            this.load();
                        }
                    },
                });
                return;
            }
            if (res?.reload) await this.load();
        } catch (e) {
            this.notification.add(e.message || "Action failed.", { type: "danger" });
        } finally {
            this.state.actionBusy = false;
        }
    }

    async openForm(orderId = null) {
        this.closeDrawer();
        await this.action.doAction({
            type: "ir.actions.act_window",
            res_model: "sale.order",
            res_id: orderId ? Number(orderId) : false,
            views: [[false, "form"]],
            target: "current",
        });
    }

    async openRelated(model, recordId) {
        this.closeDrawer();
        await this.action.doAction({
            type: "ir.actions.act_window",
            res_model: model,
            res_id: Number(recordId),
            views: [[false, "form"]],
            target: "current",
        });
    }

    async openNativeList() {
        await this.action.doAction("sale.action_quotations_with_onboarding");
    }

    _downloadOrdersCsv(rows, prefix) {
        if (!rows.length) return;
        downloadLumaCsv(
            `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`,
            ["SO Reference", "Customer", "Company", "Salesperson", "Order Date", "Delivery Date", "Status", "Delivery", "Invoicing", "Origin", "Currency", "Untaxed", "Total"],
            rows.map((r) => [
                r.name,
                r.partnerName,
                r.companyName,
                r.salespersonName,
                r.dateOrder,
                r.datePlanned,
                r.stateLabel,
                r.deliveryLabel,
                r.invoiceLabel,
                r.origin,
                r.currency,
                r.amountUntaxed,
                r.amountTotal,
            ]),
        );
    }

    exportCsv() {
        this._downloadOrdersCsv(this.filteredTable.allMatched, "sales-orders");
    }
}

registry.category("actions").add("somot_sales_workspace.Overview", SalesWorkspace);

/** @odoo-module **/
import { Component, useEffect, useRef, useState, onWillStart, onWillUpdateProps, onWillUnmount } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { user } from "@web/core/user";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";

const CASH_SWR_CACHE = new Map();
const CASH_SWR_FRESH_MS = 30_000;
const CASH_SWR_MAX_AGE_MS = 300_000;
const CASH_SWR_MAX_ENTRIES = 24;

function cashSwrSet(key, value) {
 if (!key) return;
 CASH_SWR_CACHE.delete(key);
 CASH_SWR_CACHE.set(key, { ts: Date.now(), value });
 while (CASH_SWR_CACHE.size > CASH_SWR_MAX_ENTRIES) {
  CASH_SWR_CACHE.delete(CASH_SWR_CACHE.keys().next().value);
 }
}
import { deserializeDate } from "@web/core/l10n/dates";
import { patch } from "@web/core/utils/patch";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { formatCurrency } from "@web/core/currency";
import { DashboardKanbanRenderer } from "@account/views/account_dashboard_kanban/account_dashboard_kanban_renderer";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
import { buildRosePieSlices } from "@somot_theme/reui_csv";
import { MovementChart, CashFlowHeroChart } from "./movement_chart";
import { AnimatedAmount } from "./animated_amount";

const DONUT_PALETTE = ["#009b0f", "#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e"];
const OP_CHANNEL_COLORS = {
 dinein: "#2563eb",     // Blue — Dine-in
 grabfood: "#16a34a",   // Green — GrabFood
 foodpanda: "#ec4899",  // Pink — Foodpanda
 shopeefood: "#f97316", // Orange — ShopeeFood (Production)
 takeaway: "#f97316",   // Orange — Takeaway (UAT)
 online: "#f97316",     // Orange — Online / ShopeeFood
};
const OP_REV_PALETTE = ["#2563eb", "#16a34a", "#ec4899", "#f97316", "#94a3b8"];
const OP_COST_PALETTE = ["#6366f1", "#06b6d4", "#f59e0b", "#cbd5e1", "#e2e8f0"];
const OP_COST_SHORT_LABELS = {
 cogs: "COGS",
 labor: "Labor",
 rental: "Rent",
 platform_marketing: "Platform",
 utilities: "Utilities",
 supplies: "Supplies",
 overhead: "Overhead",
 other: "Other",
};

function opChannelColor(key, label, idx) {
 const k = String(key || "").toLowerCase();
 if (OP_CHANNEL_COLORS[k]) return OP_CHANNEL_COLORS[k];
 const low = String(label || "").toLowerCase();
 if (low.includes("dine")) return "#2563eb";
 if (low.includes("grab")) return "#16a34a";
 if (low.includes("panda")) return "#ec4899";
 if (low.includes("shopee") || low.includes("take") || low.includes("online")) return "#f97316";
 return OP_REV_PALETTE[idx % OP_REV_PALETTE.length];
}

function lerpHex(hexA, hexB, t) {
 const a = parseInt(hexA.slice(1), 16);
 const b = parseInt(hexB.slice(1), 16);
 const clamped = Math.max(0, Math.min(1, t));
 const r = Math.round(((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * clamped));
 const g = Math.round(((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * clamped));
 const bl = Math.round((a & 255) + (((b & 255) - (a & 255)) * clamped));
 return "#" + [r, g, bl].map(v => v.toString(16).padStart(2, "0")).join("");
}

export class CashOverview extends Component {
 static components = { MovementChart, CashFlowHeroChart, AnimatedAmount, Dropdown, DropdownItem, SomotCalendarPicker };
 static template = "somot_cash_dashboard.Overview";
 static props = ["domain", "context"];

 setup() {
  this.orm = useService("orm");
  this.action = useService("action");
  this._unmounted = false;
  onWillUnmount(() => { this._unmounted = true; });
  const sidebarDemo = useService("somot.dashboard_demo");
  const demoOwner = {};
  useEffect(() => {
   sidebarDemo.set(demoOwner, Boolean(this.state.uiDemoAllowed), this.state.demo, () => this.toggleDemo());
   return () => sidebarDemo.clear(demoOwner);
  }, () => [this.state.demo, this.state.uiDemoAllowed]);
  this.state = useState({
   data: null, hero: null, board: null, operating: null,
   from: "", to: "", journal: "", currency: "",
   businessScope: "", bankCurrency: "", movementCurrency: "",
   attentionTab: "review", expenseMode: "needs_action", expenseGroup: "", expenseCurrency: "", expenseQuery: "",
   expensePage: 1, expenseSortKey: "", expenseSortDirection: "ascending",
   expenseColumnFilters: { unit: "", category: "", statusLabel: "" },
   expensePreview: null,
   expensePreviewInvoice: null,
   bankTableCurrency: "", bankOnlyAttention: false, selectedBankId: "",
   txFilter: "all", txQuery: "", txPage: 1, txSortKey: "date", txSortDirection: "descending",
   bankTransactionPreview: null,
   expandedColumns: [], hoveredBank: null, hoveredHealth: null,
   opActiveKpi: "", opRevDim: "branch", opCostDim: "branch", opCrossFilter: null,
   opIncludeDrafts: true,
   opTxTab: "sales", opBillFilter: "all", opCostOnlyUnclassified: false,
   opTxQuery: "", opTxPage: 1, opTxSortKey: "", opTxSortDir: "descending",
   opTxColFilters: { unit: "", dim: "", status: "" },
   opPreview: null, opPreviewInvoice: null,
   opReconUnitSort: "profit", opReconExpandedUnitId: null, opReconShowOpex: false,
   opBreakdownSubTab: "vendor",
   bmQuery: "", bmUnitType: "all", bmHealthFilter: "all",
   bmSortKey: "net_sales", bmSortDir: "descending", bmCompactPct: false,
   bmCols: { share: true, cogs: true, gross: true, labor: true, opex: true, health: true },
   hoveredOpRevKey: null, hoveredOpRevSource: "chart",
   hoveredOpCostKey: null, hoveredOpCostSource: "chart",
   cashChartMode: "inout", cashHoverDayIdx: null,
   busy: false, boardBusy: false, operatingBusy: false, operatingError: "",
   uiDemoAllowed: false, demo: false,
  });
  this.request = 0;
  const owner = this;
  this.onDateRangeChange = ({ from, to }) => {
   if (!from || !to) return;
   const changed = from !== this.state.from || to !== this.state.to;
   this.state.from = from;
   this.state.to = to;
   if (changed) {
    if (this.state.demo) {
     this.syncOperatingTxDefaults();
    } else {
     this.load(this.props, { swr: true });
    }
   }
  };
  this.rangePicker = useDateTimePicker({
   target: "cash-date-range",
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
   onApply: values => {
    if (Array.isArray(values) && values[0] && values[1]) {
     const nextFrom = values[0].toISODate();
     const nextTo = values[1].toISODate();
     const changed = nextFrom !== owner.state.from || nextTo !== owner.state.to;
     owner.state.from = nextFrom;
     owner.state.to = nextTo;
     if (changed) {
      if (owner.state.demo) {
       owner.syncOperatingTxDefaults();
      } else {
       void owner.load(owner.props, { swr: true });
      }
     }
    }
   },
  });
  this.expensePreviewDialog = useRef("expense-preview");
  this.bankTransactionDialog = useRef("bank-transaction-preview");
  this.opPreviewDialog = useRef("op-preview");
  useEffect(dialog => {
   if (!dialog) return;
   dialog.showModal();
   return () => dialog.close();
  }, () => [this.expensePreviewDialog.el || this.bankTransactionDialog.el || this.opPreviewDialog.el]);
  onWillStart(() => this.load(this.props, { swr: true }));
  onWillUpdateProps(async p => {
   if (this._propsLoadKey(p) !== this._propsLoadKey(this.props)) {
    if (JSON.stringify(p.context?.allowed_company_ids) !== JSON.stringify(this.props.context?.allowed_company_ids)) {
     this.state.businessScope = "";
     this.state.expandedColumns = [];
    }
    await this.load(p, { swr: true });
   }
  });
 }

 _propsLoadKey(p) {
  const cids = Array.isArray(p?.context?.allowed_company_ids) ? p.context.allowed_company_ids : [];
  return JSON.stringify({ domain: p?.domain || [], allowed_company_ids: cids });
 }

 _cashSwrKey(props, fromVal, toVal) {
  const cids = Array.isArray(props?.context?.allowed_company_ids)
   ? props.context.allowed_company_ids
   : (Array.isArray(user.context?.allowed_company_ids) ? user.context.allowed_company_ids : []);
  return JSON.stringify({
   uid: user.userId || 0,
   cids,
   domain: props?.domain || [],
   from: fromVal || "",
   to: toVal || "",
   scope: this.state.businessScope || "",
   drafts: Boolean(this.state.opIncludeDrafts),
   mode: this.state.expenseMode || "",
   journal: this.state.journal || "",
   currency: this.state.currency || "",
  });
 }

 _applyLoadedBundle(bundle, seq, boardSeq, opSeq, { resetTxDefaults = true } = {}) {
  if (this._unmounted || seq !== this.request) return;
  const { hero, board, data, opRes } = bundle;
  this.realHero = hero;
  this.realData = data;
  this.state.hero = hero;
  if (boardSeq === this.boardRequest) this.state.board = board;
  if (opSeq === this.operatingRequest) {
   if (opRes.ok) {
    this.state.operating = opRes.value;
    this.state.operatingError = "";
   } else {
    this.state.operatingError = opRes.error;
   }
   this.state.operatingBusy = false;
  }
  this.state.data = data;
  this.state.from = data.date_from;
  this.state.to = data.date_to;
  this.state.uiDemoAllowed = Boolean(data?.ui_demo_allowed || hero?.ui_demo_allowed);
  const defaultDemo = Boolean(this.state.uiDemoAllowed);
  this.state.demo = Boolean(this.state.uiDemoAllowed && (this.demoChoice ?? defaultDemo));
  if (resetTxDefaults) this.syncOperatingTxDefaults();
 }

 async _fetchCashBundle(props, reqKey, seq, boardSeq, opSeq, { silent = false } = {}) {
  if (!silent) {
   this.state.boardBusy = false;
   this.state.busy = true;
   this.state.operatingBusy = true;
   this.state.operatingError = "";
  }
  const opPromise = this.orm.call("account.journal", "somot_operating_overview", [], {
   date_from: this.state.from || false,
   date_to: this.state.to || false,
   scope_id: this.state.businessScope || false,
   include_drafts: this.state.opIncludeDrafts,
   include_hero: true,
   context: props.context,
  }).then(
   value => ({ ok: true, value }),
   err => ({ ok: false, error: err?.data?.message || err?.message || "Could not load Operating metrics." }),
  );
  try {
   const [board, data, opRes] = await Promise.all([
    this.orm.call("account.journal", "somot_expense_workspace", [], { date_from: this.state.from || false, date_to: this.state.to || false, scope_id: this.state.businessScope || false, mode: this.state.expenseMode, context: props.context }),
    this.orm.call("account.journal", "somot_cash_overview", [], { journal_domain: props.domain || [], date_from: this.state.from || false, date_to: this.state.to || false, journal_id: this.state.journal || false, currency_id: this.state.currency || false, context: props.context }),
    opPromise,
   ]);
   const hero = opRes.ok && opRes.value?.hero ? opRes.value.hero : await this.orm.call("account.journal", "somot_finance_hero", [], { date_from: this.state.from || false, date_to: this.state.to || false, scope_id: this.state.businessScope || false, context: props.context });
   const bundle = { hero, board, data, opRes };
   if (opRes.ok) {
    cashSwrSet(reqKey, bundle);
    const resolvedKey = this._cashSwrKey(props, data?.date_from, data?.date_to);
    if (resolvedKey !== reqKey) cashSwrSet(resolvedKey, bundle);
   }
   this._applyLoadedBundle(bundle, seq, boardSeq, opSeq, { resetTxDefaults: !silent });
  } finally {
   if (!silent && !this._unmounted && seq === this.request) {
    this.state.busy = false;
    if (opSeq === this.operatingRequest) this.state.operatingBusy = false;
   }
  }
 }

 moneyLabel(value) { return dashboardMoney(value); }
 hasBalanceGap(row) { return Boolean(row?.gap_amount && Math.abs(Number(row.gap_amount)) > 0.01); }

 async load(props = this.props, { swr = false } = {}) {
  const effectiveProps = props && typeof props === "object" && "context" in props ? props : this.props;
  const seq = ++this.request;
  const boardSeq = (this.boardRequest || 0) + 1;
  this.boardRequest = boardSeq;
  const opSeq = (this.operatingRequest || 0) + 1;
  this.operatingRequest = opSeq;
  const reqKey = this._cashSwrKey(effectiveProps, this.state.from, this.state.to);
  if (!swr) {
   CASH_SWR_CACHE.clear();
  } else {
   const entry = CASH_SWR_CACHE.get(reqKey);
   if (entry) {
    const age = Date.now() - entry.ts;
    if (age < CASH_SWR_MAX_AGE_MS) {
     this._applyLoadedBundle(entry.value, seq, boardSeq, opSeq, { resetTxDefaults: true });
     this.state.busy = false;
     this.state.operatingBusy = false;
     if (age >= CASH_SWR_FRESH_MS) {
      void this._fetchCashBundle(effectiveProps, reqKey, seq, boardSeq, opSeq, { silent: true });
     }
     return;
    }
   }
  }
  await this._fetchCashBundle(effectiveProps, reqKey, seq, boardSeq, opSeq, { silent: false });
 }

 syncOperatingTxDefaults() {
  const op = this.activeOperating;
  const tx = op?.transactions;
  this.state.opCrossFilter = null;
  this.state.opCostOnlyUnclassified = false;
  this.state.opTxQuery = "";
  this.state.opTxPage = 1;
  this.state.opTxSortKey = "";
  this.state.opTxSortDir = "descending";
  this.state.opTxColFilters = { unit: "", dim: "", status: "" };
  if (tx?.default_tab === "bills") {
   this.state.opTxTab = "bills";
   this.state.opBillFilter = tx.default_bill_filter || "overdue";
  } else {
   this.state.opTxTab = "sales";
   this.state.opBillFilter = "all";
  }
 }

 async retryOperating() {
  const opSeq = (this.operatingRequest || 0) + 1;
  this.operatingRequest = opSeq;
  this.state.operatingBusy = true;
  this.state.operatingError = "";
  try {
   const value = await this.orm.call("account.journal", "somot_operating_overview", [], {
    date_from: this.state.from || false,
    date_to: this.state.to || false,
    scope_id: this.state.businessScope || false,
    include_drafts: this.state.opIncludeDrafts,
    context: this.props.context,
   });
   if (opSeq === this.operatingRequest) {
    this.state.operating = value;
    this.state.operatingError = "";
    this.syncOperatingTxDefaults();
   }
  } catch (err) {
   if (opSeq === this.operatingRequest) {
    this.state.operatingError = err?.data?.message || err?.message || "Could not load Operating metrics.";
   }
  } finally {
   if (opSeq === this.operatingRequest) this.state.operatingBusy = false;
  }
 }

 setOpIncludeDrafts(flag) {
  const next = Boolean(flag);
  if (this.state.opIncludeDrafts === next) return;
  this.state.opIncludeDrafts = next;
  if (this.state.demo) {
   this.syncOperatingTxDefaults();
   return;
  }
  void this.retryOperating();
 }

 setOpQuickScope(scopeId) {
  const next = scopeId ? String(scopeId) : "";
  if (String(this.state.businessScope || "") === next) return;
  this.state.businessScope = next;
  if (this.state.demo) {
   this.syncOperatingTxDefaults();
   return;
  }
  void this.load(this.props, { swr: true });
 }

 toggleDemo() {
  this.state.demo = !this.state.demo;
  this.demoChoice = this.state.demo;
  this.state.hoveredBank = null;
  this.state.hoveredHealth = null;
  this.state.bankTableCurrency = "";
  this.state.bankOnlyAttention = false;
  this.state.selectedBankId = "";
  this.state.txFilter = "all";
  this.state.txPage = 1;
  this.state.expenseGroup = "";
  this.state.expensePage = 1;
  this.state.opActiveKpi = "";
  this.syncOperatingTxDefaults();
 }

 buildDemoBundle() {
  const from = this.state.from || "2026-11-01";
  const to = this.state.to || "2026-11-30";
  const endDate = new Date(to + "T00:00:00Z");
  const countDays = 20;
  const phpDays = [];
  const vndDays = [];
  for (let i = 0; i < countDays; i++) {
   const d = new Date(endDate);
   d.setUTCDate(endDate.getUTCDate() - (countDays - 1 - i));
   const iso = d.toISOString().slice(0, 10);
   const pin = i % 6 === 0 ? 0 : 94000 + ((i * 37181) % 148000);
   const pout = i % 5 === 0 ? 22000 : 52000 + ((i * 29473) % 118000);
   phpDays.push({ date: iso, in_amount: pin, out_amount: pout, amount: pin - pout, positive: pin >= pout });
   const vin = i % 4 === 0 ? 45000000 : 18000000 + ((i * 11900000) % 42000000);
   const vout = i % 3 === 0 ? 32000000 : 12000000 + ((i * 9400000) % 28000000);
   vndDays.push({ date: iso, in_amount: vin, out_amount: vout, amount: vin - vout, positive: vin >= vout });
  }
  const phpIn = phpDays.reduce((s, d) => s + d.in_amount, 0);
  const phpOut = phpDays.reduce((s, d) => s + d.out_amount, 0);
  const vndIn = vndDays.reduce((s, d) => s + d.in_amount, 0);
  const vndOut = vndDays.reduce((s, d) => s + d.out_amount, 0);
  const fPhp = n => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n);
  const fVnd = n => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
  return {
   data: {
    date_from: phpDays[0].date,
    date_to: phpDays[phpDays.length - 1].date,
    totals: [
     { id: "demo-php", currency: "PHP", accounts: 4, balance: fPhp(3486500), balance_amount: 3486500, balance_known: true, ledger_balance: fPhp(3474000), ledger_amount: 3474000, gap_count: 1, inflow: fPhp(phpIn), inflow_amount: phpIn, outflow: fPhp(phpOut), outflow_amount: phpOut, net: fPhp(phpIn - phpOut), net_amount: phpIn - phpOut, pending: 7, unknown: 0, days: phpDays },
     { id: "demo-vnd", currency: "VND", accounts: 1, balance: fVnd(1245000000), balance_amount: 1245000000, balance_known: true, ledger_balance: fVnd(1245000000), ledger_amount: 1245000000, gap_count: 0, inflow: fVnd(vndIn), inflow_amount: vndIn, outflow: fVnd(vndOut), outflow_amount: vndOut, net: fVnd(vndIn - vndOut), net_amount: vndIn - vndOut, pending: 2, unknown: 0, days: vndDays },
    ],
    rows: [
     { id: "demo-bpi", name: "BPI Operating Account", account_label: "BPI — Main Operating", account_number: "0041-8892-4821", company: "So Mot Restaurant", currency: "PHP", logo: "bpi", balance: fPhp(1485000), balance_amount: 1485000, balance_date: to, ledger_balance: fPhp(1485000), ledger_amount: 1485000, balance_gap: fPhp(0), gap_amount: 0, inflow: fPhp(Math.round(phpIn * 0.44)), inflow_amount: Math.round(phpIn * 0.44), outflow: fPhp(Math.round(phpOut * 0.48)), outflow_amount: Math.round(phpOut * 0.48), pending: 3 },
     { id: "demo-bdo", name: "BDO Treasury Account", account_label: "BDO — Treasury & Payroll", account_number: "0029-4410-9104", company: "So Mot HO", currency: "PHP", logo: "bdo", balance: fPhp(1062000), balance_amount: 1062000, balance_date: to, ledger_balance: fPhp(1062000), ledger_amount: 1062000, balance_gap: fPhp(0), gap_amount: 0, inflow: fPhp(Math.round(phpIn * 0.28)), inflow_amount: Math.round(phpIn * 0.28), outflow: fPhp(Math.round(phpOut * 0.30)), outflow_amount: Math.round(phpOut * 0.30), pending: 2 },
     { id: "demo-pnb", name: "PNB Supply Hub", account_label: "PNB — CWH Supply", account_number: "1208-7731-2055", company: "Central Warehouse", currency: "PHP", logo: "pnb", balance: fPhp(594500), balance_amount: 594500, balance_date: to, ledger_balance: fPhp(582000), ledger_amount: 582000, balance_gap: fPhp(12500), gap_amount: 12500, inflow: fPhp(Math.round(phpIn * 0.16)), inflow_amount: Math.round(phpIn * 0.16), outflow: fPhp(Math.round(phpOut * 0.14)), outflow_amount: Math.round(phpOut * 0.14), pending: 2 },
     { id: "demo-gcash", name: "GCash Merchant", account_label: "GCash — Delivery & QR", account_number: "0917-552-8840", company: "So Mot Restaurant", currency: "PHP", logo: "gcash", balance: fPhp(345000), balance_amount: 345000, balance_date: to, ledger_balance: fPhp(345000), ledger_amount: 345000, balance_gap: fPhp(0), gap_amount: 0, inflow: fPhp(Math.round(phpIn * 0.12)), inflow_amount: Math.round(phpIn * 0.12), outflow: fPhp(Math.round(phpOut * 0.08)), outflow_amount: Math.round(phpOut * 0.08), pending: 0 },
     { id: "demo-tpb", name: "TPBank VN Treasury", account_label: "TPBank — Vietnam HQ", account_number: "0381-9904-001", company: "So Mot VN", currency: "VND", logo: "tpbank", balance: fVnd(1245000000), balance_amount: 1245000000, balance_date: to, ledger_balance: fVnd(1245000000), ledger_amount: 1245000000, balance_gap: fVnd(0), gap_amount: 0, inflow: fVnd(vndIn), inflow_amount: vndIn, outflow: fVnd(vndOut), outflow_amount: vndOut, pending: 2 },
    ],
    recent: [
     { id: "demo-tx-1", move_id: null, journal_id: "demo-bpi", date: phpDays[countDays - 1].date, label: "GrabFood Settlement Batch #418", partner: "Grab Philippines Inc.", bank: "BPI — Main Operating", currency: "PHP", amount: "+" + fPhp(146800), amount_num: 146800, incoming: true },
     { id: "demo-tx-2", move_id: null, journal_id: "demo-pnb", date: phpDays[countDays - 1].date, label: "Meat & Poultry Cold-Chain Restock", partner: "San Miguel Foods Supply", bank: "PNB — CWH Supply", currency: "PHP", amount: "−" + fPhp(98400), amount_num: -98400, incoming: false },
     { id: "demo-tx-3", move_id: null, journal_id: "demo-bpi", date: phpDays[countDays - 2].date, label: "Daily Store Cash Deposit · BGC & Makati", partner: "So Mot Branches", bank: "BPI — Main Operating", currency: "PHP", amount: "+" + fPhp(218500), amount_num: 218500, incoming: true },
     { id: "demo-tx-4", move_id: null, journal_id: "demo-bdo", date: phpDays[countDays - 2].date, label: "Semi-Monthly Payroll Disbursement", partner: "So Mot Operations Team", bank: "BDO — Treasury & Payroll", currency: "PHP", amount: "−" + fPhp(284000), amount_num: -284000, incoming: false },
     { id: "demo-tx-5", move_id: null, journal_id: "demo-gcash", date: phpDays[countDays - 3].date, label: "QR & In-Store GCash Merchant Payout", partner: "G-Xchange Inc.", bank: "GCash — Delivery & QR", currency: "PHP", amount: "+" + fPhp(74250), amount_num: 74250, incoming: true },
     { id: "demo-tx-6", move_id: null, journal_id: "demo-tpb", date: phpDays[countDays - 3].date, label: "Saigon Back-Office Lease & Utilities", partner: "Bitexco Property Leasing", bank: "TPBank — Vietnam HQ", currency: "VND", amount: "−" + fVnd(38500000), amount_num: -38500000, incoming: false },
     { id: "demo-tx-7", move_id: null, journal_id: "demo-bpi", date: phpDays[countDays - 4].date, label: "Foodpanda Weekly Merchant Settlement", partner: "Delivery Hero PH", bank: "BPI — Main Operating", currency: "PHP", amount: "+" + fPhp(92600), amount_num: 92600, incoming: true },
     { id: "demo-tx-8", move_id: null, journal_id: "demo-bdo", date: phpDays[countDays - 5].date, label: "Meralco Commercial Electricity · Nov", partner: "Manila Electric Company", bank: "BDO — Treasury & Payroll", currency: "PHP", amount: "−" + fPhp(46900), amount_num: -46900, incoming: false },
    ],
    journals: this.realData?.journals?.length ? this.realData.journals : [
     { id: "demo-bpi", name: "BPI — Main Operating" },
     { id: "demo-bdo", name: "BDO — Treasury & Payroll" },
     { id: "demo-pnb", name: "PNB — CWH Supply" },
     { id: "demo-gcash", name: "GCash — Delivery & QR" },
     { id: "demo-tpb", name: "TPBank — Vietnam HQ" },
    ],
    currencies: this.realData?.currencies?.length ? this.realData.currencies : [
     { id: "demo-php", name: "PHP" },
     { id: "demo-vnd", name: "VND" },
    ],
   },
   hero: {
    available: true,
    currency: "PHP",
    net_sales: fPhp(2846000),
    net_sales_amount: 2846000,
    recognized_costs: fPhp(2218400),
    operating_result: fPhp(627600),
    operating_result_amount: 627600,
    operating_margin: 22.1,
    negative_result: false,
    supplier_payables: fPhp(418200),
    supplier_payable_count: 11,
    supplier_payable_amounts: [{ currency: "PHP", amount: 418200, display: fPhp(418200) }],
    supplier_overdue: fPhp(64500),
    supplier_overdue_count: 3,
    pending_collections: fPhp(192400),
    pending_collection_count: 5,
    pending_collection_amounts: [{ currency: "PHP", amount: 192400, display: fPhp(192400) }],
    pending_sources: 4,
    draft_bills: 2,
    review_count: 1,
    review_notes: ["1 branch missing delivery commission reconciliation"],
    provisional: true,
    status: "UI demo · sample only",
    scope_name: "So Mot Group (Demo)",
    units: this.realHero?.units || [],
    health: {
     available: true,
     cogs_pct: 35.0, cogs_display: fPhp(996100),
     labor_pct: 12.0, labor_display: fPhp(341520),
     operating_pct: 28.0, operating_display: fPhp(796880),
     income_pct: 25.0, income_display: fPhp(711500),
    },
    branch_heatmap: [
     { id: 22, name: "Pioneer Center", is_cwh: false, tag: "Restaurant", net_sales: 648000, net_sales_display: fPhp(648000), cogs_pct: 32.4, labor_pct: 11.2, operating_pct: 23.8, margin_pct: 32.6, cogs_display: fPhp(209952), labor_display: fPhp(72576), operating_display: fPhp(154224), ebit_display: fPhp(211248) },
     { id: 23, name: "Catholic Trade", is_cwh: false, tag: "Restaurant", net_sales: 542000, net_sales_display: fPhp(542000), cogs_pct: 34.8, labor_pct: 12.6, operating_pct: 25.4, margin_pct: 27.2, cogs_display: fPhp(188616), labor_display: fPhp(68292), operating_display: fPhp(137668), ebit_display: fPhp(147424) },
     { id: 24, name: "Unimart", is_cwh: false, tag: "Restaurant", net_sales: 495000, net_sales_display: fPhp(495000), cogs_pct: 36.2, labor_pct: 14.1, operating_pct: 29.4, margin_pct: 20.3, cogs_display: fPhp(179190), labor_display: fPhp(69795), operating_display: fPhp(145530), ebit_display: fPhp(100485) },
     { id: 25, name: "Ayala Mall", is_cwh: false, tag: "Restaurant", net_sales: 684000, net_sales_display: fPhp(684000), cogs_pct: 35.1, labor_pct: 13.4, operating_pct: 31.8, margin_pct: 19.7, cogs_display: fPhp(240084), labor_display: fPhp(91656), operating_display: fPhp(217512), ebit_display: fPhp(134748) },
     { id: 26, name: "UST", is_cwh: false, tag: "Restaurant", net_sales: 477000, net_sales_display: fPhp(477000), cogs_pct: 41.5, labor_pct: 16.8, operating_pct: 28.2, margin_pct: 13.5, cogs_display: fPhp(197955), labor_display: fPhp(80136), operating_display: fPhp(134514), ebit_display: fPhp(64395) },
     { id: 20, name: "Central Warehouse", is_cwh: true, tag: "CWH", net_sales: 1280000, net_sales_display: fPhp(1280000), cogs_pct: 74.5, labor_pct: 6.2, operating_pct: 5.8, margin_pct: 13.5, cogs_display: fPhp(953600), labor_display: fPhp(79360), operating_display: fPhp(74240), ebit_display: fPhp(172800) },
    ],
   },
   board: {
    scope_name: "So Mot Group (Demo)",
    date_from: phpDays[0].date,
    date_to: phpDays[countDays - 1].date,
    mode: this.state.expenseMode || "needs_action",
    can_view_bills: true,
    can_create_bill: true,
    groups: [
     {
      key: "purchases",
      title: "Purchases & COGS",
      description: "Supply bills and goods purchases",
      available: true,
      money: [{ label: "Open payables", currency: "PHP", display: fPhp(264500) }],
      all_count: 3,
      needs_count: 2,
      items: [
       { key: "demo-exp-1", model: "account.move", id: null, bill_count: 2, title: "San Miguel Foods Supply · Nov 2026", reference: "2 bills · Nov 2026", unit: "Central Warehouse", category: "Processed Food", detail: "Grouped display only; original bills remain separate.", currency: "PHP", amount: fPhp(164500), basis: "Outstanding", status: "Overdue", tone: "urgent", needs_action: true, date: phpDays[countDays - 6].date, due: phpDays[countDays - 2].date, priority: 0 },
       { key: "demo-exp-2", model: "account.move", id: null, bill_count: 1, title: "Artisan Bakery Manila", reference: "BILL/2026/1148", unit: "So Mot Restaurant", category: "Bread", detail: "Missing supplier invoice attachment", currency: "PHP", amount: fPhp(42800), basis: "Outstanding", status: "Missing document", tone: "review", needs_action: true, date: phpDays[countDays - 4].date, due: phpDays[countDays - 1].date, priority: 1 },
       { key: "demo-exp-3", model: "account.move", id: null, bill_count: 1, title: "Highland Produce Traders · Nov 2026", reference: "1 bill · Nov 2026", unit: "Central Warehouse", category: "Vegetables", detail: "Scheduled supplier invoice", currency: "PHP", amount: fPhp(57200), basis: "Outstanding", status: "Not due", tone: "scheduled", needs_action: false, date: phpDays[countDays - 3].date, due: phpDays[countDays - 1].date, priority: 6 },
      ],
     },
     {
      key: "operating",
      title: "Operating Expenses",
      description: "Rent, utilities and branch overhead",
      available: true,
      money: [
       { label: "Open payables", currency: "PHP", display: fPhp(153700) },
       { label: "Open payables", currency: "VND", display: fVnd(38500000) },
      ],
      all_count: 3,
      needs_count: 2,
      items: [
       { key: "demo-exp-4", model: "account.move", id: null, bill_count: 1, title: "BGC Commercial Lease Corp.", reference: "Draft bill", unit: "So Mot BGC", category: "Rental", detail: "Monthly branch lease draft", currency: "PHP", amount: fPhp(118000), basis: "Bill total", status: "Review draft", tone: "review", needs_action: true, date: phpDays[countDays - 3].date, due: phpDays[countDays - 1].date, priority: 1 },
       { key: "demo-exp-5", model: "account.move", id: null, bill_count: 1, title: "Manila Electric Company · Nov 2026", reference: "1 bill · Nov 2026", unit: "So Mot Makati", category: "Utilities", detail: "Branch electricity statement", currency: "PHP", amount: fPhp(35700), basis: "Outstanding", status: "Due today", tone: "pending", needs_action: true, date: phpDays[countDays - 5].date, due: phpDays[countDays - 1].date, priority: 2 },
       { key: "demo-exp-6", model: "account.move", id: null, bill_count: 1, title: "Bitexco Property Leasing · Nov 2026", reference: "1 bill · Nov 2026", unit: "So Mot VN", category: "Rental", detail: "Saigon office lease", currency: "VND", amount: fVnd(38500000), basis: "Bill total", status: "Settled", tone: "done", needs_action: false, date: phpDays[countDays - 4].date, due: phpDays[countDays - 3].date, priority: 9 },
      ],
     },
     {
      key: "petty",
      title: "Petty Cash & Reimbursements",
      description: "Expense batches and fund settlement",
      available: true,
      money: [{ label: "Awaiting settlement", currency: "PHP", display: fPhp(28400) }],
      all_count: 2,
      needs_count: 1,
      items: [
       { key: "demo-exp-7", model: "somot.petty.batch", id: null, bill_count: 1, title: "PC-2026-114 · Branch Kitchen Supplies", reference: "BGC Petty Fund", unit: "So Mot BGC", category: "Petty cash", detail: "Settlement is a fund movement, not another expense.", currency: "PHP", amount: fPhp(28400), basis: "Settlement balance", status: "Awaiting approval", tone: "pending", needs_action: true, date: phpDays[countDays - 2].date, due: null, priority: 2 },
       { key: "demo-exp-8", model: "somot.petty.batch", id: null, bill_count: 1, title: "PC-2026-109 · CWH Logistics & Tolls", reference: "CWH Operating Fund", unit: "Central Warehouse", category: "Petty cash", detail: "Completed petty cash batch", currency: "PHP", amount: fPhp(14900), basis: "Expense batch total", status: "Completed", tone: "done", needs_action: false, date: phpDays[countDays - 7].date, due: null, priority: 9 },
      ],
     },
     {
      key: "sales",
      title: "Sales & Marketing",
      description: "Platform fees and advertising sources",
      available: true,
      money: [{ label: "Source costs · confirmed", currency: "PHP", display: fPhp(86200) }],
      all_count: 2,
      needs_count: 1,
      items: [
       { key: "demo-exp-9", model: "somot.revenue.firebase.source", id: null, bill_count: 1, title: "GrabFood · Fees & ads", reference: "GF-2026-1128", unit: "So Mot Makati", category: "Sales & Marketing", detail: "Promo co-funding awaits confirmation", currency: "PHP", amount: fPhp(31400), basis: "Source cost estimate", status: "Awaiting confirmation", tone: "review", needs_action: true, date: phpDays[countDays - 2].date, due: null, priority: 1 },
       { key: "demo-exp-10", model: "somot.revenue.firebase.source", id: null, bill_count: 1, title: "Foodpanda · Fees & ads", reference: "FP-2026-1126", unit: "So Mot BGC", category: "Sales & Marketing", detail: "Commission excluded; marketing confirmed", currency: "PHP", amount: fPhp(54800), basis: "Source costs — confirmed", status: "Confirmed", tone: "done", needs_action: false, date: phpDays[countDays - 4].date, due: null, priority: 9 },
      ],
     },
    ],
   },
  };
 }

 get activeData() {
  if (this.state.demo) return this.buildDemoBundle().data;
  return this.state.data;
 }

 get activeHero() {
  if (this.state.demo) return this.buildDemoBundle().hero;
  return this.state.hero;
 }

 get activeBoard() {
  if (this.state.demo) return this.buildDemoBundle().board;
  return this.state.board;
 }

 buildOperatingDemo() {
  const from = this.state.from || "2026-12-01";
  const to = this.state.to || "2026-12-21";
  const live = Boolean(this.state.opIncludeDrafts);
  const fPhp = n => {
   const sign = n < -0.005 ? "−" : "";
   return sign + "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n));
  };
  const scopeRaw = String(this.state.businessScope || "");
  const isCwh = scopeRaw === "20" || scopeRaw === "demo-cwh";
  const isRest = scopeRaw === "21" || scopeRaw === "demo-restaurants";
  const isCons = !isCwh && !isRest;
  const draftSalesAdd = live && !isCwh ? 124500.00 : 0.0;
  const draftCostAdd = live ? (isCwh ? 18500.00 : (isRest ? 14200.00 : 32700.00)) : 0.0;
  const draftBillAmt = live && !isRest ? 26000.00 : 0.0;

  if (isCwh) {
   const cwhSales = 284000.00;
   const cwhCosts = 219500.00 + draftCostAdd;
   const cwhResult = cwhSales - cwhCosts;
   const cwhMargin = Math.round((cwhResult / cwhSales) * 1000) / 10;
   const cwhPay = 64000.00 + draftBillAmt;
   return {
    available: true,
    include_drafts: live,
    activity: true,
    report_id: null,
    reason: "",
    scope: {
     date_from: from, date_to: to, prev_date_from: "2026-11-10", prev_date_to: "2026-11-30",
     scope_name: "Central Warehouse (Demo)", scope_ids: [20], currency: "PHP",
     units: this.realHero?.units || [],
     quick_scopes: { restaurants_id: 21, cwh_id: 20, active_scope_id: 20 },
     is_consolidated: false,
    },
    kpis: {
     operating_result: {
      amount: cwhResult, display: fPhp(cwhResult), margin_pct: cwhMargin, negative: cwhResult < 0, has_drafts: live,
      reconciliation: {
       net_sales: fPhp(cwhSales), total_cogs: fPhp(164000.00 + draftCostAdd), gross_profit: fPhp(cwhSales - 164000.00 - draftCostAdd),
       total_opex: fPhp(55500.00), recognized_costs: fPhp(cwhCosts), operating_result: fPhp(cwhResult), margin_pct: cwhMargin,
       units: [{ id: 20, name: "Central Warehouse", net_sales: fPhp(cwhSales), costs: fPhp(cwhCosts), operating_result: fPhp(cwhResult), margin_pct: cwhMargin }],
      },
     },
     net_sales: {
      amount: cwhSales, display: fPhp(cwhSales), prev_amount: 262000.00, prev_display: fPhp(262000.00),
      delta_pct: 8.4, delta_direction: "up", top_channel_label: "Direct / Ledger", top_channel_share: 100.0,
      draft_amount: 0, draft_display: fPhp(0), draft_count: 0,
     },
     recognized_costs: {
      amount: cwhCosts, display: fPhp(cwhCosts), revenue_pct: Math.round((cwhCosts / cwhSales) * 1000) / 10,
      top_group_label: "Raw Materials & COGS", top_group_share: 76.7,
      draft_amount: draftCostAdd, draft_display: fPhp(draftCostAdd), draft_count: live ? 1 : 0,
     },
     supplier_payables: {
      verified: true, reason: "", amount: cwhPay, display: fPhp(cwhPay), bill_count: live ? 2 : 1,
      overdue_amount: 64000.00, overdue_display: fPhp(64000.00), overdue_count: 1,
      draft_amount: draftBillAmt, draft_display: fPhp(draftBillAmt), draft_count: live ? 1 : 0, as_of_date: to,
     },
    },
    review_items: [
     { key: "overdue_bills", label: "1 overdue bill", count: 1, tone: "danger", action_type: "filter_overdue_bills" },
     ...(live ? [{ key: "draft_bills", label: "1 draft bill", count: 1, tone: "warning", action_type: "open_draft_bills" }] : []),
    ],
    revenue_sources: {
     by_channel: [{ key: "ledger", label: "Internal Supply", amount: cwhSales, display: fPhp(cwhSales), share_pct: 100.0, count: 18 }],
     by_branch: [{ key: "20", unit_id: 20, label: "Central Warehouse", amount: cwhSales, display: fPhp(cwhSales), share_pct: 100.0, count: 18, internal_only: false }],
     elimination: null,
    },
    cost_breakdown: {
     by_group: [
      { key: "cogs", label: "Raw Materials & COGS", amount: 164000.00 + draftCostAdd, display: fPhp(164000.00 + draftCostAdd), share_pct: 76.7, revenue_pct: 64.3, count: 12 },
      { key: "labor", label: "Labor Costs", amount: 42000.00, display: fPhp(42000.00), share_pct: 17.6, revenue_pct: 14.8, count: 4 },
      { key: "utilities", label: "Utilities", amount: 13500.00, display: fPhp(13500.00), share_pct: 5.7, revenue_pct: 4.8, count: 2 },
     ],
     by_branch: [{ key: "20", unit_id: 20, label: "Central Warehouse", amount: cwhCosts, display: fPhp(cwhCosts), share_pct: 100.0, revenue_pct: 83.8, count: 18 }],
     elimination: null,
    },
    branch_matrix: [
     {
      id: 20, name: "Central Warehouse", unit_type: "cwh", is_cwh: true, is_ho: false, tag: "CWH",
      internal_only: false, has_drafts: live,
      net_sales: cwhSales, net_sales_display: fPhp(cwhSales), prev_net_sales: 262000.00, vs_prev_pct: 8.4, share_pct: 100.0,
      cogs: 164000.00 + draftCostAdd, cogs_display: fPhp(164000.00 + draftCostAdd), cogs_pct: Math.round(((164000.00 + draftCostAdd) / cwhSales) * 1000) / 10,
      gross_profit: cwhSales - 164000.00 - draftCostAdd, gross_profit_display: fPhp(cwhSales - 164000.00 - draftCostAdd), gross_margin_pct: Math.round(((cwhSales - 164000.00 - draftCostAdd) / cwhSales) * 1000) / 10,
      labor: 42000.00, labor_display: fPhp(42000.00), labor_pct: 14.8,
      other_opex: 13500.00, other_opex_display: fPhp(13500.00), other_opex_pct: 4.8,
      total_costs: cwhCosts, total_costs_display: fPhp(cwhCosts), cost_ratio_pct: Math.round((cwhCosts / cwhSales) * 1000) / 10,
      operating_result: cwhResult, operating_result_display: fPhp(cwhResult), margin_pct: cwhMargin,
     },
    ],
    branch_matrix_summary: {
     label: "Central Warehouse", is_consolidated: false,
     net_sales: cwhSales, net_sales_display: fPhp(cwhSales), vs_prev_pct: 8.4,
     cogs: 164000.00 + draftCostAdd, cogs_display: fPhp(164000.00 + draftCostAdd), cogs_pct: Math.round(((164000.00 + draftCostAdd) / cwhSales) * 1000) / 10,
     gross_profit: cwhSales - 164000.00 - draftCostAdd, gross_profit_display: fPhp(cwhSales - 164000.00 - draftCostAdd), gross_margin_pct: Math.round(((cwhSales - 164000.00 - draftCostAdd) / cwhSales) * 1000) / 10,
     labor: 42000.00, labor_display: fPhp(42000.00), labor_pct: 14.8,
     other_opex: 13500.00, other_opex_display: fPhp(13500.00), other_opex_pct: 4.8,
     total_costs: cwhCosts, total_costs_display: fPhp(cwhCosts),
     operating_result: cwhResult, operating_result_display: fPhp(cwhResult), margin_pct: cwhMargin,
     elimination_display: "", has_elimination: false,
    },
    transactions: {
     default_tab: "bills", default_bill_filter: "overdue",
     sales: [
      { id: 191, key: "demo-cwh-s1", model: "account.move", res_id: null, date: to, reference: "INV/2026/12/0042", partner: "Pioneer Center", channel_key: "ledger", channel_label: "Internal Supply", unit_id: 20, unit_name: "Central Warehouse", status: "Posted", status_tone: "success", amount: 162000.00, amount_display: fPhp(162000.00), origin: "Internal Supply" },
      { id: 192, key: "demo-cwh-s2", model: "account.move", res_id: null, date: to, reference: "INV/2026/12/0043", partner: "Ayala Mall", channel_key: "ledger", channel_label: "Internal Supply", unit_id: 20, unit_name: "Central Warehouse", status: "Posted", status_tone: "success", amount: 122000.00, amount_display: fPhp(122000.00), origin: "Internal Supply" },
     ],
     costs: [
      { id: 291, key: "demo-cwh-c1", model: "account.move", res_id: null, date: to, reference: "BILL/2026/12/0110", partner: "San Miguel Cold Chain", group_key: "cogs", group_label: "Raw Materials & COGS", category_code: "cogs_meat", category_label: "Meat & Poultry", unit_id: 20, unit_name: "Central Warehouse", status: "Posted", status_tone: "neutral", amount: 164000.00, amount_display: fPhp(164000.00), origin: "ledger" },
      ...(live ? [{ id: 292, key: "demo-cwh-c2", model: "account.move", res_id: null, date: to, reference: "Draft Bill #118", partner: "Metro Produce Wholesale", group_key: "cogs", group_label: "Raw Materials & COGS", category_code: "cogs_produce", category_label: "Produce", unit_id: 20, unit_name: "Central Warehouse", status: "Draft", status_tone: "warning", amount: 18500.00, amount_display: fPhp(18500.00), origin: "draft_bill" }] : []),
     ],
     bills: [
      { id: 391, key: "demo-cwh-b1", model: "account.move", res_id: null, reference: "BILL/2026/11/0009", vendor: "San Miguel Cold Chain", unit_id: 20, unit_name: "Central Warehouse", date: "2026-11-18", due_date: "2026-12-03", total_amount: 64000.00, total_display: fPhp(64000.00), paid_amount: 0, paid_display: fPhp(0), residual_amount: 64000.00, residual_display: fPhp(64000.00), overdue_days: 18, status_key: "overdue", status_label: "Overdue 18d", status_tone: "danger", currency: "PHP", payments: [] },
      ...(live ? [{ id: 392, key: "demo-cwh-b2", model: "account.move", res_id: null, reference: "Draft Bill #118", vendor: "Metro Produce Wholesale", unit_id: 20, unit_name: "Central Warehouse", date: to, due_date: "2026-12-30", total_amount: 26000.00, total_display: fPhp(26000.00), paid_amount: 0, paid_display: fPhp(0), residual_amount: 26000.00, residual_display: fPhp(26000.00), overdue_days: 0, status_key: "draft", status_label: "Draft", status_tone: "warning", currency: "PHP", payments: [] }] : []),
     ],
    },
    domains: {},
   };
  }

  const netSales = 1630192.14 + draftSalesAdd;
  const totalCosts = 436739.71 + draftCostAdd;
  const opResult = netSales - totalCosts;
  const marginPct = Math.round((opResult / netSales) * 1000) / 10;
  const costPct = Math.round((totalCosts / netSales) * 1000) / 10;
  const payTotal = 17500.00 + draftBillAmt;
  const revBranches = [
   { key: "22", unit_id: 22, label: "Pioneer Center", amount: 502410.20 + (live ? 52000 : 0), display: fPhp(502410.20 + (live ? 52000 : 0)), share_pct: 31.6, count: 44, internal_only: false },
   { key: "25", unit_id: 25, label: "Ayala Mall", amount: 429120.44 + (live ? 38500 : 0), display: fPhp(429120.44 + (live ? 38500 : 0)), share_pct: 26.6, count: 39, internal_only: false },
   { key: "23", unit_id: 23, label: "Catholic Trade", amount: 282661.50 + (live ? 19000 : 0), display: fPhp(282661.50 + (live ? 19000 : 0)), share_pct: 17.2, count: 28, internal_only: false },
   { key: "24", unit_id: 24, label: "Unimart", amount: 226000.00 + (live ? 15000 : 0), display: fPhp(226000.00 + (live ? 15000 : 0)), share_pct: 13.7, count: 19, internal_only: false },
   { key: "26", unit_id: 26, label: "UST", amount: 190000.00, display: fPhp(190000.00), share_pct: 10.9, count: 16, internal_only: false },
   ...(isCons ? [{ key: "20", unit_id: 20, label: "Central Warehouse", amount: 284000.00, display: fPhp(284000.00), share_pct: 0.0, count: 18, internal_only: true }] : []),
  ];
  const costBranches = [
   { key: "22", unit_id: 22, label: "Pioneer Center", amount: 116820.10 + (live ? 14200 : 0), display: fPhp(116820.10 + (live ? 14200 : 0)), share_pct: 27.9, revenue_pct: 7.5, count: 19 },
   ...(isCons ? [{ key: "20", unit_id: 20, label: "Central Warehouse", amount: 88500.00 + (live ? 18500 : 0), display: fPhp(88500.00 + (live ? 18500 : 0)), share_pct: 22.8, revenue_pct: 6.1, count: 14 }] : []),
   { key: "25", unit_id: 25, label: "Ayala Mall", amount: 94910.40, display: fPhp(94910.40), share_pct: 20.2, revenue_pct: 5.4, count: 16 },
   { key: "23", unit_id: 23, label: "Catholic Trade", amount: 62409.21, display: fPhp(62409.21), share_pct: 13.3, revenue_pct: 3.6, count: 11 },
   { key: "24", unit_id: 24, label: "Unimart", amount: 42600.00, display: fPhp(42600.00), share_pct: 9.1, revenue_pct: 2.4, count: 7 },
   { key: "26", unit_id: 26, label: "UST", amount: 31500.00, display: fPhp(31500.00), share_pct: 6.7, revenue_pct: 1.8, count: 6 },
  ];
  return {
   available: true,
   include_drafts: live,
   activity: true,
   report_id: null,
   reason: "",
   scope: {
    date_from: from,
    date_to: to,
    prev_date_from: "2026-11-10",
    prev_date_to: "2026-11-30",
    scope_name: isRest ? "So Mot - Restaurants (Demo)" : "So Mot Group (Demo)",
    scope_ids: [],
    currency: "PHP",
    units: this.realHero?.units || [],
    quick_scopes: { restaurants_id: 21, cwh_id: 20, active_scope_id: isRest ? 21 : false },
    is_consolidated: isCons,
   },
   kpis: {
    operating_result: {
     amount: opResult,
     display: fPhp(opResult),
     margin_pct: marginPct,
     negative: false,
     has_drafts: live,
     reconciliation: {
      net_sales: fPhp(netSales),
      total_cogs: fPhp(248320.50 + (live ? 18500 : 0)),
      gross_profit: fPhp(netSales - 248320.50 - (live ? 18500 : 0)),
      total_opex: fPhp(188419.21 + (live ? 14200 : 0)),
      recognized_costs: fPhp(totalCosts),
      operating_result: fPhp(opResult),
      margin_pct: marginPct,
      units: [
       { id: 22, name: "Pioneer Center", net_sales: fPhp(502410.20), costs: fPhp(116820.10), operating_result: fPhp(385590.10), margin_pct: 76.7 },
       { id: 25, name: "Ayala Mall", net_sales: fPhp(429120.44), costs: fPhp(94910.40), operating_result: fPhp(334210.04), margin_pct: 77.9 },
       { id: 23, name: "Catholic Trade", net_sales: fPhp(282661.50), costs: fPhp(62409.21), operating_result: fPhp(220252.29), margin_pct: 77.9 },
       { id: 24, name: "Unimart", net_sales: fPhp(226000.00), costs: fPhp(42600.00), operating_result: fPhp(183400.00), margin_pct: 81.2 },
       { id: 26, name: "UST", net_sales: fPhp(190000.00), costs: fPhp(31500.00), operating_result: fPhp(158500.00), margin_pct: 83.4 },
      ],
     },
    },
    net_sales: {
     amount: netSales,
     display: fPhp(netSales),
     prev_amount: 1498300.00,
     prev_display: fPhp(1498300.00),
     delta_pct: live ? 17.1 : 8.8,
     delta_direction: "up",
     top_channel_label: "Dine-in",
     top_channel_share: 52.4,
     draft_amount: draftSalesAdd,
     draft_display: fPhp(draftSalesAdd),
     draft_count: live ? 4 : 0,
    },
    recognized_costs: {
     amount: totalCosts,
     display: fPhp(totalCosts),
     revenue_pct: costPct,
     top_group_label: "Raw Materials & COGS",
     top_group_share: 56.9,
     draft_amount: draftCostAdd,
     draft_display: fPhp(draftCostAdd),
     draft_count: live ? 2 : 0,
    },
    supplier_payables: {
     verified: true,
     reason: "",
     amount: payTotal,
     display: fPhp(payTotal),
     bill_count: live && !isRest ? 3 : 2,
     overdue_amount: 5000.00,
     overdue_display: fPhp(5000.00),
     overdue_count: 1,
     draft_amount: draftBillAmt,
     draft_display: fPhp(draftBillAmt),
     draft_count: live && !isRest ? 1 : 0,
     as_of_date: to,
    },
   },
   review_items: [
    { key: "overdue_bills", label: "1 overdue bill", count: 1, tone: "danger", action_type: "filter_overdue_bills" },
    { key: "pending_sources", label: "4 pending sources", count: 4, tone: "warning", action_type: "open_pending_sources" },
    { key: "unclassified_costs", label: "3 unclassified costs", count: 3, tone: "info", action_type: "filter_unclassified_costs" },
    ...(isRest ? [] : [{ key: "draft_bills", label: "1 draft bill", count: 1, tone: "warning", action_type: "open_draft_bills" }]),
   ],
   revenue_sources: {
    by_channel: [
     { key: "dinein", label: "Dine-in", amount: 854220.68 + (live ? 64500 : 0), display: fPhp(854220.68 + (live ? 64500 : 0)), share_pct: 52.4, count: 42 },
     { key: "grabfood", label: "GrabFood", amount: 423849.96 + (live ? 36000 : 0), display: fPhp(423849.96 + (live ? 36000 : 0)), share_pct: 26.2, count: 38 },
     { key: "foodpanda", label: "Foodpanda", amount: 140196.52 + (live ? 14000 : 0), display: fPhp(140196.52 + (live ? 14000 : 0)), share_pct: 8.8, count: 21 },
     { key: "takeaway", label: "Takeaway", amount: 211924.98 + (live ? 10000 : 0), display: fPhp(211924.98 + (live ? 10000 : 0)), share_pct: 12.6, count: 29 },
    ],
    by_branch: revBranches,
    elimination: isCons ? { amount: -284000.00, display: fPhp(-284000.00), label: "Intercompany elimination (CWH → Branches)" } : null,
   },
   cost_breakdown: {
    by_group: [
     { key: "cogs", label: "Raw Materials & COGS", amount: 248320.50 + (live ? 18500 : 0), display: fPhp(248320.50 + (live ? 18500 : 0)), share_pct: 56.8, revenue_pct: 15.2, count: 24 },
     { key: "labor", label: "Labor Costs", amount: 89410.00, display: fPhp(89410.00), share_pct: 19.0, revenue_pct: 5.1, count: 8 },
     { key: "rental", label: "Rent & Premises", amount: 54200.00, display: fPhp(54200.00), share_pct: 11.5, revenue_pct: 3.1, count: 4 },
     { key: "platform_marketing", label: "Platform & Marketing", amount: 28409.21 + (live ? 14200 : 0), display: fPhp(28409.21 + (live ? 14200 : 0)), share_pct: 9.1, revenue_pct: 2.4, count: 12 },
     { key: "utilities", label: "Utilities", amount: 16400.00, display: fPhp(16400.00), share_pct: 3.5, revenue_pct: 0.9, count: 5 },
    ],
    by_branch: costBranches,
    elimination: isCons ? { amount: -284000.00, display: fPhp(-284000.00), label: "Intercompany elimination (Purchases from CWH)" } : null,
   },
   branch_matrix: [
    {
     id: 22, name: "Pioneer Center", unit_type: "restaurant", is_cwh: false, is_ho: false, tag: "Restaurant",
     internal_only: false, has_drafts: live,
     net_sales: 502410.20, net_sales_display: fPhp(502410.20), prev_net_sales: 448000.00, vs_prev_pct: 12.1, share_pct: 30.8,
     cogs: 158260.00, cogs_display: fPhp(158260.00), cogs_pct: 31.5,
     gross_profit: 344150.20, gross_profit_display: fPhp(344150.20), gross_margin_pct: 68.5,
     labor: 68400.00, labor_display: fPhp(68400.00), labor_pct: 13.6,
     other_opex: 108600.00, other_opex_display: fPhp(108600.00), other_opex_pct: 21.6,
     total_costs: 335260.00, total_costs_display: fPhp(335260.00), cost_ratio_pct: 66.7,
     operating_result: 167150.20, operating_result_display: fPhp(167150.20), margin_pct: 33.3,
    },
    {
     id: 25, name: "Ayala Mall", unit_type: "restaurant", is_cwh: false, is_ho: false, tag: "Restaurant",
     internal_only: false, has_drafts: live,
     net_sales: 429120.44, net_sales_display: fPhp(429120.44), prev_net_sales: 392500.00, vs_prev_pct: 9.3, share_pct: 26.3,
     cogs: 147180.00, cogs_display: fPhp(147180.00), cogs_pct: 34.3,
     gross_profit: 281940.44, gross_profit_display: fPhp(281940.44), gross_margin_pct: 65.7,
     labor: 61800.00, labor_display: fPhp(61800.00), labor_pct: 14.4,
     other_opex: 106400.00, other_opex_display: fPhp(106400.00), other_opex_pct: 24.8,
     total_costs: 315380.00, total_costs_display: fPhp(315380.00), cost_ratio_pct: 73.5,
     operating_result: 113740.44, operating_result_display: fPhp(113740.44), margin_pct: 26.5,
    },
    {
     id: 23, name: "Catholic Trade", unit_type: "restaurant", is_cwh: false, is_ho: false, tag: "Restaurant",
     internal_only: false, has_drafts: false,
     net_sales: 282661.50, net_sales_display: fPhp(282661.50), prev_net_sales: 291000.00, vs_prev_pct: -2.9, share_pct: 17.3,
     cogs: 105430.00, cogs_display: fPhp(105430.00), cogs_pct: 37.3,
     gross_profit: 177231.50, gross_profit_display: fPhp(177231.50), gross_margin_pct: 62.7,
     labor: 46900.00, labor_display: fPhp(46900.00), labor_pct: 16.6,
     other_opex: 79400.00, other_opex_display: fPhp(79400.00), other_opex_pct: 28.1,
     total_costs: 231730.00, total_costs_display: fPhp(231730.00), cost_ratio_pct: 82.0,
     operating_result: 50931.50, operating_result_display: fPhp(50931.50), margin_pct: 18.0,
    },
    {
     id: 24, name: "Unimart", unit_type: "restaurant", is_cwh: false, is_ho: false, tag: "Restaurant",
     internal_only: false, has_drafts: false,
     net_sales: 226000.00, net_sales_display: fPhp(226000.00), prev_net_sales: 214000.00, vs_prev_pct: 5.6, share_pct: 13.9,
     cogs: 80450.00, cogs_display: fPhp(80450.00), cogs_pct: 35.6,
     gross_profit: 145550.00, gross_profit_display: fPhp(145550.00), gross_margin_pct: 64.4,
     labor: 34350.00, labor_display: fPhp(34350.00), labor_pct: 15.2,
     other_opex: 61500.00, other_opex_display: fPhp(61500.00), other_opex_pct: 27.2,
     total_costs: 176300.00, total_costs_display: fPhp(176300.00), cost_ratio_pct: 78.0,
     operating_result: 49700.00, operating_result_display: fPhp(49700.00), margin_pct: 22.0,
    },
    {
     id: 26, name: "UST", unit_type: "restaurant", is_cwh: false, is_ho: false, tag: "Restaurant",
     internal_only: false, has_drafts: false,
     net_sales: 190000.00, net_sales_display: fPhp(190000.00), prev_net_sales: 205000.00, vs_prev_pct: -7.3, share_pct: 11.7,
     cogs: 79420.00, cogs_display: fPhp(79420.00), cogs_pct: 41.8,
     gross_profit: 110580.00, gross_profit_display: fPhp(110580.00), gross_margin_pct: 58.2,
     labor: 35530.00, labor_display: fPhp(35530.00), labor_pct: 18.7,
     other_opex: 58710.00, other_opex_display: fPhp(58710.00), other_opex_pct: 30.9,
     total_costs: 173660.00, total_costs_display: fPhp(173660.00), cost_ratio_pct: 91.4,
     operating_result: 16340.00, operating_result_display: fPhp(16340.00), margin_pct: 8.6,
    },
    ...(isCons ? [{
     id: 20, name: "Central Warehouse", unit_type: "cwh", is_cwh: true, is_ho: false, tag: "CWH",
     internal_only: true, has_drafts: live,
     net_sales: 284000.00, net_sales_display: fPhp(284000.00), prev_net_sales: 262000.00, vs_prev_pct: 8.4, share_pct: null,
     cogs: 215000.00, cogs_display: fPhp(215000.00), cogs_pct: 75.7,
     gross_profit: 69000.00, gross_profit_display: fPhp(69000.00), gross_margin_pct: 24.3,
     labor: 32000.00, labor_display: fPhp(32000.00), labor_pct: 11.3,
     other_opex: 18500.00, other_opex_display: fPhp(18500.00), other_opex_pct: 6.5,
     total_costs: 265500.00, total_costs_display: fPhp(265500.00), cost_ratio_pct: 93.5,
     operating_result: 18500.00, operating_result_display: fPhp(18500.00), margin_pct: 6.5,
    }] : []),
   ],
   branch_matrix_summary: {
    label: isCons ? "Consolidated Total" : "Restaurants Total", is_consolidated: isCons,
    net_sales: netSales, net_sales_display: fPhp(netSales), vs_prev_pct: live ? 17.1 : 8.8,
    cogs: 248320.50 + (live ? 18500 : 0), cogs_display: fPhp(248320.50 + (live ? 18500 : 0)), cogs_pct: Math.round(((248320.50 + (live ? 18500 : 0)) / netSales) * 1000) / 10,
    gross_profit: netSales - 248320.50 - (live ? 18500 : 0), gross_profit_display: fPhp(netSales - 248320.50 - (live ? 18500 : 0)), gross_margin_pct: Math.round(((netSales - 248320.50 - (live ? 18500 : 0)) / netSales) * 1000) / 10,
    labor: 89410.00, labor_display: fPhp(89410.00), labor_pct: Math.round((89410.00 / netSales) * 1000) / 10,
    other_opex: totalCosts - (248320.50 + (live ? 18500 : 0)) - 89410.00, other_opex_display: fPhp(totalCosts - (248320.50 + (live ? 18500 : 0)) - 89410.00), other_opex_pct: Math.round(((totalCosts - (248320.50 + (live ? 18500 : 0)) - 89410.00) / netSales) * 1000) / 10,
    total_costs: totalCosts, total_costs_display: fPhp(totalCosts),
    operating_result: opResult, operating_result_display: fPhp(opResult), margin_pct: marginPct,
    elimination_display: isCons ? fPhp(-284000.00) : "", has_elimination: isCons,
   },
   transactions: {
    default_tab: "bills",
    default_bill_filter: "overdue",
    sales: [
     { id: 101, key: "demo-s-1", model: "somot.revenue.management", res_id: null, date: to, reference: "REV-2026-1221-PC", partner: "Dine-in", channel_key: "dinein", channel_label: "Dine-in", unit_id: 22, unit_name: "Pioneer Center", status: "Confirmed", status_tone: "success", amount: 148200.00, amount_display: fPhp(148200.00), origin: "Confirmed Revenue" },
     { id: 102, key: "demo-s-2", model: "somot.revenue.management", res_id: null, date: to, reference: "REV-2026-1221-GF", partner: "GrabFood", channel_key: "grabfood", channel_label: "GrabFood", unit_id: 25, unit_name: "Ayala Mall", status: "Confirmed", status_tone: "success", amount: 92450.00, amount_display: fPhp(92450.00), origin: "Confirmed Revenue" },
     ...(live ? [{ id: 103, key: "demo-s-3", model: "somot.revenue.firebase.source", res_id: null, date: to, reference: "FB · Pioneer Center · Dine-in", partner: "Dine-in", channel_key: "dinein", channel_label: "Dine-in", unit_id: 22, unit_name: "Pioneer Center", status: "Pending", status_tone: "warning", amount: 52000.00, amount_display: fPhp(52000.00), origin: "Firebase (Unconfirmed)" }] : []),
    ],
    costs: [
     { id: 201, key: "demo-c-1", model: "account.move", res_id: null, date: to, reference: "BILL/2026/12/0182", partner: "San Miguel Foods Supply", group_key: "cogs", group_label: "Raw Materials & COGS", category_code: "cogs_meat", category_label: "Meat & Poultry", unit_id: 22, unit_name: "Pioneer Center", status: "Posted", status_tone: "neutral", amount: 84500.00, amount_display: fPhp(84500.00), origin: "ledger" },
     { id: 202, key: "demo-c-2", model: "account.move", res_id: null, date: to, reference: "BILL/2026/12/0179", partner: "Misc Store Maintenance", group_key: "other", group_label: "Other Expenses", category_code: "other_expense", category_label: "Other Expenses", unit_id: 25, unit_name: "Ayala Mall", status: "Posted", status_tone: "warning", amount: 6420.00, amount_display: fPhp(6420.00), origin: "ledger" },
     ...(live ? [{ id: 203, key: "demo-c-3", model: "account.move", res_id: null, date: to, reference: "Draft Bill #118", partner: "Metro Produce Wholesale", group_key: "cogs", group_label: "Raw Materials & COGS", category_code: "cogs_produce", category_label: "Produce", unit_id: 20, unit_name: "Central Warehouse", status: "Draft", status_tone: "warning", amount: 18500.00, amount_display: fPhp(18500.00), origin: "draft_bill" }] : []),
    ],
    bills: [
     {
      id: 301, key: "demo-b-1", model: "account.move", res_id: null, reference: "BILL/2026/12/0041",
      vendor: "Supplier A · Cold Chain Foods", unit_id: 22, unit_name: "Pioneer Center",
      date: "2026-12-04", due_date: "2026-12-18",
      total_amount: 50000.00, total_display: fPhp(50000.00),
      paid_amount: 45000.00, paid_display: fPhp(45000.00),
      residual_amount: 5000.00, residual_display: fPhp(5000.00),
      overdue_days: 3, status_key: "overdue", status_label: "Overdue 3d", status_tone: "danger", currency: "PHP",
      payments: [
       { date: "2026-12-10", amount: 30000.00, amount_display: fPhp(30000.00), journal: "BPI — Main Operating", ref: "PBNK/2026/00142" },
       { date: "2026-12-15", amount: 15000.00, amount_display: fPhp(15000.00), journal: "BDO — Treasury", ref: "PBNK/2026/00168" },
      ],
     },
     ...(live && !isRest ? [{
      id: 303, key: "demo-b-3", model: "account.move", res_id: null, reference: "Draft Bill #118",
      vendor: "Metro Produce Wholesale", unit_id: 20, unit_name: "Central Warehouse",
      date: to, due_date: "2026-12-30",
      total_amount: 26000.00, total_display: fPhp(26000.00),
      paid_amount: 0.00, paid_display: fPhp(0.00),
      residual_amount: 26000.00, residual_display: fPhp(26000.00),
      overdue_days: 0, status_key: "draft", status_label: "Draft", status_tone: "warning", currency: "PHP",
      payments: [],
     }] : []),
     {
      id: 302, key: "demo-b-2", model: "account.move", res_id: null, reference: "BILL/2026/12/0054",
      vendor: "Metro Packaging & Supplies", unit_id: 25, unit_name: "Ayala Mall",
      date: "2026-12-14", due_date: "2026-12-28",
      total_amount: 12500.00, total_display: fPhp(12500.00),
      paid_amount: 0.00, paid_display: fPhp(0.00),
      residual_amount: 12500.00, residual_display: fPhp(12500.00),
      overdue_days: 0, status_key: "not_due", status_label: "Upcoming", status_tone: "neutral", currency: "PHP",
      payments: [],
     },
    ],
   },
   domains: {},
  };
 }

 get activeOperating() {
  if (this.state.demo) return this.buildOperatingDemo();
  return this.state.operating;
 }

 get operatingScopeBar() {
  const op = this.activeOperating;
  const sc = op?.scope || {};
  const from = sc.date_from || this.state.from;
  const to = sc.date_to || this.state.to;
  const prevFrom = sc.prev_date_from || "";
  const prevTo = sc.prev_date_to || "";
  const payables = op?.kpis?.supplier_payables;
  const payablesVerified = payables ? Boolean(payables.verified) : null;
  const reviewItems = op?.review_items || [];
  const qs = sc.quick_scopes || {};
  const restaurantsId = qs.restaurants_id || false;
  const cwhId = qs.cwh_id || false;
  const curScope = String(this.state.businessScope || "");
  let activeQuickScope = "all";
  if (curScope) {
   if (restaurantsId && curScope === String(restaurantsId)) activeQuickScope = "restaurants";
   else if (cwhId && curScope === String(cwhId)) activeQuickScope = "cwh";
   else activeQuickScope = "custom";
  }
  const rawUnits = (this.state.hero?.units?.length ? this.state.hero.units : sc.units) || [];
  const shortName = n => String(n || "").replace(/^So Mot\s*[—–-]\s*/i, "").trim() || String(n || "");
  const branchOptions = rawUnits
   .filter(u => String(u.id) !== String(restaurantsId) && String(u.id) !== String(cwhId))
   .map(u => ({
    id: u.id,
    name: shortName(u.name),
    fullName: u.name,
    isActive: curScope && String(u.id) === curScope,
   }));
  const activeCustomBranch = activeQuickScope === "custom"
   ? branchOptions.find(u => u.isActive) || rawUnits.find(u => String(u.id) === curScope)
   : null;
  const customBranchLabel = activeCustomBranch ? shortName(activeCustomBranch.name) : "";
  const activeScopeLabel = activeQuickScope === "restaurants"
   ? "Restaurants"
   : activeQuickScope === "cwh"
    ? "Central Warehouse"
    : activeQuickScope === "custom"
     ? (customBranchLabel || "Branch")
     : "All Units";
  return {
   loaded: Boolean(op),
   available: Boolean(op?.available),
   reason: op?.reason || "",
   scopeName: sc.scope_name || this.activeHero?.scope_name || "Selected companies",
   periodLabel: from && to ? this.formatRange(from, to) : this.rangeLabel,
   prevPeriodLabel: prevFrom && prevTo ? this.formatRange(prevFrom, prevTo) : "",
   asOfLabel: to ? deserializeDate(to).toFormat("dd LLL yyyy") : "",
   payablesVerified,
   payablesReason: payables?.reason || "",
   reviewItems,
   hasReviewItems: reviewItems.length > 0,
   includeDrafts: Boolean(this.state.opIncludeDrafts),
   isConsolidated: Boolean(sc.is_consolidated),
   quickScopes: {
    visible: Boolean(restaurantsId || cwhId || branchOptions.length),
    restaurantsId,
    cwhId,
    active: activeQuickScope,
    activeLabel: activeScopeLabel,
    branchOptions,
    customBranchLabel,
   },
  };
 }

 async handleOperatingReviewItem(item) {
  if (!item) return;
  if (item.action_type === "filter_overdue_bills") {
   this.jumpToOperatingTab("bills", { billFilter: "overdue", kpi: "supplier_payables" });
   return;
  }
  if (item.action_type === "filter_unclassified_costs") {
   this.jumpToOperatingTab("costs", { unclassifiedOnly: true, kpi: "recognized_costs" });
   return;
  }
  if (item.action_type === "open_draft_bills" && this.state.opIncludeDrafts && this.operatingTxGrid.draftBillsCount > 0) {
   this.jumpToOperatingTab("bills", { billFilter: "draft", kpi: "supplier_payables" });
   return;
  }
  if (item.action_type === "open_pending_sources" && this.state.opIncludeDrafts) {
   this.jumpToOperatingTab("sales", { kpi: "net_sales" });
   this.state.opTxColFilters = { unit: "", dim: "", status: "Pending" };
   return;
  }
  if (this.state.demo) return;
  const op = this.state.operating;
  if (!op?.available) return;
  const domains = op.domains || {};
  if (item.action_type === "open_pending_sources") {
   await this.action.doAction({
    type: "ir.actions.act_window",
    name: "Unconfirmed Sales Sources",
    res_model: "somot.revenue.firebase.source",
    views: [[false, "list"], [false, "form"]],
    domain: domains.pending_sources || [["id", "=", 0]],
    target: "current",
    context: this.props.context,
   }, { onClose: () => this.load() });
   return;
  }
  if (item.action_type === "open_draft_bills") {
   await this.action.doAction({
    type: "ir.actions.act_window",
    name: "Draft Supplier Bills",
    res_model: "account.move",
    views: [[false, "list"], [false, "form"]],
    domain: domains.draft_bills || [["id", "=", 0]],
    target: "current",
    context: this.expenseBillContext("in_invoice"),
   }, { onClose: () => this.load() });
   return;
  }
  if (op.available || op.report_id) {
   await this.openOperatingReport();
  }
 }

 get operatingKpis() {
  const op = this.activeOperating;
  const k = op?.kpis || {};
  const res = k.operating_result || {};
  const sales = k.net_sales || {};
  const costs = k.recognized_costs || {};
  const pay = k.supplier_payables || {};
  const available = Boolean(op?.available);
  const asOfShort = pay.as_of_date ? deserializeDate(pay.as_of_date).toFormat("dd LLL") : "";

  // Build real period sparkline from daily sales dates (or clean demo curve)
  let sparkPoints = [];
  if (available) {
   const byDay = new Map();
   for (const r of (op?.transactions?.sales || [])) {
    if (!r.date) continue;
    byDay.set(r.date, (byDay.get(r.date) || 0) + Number(r.amount || 0));
   }
   const sortedDays = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(e => e[1]);
   if (sortedDays.length >= 3) {
    sparkPoints = sortedDays;
   } else if (this.state.demo) {
    sparkPoints = [62, 65, 51, 69, 64, 79, 77, 73, 76, 74, 78, 84, 62, 74, 73];
   } else if (Number(res.amount || 0) !== 0) {
    sparkPoints = [52, 56, 54, 60, 58, 62];
   }
  }
  let sparkLine = "M 2 24 L 194 24";
  let sparkArea = "M 2 24 L 194 24 L 194 32 L 2 32 Z";
  let sparkEndX = "194";
  let sparkEndY = "24";
  if (sparkPoints.length >= 2) {
   const minV = Math.min(...sparkPoints);
   const maxV = Math.max(...sparkPoints);
   const span = Math.max(1, maxV - minV);
   const coords = sparkPoints.map((v, idx) => {
    const x = 2 + (idx / (sparkPoints.length - 1)) * 192;
    const y = 26 - ((v - minV) / span) * 20;
    return [x.toFixed(1), y.toFixed(1)];
   });
   sparkLine = "M " + coords.map(c => c[0] + " " + c[1]).join(" L ");
   sparkArea = sparkLine + " L 194 32 L 2 32 Z";
   sparkEndX = coords[coords.length - 1][0];
   sparkEndY = coords[coords.length - 1][1];
  }

  // Channel segments for Net sales KPI (4 explicit brand colors + 2x2 legend)
  const makeSalesSegments = items => {
   const list = (Array.isArray(items) ? items : []).filter(i => Number(i.share_pct || 0) > 0);
   if (!list.length) return [];
   const visible = list.length > 4 ? list.slice(0, 3) : list.slice(0, 4);
   const rest = list.length > 4 ? list.slice(3) : [];
   const segs = visible.map((item, idx) => {
    const share = Number(item.share_pct || 0);
    return {
     key: String(item.key),
     pct: Math.max(3, share),
     pctLabel: `${share}%`,
     color: opChannelColor(item.key, item.label, idx),
     label: item.label,
     shortLabel: item.label,
    };
   });
   if (rest.length) {
    const restShare = Math.round(rest.reduce((s, r) => s + Number(r.share_pct || 0), 0) * 10) / 10;
    if (restShare > 0.1) {
     segs.push({
      key: "__other__",
      pct: Math.max(3, restShare),
      pctLabel: `${restShare}%`,
      color: "#cbd5e1",
      label: `Other (${rest.length})`,
      shortLabel: "Other",
     });
    }
   }
   return segs;
  };

  // Cost segments for Recognized costs KPI (strictly Top 3 bright groups + 1 Other)
  const makeCostSegments = items => {
   const list = (Array.isArray(items) ? items : []).filter(i => Number(i.share_pct || 0) > 0);
   if (!list.length) return [];
   const top3 = list.slice(0, 3);
   const rest = list.slice(3);
   const segs = top3.map((item, idx) => {
    const share = Number(item.share_pct || 0);
    return {
     key: String(item.key),
     pct: Math.max(3, share),
     pctLabel: `${share}%`,
     color: OP_COST_PALETTE[idx % 3],
     label: item.label,
     shortLabel: OP_COST_SHORT_LABELS[item.key] || item.label,
    };
   });
   if (rest.length) {
    const restShare = Math.round(rest.reduce((s, r) => s + Number(r.share_pct || 0), 0) * 10) / 10;
    if (restShare > 0.1) {
     segs.push({
      key: "__other__",
      pct: Math.max(3, restShare),
      pctLabel: `${restShare}%`,
      color: "#cbd5e1",
      label: `Other (${rest.length} groups)`,
      shortLabel: "Other",
     });
    }
   }
   return segs;
  };
  const salesSegments = available ? makeSalesSegments(op?.revenue_sources?.by_channel) : [];
  const costSegments = available ? makeCostSegments(op?.cost_breakdown?.by_group) : [];

  const compactMoney = (numVal, fullDisplay) => {
   const full = this.moneyLabel(fullDisplay || "₱0.00");
   const n = Number(numVal);
   if (!Number.isFinite(n) || Math.abs(n) < 1000000) return full;
   const sign = n < 0 ? "−" : "";
   const symMatch = String(full).match(/[₱$€£₫]/);
   const sym = symMatch ? symMatch[0] : "₱";
   const abs = Math.abs(n);
   if (abs >= 1000000000) return `${sign}${sym}${(abs / 1000000000).toFixed(2)}B`;
   return `${sign}${sym}${(abs / 1000000).toFixed(2)}M`;
  };

  // Card 1: Operating result
  const isLiveMode = Boolean(op?.include_drafts);
  const isIncompleteOpex = Boolean(available && res.incomplete_opex);
  const hasMargin = available && !isIncompleteOpex && res.margin_pct !== null && res.margin_pct !== undefined;
  const resTag = isIncompleteOpex ? "Incomplete OPEX" : (hasMargin ? `${res.margin_pct}% margin` : "");
  const resTagTone = isIncompleteOpex ? "warning" : (res.negative ? "danger" : "brand");
  const resSub = !available
   ? (op?.reason || "Accounting access required")
   : (isIncompleteOpex
    ? `Provisional · missing ${(res.missing_opex_labels || []).join(", ")}`
    : (hasMargin ? "Net sales − Recognized costs" : "No activity in period"));

  // Card 2: Net sales
  const priorIncomplete = Boolean(available && sales.prior_incomplete);
  const hasDelta = available && !priorIncomplete && sales.delta_pct !== null && sales.delta_pct !== undefined;
  const salesArrow = sales.delta_direction === "up" ? "↑" : (sales.delta_direction === "down" ? "↓" : "→");
  const salesTag = hasDelta ? `${salesArrow} ${sales.delta_pct > 0 ? "+" : ""}${sales.delta_pct}%` : "";
  const salesTagTone = sales.delta_direction === "up" ? "brand" : (sales.delta_direction === "down" ? "danger" : "neutral");
  const salesSub = !available
   ? "Accounting access required"
   : (sales.top_channel_label
    ? `Top · ${sales.top_channel_label}` + (priorIncomplete ? " · Prior period incomplete" : "")
    : (isLiveMode ? "No sales in period" : "No confirmed sales in period"));

  // Card 3: Recognized costs
  const hasCostPct = available && costs.revenue_pct !== null && costs.revenue_pct !== undefined;
  const costTag = hasCostPct ? `${costs.revenue_pct}%` : "";
  const costSub = !available
   ? "Accounting access required"
   : (costs.top_group_label ? `Largest · ${costs.top_group_label}` : "No recognized costs in period");

  // Card 4: Supplier payables (As of period end)
  const payVerified = available && Boolean(pay.verified);
  const hasOverdue = payVerified && Number(pay.overdue_count || 0) > 0;
  const payTotalAmt = Number(pay.amount || 0);
  const payOverdueAmt = Number(pay.overdue_amount || 0);
  const payDraftAmt = isLiveMode ? Number(pay.draft_amount || 0) : 0;
  const paySegments = [];
  if (payVerified && payTotalAmt > 0.01) {
   const odPctRaw = Math.round(Math.min(100, Math.max(0, (payOverdueAmt / payTotalAmt) * 100)) * 10) / 10;
   const drPctRaw = Math.round(Math.min(Math.max(0, 100 - odPctRaw), Math.max(0, (payDraftAmt / payTotalAmt) * 100)) * 10) / 10;
   const upPctRaw = Math.round(Math.max(0, 100 - odPctRaw - drPctRaw) * 10) / 10;
   if (odPctRaw > 0) paySegments.push({ key: "overdue", pct: Math.max(4, odPctRaw), pctLabel: `${odPctRaw}%`, color: "#ef4444", label: "Overdue bills", shortLabel: "Overdue" });
   if (drPctRaw > 0) paySegments.push({ key: "draft", pct: Math.max(4, drPctRaw), pctLabel: `${drPctRaw}%`, color: "#f59e0b", label: "Draft bills", shortLabel: "Draft" });
   if (upPctRaw > 0) paySegments.push({ key: "upcoming", pct: Math.max(4, upPctRaw), pctLabel: `${upPctRaw}%`, color: "#cbd5e1", label: "Upcoming bills", shortLabel: "Upcoming" });
  } else if (payVerified) {
   paySegments.push({ key: "settled", pct: 100, pctLabel: "100%", color: "#009B0F", label: "All settled", shortLabel: "Settled" });
  }
  const payHeaderMeta = !available ? "Restricted" : (!payVerified ? "Unverified" : `As of ${asOfShort}`);
  const payTag = !available ? "" : (!payVerified ? "Unverified" : (hasOverdue ? `${pay.overdue_count} overdue` : (pay.bill_count === 0 ? "Settled" : `${pay.bill_count} open`)));
  const payTagTone = !payVerified ? "warning" : (hasOverdue ? "danger" : (pay.bill_count === 0 ? "brand" : "neutral"));
  const paySub = !available
   ? "Accounting access required"
   : (!payVerified
    ? (pay.reason || "Unverified · Check bill access")
    : (hasOverdue
     ? `Overdue · ${this.moneyLabel(pay.overdue_display)}`
     : (pay.bill_count > 0
      ? `${pay.bill_count} open bill${pay.bill_count === 1 ? "" : "s"} · None overdue`
      : "All supplier bills settled")));

  // Distribute scope notes & actionable review pills into each matching KPI card footer
  const sc = op?.scope || {};
  const fromShort = sc.date_from ? deserializeDate(sc.date_from).toFormat("dd LLL") : "";
  const toShort = sc.date_to ? deserializeDate(sc.date_to).toFormat("dd LLL") : "";
  const prevFromShort = sc.prev_date_from ? deserializeDate(sc.prev_date_from).toFormat("dd LLL") : "";
  const prevToShort = sc.prev_date_to ? deserializeDate(sc.prev_date_to).toFormat("dd LLL") : "";
  const periodShort = fromShort && toShort ? `${fromShort} – ${toShort}` : "";
  const prevShort = prevFromShort && prevToShort ? `vs ${prevFromShort} – ${prevToShort}` : periodShort;
  const scopeLabel = sc.scope_name || this.activeHero?.scope_name || "Selected companies";
  const allReviews = available ? (op?.review_items || []) : [];

  const rawResultRevs = allReviews.filter(r => !["pending_sources", "unclassified_costs", "draft_bills", "overdue_bills"].includes(r.key));
  const revForResult = rawResultRevs.length > 1
   ? [{
    ...rawResultRevs[0],
    label: `${rawResultRevs[0].label} +${rawResultRevs.length - 1}`,
    tooltip: rawResultRevs.map(r => r.tooltip || r.label).join("\n"),
   }]
   : rawResultRevs;
  const revForSales = allReviews.filter(r => r.key === "pending_sources").slice(0, 1);
  const revForCosts = allReviews.filter(r => r.key === "unclassified_costs").slice(0, 1);
  const revForPayables = allReviews.filter(r => r.key === "draft_bills").slice(0, 1);

  const salesDraftNote = isLiveMode && sales.draft_count > 0 ? `Includes ${sales.draft_count} pending Firebase source(s): ${this.moneyLabel(sales.draft_display)}` : "";
  const costsDraftNote = isLiveMode && costs.draft_count > 0 ? `Includes ${costs.draft_count} draft/pending item(s): ${this.moneyLabel(costs.draft_display)}` : "";

  return {
   ready: Boolean(op),
   available,
   cards: [
    {
     key: "operating_result",
     label: "Operating result",
     value: available ? compactMoney(res.amount, res.display || "₱0.00") : "—",
     fullValue: available ? this.moneyLabel(res.display || "₱0.00") : "—",
     isHero: true,
     isNegative: Boolean(available && res.negative),
     headerMeta: !available ? "Restricted" : (isLiveMode ? (res.has_drafts ? "Live · incl. draft" : "Live") : "Posted P&L"),
     inlineTag: resTag,
     inlineTagTone: resTagTone,
     sub: resSub,
     subTone: "neutral",
     hasOverdueButton: false,
     sparkLine,
     sparkArea,
     sparkEndX,
     sparkEndY,
     segments: [],
     footerNote: this.state.demo ? `${scopeLabel} · Sample` : scopeLabel,
     footerReviews: revForResult,
     footerVerified: available && !allReviews.length,
     isActive: this.state.opActiveKpi === "operating_result",
     title: (available ? `Full amount: ${this.moneyLabel(res.display || "₱0.00")} · ` : "") + "Click to inspect Net Sales → Recognized Costs → Operating Result reconciliation",
    },
    {
     key: "net_sales",
     label: "Net Settlements",
     value: available
      ? compactMoney(
         sales.insights?.bridge?.net_payout ?? sales.amount,
         sales.insights?.bridge?.net_payout_display || sales.display || "₱0.00",
        )
      : "—",
     fullValue: available
      ? this.moneyLabel(sales.insights?.bridge?.net_payout_display || sales.display || "₱0.00")
      : "—",
     isHero: false,
     isNegative: false,
     headerMeta: !available ? "—" : (isLiveMode && sales.draft_count > 0 ? `+${sales.draft_count} pending` : "In period"),
     inlineTag: salesTag,
     inlineTagTone: salesTagTone,
     sub: salesSub,
     subTone: "neutral",
     hasOverdueButton: false,
     segments: salesSegments,
     footerNote: prevShort || "In period",
     footerReviews: revForSales,
     footerVerified: false,
     isActive: this.state.opActiveKpi === "net_sales",
     title: [
      available ? `Net Settlements: ${this.moneyLabel(sales.insights?.bridge?.net_payout_display || sales.display || "₱0.00")}` : "In-period Net Settlements",
      salesDraftNote,
     ].filter(Boolean).join(" · "),
    },
    {
     key: "recognized_costs",
     label: "Recognized costs",
     value: available ? compactMoney(costs.amount, costs.display || "₱0.00") : "—",
     fullValue: available ? this.moneyLabel(costs.display || "₱0.00") : "—",
     isHero: false,
     isNegative: false,
     headerMeta: !available ? "—" : (isLiveMode && costs.draft_count > 0 ? `+${costs.draft_count} draft` : "In period"),
     inlineTag: costTag,
     inlineTagTone: "neutral",
     sub: costSub,
     subTone: "neutral",
     hasOverdueButton: false,
     segments: costSegments,
     footerNote: periodShort || "In period",
     footerReviews: revForCosts,
     footerVerified: false,
     isActive: this.state.opActiveKpi === "recognized_costs",
     title: [costs.top_group_label ? `Largest cost group: ${costs.top_group_label} (${costs.top_group_share}%)` : "In-period recognized COGS and Operating Expenses", costsDraftNote].filter(Boolean).join(" · "),
    },
    {
     key: "supplier_payables",
     label: "Supplier payables",
     value: payVerified ? compactMoney(pay.amount, pay.display || "₱0.00") : "—",
     fullValue: payVerified ? this.moneyLabel(pay.display || "₱0.00") : "—",
     isHero: false,
     isNegative: false,
     headerMeta: payHeaderMeta,
     inlineTag: payTag,
     inlineTagTone: payTagTone,
     sub: paySub,
     subTone: hasOverdue ? "danger" : (!payVerified && available ? "warning" : "neutral"),
     hasOverdueButton: hasOverdue,
     overdueCount: pay.overdue_count || 0,
     overdueDisplay: this.moneyLabel(pay.overdue_display || "₱0.00"),
     segments: paySegments,
     footerNote: !payVerified ? "Access check required" : (isLiveMode && pay.draft_count > 0 ? "Incl. draft & prior unpaid" : "Incl. prior-month unpaid"),
     footerReviews: revForPayables,
     footerVerified: false,
     isActive: this.state.opActiveKpi === "supplier_payables",
     title: `Open supplier bills as of ${asOfShort || "period end"} (including prior-month unpaid${isLiveMode ? " and draft" : ""} bills)`,
    },
   ],
  };
 }

 get operatingReconciliation() {
  const op = this.activeOperating;
  const k = op?.kpis || {};
  const res = k.operating_result || {};
  const salesKpi = k.net_sales || {};
  const costsKpi = k.recognized_costs || {};
  const recon = res.reconciliation;
  if (!op?.available || !recon) return null;

  const parseMoney = str => {
   if (typeof str === "number" && Number.isFinite(str)) return str;
   const cleaned = String(str || "0").replace(/[−–]/g, "-").replace(/[^0-9.-]/g, "");
   const val = parseFloat(cleaned);
   return Number.isFinite(val) ? val : 0;
  };
  const round1 = n => Math.round(n * 10) / 10;

  const netSalesNum = recon.net_sales_num !== undefined ? Number(recon.net_sales_num) : parseMoney(recon.net_sales);
  const cogsNum = recon.total_cogs_num !== undefined ? Number(recon.total_cogs_num) : parseMoney(recon.total_cogs);
  const grossNum = recon.gross_profit_num !== undefined ? Number(recon.gross_profit_num) : (netSalesNum - cogsNum);
  const opexNum = recon.total_opex_num !== undefined ? Number(recon.total_opex_num) : parseMoney(recon.total_opex);
  const ebitNum = recon.operating_result_num !== undefined ? Number(recon.operating_result_num) : (netSalesNum - cogsNum - opexNum);
  const negative = ebitNum < -0.005;

  const baseSales = Math.abs(netSalesNum) > 0.01 ? netSalesNum : 0;
  const cogsPct = recon.cogs_pct !== undefined && recon.cogs_pct !== null ? recon.cogs_pct : (baseSales ? round1((cogsNum / baseSales) * 100) : null);
  const grossPct = recon.gross_margin_pct !== undefined && recon.gross_margin_pct !== null ? recon.gross_margin_pct : (baseSales ? round1((grossNum / baseSales) * 100) : null);
  const opexPct = recon.opex_pct !== undefined && recon.opex_pct !== null ? recon.opex_pct : (baseSales ? round1((opexNum / baseSales) * 100) : null);
  const marginPct = recon.margin_pct !== undefined && recon.margin_pct !== null ? recon.margin_pct : (baseSales ? round1((ebitNum / baseSales) * 100) : null);

  // Visual Revenue Allocation Bar (where every ₱1.00 of Net Sales goes)
  const allocSegments = [];
  if (baseSales > 0 && !negative) {
   const cogsW = Math.max(0, Math.min(100, (cogsNum / baseSales) * 100));
   const opexW = Math.max(0, Math.min(100 - cogsW, (opexNum / baseSales) * 100));
   const profW = Math.max(0, 100 - cogsW - opexW);
   if (cogsW > 0.2) allocSegments.push({ key: "cogs", label: "COGS", pct: round1(cogsW), flex: Math.max(3, cogsW), color: "#6366f1" });
   if (opexW > 0.2) allocSegments.push({ key: "opex", label: "OpEx", pct: round1(opexW), flex: Math.max(3, opexW), color: "#06b6d4" });
   if (profW > 0.2) allocSegments.push({ key: "profit", label: "Profit", pct: round1(profW), flex: Math.max(3, profW), color: "#009B0F" });
  } else {
   const totalOut = Math.max(0.01, Math.abs(cogsNum) + Math.abs(opexNum));
   const cogsW = (Math.abs(cogsNum) / totalOut) * 100;
   const opexW = Math.max(0, 100 - cogsW);
   if (cogsW > 0.2) allocSegments.push({ key: "cogs", label: "COGS", pct: cogsPct !== null ? cogsPct : round1(cogsW), flex: Math.max(3, cogsW), color: "#6366f1" });
   if (opexW > 0.2) allocSegments.push({ key: "opex", label: "OpEx", pct: opexPct !== null ? opexPct : round1(opexW), flex: Math.max(3, opexW), color: "#06b6d4" });
  }

  // OpEx sub-breakdown (all cost groups except COGS) for inline expand inside waterfall
  const opexGroups = (op?.cost_breakdown?.by_group || [])
   .filter(g => g.key !== "cogs" && Math.abs(Number(g.amount || 0)) > 0.01)
   .map((g, idx) => ({
    key: String(g.key),
    label: g.label,
    display: this.moneyLabel(g.display),
    pctOfSales: g.revenue_pct !== undefined && g.revenue_pct !== null ? g.revenue_pct : (baseSales ? round1((Number(g.amount || 0) / baseSales) * 100) : null),
    color: ["#06b6d4", "#f59e0b", "#f43f5e", "#10b981", "#8b5cf6", "#94a3b8"][idx % 6],
    count: g.count || 0,
   }));

  // Waterfall bar width helper normalized against max magnitude
  const maxMag = Math.max(1, Math.abs(netSalesNum), Math.abs(cogsNum), Math.abs(opexNum), Math.abs(ebitNum));
  const barW = val => Math.max(2, Math.min(100, Math.round((Math.abs(val) / maxMag) * 100)));

  // Interactive Business Unit rows (sortable by Profit | Margin | Sales)
  const rawUnits = (recon.units || []).map(u => {
   const sNum = u.net_sales_num !== undefined ? Number(u.net_sales_num) : parseMoney(u.net_sales);
   const cNum = u.costs_num !== undefined ? Number(u.costs_num) : parseMoney(u.costs);
   const rNum = u.operating_result_num !== undefined ? Number(u.operating_result_num) : parseMoney(u.operating_result);
   const mPct = u.margin_pct !== undefined && u.margin_pct !== null ? Number(u.margin_pct) : (Math.abs(sNum) > 0.01 ? round1((rNum / sNum) * 100) : null);
   return {
    id: u.id,
    name: u.name,
    netSales: this.moneyLabel(u.net_sales),
    costs: this.moneyLabel(u.costs),
    operatingResult: this.moneyLabel(u.operating_result),
    netSalesNum: sNum,
    costsNum: cNum,
    resultNum: rNum,
    marginPct: mPct,
    isNegative: rNum < -0.005,
    isExpanded: String(this.state.opReconExpandedUnitId || "") === String(u.id),
   };
  });
  const sortMode = this.state.opReconUnitSort || "profit";
  const sortedUnits = [...rawUnits].sort((a, b) => {
   if (sortMode === "margin") {
    const ma = a.marginPct === null ? -999999 : a.marginPct;
    const mb = b.marginPct === null ? -999999 : b.marginPct;
    return mb - ma || b.resultNum - a.resultNum;
   }
   if (sortMode === "sales") return b.netSalesNum - a.netSalesNum || b.resultNum - a.resultNum;
   return b.resultNum - a.resultNum;
  });
  const maxUnitAbs = Math.max(1, ...sortedUnits.map(u => Math.abs(sortMode === "sales" ? u.netSalesNum : u.resultNum)));
  const units = sortedUnits.map(u => ({
   ...u,
   barPct: Math.max(4, Math.min(100, Math.round((Math.abs(sortMode === "sales" ? u.netSalesNum : u.resultNum) / maxUnitAbs) * 100))),
   marginLabel: u.marginPct !== null ? `${u.marginPct}%` : "No sales",
  }));

  // Live vs Posted draft impact summary
  const isLiveMode = Boolean(op.include_drafts);
  const draftParts = [];
  if (isLiveMode && Number(salesKpi.draft_count || 0) > 0) {
   draftParts.push(`+${this.moneyLabel(salesKpi.draft_display)} pending sales`);
  }
  if (isLiveMode && Number(costsKpi.draft_count || 0) > 0) {
   draftParts.push(`+${this.moneyLabel(costsKpi.draft_display)} draft/pending costs`);
  }
  const elimObj = op?.revenue_sources?.elimination;
  const elimNote = elimObj
   ? `Intercompany CWH ↔ Branch transfers eliminated on both sides (${this.moneyLabel(elimObj.display)})`
   : "";

  return {
   netSales: this.moneyLabel(recon.net_sales),
   totalCogs: this.moneyLabel(recon.total_cogs),
   grossProfit: this.moneyLabel(recon.gross_profit),
   totalOpex: this.moneyLabel(recon.total_opex),
   recognizedCosts: this.moneyLabel(recon.recognized_costs),
   operatingResult: this.moneyLabel(recon.operating_result),
   negative,
   marginPct,
   cogsPct,
   grossPct,
   opexPct,
   barNetSales: barW(netSalesNum),
   barCogs: barW(cogsNum),
   barGross: barW(grossNum),
   barOpex: barW(opexNum),
   barResult: barW(ebitNum),
   allocSegments,
   opexGroups,
   showOpex: Boolean(this.state.opReconShowOpex),
   unitSort: sortMode,
   units,
   isLiveMode,
   draftImpactNote: draftParts.length ? `Live includes ${draftParts.join(" · ")}` : (isLiveMode ? "No unposted draft impact in this scope" : "Strict Company P&L (Posted & Confirmed only)"),
   elimNote,
   scopeLabel: `${this.operatingScopeBar.scopeName} · ${this.operatingScopeBar.periodLabel}`,
   canOpenPnl: Boolean(!this.state.demo && (op.available || op.report_id)),
  };
 }

 setReconUnitSort(mode) {
  this.state.opReconUnitSort = mode;
 }

 toggleReconOpex() {
  this.state.opReconShowOpex = !this.state.opReconShowOpex;
 }

 toggleReconUnit(unitId) {
  const key = String(unitId);
  this.state.opReconExpandedUnitId = String(this.state.opReconExpandedUnitId || "") === key ? null : key;
 }

 drillReconSales() {
  this.closeOpPreview();
  this.jumpToOperatingTab("sales", { kpi: "net_sales" });
 }

 drillReconAllCosts() {
  this.closeOpPreview();
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs" });
 }

 drillReconCostGroup(groupKey, groupLabel) {
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "costs", dim: "group", key: String(groupKey), label: groupLabel };
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs", clearCross: false });
 }

 drillReconUnitTx(unit, tab) {
  if (!unit) return;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab, dim: "branch", key: String(unit.id), label: unit.name };
  this.jumpToOperatingTab(tab, { kpi: tab === "sales" ? "net_sales" : "recognized_costs", clearCross: false });
 }

 focusReconUnit(unit) {
  if (!unit?.id) return;
  this.closeOpPreview();
  this.setOpQuickScope(unit.id);
 }

 selectOperatingKpi(key) {
  if (!this.activeOperating?.available) return;
  if (key === "operating_result") {
   this.state.opActiveKpi = "operating_result";
   this.openOperatingReconciliationSheet();
   return;
  }
  if (key === "net_sales") {
   this.state.opActiveKpi = "net_sales";
   this.openOperatingSalesSheet();
   return;
  }
  if (key === "recognized_costs") {
   this.state.opActiveKpi = "recognized_costs";
   this.openOperatingCostsSheet();
   return;
  }
  if (key === "supplier_payables") {
   this.state.opActiveKpi = "supplier_payables";
   this.openOperatingPayablesSheet();
   return;
  }
  this.state.opActiveKpi = key;
 }

 get operatingSalesInsights() {
  const op = this.activeOperating;
  if (!op?.available) return null;
  const salesKpi = op?.kpis?.net_sales || {};
  const raw = salesKpi.insights;
  const cur = op?.scope?.currency || "PHP";
  const fmtMoney = n => {
   const sign = Number(n || 0) < -0.005 ? "−" : "";
   const s = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
   }).format(Math.abs(Number(n || 0)));
   return cur === "PHP" ? sign + "₱" + s : `${sign}${s} ${cur}`;
  };
  const round1 = n => Math.round(n * 10) / 10;

  let bridge;
  let channelsRaw;
  let dailyRaw;

  if (raw?.bridge) {
   bridge = raw.bridge;
   channelsRaw = raw.channels || [];
   dailyRaw = raw.daily || { days: [], days_count: 0, avg_amount: 0, avg_display: fmtMoney(0), peak: null, low: null };
  } else {
   // Clean Demo fallback derived directly from activeOperating
   const netVal = Number(salesKpi.amount || 0);
   const estComm = Math.round(netVal * 0.112 * 100) / 100;
   const grossVal = netVal + estComm;
   const estPromo = Math.round(netVal * 0.084 * 100) / 100;
   const payoutVal = netVal - estPromo;
   const pendingRows = (op?.transactions?.sales || []).filter(r => r.status === "Pending" || r.status === "Draft");
   const pendingAmt = pendingRows.reduce((s, r) => s + Number(r.amount || 0), 0);
   const confirmedAmt = Math.max(0, netVal - pendingAmt);
   bridge = {
    gross: grossVal,
    gross_display: fmtMoney(grossVal),
    commission: estComm,
    commission_display: fmtMoney(estComm),
    commission_pct: grossVal > 0 ? round1((estComm / grossVal) * 100) : 0,
    net_sales: netVal,
    net_sales_display: fmtMoney(netVal),
    net_pct: grossVal > 0 ? round1((netVal / grossVal) * 100) : 100,
    promo_fee: estPromo,
    promo_fee_display: fmtMoney(estPromo),
    promo_pct: grossVal > 0 ? round1((estPromo / grossVal) * 100) : 0,
    net_payout: payoutVal,
    net_payout_display: fmtMoney(payoutVal),
    payout_pct: grossVal > 0 ? round1((payoutVal / grossVal) * 100) : 100,
    take_rate_pct: grossVal > 0 ? round1(((estComm + estPromo) / grossVal) * 100) : 0,
    confirmed_amount: confirmedAmt,
    confirmed_display: fmtMoney(confirmedAmt),
    confirmed_count: Math.max(0, (op?.transactions?.sales || []).length - pendingRows.length),
    pending_amount: pendingAmt,
    pending_display: fmtMoney(pendingAmt),
    pending_count: pendingRows.length,
   };
   const rateByKey = { dinein: 0, takeaway: 0, grabfood: 24.5, foodpanda: 26.8, shopeefood: 22.0 };
   channelsRaw = (op?.revenue_sources?.by_channel || []).map(c => {
    const fr = rateByKey[c.key] ?? 0;
    const netC = Number(c.amount || 0);
    const grossC = fr > 0 ? netC / (1 - (fr * 0.65) / 100) : netC;
    const commC = Math.max(0, grossC - netC);
    const promoC = fr > 0 ? grossC * (fr * 0.35 / 100) : 0;
    return {
     key: c.key,
     label: c.label,
     gross: grossC,
     gross_display: fmtMoney(grossC),
     commission: commC,
     commission_display: fmtMoney(commC),
     promo_fee: promoC,
     promo_fee_display: fmtMoney(promoC),
     net: netC,
     net_display: c.display,
     payout: netC - promoC,
     payout_display: fmtMoney(netC - promoC),
     share_pct: c.share_pct,
     fee_rate_pct: fr,
     count: c.count || 0,
    };
   });
   const demoDays = [
    { date: "2026-12-15", amount: 218400, display: fmtMoney(218400), count: 8, pending_count: 0 },
    { date: "2026-12-16", amount: 196200, display: fmtMoney(196200), count: 7, pending_count: 0 },
    { date: "2026-12-17", amount: 242500, display: fmtMoney(242500), count: 9, pending_count: 0 },
    { date: "2026-12-18", amount: 289100, display: fmtMoney(289100), count: 10, pending_count: 1 },
    { date: "2026-12-19", amount: 348600, display: fmtMoney(348600), count: 12, pending_count: 1 },
    { date: "2026-12-20", amount: 312400, display: fmtMoney(312400), count: 11, pending_count: 1 },
    { date: "2026-12-21", amount: 147492.14, display: fmtMoney(147492.14), count: 6, pending_count: 1 },
   ];
   const avgD = demoDays.reduce((s, d) => s + d.amount, 0) / demoDays.length;
   dailyRaw = {
    days: demoDays,
    days_count: demoDays.length,
    avg_amount: avgD,
    avg_display: fmtMoney(avgD),
    peak: demoDays[4],
    low: demoDays[6],
   };
  }

  // 100% Gross Sales Allocation Bar (Commission + Promo & Ads + Net Payout)
  const grossBase = Math.max(0, Number(bridge.gross || 0));
  const allocSegments = [];
  if (grossBase > 0.01) {
   const commW = Math.max(0, Math.min(100, (Number(bridge.commission || 0) / grossBase) * 100));
   const promoW = Math.max(0, Math.min(100 - commW, (Number(bridge.promo_fee || 0) / grossBase) * 100));
   const payW = Math.max(0, 100 - commW - promoW);
   if (commW > 0.2) allocSegments.push({ key: "commission", label: "Commission", pct: round1(commW), flex: Math.max(3, commW), color: "#f59e0b" });
   if (promoW > 0.2) allocSegments.push({ key: "promo", label: "Promo & Ads", pct: round1(promoW), flex: Math.max(3, promoW), color: "#ec4899" });
   if (payW > 0.2) allocSegments.push({ key: "payout", label: "Net payout", pct: round1(payW), flex: Math.max(3, payW), color: "#009B0F" });
  }

  const channels = channelsRaw.map((c, idx) => {
   const rate = Number(c.fee_rate_pct || 0);
   const feeTone = rate >= 25 ? "is-danger" : (rate > 0.1 ? "is-warn" : "is-brand");
   return {
    key: String(c.key),
    label: c.label,
    color: opChannelColor(c.key, c.label, idx),
    grossDisplay: this.moneyLabel(c.gross_display),
    netDisplay: this.moneyLabel(c.net_display),
    payoutDisplay: this.moneyLabel(c.payout_display),
    feeRatePct: rate,
    feeRateLabel: rate > 0.05 ? `−${rate}% fees` : "0% fees",
    feeTone,
    sharePct: c.share_pct,
    count: c.count || 0,
   };
  });

  const rawDays = dailyRaw.days || [];
  const maxDayAmt = Math.max(1, ...rawDays.map(d => Math.abs(Number(d.amount || 0))));
  const peakDate = dailyRaw.peak?.date || "";
  const lowDate = dailyRaw.low?.date || "";
  const fmtShortDate = iso => (iso ? deserializeDate(iso).toFormat("dd LLL") : "—");
  const fmtTickDate = iso => (iso ? deserializeDate(iso).toFormat("dd") : "");

  const days = rawDays.map(d => ({
   date: d.date,
   shortDate: fmtShortDate(d.date),
   tickLabel: fmtTickDate(d.date),
   amount: Number(d.amount || 0),
   display: this.moneyLabel(d.display),
   count: d.count || 0,
   pendingCount: d.pending_count || 0,
   hasPending: Number(d.pending_count || 0) > 0,
   isPeak: Boolean(peakDate && d.date === peakDate && rawDays.length > 1),
   barPct: Math.max(8, Math.min(100, Math.round((Math.abs(Number(d.amount || 0)) / maxDayAmt) * 100))),
  }));

  return {
   isLiveMode: Boolean(op.include_drafts),
   scopeLabel: `${this.operatingScopeBar.scopeName} · ${this.operatingScopeBar.periodLabel}`,
   bridge: {
    grossDisplay: this.moneyLabel(bridge.gross_display),
    commissionDisplay: this.moneyLabel(bridge.commission_display),
    commissionPct: bridge.commission_pct,
    hasCommission: Number(bridge.commission || 0) > 0.01,
    netSalesDisplay: this.moneyLabel(bridge.net_sales_display),
    netPct: bridge.net_pct,
    promoFeeDisplay: this.moneyLabel(bridge.promo_fee_display),
    promoPct: bridge.promo_pct,
    hasPromo: Number(bridge.promo_fee || 0) > 0.01,
    netPayoutDisplay: this.moneyLabel(bridge.net_payout_display),
    payoutPct: bridge.payout_pct,
    takeRatePct: bridge.take_rate_pct,
    takeRateLabel: Number(bridge.take_rate_pct || 0) > 0.05 ? `${bridge.take_rate_pct}% platform fees` : "0% platform fees",
    takeRateTone: Number(bridge.take_rate_pct || 0) >= 25 ? "danger" : (Number(bridge.take_rate_pct || 0) > 0.05 ? "warning" : "brand"),
    confirmedDisplay: this.moneyLabel(bridge.confirmed_display),
    confirmedCount: bridge.confirmed_count || 0,
    pendingDisplay: this.moneyLabel(bridge.pending_display),
    pendingCount: bridge.pending_count || 0,
    hasPending: Number(bridge.pending_count || 0) > 0,
   },
   allocSegments,
   channels,
   daily: {
    days,
    daysCount: dailyRaw.days_count || days.length,
    avgDisplay: this.moneyLabel(dailyRaw.avg_display),
    peak: dailyRaw.peak ? { date: dailyRaw.peak.date, shortDate: fmtShortDate(dailyRaw.peak.date), display: this.moneyLabel(dailyRaw.peak.display) } : null,
    low: dailyRaw.low ? { date: dailyRaw.low.date, shortDate: fmtShortDate(dailyRaw.low.date), display: this.moneyLabel(dailyRaw.low.display) } : null,
   },
  };
 }

 openOperatingSalesSheet() {
  const ins = this.operatingSalesInsights;
  const op = this.activeOperating;
  if (!ins || !op?.available) return;
  this.state.opPreviewInvoice = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  this.state.opPreview = {
   kind: "sales_insights",
   eyebrow: "Net sales · Channel economics",
   title: "Sales & Channel Insights",
   subtitle: ins.scopeLabel,
   canOpenSource: true,
   openLabel: "View sales table",
   model: null,
   res_id: null,
  };
 }

 drillSalesChannel(ch) {
  if (!ch) return;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "sales", dim: "channel", key: String(ch.key), label: ch.label };
  this.jumpToOperatingTab("sales", { kpi: "net_sales", clearCross: false });
 }

 drillSalesDay(day) {
  if (!day?.date) return;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "sales", dim: "date", key: String(day.date), label: day.shortDate || day.date };
  this.jumpToOperatingTab("sales", { kpi: "net_sales", clearCross: false });
 }

 drillSalesPending() {
  this.closeOpPreview();
  this.jumpToOperatingTab("sales", { kpi: "net_sales" });
  this.state.opTxColFilters = { unit: "", dim: "", status: "Pending" };
 }

 drillSalesMarketingCosts() {
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "costs", dim: "group", key: "platform_marketing", label: "Platform & Marketing" };
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs", clearCross: false });
 }

 drillSalesTable() {
  this.closeOpPreview();
  this.jumpToOperatingTab("sales", { kpi: "net_sales" });
 }

 get operatingCostInsights() {
  const op = this.activeOperating;
  if (!op?.available) return null;
  const costsKpi = op?.kpis?.recognized_costs || {};
  const recon = op?.kpis?.operating_result?.reconciliation || {};
  const cur = op?.scope?.currency || "PHP";
  const fmtMoney = n => {
   const sign = Number(n || 0) < -0.005 ? "−" : "";
   const s = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
   }).format(Math.abs(Number(n || 0)));
   return cur === "PHP" ? sign + "₱" + s : `${sign}${s} ${cur}`;
  };
  const parseMoney = str => {
   if (typeof str === "number" && Number.isFinite(str)) return str;
   const cleaned = String(str || "0").replace(/[−–]/g, "-").replace(/[^0-9.-]/g, "");
   const val = parseFloat(cleaned);
   return Number.isFinite(val) ? val : 0;
  };
  const round1 = n => Math.round(n * 10) / 10;

  const totalCosts = Number(costsKpi.amount || 0);
  const cogsNum = recon.total_cogs_num !== undefined ? Number(recon.total_cogs_num) : parseMoney(recon.total_cogs);
  const opexNum = recon.total_opex_num !== undefined ? Number(recon.total_opex_num) : Math.max(0, totalCosts - cogsNum);
  const netSalesNum = recon.net_sales_num !== undefined ? Number(recon.net_sales_num) : Number(op?.kpis?.net_sales?.amount || 0);
  const revPct = costsKpi.revenue_pct !== undefined && costsKpi.revenue_pct !== null
   ? Number(costsKpi.revenue_pct)
   : (Math.abs(netSalesNum) > 0.01 ? round1((totalCosts / netSalesNum) * 100) : null);

  const allocSegments = [];
  const totalOut = Math.max(0, Math.abs(cogsNum) + Math.abs(opexNum));
  if (totalOut > 0.01) {
   const cogsW = (Math.abs(cogsNum) / totalOut) * 100;
   const opexW = Math.max(0, 100 - cogsW);
   if (cogsW > 0.2) allocSegments.push({ key: "cogs", label: "COGS", pct: round1(cogsW), amountDisplay: fmtMoney(cogsNum), flex: Math.max(4, cogsW), color: "#6366f1" });
   if (opexW > 0.2) allocSegments.push({ key: "opex", label: "OpEx", pct: round1(opexW), amountDisplay: fmtMoney(opexNum), flex: Math.max(4, opexW), color: "#06b6d4" });
  }

  const costRows = op?.transactions?.costs || [];
  let postedAmt = 0, postedCnt = 0;
  let draftAmt = 0, draftCnt = 0;
  let pendingAmt = 0, pendingCnt = 0;
  let unclassifiedCnt = 0;
  const vendorMap = new Map();

  for (const r of costRows) {
   const amt = Number(r.amount || 0);
   if (r.status === "Draft") {
    draftAmt += amt;
    draftCnt += 1;
   } else if (r.status === "Pending") {
    pendingAmt += amt;
    pendingCnt += 1;
   } else {
    postedAmt += amt;
    postedCnt += 1;
   }
   if (["cogs_other", "other_expense"].includes(r.category_code)) {
    unclassifiedCnt += 1;
   }
   const vname = (r.partner || "").trim() || r.group_label || "Unassigned";
   const curV = vendorMap.get(vname) || { name: vname, amount: 0, count: 0, groups: new Map(), hasDraft: false };
   curV.amount += amt;
   curV.count += 1;
   if (r.status === "Draft" || r.status === "Pending") curV.hasDraft = true;
   const gl = r.group_label || "Expenses";
   curV.groups.set(gl, (curV.groups.get(gl) || 0) + Math.abs(amt));
   vendorMap.set(vname, curV);
  }

  const palette = ["#6366f1", "#06b6d4", "#f59e0b", "#f43f5e", "#10b981", "#94a3b8"];
  const groups = (op?.cost_breakdown?.by_group || []).map((g, idx) => {
   const gRevPct = g.revenue_pct !== undefined && g.revenue_pct !== null
    ? Number(g.revenue_pct)
    : (Math.abs(netSalesNum) > 0.01 ? round1((Number(g.amount || 0) / netSalesNum) * 100) : null);
   return {
    key: String(g.key),
    label: g.label,
    color: palette[idx % palette.length],
    display: this.moneyLabel(g.display),
    sharePct: Number(g.share_pct || 0),
    revenuePct: gRevPct,
    revenuePctLabel: gRevPct !== null ? `${gRevPct}% of sales` : `${Number(g.share_pct || 0)}% of costs`,
    count: g.count || 0,
   };
  });

  const denomCost = Math.abs(totalCosts) > 0.01 ? totalCosts : 1;
  const vendors = [...vendorMap.values()]
   .filter(v => Math.abs(v.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .slice(0, 5)
   .map(v => {
    let topGroup = "Expenses";
    let topVal = -1;
    for (const [gl, gv] of v.groups.entries()) {
     if (gv > topVal) { topVal = gv; topGroup = gl; }
    }
    const share = round1((v.amount / denomCost) * 100);
    return {
     name: v.name,
     amount: v.amount,
     display: fmtMoney(v.amount),
     sharePct: share,
     shareLabel: `${share}% of costs`,
     count: v.count,
     topGroup,
     hasDraft: v.hasDraft,
    };
   });

  const costElim = op?.cost_breakdown?.elimination;
  const elimNote = costElim
   ? `Internal branch purchases from CWH eliminated (${this.moneyLabel(costElim.display)})`
   : "";

  return {
   isLiveMode: Boolean(op.include_drafts),
   scopeLabel: `${this.operatingScopeBar.scopeName} · ${this.operatingScopeBar.periodLabel}`,
   totalDisplay: this.moneyLabel(costsKpi.display || fmtMoney(totalCosts)),
   revPct,
   revPctLabel: revPct !== null ? `${revPct}% of sales` : "In period",
   revPctTone: revPct !== null && revPct >= 75 ? "danger" : (revPct !== null && revPct >= 50 ? "warning" : "neutral"),
   allocSegments,
   postedDisplay: fmtMoney(postedAmt),
   postedCount: postedCnt,
   draftDisplay: fmtMoney(draftAmt),
   draftCount: draftCnt,
   hasDraft: draftCnt > 0,
   pendingDisplay: fmtMoney(pendingAmt),
   pendingCount: pendingCnt,
   hasPending: pendingCnt > 0,
   unclassifiedCount: unclassifiedCnt,
   groups,
   vendors,
   elimNote,
  };
 }

 openOperatingCostsSheet() {
  const ci = this.operatingCostInsights;
  const op = this.activeOperating;
  if (!ci || !op?.available) return;
  this.state.opPreviewInvoice = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  this.state.opPreview = {
   kind: "cost_insights",
   eyebrow: "Recognized costs · Spend breakdown",
   title: "Cost & Spend Insights",
   subtitle: ci.scopeLabel,
   canOpenSource: true,
   openLabel: "View costs table",
   model: null,
   res_id: null,
  };
 }

 drillCostGroup(g) {
  if (!g) return;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "costs", dim: "group", key: String(g.key), label: g.label };
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs", clearCross: false });
 }

 drillCostVendor(v) {
  if (!v?.name) return;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "costs", dim: "partner", key: v.name, label: v.name };
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs", clearCross: false });
 }

 drillCostStatus(statusLabel) {
  this.closeOpPreview();
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs" });
  this.state.opTxColFilters = { unit: "", dim: "", status: statusLabel };
 }

 drillCostUnclassified() {
  this.closeOpPreview();
  this.jumpToOperatingTab("costs", { unclassifiedOnly: true, kpi: "recognized_costs" });
 }

 drillCostsTable() {
  this.closeOpPreview();
  this.jumpToOperatingTab("costs", { kpi: "recognized_costs" });
 }

 get operatingPayablesInsights() {
  const op = this.activeOperating;
  if (!op?.available) return null;
  const pay = op?.kpis?.supplier_payables || {};
  const verified = Boolean(pay.verified);
  const isLiveMode = Boolean(op.include_drafts);
  const cur = op?.scope?.currency || "PHP";
  const fmtMoney = n => {
   const sign = Number(n || 0) < -0.005 ? "−" : "";
   const s = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
   }).format(Math.abs(Number(n || 0)));
   return cur === "PHP" ? sign + "₱" + s : `${sign}${s} ${cur}`;
  };
  const round1 = n => Math.round(n * 10) / 10;
  const asOfLabel = pay.as_of_date ? deserializeDate(pay.as_of_date).toFormat("dd LLL yyyy") : "";
  const bills = verified ? (op?.transactions?.bills || []) : [];

  const totalAmt = Number(pay.amount || 0);
  const overdueAmt = Number(pay.overdue_amount || 0);
  const overdueCnt = Number(pay.overdue_count || 0);
  const draftAmt = isLiveMode ? Number(pay.draft_amount || 0) : 0;

  // 100% Payables Status Allocation Bar
  const allocSegments = [];
  if (verified && totalAmt > 0.01) {
   const odW = Math.max(0, Math.min(100, (overdueAmt / totalAmt) * 100));
   const drW = Math.max(0, Math.min(100 - odW, (draftAmt / totalAmt) * 100));
   const upW = Math.max(0, 100 - odW - drW);
   if (odW > 0.2) allocSegments.push({ key: "overdue", label: "Overdue", pct: round1(odW), flex: Math.max(4, odW), color: "#ef4444" });
   if (drW > 0.2) allocSegments.push({ key: "draft", label: "Draft", pct: round1(drW), flex: Math.max(4, drW), color: "#f59e0b" });
   if (upW > 0.2) allocSegments.push({ key: "upcoming", label: "Upcoming", pct: round1(upW), flex: Math.max(4, upW), color: "#cbd5e1" });
  } else if (verified) {
   allocSegments.push({ key: "settled", label: "All settled", pct: 100, flex: 100, color: "#009B0F" });
  }

  // 4 Aging & Due Schedule Buckets
  const todayMs = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime();
  let bOverdueAmt = 0, bOverdueCnt = 0, maxOdDays = 0;
  let bDue7Amt = 0, bDue7Cnt = 0;
  let bLaterAmt = 0, bLaterCnt = 0;
  let bDraftAmt = 0, bDraftCnt = 0;

  const supplierMap = new Map();
  for (const b of bills) {
   const rem = Number(b.residual_amount || 0);
   if (b.status_key === "overdue") {
    bOverdueAmt += rem;
    bOverdueCnt += 1;
    maxOdDays = Math.max(maxOdDays, Number(b.overdue_days || 0));
   } else if (b.status_key === "draft") {
    bDraftAmt += rem;
    bDraftCnt += 1;
   } else {
    let daysLeft = null;
    if (b.due_date) {
     const dueMs = new Date(b.due_date + "T00:00:00Z").getTime();
     if (Number.isFinite(dueMs)) daysLeft = Math.round((dueMs - todayMs) / 86400000);
    }
    if (b.status_key === "due_today" || (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7)) {
     bDue7Amt += rem;
     bDue7Cnt += 1;
    } else {
     bLaterAmt += rem;
     bLaterCnt += 1;
    }
   }

   const vname = (b.vendor || "Vendor").trim();
   const s = supplierMap.get(vname) || { name: vname, amount: 0, count: 0, overdueCount: 0, draftCount: 0 };
   s.amount += rem;
   s.count += 1;
   if (b.status_key === "overdue") s.overdueCount += 1;
   if (b.status_key === "draft") s.draftCount += 1;
   supplierMap.set(vname, s);
  }

  const buckets = [
   {
    key: "overdue",
    label: "Overdue",
    sub: bOverdueCnt > 0 ? (maxOdDays > 0 ? `Up to ${maxOdDays}d past due` : "Past due date") : "None overdue",
    amountDisplay: fmtMoney(bOverdueAmt),
    count: bOverdueCnt,
    dotColor: "#ef4444",
    tone: bOverdueCnt > 0 ? "is-danger" : "is-neutral",
    billFilterTarget: "overdue",
    isEmpty: bOverdueCnt === 0,
   },
   {
    key: "due_7d",
    label: "Due within 7 days",
    sub: bDue7Cnt > 0 ? "Needs cash this week" : "None due in 7d",
    amountDisplay: fmtMoney(bDue7Amt),
    count: bDue7Cnt,
    dotColor: "#0ea5e9",
    tone: bDue7Cnt > 0 ? "is-warn" : "is-neutral",
    billFilterTarget: "upcoming",
    isEmpty: bDue7Cnt === 0,
   },
   {
    key: "later",
    label: "Later (> 7 days)",
    sub: bLaterCnt > 0 ? "Scheduled upcoming" : "None scheduled",
    amountDisplay: fmtMoney(bLaterAmt),
    count: bLaterCnt,
    dotColor: "#cbd5e1",
    tone: "is-neutral",
    billFilterTarget: "upcoming",
    isEmpty: bLaterCnt === 0,
   },
  ];
  if (isLiveMode && bDraftCnt > 0) {
   buckets.push({
    key: "draft",
    label: "Draft (unposted)",
    sub: "Awaiting confirmation",
    amountDisplay: fmtMoney(bDraftAmt),
    count: bDraftCnt,
    dotColor: "#f59e0b",
    tone: "is-warn",
    billFilterTarget: "draft",
    isEmpty: false,
   });
  }

  const denomPay = Math.abs(totalAmt) > 0.01 ? totalAmt : 1;
  const suppliers = [...supplierMap.values()]
   .filter(s => Math.abs(s.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .slice(0, 6)
   .map(s => {
    const share = round1((s.amount / denomPay) * 100);
    let badgeLabel = "Upcoming";
    let badgeTone = "is-neutral";
    if (s.overdueCount > 0) {
     badgeLabel = `${s.overdueCount} overdue`;
     badgeTone = "is-danger";
    } else if (s.draftCount > 0) {
     badgeLabel = `${s.draftCount} draft`;
     badgeTone = "is-warn";
    }
    return {
     name: s.name,
     amountDisplay: fmtMoney(s.amount),
     count: s.count,
     sharePct: share,
     badgeLabel,
     badgeTone,
    };
   });

  const priorityBills = bills.slice(0, 5).map(b => {
   const row = {
    ...b,
    dateDisplay: b.date ? this.flowDate(b.date) : "—",
    dueDateDisplay: b.due_date ? this.flowDate(b.due_date) : "No due date",
    totalFormatted: this.moneyLabel(b.total_display || ""),
    paidFormatted: this.moneyLabel(b.paid_display || ""),
    residualFormatted: this.moneyLabel(b.residual_display || ""),
    hasPartialPaid: Boolean(b.paid_amount && b.paid_amount > 0.01),
    isOverdue: b.status_key === "overdue",
   };
   const pillTone = b.status_key === "overdue" ? "is-danger" : (b.status_key === "draft" || b.status_key === "due_today" ? "is-warn" : "is-neutral");
   return { ...row, pillTone };
  });

  const statusLabel = !verified
   ? "Unverified"
   : (overdueCnt > 0 ? `${overdueCnt} overdue` : (bills.length === 0 ? "All settled" : `${bills.length} open`));
  const statusTone = !verified ? "warning" : (overdueCnt > 0 ? "danger" : (bills.length === 0 ? "brand" : "neutral"));

  return {
   verified,
   reason: pay.reason || "Check supplier bill read access.",
   isLiveMode,
   scopeLabel: `${this.operatingScopeBar.scopeName} · As of ${asOfLabel || "period end"}`,
   asOfNote: asOfLabel
    ? `Open balances as of ${asOfLabel}${isLiveMode && bDraftCnt > 0 ? " · incl. draft & prior-month unpaid" : " · incl. prior-month unpaid"}`
    : "Open supplier balances",
   totalDisplay: verified ? this.moneyLabel(pay.display || fmtMoney(totalAmt)) : "—",
   hasOverdue: overdueCnt > 0,
   billCount: bills.length,
   statusLabel,
   statusTone,
   allocSegments,
   buckets,
   suppliers,
   priorityBills,
  };
 }

 openOperatingPayablesSheet() {
  const pi = this.operatingPayablesInsights;
  const op = this.activeOperating;
  if (!pi || !op?.available) return;
  this.state.opPreviewInvoice = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  this.state.opPreview = {
   kind: "payables_insights",
   eyebrow: "Supplier payables · Due schedule",
   title: "Payables & Due Schedule",
   subtitle: pi.scopeLabel,
   canOpenSource: true,
   openLabel: "View supplier bills",
   model: null,
   res_id: null,
  };
 }

 drillPayablesBucket(bucket) {
  if (!bucket || bucket.isEmpty) return;
  this.closeOpPreview();
  this.jumpToOperatingTab("bills", { billFilter: bucket.billFilterTarget || "all", kpi: "supplier_payables" });
 }

 drillPayablesVendor(vendorName) {
  if (!vendorName) return;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab: "bills", dim: "vendor", key: vendorName, label: vendorName };
  this.jumpToOperatingTab("bills", { billFilter: "all", kpi: "supplier_payables", clearCross: false });
 }

 openPriorityBill(billRow) {
  if (!billRow) return;
  this.openOperatingTxRow(billRow, null, { forceKind: "bill", returnTo: "payables_insights" });
 }

 backToOpPayables() {
  this.openOperatingPayablesSheet();
 }

 drillPayablesTable() {
  const hasOd = Boolean(this.operatingPayablesInsights?.hasOverdue);
  this.closeOpPreview();
  this.jumpToOperatingTab("bills", { billFilter: hasOd ? "overdue" : "all", kpi: "supplier_payables" });
 }

 onOperatingKpiKeydown(ev, key) {
  if (ev.key === "Enter" || ev.key === " ") {
   ev.preventDefault();
   this.selectOperatingKpi(key);
  }
 }

 openOperatingOverdue(ev) {
  ev?.stopPropagation();
  if (!this.activeOperating?.available) return;
  this.jumpToOperatingTab("bills", { billFilter: "overdue", kpi: "supplier_payables" });
 }

 jumpToOperatingTab(tab, opts = {}) {
  this.state.opTxTab = tab;
  this.state.opTxPage = 1;
  this.state.opTxSortKey = "";
  this.state.opTxSortDir = "descending";
  this.state.opTxColFilters = { unit: "", dim: "", status: "" };
  this.state.opCostOnlyUnclassified = Boolean(opts.unclassifiedOnly);
  if (opts.billFilter !== undefined) {
   this.state.opBillFilter = opts.billFilter;
  } else if (tab !== "bills") {
   this.state.opBillFilter = "all";
  }
  if (opts.clearCross !== false && this.state.opCrossFilter?.tab !== tab) {
   this.state.opCrossFilter = null;
  }
  if (opts.kpi) {
   this.state.opActiveKpi = opts.kpi;
  }
  if (opts.scroll !== false) {
   document.getElementById("somot-op-transactions")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
 }

 async openOperatingReport() {
  if (this.state.demo) return;
  const reportId = this.state.operating?.report_id || this.state.hero?.report_id;
  if (reportId) {
   await this.action.doAction({
    type: "ir.actions.act_window",
    name: "Company P&L",
    res_model: "somot.pnl.report",
    res_id: reportId,
    views: [[false, "form"]],
    target: "current",
    context: this.props.context,
   });
   return;
  }
  const action = await this.orm.call("account.journal", "somot_open_pnl_report", [], {
   date_from: this.state.from || false,
   date_to: this.state.to || false,
   scope_id: this.state.businessScope || false,
   context: this.props.context,
  });
  if (action) {
   await this.action.doAction(action);
  }
 }

 get operatingBreakdowns() {
  const op = this.activeOperating;
  const available = Boolean(op?.available);
  const currency = op?.scope?.currency || "PHP";
  const fMoney = n => {
   const s = new Intl.NumberFormat(currency === "VND" ? "vi-VN" : "en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
   }).format(n || 0);
   return currency === "PHP" ? "₱" + s : `${s} ${currency}`;
  };
  const cf = this.state.opCrossFilter;

  const capRows = (items, tab, dim, palette) => {
   const list = Array.isArray(items) ? items : [];
   const maxVisible = dim === "branch" ? 6 : 5;
   const visible = list.length > maxVisible ? list.slice(0, maxVisible - 1) : list;
   const rest = list.length > maxVisible ? list.slice(maxVisible - 1) : [];
   const mapped = visible.map((item, idx) => {
    const share = Number(item.share_pct || 0);
    const internalOnly = Boolean(item.internal_only);
    const selected = Boolean(!internalOnly && cf && cf.tab === tab && cf.dim === dim && String(cf.key) === String(item.key));
    const rowColor = internalOnly
     ? "#94a3b8"
     : ((tab === "sales" && dim === "channel")
      ? opChannelColor(item.key, item.label, idx)
      : (tab === "costs"
       ? ["#6366f1", "#06b6d4", "#f59e0b", "#f43f5e", "#10b981", "#94a3b8"][idx % 6]
       : palette[idx % palette.length]));
    return {
     key: String(item.key),
     unitId: item.unit_id || null,
     label: item.label,
     amount: Number(item.amount || 0),
     display: this.moneyLabel(item.display || fMoney(item.amount)),
     sharePct: share,
     segPct: share > 0 ? Math.max(2, share) : 0,
     color: rowColor,
     revenuePct: item.revenue_pct !== undefined && item.revenue_pct !== null ? item.revenue_pct : null,
     count: item.count || 0,
     internalOnly,
     isOther: false,
     isSelected: selected,
     isDimmed: Boolean(!internalOnly && cf && cf.tab === tab && cf.dim === dim && !selected),
    };
   });
   if (rest.length) {
    const restAmt = rest.reduce((s, r) => s + Number(r.amount || 0), 0);
    const restShare = Math.round(rest.reduce((s, r) => s + Number(r.share_pct || 0), 0) * 10) / 10;
    const restCount = rest.reduce((s, r) => s + Number(r.count || 0), 0);
    mapped.push({
     key: "__other__",
     unitId: null,
     label: `Other (${rest.length})`,
     amount: restAmt,
     display: this.moneyLabel(fMoney(restAmt)),
     sharePct: restShare,
     segPct: restShare > 0 ? Math.max(2, restShare) : 0,
     color: palette[4] || "#d1d5db",
     revenuePct: null,
     count: restCount,
     internalOnly: false,
     isOther: true,
     isSelected: false,
     isDimmed: Boolean(cf && cf.tab === tab && cf.dim === dim),
    });
   }
   return mapped;
  };

  const fCompact = n => {
   const v = Number(n || 0);
   const abs = Math.abs(v);
   const sign = v < -0.005 ? "−" : "";
   const sym = currency === "PHP" ? "₱" : "";
   const suf = currency === "PHP" ? "" : ` ${currency}`;
   if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(2)}M${suf}`;
   if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}k${suf}`;
   return `${sign}${sym}${Math.round(abs)}${suf}`;
  };

  const buildDonut = (rows, hoveredKey, hoveredSource, totalAmount, defaultLabel, defaultSub, mode) => {
   const ringRows = (rows || []).filter(r => !r.internalOnly && Number(r.amount || 0) > 0.01);
   const totalPos = ringRows.reduce((s, r) => s + Number(r.amount || 0), 0);
   const radius = 58;
   const circum = 2 * Math.PI * radius;
   const gap = ringRows.length > 1 ? 3.2 : 0;
   let offset = 0;
   const hasHover = Boolean(hoveredKey && ringRows.some(r => String(r.key) === String(hoveredKey)));
   const segments = ringRows.map((r, idx) => {
    const frac = totalPos > 0 ? Number(r.amount || 0) / totalPos : 0;
    const rawLen = frac * circum;
    const segLen = Math.max(2, rawLen - gap);
    const seg = {
     key: r.key,
     rank: idx + 1,
     amount: Number(r.amount || 0),
     label: r.label,
     display: r.display,
     compactDisplay: fCompact(r.amount),
     share: r.sharePct,
     sharePct: r.sharePct,
     color: r.color,
     dash: `${segLen.toFixed(2)} ${(circum - segLen).toFixed(2)}`,
     offset: (-offset).toFixed(2),
     isHovered: hasHover && String(r.key) === String(hoveredKey),
     isDimmed: hasHover && String(r.key) !== String(hoveredKey),
     isOther: r.isOther,
     row: r,
    };
    offset += rawLen;
    return seg;
   });
   const roseSlices = buildRosePieSlices(segments, {
    size: 180,
    innerRadius: 10,
    minOuterRadius: 58,
    maxOuterRadius: 83,
    cornerRadius: 9,
    padPx: 3.6,
    popDist: 4.5,
   });
   const activeSeg = hasHover ? segments.find(s => s.isHovered) : null;
   const activePopover = activeSeg
    ? {
       label: activeSeg.label,
       color: activeSeg.color,
       besideChart: hoveredSource === "chart",
       rows: [
        { key: "amount", label: mode === "rev" ? "Revenue" : "Cost", value: activeSeg.display },
        { key: "share", label: mode === "rev" ? "Share of Sales" : "Share of Costs", value: `${activeSeg.sharePct}%` },
        ...(mode === "cost" && activeSeg.row?.revenuePct !== null && activeSeg.row?.revenuePct !== undefined
         ? [{ key: "revPct", label: "of Net Sales", value: `${activeSeg.row.revenuePct}%` }]
         : [{ key: "rank", label: "Rank", value: `#${activeSeg.rank} of ${segments.length}` }]),
       ],
      }
    : null;
   return {
    hasData: segments.length > 0,
    segments,
    roseSlices,
    activePopover,
    centerTitle: activeSeg ? activeSeg.label : defaultLabel,
    centerValue: activeSeg ? activeSeg.compactDisplay : fCompact(totalAmount),
    centerSub: activeSeg ? `${activeSeg.sharePct}%` : defaultSub,
    centerAccent: activeSeg ? activeSeg.color : "#161816",
    isHovered: Boolean(activeSeg),
   };
  };

  const revDim = this.state.opRevDim || "branch";
  const revHover = this.state.hoveredOpRevKey;
  const revSource = revDim === "branch" ? op?.revenue_sources?.by_branch : op?.revenue_sources?.by_channel;
  const revRows = (available ? capRows(revSource, "sales", revDim, OP_REV_PALETTE) : []).map(r => ({
   ...r,
   isHovered: Boolean(revHover && String(revHover) === String(r.key)),
  }));
  const revActiveChip = cf && cf.tab === "sales" ? cf : null;
  const revTotalAmt = Number(op?.kpis?.net_sales?.amount || 0);
  const revExtCount = revRows.filter(r => !r.internalOnly).length;
  const revDonut = buildDonut(
   revRows,
   revHover,
   this.state.hoveredOpRevSource || "chart",
   revTotalAmt,
   "Net sales",
   revDim === "branch" ? `${revExtCount} branch${revExtCount === 1 ? "" : "es"}` : `${revExtCount} channel${revExtCount === 1 ? "" : "s"}`,
   "rev",
  );

  const costDim = this.state.opCostDim || "branch";
  const costHover = this.state.hoveredOpCostKey;
  const costSource = costDim === "branch" ? op?.cost_breakdown?.by_branch : op?.cost_breakdown?.by_group;
  const costRows = (available ? capRows(costSource, "costs", costDim, OP_COST_PALETTE) : []).map(r => ({
   ...r,
   isHovered: Boolean(costHover && String(costHover) === String(r.key)),
  }));
  const costActiveChip = cf && cf.tab === "costs" ? cf : null;
  const costTotalAmt = Number(op?.kpis?.recognized_costs?.amount || 0);
  const costDonut = buildDonut(
   costRows,
   costHover,
   this.state.hoveredOpCostSource || "chart",
   costTotalAmt,
   "Total costs",
   costDim === "branch" ? `${costRows.length} unit${costRows.length === 1 ? "" : "s"}` : `${costRows.length} group${costRows.length === 1 ? "" : "s"}`,
   "cost",
  );

  const salesCount = (op?.transactions?.sales || []).length;
  const costsCount = (op?.transactions?.costs || []).length;
  const quickActive = this.operatingScopeBar.quickScopes.active;
  const rawRevElim = available ? op?.revenue_sources?.elimination : null;
  const rawCostElim = available ? op?.cost_breakdown?.elimination : null;

  let revFooter = { label: "Accounting access required", value: "", isElim: false, tooltip: "" };
  let costFooter = { label: "Accounting access required", value: "", isElim: false, tooltip: "" };
  if (available) {
   if (rawRevElim) {
    revFooter = {
     label: rawRevElim.label || "Intercompany elimination (CWH → Branches)",
     value: this.moneyLabel(rawRevElim.display || fMoney(rawRevElim.amount)),
     isElim: true,
     tooltip: "Internal CWH-to-branch sales are eliminated so consolidated Group Net Sales reflects external customer revenue only",
    };
   } else if (quickActive === "cwh") {
    revFooter = {
     label: "Standalone CWH revenue (incl. internal supply)",
     value: `${salesCount} record${salesCount === 1 ? "" : "s"}`,
     isElim: false,
     tooltip: "Includes CWH internal sales supplied to branches",
    };
   } else if (quickActive === "restaurants") {
    revFooter = {
     label: "External customer sales across restaurant branches",
     value: `${salesCount} record${salesCount === 1 ? "" : "s"}`,
     isElim: false,
     tooltip: "Combined restaurant branch sales in selected period",
    };
   } else {
    revFooter = {
     label: "Click a row to filter sales transactions",
     value: `${salesCount} record${salesCount === 1 ? "" : "s"}`,
     isElim: false,
     tooltip: "",
    };
   }

   if (rawCostElim) {
    costFooter = {
     label: rawCostElim.label || "Intercompany elimination (Purchases from CWH)",
     value: this.moneyLabel(rawCostElim.display || fMoney(rawCostElim.amount)),
     isElim: true,
     tooltip: "Matching internal branch purchases from CWH are eliminated so consolidated Group Costs reflects external costs only",
    };
   } else if (quickActive === "cwh") {
    costFooter = {
     label: "Standalone CWH COGS & operating costs",
     value: `${costsCount} record${costsCount === 1 ? "" : "s"}`,
     isElim: false,
     tooltip: "CWH external supplier purchases and warehouse operating expenses",
    };
   } else if (quickActive === "restaurants") {
    costFooter = {
     label: "Includes branch COGS purchased from CWH",
     value: `${costsCount} record${costsCount === 1 ? "" : "s"}`,
     isElim: false,
     tooltip: "Restaurant branch costs include internal stock bought from Central Warehouse",
    };
   } else {
    costFooter = {
     label: "Click a row to filter cost transactions",
     value: `${costsCount} record${costsCount === 1 ? "" : "s"}`,
     isElim: false,
     tooltip: "",
    };
   }
  }

  return {
   ready: Boolean(op),
   available,
   revenue: {
    title: "Revenue sources",
    dim: revDim,
    subtitle: available ? "Share of net sales" : "Accounting access required",
    rows: revRows,
    donut: revDonut,
    footer: revFooter,
    activeChip: revActiveChip,
    emptyText: "No revenue in this period.",
   },
   costs: {
    title: "Cost breakdown",
    dim: costDim,
    subtitle: available ? "Share of recognized costs" : "Accounting access required",
    rows: costRows,
    donut: costDonut,
    footer: costFooter,
    activeChip: costActiveChip,
    emptyText: "No recognized costs in this period.",
   },
  };
 }

 setOpRevHover(key, source = "chart") {
  this.state.hoveredOpRevKey = key ? String(key) : null;
  this.state.hoveredOpRevSource = source;
 }

 setOpCostHover(key, source = "chart") {
  this.state.hoveredOpCostKey = key ? String(key) : null;
  this.state.hoveredOpCostSource = source;
 }

 setOpRevDim(dim) {
  if (this.state.opRevDim === dim) return;
  this.state.opRevDim = dim;
  this.state.hoveredOpRevKey = null;
  if (this.state.opCrossFilter?.tab === "sales") {
   this.state.opCrossFilter = null;
  }
 }

 setOpCostDim(dim) {
  if (this.state.opCostDim === dim) return;
  this.state.opCostDim = dim;
  this.state.hoveredOpCostKey = null;
  if (this.state.opCrossFilter?.tab === "costs") {
   this.state.opCrossFilter = null;
  }
 }

 toggleOpBreakdownFilter(tab, dim, row) {
  if (!row || row.isOther || !this.activeOperating?.available) return;
  this.openOperatingBreakdownSheet(tab, dim, row);
 }

 openOperatingBreakdownSheet(tab, dim, row) {
  const op = this.activeOperating;
  if (!op?.available || !row) return;
  this.state.opPreviewInvoice = null;
  this.state.opBreakdownSubTab = "vendor";
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;

  const isSales = tab === "sales";
  const variant = isSales
   ? (dim === "channel" ? "rev_channel" : "rev_branch")
   : (dim === "group" ? "cost_group" : "cost_branch");

  const eyebrowMap = {
   rev_branch: row.internalOnly ? "Central Warehouse · Internal supply" : "Revenue sources · Branch profile",
   rev_channel: "Revenue sources · Channel deep dive",
   cost_branch: "Cost breakdown · Branch spend",
   cost_group: "Cost breakdown · Category deep dive",
  };
  const openLabelMap = {
   rev_branch: row.internalOnly ? "Focus Central Warehouse" : "View branch sales",
   rev_channel: "View channel sales",
   cost_branch: "View branch costs",
   cost_group: "View category costs",
  };

  this.state.opPreview = {
   kind: "breakdown_insights",
   variant,
   tab,
   dim,
   targetKey: String(row.key),
   targetLabel: row.label,
   unitId: row.unitId || null,
   internalOnly: Boolean(row.internalOnly),
   accentColor: row.color || "#009B0F",
   eyebrow: eyebrowMap[variant],
   title: row.label,
   subtitle: `${this.operatingScopeBar.scopeName} · ${this.operatingScopeBar.periodLabel}`,
   canOpenSource: true,
   openLabel: openLabelMap[variant],
   model: null,
   res_id: null,
  };
 }

 get operatingBreakdownSheet() {
  const p = this.state.opPreview;
  const op = this.activeOperating;
  if (!p || p.kind !== "breakdown_insights" || !op?.available) return null;

  const cur = op?.scope?.currency || "PHP";
  const fmtMoney = n => {
   const sign = Number(n || 0) < -0.005 ? "−" : "";
   const s = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
   }).format(Math.abs(Number(n || 0)));
   return cur === "PHP" ? sign + "₱" + s : `${sign}${s} ${cur}`;
  };
  const round1 = n => Math.round(n * 10) / 10;
  const pct = (a, b) => (Math.abs(Number(b || 0)) > 0.01 ? round1((Number(a || 0) / Number(b || 0)) * 100) : null);
  const branchColors = ["#2563eb", "#009B0F", "#ec4899", "#f97316", "#6366f1", "#06b6d4", "#94a3b8"];
  const costColors = ["#6366f1", "#06b6d4", "#f59e0b", "#f43f5e", "#10b981", "#94a3b8"];

  const variant = p.variant;
  const isLiveMode = Boolean(op.include_drafts);
  const allSales = op?.transactions?.sales || [];
  const allCosts = op?.transactions?.costs || [];
  const totalGroupSales = Number(op?.kpis?.net_sales?.amount || 0);
  const totalGroupCosts = Number(op?.kpis?.recognized_costs?.amount || 0);
  const reconUnits = op?.kpis?.operating_result?.reconciliation?.units || [];

  const fmtShortDate = iso => (iso ? deserializeDate(iso).toFormat("dd LLL") : "—");
  const fmtTickDate = iso => (iso ? deserializeDate(iso).toFormat("dd") : "");

  // ------------------------------------------------------------------------
  // VARIANT 1: BRANCH REVENUE PROFILE (Revenue sources -> Branch)
  // ------------------------------------------------------------------------
  if (variant === "rev_branch") {
   const branchMeta = (op?.revenue_sources?.by_branch || []).find(b => String(b.key) === String(p.targetKey));
   const reconU = reconUnits.find(u => String(u.id) === String(p.unitId || p.targetKey));
   const isInternal = Boolean(branchMeta?.internal_only || p.internalOnly);

   if (isInternal) {
    const intAmt = Number(branchMeta?.amount || 0);
    const cwhCost = Number(reconU?.costs_num || 0);
    const cwhRes = Number(reconU?.operating_result_num || (intAmt - cwhCost));
    return {
     variant: "rev_branch_internal",
     isLiveMode,
     unitId: p.unitId || Number(p.targetKey) || null,
     label: p.targetLabel,
     totalDisplay: this.moneyLabel(branchMeta?.display || fmtMoney(intAmt)),
     cwhCostDisplay: reconU ? this.moneyLabel(reconU.costs) : fmtMoney(cwhCost),
     cwhResultDisplay: reconU ? this.moneyLabel(reconU.operating_result) : fmtMoney(cwhRes),
     cwhNegative: cwhRes < -0.005,
     note: "In Consolidated view, Central Warehouse sales to So Mot branches are eliminated on both Revenue and Cost sides so group totals reflect external trade only.",
    };
   }

   const rows = allSales.filter(r => String(r.unit_id) === String(p.targetKey) || r.unit_name === p.targetLabel);
   const totalNet = branchMeta ? Number(branchMeta.amount || 0) : rows.reduce((s, r) => s + Number(r.amount || 0), 0);
   const shareOfGroup = branchMeta ? Number(branchMeta.share_pct || 0) : (pct(totalNet, totalGroupSales) || 0);

   // Rank among active external branches
   const extBranches = (op?.revenue_sources?.by_branch || []).filter(b => !b.internal_only);
   const rankIdx = extBranches.findIndex(b => String(b.key) === String(p.targetKey));
   const rankLabel = rankIdx >= 0 ? `#${rankIdx + 1} of ${extBranches.length}` : "Active";

   const chMap = new Map();
   const dayMap = new Map();
   let confirmedAmt = 0, confirmedCnt = 0, pendingAmt = 0, pendingCnt = 0;

   for (const r of rows) {
    const net = Number(r.amount || 0);
    const gross = r.gross_num !== undefined ? Number(r.gross_num) : net;
    const comm = Number(r.commission_num || 0);
    const promo = Number(r.promo_fee_num || 0);
    const isPend = r.status === "Pending" || r.status === "Draft";
    if (isPend) { pendingAmt += net; pendingCnt += 1; } else { confirmedAmt += net; confirmedCnt += 1; }

    const ck = r.channel_key || "dinein";
    const cl = r.channel_label || ck;
    const c = chMap.get(ck) || { key: ck, label: cl, gross: 0, comm: 0, promo: 0, net: 0, count: 0 };
    c.gross += gross; c.comm += comm; c.promo += promo; c.net += net; c.count += 1;
    chMap.set(ck, c);

    if (r.date) {
     const d = dayMap.get(r.date) || { date: r.date, amount: 0, count: 0, pendingCount: 0 };
     d.amount += net; d.count += 1; if (isPend) d.pendingCount += 1;
     dayMap.set(r.date, d);
    }
   }

   const channels = [...chMap.values()]
    .filter(c => Math.abs(c.net) > 0.01)
    .sort((a, b) => b.net - a.net)
    .map((c, idx) => {
     const fr = pct(c.comm + c.promo, c.gross) || 0;
     return {
      key: c.key,
      label: c.label,
      color: opChannelColor(c.key, c.label, idx),
      net: c.net,
      netDisplay: fmtMoney(c.net),
      grossDisplay: fmtMoney(c.gross),
      payoutDisplay: fmtMoney(c.net - c.promo),
      sharePct: pct(c.net, totalNet) || 0,
      feeRateLabel: fr > 0.05 ? `−${fr}% fees` : "0% fees",
      feeTone: fr >= 25 ? "is-danger" : (fr > 0.05 ? "is-warn" : "is-brand"),
      count: c.count,
     };
    });

   const allocSegments = channels.map(c => ({
    key: c.key, label: c.label, pct: c.sharePct, flex: Math.max(4, c.sharePct), color: c.color,
   }));

   const rawDays = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));
   const maxDay = Math.max(1, ...rawDays.map(d => Math.abs(d.amount)));
   const peak = rawDays.length ? rawDays.reduce((best, d) => (d.amount > best.amount ? d : best), rawDays[0]) : null;
   const avgDay = rawDays.length ? rawDays.reduce((s, d) => s + d.amount, 0) / rawDays.length : 0;
   const days = rawDays.map(d => ({
    date: d.date,
    shortDate: fmtShortDate(d.date),
    tickLabel: fmtTickDate(d.date),
    display: fmtMoney(d.amount),
    count: d.count,
    hasPending: d.pendingCount > 0,
    isPeak: Boolean(peak && d.date === peak.date && rawDays.length > 1),
    barPct: Math.max(8, Math.min(100, Math.round((Math.abs(d.amount) / maxDay) * 100))),
   }));

   return {
    variant: "rev_branch",
    isLiveMode,
    unitId: p.unitId || Number(p.targetKey) || null,
    label: p.targetLabel,
    totalDisplay: fmtMoney(totalNet),
    shareLabel: `${shareOfGroup}% of group sales`,
    rankLabel,
    allocSegments,
    channels,
    days,
    daysCount: days.length,
    avgDisplay: fmtMoney(avgDay),
    peak: peak ? { date: peak.date, shortDate: fmtShortDate(peak.date), display: fmtMoney(peak.amount) } : null,
    confirmedDisplay: fmtMoney(confirmedAmt),
    confirmedCount: confirmedCnt,
    pendingDisplay: fmtMoney(pendingAmt),
    pendingCount: pendingCnt,
    hasPending: pendingCnt > 0,
    unitResultDisplay: reconU ? this.moneyLabel(reconU.operating_result) : "",
    unitMarginPct: reconU?.margin_pct ?? null,
   };
  }

  // ------------------------------------------------------------------------
  // VARIANT 2: CHANNEL DEEP DIVE (Revenue sources -> Channel)
  // ------------------------------------------------------------------------
  if (variant === "rev_channel") {
   const chMeta = (op?.revenue_sources?.by_channel || []).find(c => String(c.key) === String(p.targetKey));
   const rows = allSales.filter(r => String(r.channel_key) === String(p.targetKey) || r.channel_label === p.targetLabel);
   let gross = 0, comm = 0, promo = 0, net = 0;
   const brMap = new Map();
   for (const r of rows) {
    const rn = Number(r.amount || 0);
    const rg = r.gross_num !== undefined ? Number(r.gross_num) : rn;
    const rc = Number(r.commission_num || 0);
    const rp = Number(r.promo_fee_num || 0);
    gross += rg; comm += rc; promo += rp; net += rn;
    const bk = String(r.unit_id || r.unit_name);
    const b = brMap.get(bk) || { key: bk, unitId: r.unit_id || null, label: r.unit_name || "Branch", net: 0, gross: 0, comm: 0, promo: 0, count: 0 };
    b.net += rn; b.gross += rg; b.comm += rc; b.promo += rp; b.count += 1;
    brMap.set(bk, b);
   }
   const totalNet = Math.abs(net) > 0.01 ? net : Number(chMeta?.amount || 0);
   const totalGross = Math.abs(gross) > 0.01 ? gross : totalNet;
   const totalPayout = totalNet - promo;
   const takeRate = pct(comm + promo, totalGross) || 0;
   const shareOfGroup = chMeta ? Number(chMeta.share_pct || 0) : (pct(totalNet, totalGroupSales) || 0);

   const allocSegments = [];
   if (totalGross > 0.01) {
    const cW = Math.max(0, Math.min(100, (comm / totalGross) * 100));
    const pW = Math.max(0, Math.min(100 - cW, (promo / totalGross) * 100));
    const payW = Math.max(0, 100 - cW - pW);
    if (cW > 0.2) allocSegments.push({ key: "comm", label: "Commission", pct: round1(cW), flex: Math.max(3, cW), color: "#f59e0b" });
    if (pW > 0.2) allocSegments.push({ key: "promo", label: "Promo & Ads", pct: round1(pW), flex: Math.max(3, pW), color: "#ec4899" });
    if (payW > 0.2) allocSegments.push({ key: "payout", label: "Net payout", pct: round1(payW), flex: Math.max(3, payW), color: "#009B0F" });
   }

   const branches = [...brMap.values()]
    .filter(b => Math.abs(b.net) > 0.01)
    .sort((a, b) => b.net - a.net)
    .map((b, idx) => ({
     key: b.key,
     unitId: b.unitId,
     label: b.label,
     color: branchColors[idx % branchColors.length],
     netDisplay: fmtMoney(b.net),
     grossDisplay: fmtMoney(b.gross),
     sharePct: pct(b.net, totalNet) || 0,
     count: b.count,
    }));

   const branchBar = branches.slice(0, 5).map(b => ({
    key: b.key, label: b.label, pct: b.sharePct, flex: Math.max(4, b.sharePct), color: b.color,
   }));

   return {
    variant: "rev_channel",
    isLiveMode,
    channelKey: p.targetKey,
    label: p.targetLabel,
    channelColor: opChannelColor(p.targetKey, p.targetLabel, 0),
    totalDisplay: fmtMoney(totalNet),
    shareLabel: `${shareOfGroup}% of net sales`,
    takeRateLabel: takeRate > 0.05 ? `−${takeRate}% platform fees` : "0% platform fees",
    takeRateTone: takeRate >= 25 ? "danger" : (takeRate > 0.05 ? "warning" : "brand"),
    allocSegments,
    bridge: {
     grossDisplay: fmtMoney(totalGross),
     commDisplay: fmtMoney(comm),
     commPct: pct(comm, totalGross) || 0,
     hasComm: comm > 0.01,
     netDisplay: fmtMoney(totalNet),
     netPct: pct(totalNet, totalGross) || 100,
     promoDisplay: fmtMoney(promo),
     promoPct: pct(promo, totalGross) || 0,
     hasPromo: promo > 0.01,
     payoutDisplay: fmtMoney(totalPayout),
     payoutPct: pct(totalPayout, totalGross) || 100,
    },
    branchBar,
    branches,
   };
  }

  // ------------------------------------------------------------------------
  // VARIANT 3: BRANCH COST & EFFICIENCY PROFILE (Cost breakdown -> Branch)
  // ------------------------------------------------------------------------
  if (variant === "cost_branch") {
   const brMeta = (op?.cost_breakdown?.by_branch || []).find(b => String(b.key) === String(p.targetKey));
   const reconU = reconUnits.find(u => String(u.id) === String(p.unitId || p.targetKey));
   const rows = allCosts.filter(r => String(r.unit_id) === String(p.targetKey) || r.unit_name === p.targetLabel);
   const totalBranchCost = brMeta ? Number(brMeta.amount || 0) : rows.reduce((s, r) => s + Number(r.amount || 0), 0);
   const branchSalesNum = reconU?.net_sales_num !== undefined ? Number(reconU.net_sales_num) : 0;
   const costToSales = branchSalesNum > 0.01 ? pct(totalBranchCost, branchSalesNum) : null;
   const shareOfGroup = brMeta ? Number(brMeta.share_pct || 0) : (pct(totalBranchCost, totalGroupCosts) || 0);

   const grpMap = new Map();
   const venMap = new Map();
   for (const r of rows) {
    const amt = Number(r.amount || 0);
    const gk = r.group_key || "other";
    const gl = r.group_label || "Other Expenses";
    const g = grpMap.get(gk) || { key: gk, label: gl, amount: 0, count: 0 };
    g.amount += amt; g.count += 1;
    grpMap.set(gk, g);

    const vn = (r.partner || "").trim() || gl;
    const v = venMap.get(vn) || { name: vn, amount: 0, count: 0, topGroup: gl };
    v.amount += amt; v.count += 1;
    venMap.set(vn, v);
   }

   const groups = [...grpMap.values()]
    .filter(g => Math.abs(g.amount) > 0.01)
    .sort((a, b) => b.amount - a.amount)
    .map((g, idx) => {
     const ofBranchSales = branchSalesNum > 0.01 ? pct(g.amount, branchSalesNum) : null;
     return {
      key: g.key,
      label: g.label,
      color: costColors[idx % costColors.length],
      display: fmtMoney(g.amount),
      sharePct: pct(g.amount, totalBranchCost) || 0,
      pillLabel: ofBranchSales !== null ? `${ofBranchSales}% of sales` : `${pct(g.amount, totalBranchCost) || 0}% share`,
      count: g.count,
     };
    });

   // Top 3 + Other colorful Hero bar
   const top3 = groups.slice(0, 3);
   const restG = groups.slice(3);
   const allocSegments = top3.map(g => ({ key: g.key, label: g.label, pct: g.sharePct, flex: Math.max(4, g.sharePct), color: g.color }));
   if (restG.length) {
    const rPct = round1(restG.reduce((s, g) => s + g.sharePct, 0));
    if (rPct > 0.2) allocSegments.push({ key: "__other__", label: "Other", pct: rPct, flex: Math.max(4, rPct), color: "#cbd5e1" });
   }

   const vendors = [...venMap.values()]
    .filter(v => Math.abs(v.amount) > 0.01)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5)
    .map(v => ({
     name: v.name,
     display: fmtMoney(v.amount),
     topGroup: v.topGroup,
     count: v.count,
     shareLabel: `${pct(v.amount, totalBranchCost) || 0}% of branch`,
    }));

   return {
    variant: "cost_branch",
    isLiveMode,
    unitId: p.unitId || Number(p.targetKey) || null,
    label: p.targetLabel,
    totalDisplay: fmtMoney(totalBranchCost),
    ratioLabel: costToSales !== null ? `${costToSales}% of branch sales` : `${shareOfGroup}% of group costs`,
    ratioTone: costToSales !== null && costToSales >= 80 ? "danger" : (costToSales !== null && costToSales >= 50 ? "warning" : "neutral"),
    allocSegments,
    groups,
    vendors,
    pnlNote: reconU
     ? `Sales ${this.moneyLabel(reconU.net_sales)} · Result ${this.moneyLabel(reconU.operating_result)}${reconU.margin_pct !== null ? ` (${reconU.margin_pct}%)` : ""}`
     : `${shareOfGroup}% of total group recognized costs`,
   };
  }

  // ------------------------------------------------------------------------
  // VARIANT 4: COST CATEGORY DEEP DIVE (Cost breakdown -> Category)
  // ------------------------------------------------------------------------
  const grpMeta = (op?.cost_breakdown?.by_group || []).find(g => String(g.key) === String(p.targetKey));
  const rows = allCosts.filter(r => String(r.group_key) === String(p.targetKey) || r.group_label === p.targetLabel);
  const totalCatCost = grpMeta ? Number(grpMeta.amount || 0) : rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const revPct = grpMeta?.revenue_pct !== undefined && grpMeta?.revenue_pct !== null
   ? Number(grpMeta.revenue_pct)
   : pct(totalCatCost, totalGroupSales);

  const brMap = new Map();
  const venMap = new Map();
  const subMap = new Map();
  let postedCnt = 0, draftCnt = 0, pendingCnt = 0;

  for (const r of rows) {
   const amt = Number(r.amount || 0);
   if (r.status === "Draft") draftCnt += 1;
   else if (r.status === "Pending") pendingCnt += 1;
   else postedCnt += 1;

   const bk = String(r.unit_id || r.unit_name);
   const b = brMap.get(bk) || { key: bk, unitId: r.unit_id || null, label: r.unit_name || "Shared", amount: 0, count: 0 };
   b.amount += amt; b.count += 1;
   brMap.set(bk, b);

   const vn = (r.partner || "").trim() || r.category_label || "Unassigned";
   const v = venMap.get(vn) || { name: vn, amount: 0, count: 0, sub: r.category_label || "" };
   v.amount += amt; v.count += 1;
   venMap.set(vn, v);

   const sk = r.category_label || r.group_label || "General";
   const sc = subMap.get(sk) || { name: sk, amount: 0, count: 0 };
   sc.amount += amt; sc.count += 1;
   subMap.set(sk, sc);
  }

  const branches = [...brMap.values()]
   .filter(b => Math.abs(b.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .map((b, idx) => ({
    key: b.key,
    unitId: b.unitId,
    label: b.label,
    color: branchColors[idx % branchColors.length],
    display: fmtMoney(b.amount),
    sharePct: pct(b.amount, totalCatCost) || 0,
    count: b.count,
   }));

  const allocSegments = branches.slice(0, 4).map(b => ({
   key: b.key, label: b.label, pct: b.sharePct, flex: Math.max(4, b.sharePct), color: b.color,
  }));
  if (branches.length > 4) {
   const restP = round1(branches.slice(4).reduce((s, b) => s + b.sharePct, 0));
   if (restP > 0.2) allocSegments.push({ key: "__other__", label: "Other", pct: restP, flex: Math.max(4, restP), color: "#cbd5e1" });
  }

  const vendors = [...venMap.values()]
   .filter(v => Math.abs(v.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .slice(0, 6)
   .map(v => ({
    name: v.name,
    display: fmtMoney(v.amount),
    sub: v.sub,
    count: v.count,
    shareLabel: `${pct(v.amount, totalCatCost) || 0}% of group`,
   }));

  const subcats = [...subMap.values()]
   .filter(s => Math.abs(s.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .slice(0, 6)
   .map(s => ({
    name: s.name,
    display: fmtMoney(s.amount),
    count: s.count,
    shareLabel: `${pct(s.amount, totalCatCost) || 0}% of group`,
   }));

  const statusParts = [];
  if (postedCnt) statusParts.push(`${postedCnt} posted`);
  if (draftCnt) statusParts.push(`${draftCnt} draft`);
  if (pendingCnt) statusParts.push(`${pendingCnt} pending`);

  return {
   variant: "cost_group",
   isLiveMode,
   groupKey: p.targetKey,
   label: p.targetLabel,
   accentColor: p.accentColor || "#6366f1",
   totalDisplay: fmtMoney(totalCatCost),
   ratioLabel: revPct !== null ? `${revPct}% of net sales` : `${grpMeta?.share_pct || 0}% of costs`,
   allocSegments,
   branches,
   subTab: this.state.opBreakdownSubTab || "vendor",
   vendors,
   subcats,
   statusNote: statusParts.length ? statusParts.join(" · ") : "No items in period",
  };
 }

 setBreakdownSubTab(mode) {
  this.state.opBreakdownSubTab = mode;
 }

 drillBreakdownTable() {
  const p = this.state.opPreview;
  if (!p || p.kind !== "breakdown_insights") return;
  if (p.internalOnly) {
   const targetId = p.unitId || this.activeOperating?.scope?.quick_scopes?.cwh_id;
   this.closeOpPreview();
   if (targetId) this.setOpQuickScope(targetId);
   return;
  }
  const { tab, dim, targetKey, targetLabel } = p;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab, dim, key: String(targetKey), label: targetLabel };
  this.jumpToOperatingTab(tab, { kpi: tab === "sales" ? "net_sales" : "recognized_costs", clearCross: false });
 }

 drillBreakdownCombo(opts = {}) {
  const p = this.state.opPreview;
  if (!p || p.kind !== "breakdown_insights") return;
  const tab = opts.tab || p.tab;
  this.closeOpPreview();
  if (opts.cross) {
   this.state.opCrossFilter = { tab, ...opts.cross };
  }
  this.jumpToOperatingTab(tab, {
   kpi: tab === "sales" ? "net_sales" : "recognized_costs",
   clearCross: !opts.cross,
  });
  if (opts.colFilters) {
   this.state.opTxColFilters = { unit: "", dim: "", status: "", ...opts.colFilters };
  }
 }

 drillBreakdownFocusUnit(unitId) {
  if (!unitId) return;
  this.closeOpPreview();
  this.setOpQuickScope(unitId);
 }

 // === BRANCH PERFORMANCE MATRIX (ReUI Luma Store P&L Comparison + Quick-Inspector Drawer) ===
 _bmFmtMoney(val) {
  const cur = this.activeOperating?.scope?.currency || "PHP";
  const n = Number(val || 0);
  const sign = n < -0.005 ? "−" : "";
  const formatted = Math.abs(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}${cur === "PHP" ? "₱" : `${cur} `}${formatted}`;
 }

 _bmHealthMeta(u) {
  if (u.is_ho) {
   return { key: "support", label: "Support", tone: "neutral" };
  }
  const m = u.margin_pct;
  if (m === null || m === undefined) {
   return { key: "neutral", label: "No sales", tone: "neutral" };
  }
  const tier = u.is_cwh
   ? this.heatTierHigherBetter(m, 12, 8, 4)
   : this.heatTierHigherBetter(m, 24, 18, 12);
  if (tier === "h4") return { key: "strong", label: "Strong", tone: "good" };
  if (tier === "h3") return { key: "good", label: "Good", tone: "info" };
  if (tier === "h2") return { key: "watch", label: "Watch", tone: "warn" };
  return { key: "alert", label: "Alert", tone: "danger" };
 }

 _bmRatioTone(val, isCwh, kind) {
  if (val === null || val === undefined) return "neutral";
  let tier = "h0";
  if (kind === "cogs") {
   tier = isCwh ? this.heatTierLowerBetter(val, 76, 82, 87) : this.heatTierLowerBetter(val, 34, 38, 41);
  } else if (kind === "labor") {
   tier = isCwh ? this.heatTierLowerBetter(val, 8, 12, 16) : this.heatTierLowerBetter(val, 13, 16, 19);
  } else if (kind === "opex") {
   tier = isCwh ? this.heatTierLowerBetter(val, 8, 12, 16) : this.heatTierLowerBetter(val, 25, 29, 33);
  } else if (kind === "margin") {
   tier = isCwh ? this.heatTierHigherBetter(val, 12, 8, 4) : this.heatTierHigherBetter(val, 24, 18, 12);
  }
  if (tier === "h4") return "good";
  if (tier === "h3") return "neutral";
  if (tier === "h2") return "warn";
  if (tier === "h1") return "danger";
  return "neutral";
 }

 get branchPerformanceMatrix() {
  const op = this.activeOperating;
  const available = Boolean(op?.available);
  const raw = Array.isArray(op?.branch_matrix) ? op.branch_matrix : [];
  const summaryRaw = op?.branch_matrix_summary || {};
  const fmtPct = v => (v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`);
  const fmtDelta = v => {
   if (v === null || v === undefined) return "";
   const n = Number(v);
   return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
  };
  const restRanked = raw
   .filter(u => u.unit_type === "restaurant")
   .slice()
   .sort((a, b) => Number(b.net_sales || 0) - Number(a.net_sales || 0));
  const rankMap = new Map();
  restRanked.forEach((u, idx) => rankMap.set(u.id, idx + 1));

  const activeScope = String(this.state.businessScope || "");
  const allRows = raw.map(u => {
   const health = this._bmHealthMeta(u);
   const shareNum = u.share_pct === null || u.share_pct === undefined ? null : Number(u.share_pct);
   const vsPrev = u.vs_prev_pct === null || u.vs_prev_pct === undefined ? null : Number(u.vs_prev_pct);
   return {
    ...u,
    rank: rankMap.get(u.id) || null,
    isFocused: Boolean(activeScope && activeScope === String(u.id)),
    healthKey: health.key,
    healthLabel: health.label,
    healthTone: health.tone,
    salesDisplay: this.moneyLabel(u.net_sales_display),
    vsPrevNum: vsPrev,
    vsPrevLabel: fmtDelta(vsPrev),
    vsPrevTone: vsPrev === null ? "neutral" : (vsPrev > 0 ? "good" : (vsPrev < 0 ? "danger" : "neutral")),
    shareNum,
    shareLabel: u.internal_only ? "Elim." : (shareNum !== null ? `${shareNum.toFixed(1)}%` : "—"),
    shareBarPct: shareNum !== null ? Math.min(100, Math.max(4, Math.round(shareNum))) : 0,
    cogsDisplay: this.moneyLabel(u.cogs_display),
    cogsPctLabel: fmtPct(u.cogs_pct),
    cogsTone: this._bmRatioTone(u.cogs_pct, u.is_cwh, "cogs"),
    grossDisplay: this.moneyLabel(u.gross_profit_display),
    grossPctLabel: fmtPct(u.gross_margin_pct),
    grossNegative: Number(u.gross_profit || 0) < -0.005,
    laborDisplay: this.moneyLabel(u.labor_display),
    laborPctLabel: fmtPct(u.labor_pct),
    laborTone: this._bmRatioTone(u.labor_pct, u.is_cwh, "labor"),
    opexDisplay: this.moneyLabel(u.other_opex_display),
    opexPctLabel: fmtPct(u.other_opex_pct),
    opexTone: this._bmRatioTone(u.other_opex_pct, u.is_cwh, "opex"),
    resultDisplay: this.moneyLabel(u.operating_result_display),
    resultNegative: Number(u.operating_result || 0) < -0.005,
    resultPositive: Number(u.operating_result || 0) > 0.005,
    marginPctLabel: fmtPct(u.margin_pct),
    marginTone: this._bmRatioTone(u.margin_pct, u.is_cwh, "margin"),
   };
  });

  const q = String(this.state.bmQuery || "").trim().toLowerCase();
  const unitType = this.state.bmUnitType || "all";
  const healthFilter = this.state.bmHealthFilter || "all";

  let rows = allRows.filter(r => {
   if (q && !`${r.name} ${r.tag} ${r.healthLabel}`.toLowerCase().includes(q)) return false;
   if (unitType === "restaurant" && r.unit_type !== "restaurant") return false;
   if (unitType === "cwh_support" && r.unit_type === "restaurant") return false;
   if (healthFilter !== "all" && r.healthKey !== healthFilter) return false;
   return true;
  });

  const sortKey = this.state.bmSortKey || "net_sales";
  const sortDir = this.state.bmSortDir === "ascending" ? 1 : -1;
  const sortVal = (r, k) => {
   if (k === "name") return String(r.name || "").toLowerCase();
   const rawV = r[k];
   return rawV === null || rawV === undefined ? -Infinity : Number(rawV);
  };
  rows = rows.slice().sort((a, b) => {
   const va = sortVal(a, sortKey);
   const vb = sortVal(b, sortKey);
   if (va === vb) return String(a.name).localeCompare(String(b.name));
   if (typeof va === "string") return va.localeCompare(vb) * sortDir;
   return (va < vb ? -1 : 1) * sortDir;
  });

  const isFiltered = Boolean(q || unitType !== "all" || healthFilter !== "all");
  const filterChips = [];
  if (unitType !== "all") {
   filterChips.push({
    key: "unitType",
    label: unitType === "restaurant" ? "Type: Restaurants" : "Type: CWH & Support",
    clear: () => { this.state.bmUnitType = "all"; },
   });
  }
  if (healthFilter !== "all") {
   const hMap = { strong: "Strong", good: "Good", watch: "Watch", alert: "Alert" };
   filterChips.push({
    key: "health",
    label: `Health: ${hMap[healthFilter] || healthFilter}`,
    clear: () => { this.state.bmHealthFilter = "all"; },
   });
  }

  let summary;
  if (!isFiltered && summaryRaw?.label) {
   const sv = summaryRaw.vs_prev_pct;
   summary = {
    label: summaryRaw.label,
    salesDisplay: this.moneyLabel(summaryRaw.net_sales_display),
    vsPrevLabel: fmtDelta(sv),
    vsPrevTone: sv === null || sv === undefined ? "neutral" : (sv > 0 ? "good" : (sv < 0 ? "danger" : "neutral")),
    cogsDisplay: this.moneyLabel(summaryRaw.cogs_display),
    cogsPctLabel: fmtPct(summaryRaw.cogs_pct),
    grossDisplay: this.moneyLabel(summaryRaw.gross_profit_display),
    grossPctLabel: fmtPct(summaryRaw.gross_margin_pct),
    laborDisplay: this.moneyLabel(summaryRaw.labor_display),
    laborPctLabel: fmtPct(summaryRaw.labor_pct),
    opexDisplay: this.moneyLabel(summaryRaw.other_opex_display),
    opexPctLabel: fmtPct(summaryRaw.other_opex_pct),
    resultDisplay: this.moneyLabel(summaryRaw.operating_result_display),
    resultNegative: Number(summaryRaw.operating_result || 0) < -0.005,
    marginPctLabel: fmtPct(summaryRaw.margin_pct),
    hasElimination: Boolean(summaryRaw.has_elimination),
    eliminationDisplay: this.moneyLabel(summaryRaw.elimination_display),
   };
  } else {
   const sumSales = rows.reduce((s, r) => s + Number(r.net_sales || 0), 0);
   const sumCogs = rows.reduce((s, r) => s + Number(r.cogs || 0), 0);
   const sumGross = rows.reduce((s, r) => s + Number(r.gross_profit || 0), 0);
   const sumLabor = rows.reduce((s, r) => s + Number(r.labor || 0), 0);
   const sumOpex = rows.reduce((s, r) => s + Number(r.other_opex || 0), 0);
   const sumRes = rows.reduce((s, r) => s + Number(r.operating_result || 0), 0);
   const rPct = (v) => (Math.abs(sumSales) > 0.01 ? fmtPct(Math.round(v / sumSales * 1000) / 10) : "—");
   summary = {
    label: `Filtered Subtotal (${rows.length})`,
    salesDisplay: this._bmFmtMoney(sumSales),
    vsPrevLabel: "",
    vsPrevTone: "neutral",
    cogsDisplay: this._bmFmtMoney(sumCogs),
    cogsPctLabel: rPct(sumCogs),
    grossDisplay: this._bmFmtMoney(sumGross),
    grossPctLabel: rPct(sumGross),
    laborDisplay: this._bmFmtMoney(sumLabor),
    laborPctLabel: rPct(sumLabor),
    opexDisplay: this._bmFmtMoney(sumOpex),
    opexPctLabel: rPct(sumOpex),
    resultDisplay: this._bmFmtMoney(sumRes),
    resultNegative: sumRes < -0.005,
    marginPctLabel: rPct(sumRes),
    hasElimination: false,
    eliminationDisplay: "",
   };
  }

  const restCount = allRows.filter(r => r.unit_type === "restaurant").length;
  const hasCwh = allRows.some(r => r.unit_type === "cwh");
  const modeNote = this.state.opIncludeDrafts ? "Live (incl. Draft)" : "Posted P&L";
  const unitSummary = hasCwh
   ? `${restCount} Restaurant${restCount === 1 ? "" : "s"} + Central Warehouse`
   : `${allRows.length} Business Unit${allRows.length === 1 ? "" : "s"}`;

  const counts = {
   all: allRows.length,
   restaurant: restCount,
   cwh_support: allRows.length - restCount,
   strong: allRows.filter(r => r.healthKey === "strong").length,
   good: allRows.filter(r => r.healthKey === "good").length,
   watch: allRows.filter(r => r.healthKey === "watch").length,
   alert: allRows.filter(r => r.healthKey === "alert").length,
  };

  return {
   ready: Boolean(op),
   available,
   hasRows: allRows.length > 0,
   rows,
   totalUnits: allRows.length,
   subtitle: `${unitSummary} · ${modeNote}`,
   summary,
   counts,
   isFiltered,
   filterChips,
   activeFilterCount: filterChips.length,
   sortKey,
   sortDir: this.state.bmSortDir,
   compactPct: Boolean(this.state.bmCompactPct),
   cols: this.state.bmCols,
  };
 }

 onBmQueryInput(ev) {
  this.state.bmQuery = ev.target.value || "";
 }

 toggleBmSort(key) {
  if (this.state.bmSortKey === key) {
   this.state.bmSortDir = this.state.bmSortDir === "descending" ? "ascending" : "descending";
  } else {
   this.state.bmSortKey = key;
   this.state.bmSortDir = key === "name" ? "ascending" : "descending";
  }
 }

 setBmUnitType(val) {
  this.state.bmUnitType = val;
 }

 setBmHealthFilter(val) {
  this.state.bmHealthFilter = val;
 }

 clearBmFilters() {
  this.state.bmQuery = "";
  this.state.bmUnitType = "all";
  this.state.bmHealthFilter = "all";
 }

 toggleBmCol(colKey) {
  this.state.bmCols[colKey] = !this.state.bmCols[colKey];
 }

 toggleBmCompactPct() {
  this.state.bmCompactPct = !this.state.bmCompactPct;
 }

 exportBranchMatrixCsv() {
  const bm = this.branchPerformanceMatrix;
  if (!bm?.rows?.length) return;
  const from = this.activeOperating?.scope?.date_from || this.state.from || "start";
  const to = this.activeOperating?.scope?.date_to || this.state.to || "end";
  const basis = this.state.opIncludeDrafts ? "live" : "posted";
  const cur = this.activeOperating?.scope?.currency || "PHP";
  const dataRows = bm.rows.map(r => [
   r.name, r.tag, r.salesDisplay, r.vsPrevLabel || "—", r.shareLabel,
   r.cogsDisplay, r.cogsPctLabel, r.grossDisplay, r.grossPctLabel,
   r.laborDisplay, r.laborPctLabel, r.opexDisplay, r.opexPctLabel,
   r.resultDisplay, r.marginPctLabel, r.healthLabel, cur,
  ]);
  if (bm.summary) {
   dataRows.push([
    bm.summary.label, "Total", bm.summary.salesDisplay, bm.summary.vsPrevLabel || "—", "100.0%",
    bm.summary.cogsDisplay, bm.summary.cogsPctLabel, bm.summary.grossDisplay, bm.summary.grossPctLabel,
    bm.summary.laborDisplay, bm.summary.laborPctLabel, bm.summary.opexDisplay, bm.summary.opexPctLabel,
    bm.summary.resultDisplay, bm.summary.marginPctLabel, "", cur,
   ]);
  }
  this.downloadCsv(
   `somot-branch-performance-${basis}-${from}-to-${to}.csv`,
   ["Unit", "Type", "Net Sales", "vs Prev", "Share", "COGS", "COGS %", "Gross Profit", "GM %", "Labor", "Labor %", "Other OpEx", "OpEx %", "Operating Result", "Margin %", "Health", "Currency"],
   dataRows,
  );
 }

 openBranchPerfSheet(row) {
  if (!row || !this.activeOperating?.available) return;
  this.state.opPreviewInvoice = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  this.state.opPreview = {
   kind: "branch_perf",
   unitId: row.id,
   unitName: row.name,
   unitTag: row.tag,
   internalOnly: Boolean(row.internal_only),
   eyebrow: `Branch Performance · ${row.tag}`,
   title: row.name,
   subtitle: `${this.operatingScopeBar.periodLabel} · ${this.state.opIncludeDrafts ? "Live (incl. Draft)" : "Posted P&L"}`,
   canOpenSource: !this.state.demo,
   openLabel: row.isFocused ? "Show all units" : `Focus ${row.name}`,
   model: null,
   res_id: null,
  };
 }

 get branchPerfSheet() {
  const p = this.state.opPreview;
  const op = this.activeOperating;
  if (!p || p.kind !== "branch_perf" || !op?.available) return null;
  const bm = this.branchPerformanceMatrix;
  const unit = (bm?.rows || []).find(r => r.id === p.unitId)
   || (op.branch_matrix || []).map(u => ({
    ...u,
    healthLabel: this._bmHealthMeta(u).label,
    healthTone: this._bmHealthMeta(u).tone,
    salesDisplay: this.moneyLabel(u.net_sales_display),
    cogsDisplay: this.moneyLabel(u.cogs_display),
    cogsPctLabel: u.cogs_pct !== null && u.cogs_pct !== undefined ? `${Number(u.cogs_pct).toFixed(1)}%` : "—",
    grossDisplay: this.moneyLabel(u.gross_profit_display),
    grossPctLabel: u.gross_margin_pct !== null && u.gross_margin_pct !== undefined ? `${Number(u.gross_margin_pct).toFixed(1)}%` : "—",
    laborDisplay: this.moneyLabel(u.labor_display),
    laborPctLabel: u.labor_pct !== null && u.labor_pct !== undefined ? `${Number(u.labor_pct).toFixed(1)}%` : "—",
    opexDisplay: this.moneyLabel(u.other_opex_display),
    opexPctLabel: u.other_opex_pct !== null && u.other_opex_pct !== undefined ? `${Number(u.other_opex_pct).toFixed(1)}%` : "—",
    resultDisplay: this.moneyLabel(u.operating_result_display),
    resultNegative: Number(u.operating_result || 0) < -0.005,
    marginPctLabel: u.margin_pct !== null && u.margin_pct !== undefined ? `${Number(u.margin_pct).toFixed(1)}%` : "—",
    vsPrevLabel: u.vs_prev_pct !== null && u.vs_prev_pct !== undefined ? `${Number(u.vs_prev_pct) > 0 ? "+" : ""}${Number(u.vs_prev_pct).toFixed(1)}%` : "",
    vsPrevTone: u.vs_prev_pct > 0 ? "good" : (u.vs_prev_pct < 0 ? "danger" : "neutral"),
    shareLabel: u.internal_only ? "Internal" : (u.share_pct !== null && u.share_pct !== undefined ? `${Number(u.share_pct).toFixed(1)}%` : "—"),
   })).find(r => r.id === p.unitId);
  if (!unit) return null;

  // 100% Revenue Allocation Bar (COGS | Labor | Other OpEx | Operating Profit)
  const netVal = Math.max(0, Number(unit.net_sales || 0));
  const cogsVal = Math.max(0, Number(unit.cogs || 0));
  const laborVal = Math.max(0, Number(unit.labor || 0));
  const opexVal = Math.max(0, Number(unit.other_opex || 0));
  const profitVal = Math.max(0, Number(unit.operating_result || 0));
  const allocBase = Math.max(netVal, cogsVal + laborVal + opexVal + profitVal, 1);
  const allocSegments = [
   { key: "cogs", label: "COGS", amount: cogsVal, pct: Math.round(cogsVal / allocBase * 1000) / 10, color: "#f97316" },
   { key: "labor", label: "Labor", amount: laborVal, pct: Math.round(laborVal / allocBase * 1000) / 10, color: "#3b82f6" },
   { key: "opex", label: "Other OpEx", amount: opexVal, pct: Math.round(opexVal / allocBase * 1000) / 10, color: "#ec4899" },
   { key: "profit", label: "Operating Profit", amount: profitVal, pct: Math.round(profitVal / allocBase * 1000) / 10, color: "#009B0F" },
  ].filter(s => s.amount > 0.01);

  // Channel mix for THIS unit from sales_rows
  const chColor = k => ({
   dinein: "#2563eb", grabfood: "#16a34a", foodpanda: "#ec4899",
   shopeefood: "#f97316", takeaway: "#f97316", online: "#8b5cf6", ledger: "#64748b",
  }[k] || "#64748b");
  const chMap = new Map();
  for (const s of (op.transactions?.sales || [])) {
   if (Number(s.unit_id) !== Number(unit.id)) continue;
   const ck = s.channel_key || "ledger";
   const cur = chMap.get(ck) || { key: ck, label: s.channel_label || ck, amount: 0, count: 0, color: chColor(ck) };
   cur.amount += Number(s.amount || 0);
   cur.count += 1;
   chMap.set(ck, cur);
  }
  const chTotal = Array.from(chMap.values()).reduce((sum, x) => sum + x.amount, 0) || 1;
  const channels = Array.from(chMap.values())
   .filter(x => Math.abs(x.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .map(x => ({
    ...x,
    display: this._bmFmtMoney(x.amount),
    sharePct: Math.round(x.amount / chTotal * 1000) / 10,
   }));

  // Cost groups for THIS unit from cost_rows
  const cgColor = k => ({
   cogs: "#f97316", labor: "#3b82f6", rental: "#ec4899",
   platform_marketing: "#8b5cf6", utilities: "#06b6d4", supplies: "#14b8a6",
   overhead: "#64748b", other: "#a1a1aa",
  }[k] || "#64748b");
  const cgMap = new Map();
  for (const c of (op.transactions?.costs || [])) {
   if (Number(c.unit_id) !== Number(unit.id)) continue;
   const gk = c.group_key || "other";
   const cur = cgMap.get(gk) || { key: gk, label: c.group_label || gk, amount: 0, count: 0, color: cgColor(gk) };
   cur.amount += Number(c.amount || 0);
   cur.count += 1;
   cgMap.set(gk, cur);
  }
  const cgTotal = Array.from(cgMap.values()).reduce((sum, x) => sum + x.amount, 0) || 1;
  const costGroups = Array.from(cgMap.values())
   .filter(x => Math.abs(x.amount) > 0.01)
   .sort((a, b) => b.amount - a.amount)
   .slice(0, 6)
   .map(x => ({
    ...x,
    display: this._bmFmtMoney(x.amount),
    sharePct: Math.round(x.amount / cgTotal * 1000) / 10,
    salesPct: netVal > 0.01 ? `${(Math.round(x.amount / netVal * 1000) / 10).toFixed(1)}%` : "—",
   }));

  return {
   unit,
   allocSegments,
   channels,
   costGroups,
   hasChannels: channels.length > 0,
   hasCostGroups: costGroups.length > 0,
   isFocused: String(this.state.businessScope || "") === String(unit.id),
  };
 }

 drillBranchPerfTransactions(tab, dimKey = null, dimLabel = null) {
  const p = this.state.opPreview;
  if (!p || p.kind !== "branch_perf") return;
  const uid = String(p.unitId);
  const uname = p.unitName;
  this.closeOpPreview();
  this.state.opCrossFilter = { tab, dim: "branch", key: uid, label: uname };
  this.jumpToOperatingTab(tab, { kpi: tab === "sales" ? "net_sales" : "recognized_costs", clearCross: false });
  if (dimKey && dimLabel) {
   this.state.opTxColFilters = { unit: uname, dim: dimLabel, status: "" };
  }
 }

 focusBranchPerfUnit(unitId) {
  if (this.state.demo || !unitId) return;
  const isSame = String(this.state.businessScope || "") === String(unitId);
  this.closeOpPreview();
  this.setOpQuickScope(isSame ? "" : unitId);
 }

 clearOpCrossFilter() {
  this.state.opCrossFilter = null;
  this.state.opTxPage = 1;
 }

 setOpTxTab(tab) {
  if (this.state.opTxTab === tab) return;
  this.state.opTxTab = tab;
  this.state.opTxPage = 1;
  this.state.opTxSortKey = "";
  this.state.opTxSortDir = "descending";
  this.state.opTxColFilters = { unit: "", dim: "", status: "" };
  this.state.opCostOnlyUnclassified = false;
  if (this.state.opCrossFilter?.tab !== tab) {
   this.state.opCrossFilter = null;
  }
 }

 setOpBillFilter(mode) {
  this.state.opBillFilter = mode;
  this.state.opTxPage = 1;
 }

 setOpTxQuery(value) {
  this.state.opTxQuery = value;
  this.state.opTxPage = 1;
 }

 sortOpTx(key, direction) {
  this.state.opTxSortKey = key;
  this.state.opTxSortDir = direction;
  this.state.opTxPage = 1;
 }

 setOpTxColFilter(key, value) {
  this.state.opTxColFilters[key] = value || "";
  this.state.opTxPage = 1;
 }

 clearOpTxFilters() {
  this.state.opCrossFilter = null;
  this.state.opCostOnlyUnclassified = false;
  this.state.opBillFilter = "all";
  this.state.opTxQuery = "";
  this.state.opTxColFilters = { unit: "", dim: "", status: "" };
  this.state.opTxPage = 1;
 }

 setOpTxPage(page) {
  const maxPage = this.operatingTxGrid.pageCount;
  this.state.opTxPage = Math.max(1, Math.min(maxPage, page));
 }

 openOperatingReconciliationSheet() {
  const recon = this.operatingReconciliation;
  const op = this.activeOperating;
  if (!recon || !op?.available) return;
  this.state.opPreviewInvoice = null;
  this.state.opReconExpandedUnitId = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  this.state.opPreview = {
   kind: "reconciliation",
   eyebrow: "Operating result · P&L Bridge",
   title: "P&L Reconciliation",
   subtitle: recon.scopeLabel,
   canOpenSource: recon.canOpenPnl,
   openLabel: "Open Company P&L",
   model: "somot.pnl.report",
   res_id: op.report_id || null,
  };
 }

 openOperatingTxRow(row, event, opts = {}) {
  if (!row) return;
  if (event?.currentTarget?.tagName === "TR") {
   event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
  }
  const tab = this.state.opTxTab || "sales";
  const kind = opts.forceKind || (tab === "bills" ? "bill" : (tab === "costs" ? "cost" : "sales"));
  const payments = (row.payments || []).map((p, idx) => ({
   key: `${p.date}-${idx}-${p.amount}`,
   dateDisplay: p.date ? this.flowDate(p.date) : "—",
   amountFormatted: this.moneyLabel(p.amount_display || ""),
   journal: p.journal || "Payment",
   ref: p.ref || "",
  }));
  const eyebrow = kind === "bill" ? "Supplier bill" : (kind === "cost" ? "Recognized cost" : "Sales record");
  const title = kind === "bill" ? (row.vendor || row.reference) : (row.reference || "Record");
  const subtitle = kind === "bill"
   ? `${row.reference} · ${row.status_key === "draft" ? "Draft" : "Posted"} ${row.dateDisplay}`
   : (kind === "cost" ? (row.partner || row.group_label || "") : (row.origin || row.channel_label || ""));
  const statusToneMap = { success: "done", danger: "urgent", warning: "review", neutral: "neutral" };
  const rawTone = row.status_tone;
  const statusText = kind === "bill"
   ? row.status_label
   : (kind === "cost" && row.status === "Posted" && row.status_tone === "warning" ? "Unclassified" : row.status);
  this.state.opPreviewInvoice = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  this.state.opPreview = {
   kind,
   returnTo: opts.returnTo || null,
   eyebrow,
   title,
   subtitle,
   row,
   payments,
   statusText: statusText || "Posted",
   statusTone: statusToneMap[rawTone] || "neutral",
   canOpenSource: Boolean(!this.state.demo && row.res_id && row.model),
   openLabel: "View details",
   model: row.model,
   res_id: row.res_id,
  };
  if (!this.state.demo && row.model === "account.move" && row.res_id) {
   this.state.opPreviewInvoice = { id: row.res_id, busy: false, error: false, record: null, lines: [] };
   void this.loadOpPreviewInvoice(row.res_id);
  }
 }

 async loadOpPreviewInvoice(moveId) {
  const preview = this.state.opPreviewInvoice;
  if (!preview || !moveId) return;
  const req = this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
  Object.assign(preview, { busy: true, error: false, record: null, lines: [] });
  const context = this.props.context;
  try {
   const [move] = await this.orm.read("account.move", [moveId], [
    "name", "ref", "move_type", "date", "invoice_date", "currency_id",
    "invoice_line_ids", "line_ids", "amount_untaxed", "amount_tax", "amount_total",
   ], { context });
   if (req !== this.opPreviewRequest) return;
   if (!move) throw new Error("Document unavailable");
   const isInvoice = ["in_invoice", "in_refund", "out_invoice", "out_refund"].includes(move.move_type);
   const money = amount => formatCurrency(amount, move.currency_id[0]);
   if (isInvoice && move.invoice_line_ids?.length) {
    const lines = await this.orm.read("account.move.line", move.invoice_line_ids, [
     "name", "quantity", "product_uom_id", "price_unit", "discount", "price_subtotal", "display_type", "sequence",
    ], { context });
    if (req !== this.opPreviewRequest) return;
    preview.record = {
     isInvoice: true,
     name: move.name !== "/" ? move.name : "Draft document",
     reference: move.ref || "",
     date: (move.invoice_date || move.date) ? this.flowDate(move.invoice_date || move.date) : "",
     subtotal: money(move.amount_untaxed),
     tax: money(move.amount_tax),
     total: money(move.amount_total),
    };
    preview.lines = lines.sort((a, b) => a.sequence - b.sequence || a.id - b.id).map(line => ({
     id: line.id,
     name: line.name,
     quantity: line.quantity,
     unit: line.product_uom_id?.[1],
     price: money(line.price_unit),
     discount: line.discount,
     subtotal: money(line.price_subtotal),
     isText: ["line_section", "line_subsection", "line_note"].includes(line.display_type),
     isNote: line.display_type === "line_note",
    }));
   } else if (move.line_ids?.length) {
    const lines = await this.orm.read("account.move.line", move.line_ids, [
     "name", "account_id", "debit", "credit", "sequence",
    ], { context });
    if (req !== this.opPreviewRequest) return;
    preview.record = {
     isInvoice: false,
     name: move.name !== "/" ? move.name : "Journal entry",
     reference: move.ref || "",
     date: move.date ? this.flowDate(move.date) : "",
    };
    preview.lines = lines.sort((a, b) => a.sequence - b.sequence || a.id - b.id).map(line => ({
     id: line.id,
     name: line.account_id?.[1] || line.name || "Entry line",
     sub: line.name && line.account_id?.[1] && line.name !== line.account_id[1] ? line.name : "",
     debit: line.debit ? money(line.debit) : "—",
     credit: line.credit ? money(line.credit) : "—",
    }));
   }
  } catch {
   if (req === this.opPreviewRequest) preview.error = true;
  } finally {
   if (req === this.opPreviewRequest) preview.busy = false;
  }
 }

 closeOpPreview() {
  this.opPreviewDialog.el?.close();
  this.state.opPreview = null;
  this.state.opPreviewInvoice = null;
  this.opPreviewRequest = (this.opPreviewRequest || 0) + 1;
 }

 onOpPreviewBackdropClick(ev) {
  if (ev.target === this.opPreviewDialog.el) {
   this.closeOpPreview();
  }
 }

 async openOpPreviewDetails() {
  const preview = this.state.opPreview;
  if (preview?.kind === "sales_insights") {
   this.drillSalesTable();
   return;
  }
  if (preview?.kind === "cost_insights") {
   this.drillCostsTable();
   return;
  }
  if (preview?.kind === "payables_insights") {
   this.drillPayablesTable();
   return;
  }
  if (preview?.kind === "breakdown_insights") {
   this.drillBreakdownTable();
   return;
  }
  if (preview?.kind === "branch_perf") {
   this.focusBranchPerfUnit(preview.unitId);
   return;
  }
  if (preview?.model === "somot.pnl.report" && !preview.res_id) {
   this.closeOpPreview();
   await this.openOperatingReport();
   return;
  }
  if (!preview?.canOpenSource || !preview.res_id || !preview.model) return;
  const { model, res_id, title } = preview;
  this.closeOpPreview();
  await this.action.doAction({
   type: "ir.actions.act_window",
   name: title || "Record",
   res_model: model,
   res_id,
   views: [[false, "form"]],
   target: "current",
   context: this.props.context,
  }, { onClose: () => this.load() });
 }

 get operatingTxGrid() {
  const op = this.activeOperating;
  const available = Boolean(op?.available);
  const tx = op?.transactions || {};
  const salesAll = available ? (tx.sales || []) : [];
  const costsAll = available ? (tx.costs || []) : [];
  const billsAll = available ? (tx.bills || []) : [];
  const overdueBillsCount = billsAll.filter(b => b.status_key === "overdue").length;
  const draftBillsCount = billsAll.filter(b => b.status_key === "draft").length;
  const upcomingBillsCount = billsAll.filter(b => b.status_key !== "overdue" && b.status_key !== "draft").length;
  const tab = this.state.opTxTab || "sales";
  const source = tab === "costs" ? costsAll : (tab === "bills" ? billsAll : salesAll);

  const uniqueSorted = vals => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const unitOptions = uniqueSorted(source.map(r => r.unit_name));
  const dimOptions = tab === "sales"
   ? uniqueSorted(source.map(r => r.channel_label))
   : (tab === "costs" ? uniqueSorted(source.map(r => r.group_label)) : []);
  const statusOptions = uniqueSorted(source.map(r => tab === "bills" ? r.status_label : r.status));

  const cf = this.state.opCrossFilter;
  const colF = this.state.opTxColFilters;
  const q = (this.state.opTxQuery || "").trim().toLowerCase();

  let filtered = source.filter(r => {
   if (cf && cf.tab === tab) {
    if (cf.dim === "branch" && String(r.unit_id) !== String(cf.key)) return false;
    if (tab === "sales" && cf.dim === "channel" && String(r.channel_key) !== String(cf.key)) return false;
    if (tab === "sales" && cf.dim === "date" && String(r.date) !== String(cf.key)) return false;
    if (tab === "costs" && cf.dim === "group" && String(r.group_key) !== String(cf.key)) return false;
    if (tab === "costs" && cf.dim === "partner" && String(r.partner || "") !== String(cf.key)) return false;
    if (tab === "bills" && cf.dim === "vendor" && String(r.vendor || "") !== String(cf.key)) return false;
   }
   if (tab === "bills") {
    if (this.state.opBillFilter === "overdue" && r.status_key !== "overdue") return false;
    if (this.state.opBillFilter === "draft" && r.status_key !== "draft") return false;
    if (this.state.opBillFilter === "upcoming" && (r.status_key === "overdue" || r.status_key === "draft")) return false;
   }
   if (tab === "costs" && this.state.opCostOnlyUnclassified) {
    if (!["cogs_other", "other_expense"].includes(r.category_code)) return false;
   }
   if (colF.unit && r.unit_name !== colF.unit) return false;
   if (colF.dim) {
    const dimVal = tab === "sales" ? r.channel_label : r.group_label;
    if (dimVal !== colF.dim) return false;
   }
   if (colF.status) {
    const stVal = tab === "bills" ? r.status_label : r.status;
    if (stVal !== colF.status) return false;
   }
   if (q) {
    const hay = [
     r.reference, r.vendor, r.partner, r.unit_name,
     r.channel_label, r.group_label, r.category_label,
     r.status, r.status_label, r.date, r.due_date,
    ].filter(Boolean).join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
   }
   return true;
  });

  const sortKey = this.state.opTxSortKey;
  const dir = this.state.opTxSortDir === "ascending" ? 1 : -1;
  if (sortKey) {
   filtered = [...filtered].sort((a, b) => {
    let va, vb;
    if (["amount", "total_amount", "residual_amount", "overdue_days"].includes(sortKey)) {
     va = Number(a[sortKey] || 0);
     vb = Number(b[sortKey] || 0);
     return (va - vb) * dir;
    }
    if (sortKey === "due_date") {
     va = a.due_date || "9999-99-99";
     vb = b.due_date || "9999-99-99";
     return va.localeCompare(vb) * dir;
    }
    va = String(a[sortKey] || "");
    vb = String(b[sortKey] || "");
    return va.localeCompare(vb) * dir;
   });
  }

  const pageSize = 10;
  const matchedCount = filtered.length;
  const pageCount = Math.max(1, Math.ceil(matchedCount / pageSize));
  const page = Math.min(Math.max(1, this.state.opTxPage || 1), pageCount);
  const startIdx = (page - 1) * pageSize;
  const pageRows = filtered.slice(startIdx, startIdx + pageSize).map(r => ({
   ...r,
   dateDisplay: r.date ? this.flowDate(r.date) : "—",
   dueDateDisplay: r.due_date ? this.flowDate(r.due_date) : "No due date",
   amountFormatted: this.moneyLabel(r.amount_display || ""),
   totalFormatted: this.moneyLabel(r.total_display || ""),
   paidFormatted: this.moneyLabel(r.paid_display || ""),
   residualFormatted: this.moneyLabel(r.residual_display || ""),
   hasPartialPaid: Boolean(r.paid_amount && r.paid_amount > 0.01),
   isOverdue: r.status_key === "overdue",
  }));

  const billFilterLabel = { all: "All", overdue: "Overdue", draft: "Draft", upcoming: "Upcoming" }[this.state.opBillFilter] || "All";
  const activeFilterChips = [];
  if (tab === "bills" && this.state.opBillFilter !== "all") {
   activeFilterChips.push({ key: "billFilter", label: `Due: ${billFilterLabel}`, onRemove: () => this.setOpBillFilter("all") });
  }
  if (cf && cf.tab === tab) {
   activeFilterChips.push({ key: "cross", label: cf.label, onRemove: () => this.clearOpCrossFilter() });
  }
  if (tab === "costs" && this.state.opCostOnlyUnclassified) {
   activeFilterChips.push({ key: "unclassified", label: "Unclassified only", onRemove: () => { this.state.opCostOnlyUnclassified = false; this.state.opTxPage = 1; } });
  }
  if (colF.unit) activeFilterChips.push({ key: "unit", label: `Branch: ${colF.unit}`, onRemove: () => this.setOpTxColFilter("unit", "") });
  if (colF.dim) activeFilterChips.push({ key: "dim", label: `${tab === "sales" ? "Channel" : "Category"}: ${colF.dim}`, onRemove: () => this.setOpTxColFilter("dim", "") });
  if (colF.status) activeFilterChips.push({ key: "status", label: `Status: ${colF.status}`, onRemove: () => this.setOpTxColFilter("status", "") });

  const hasActiveFilters = Boolean(activeFilterChips.length || q);
  const asOfShort = op?.kpis?.supplier_payables?.as_of_date
   ? deserializeDate(op.kpis.supplier_payables.as_of_date).toFormat("dd LLL yyyy")
   : "";

  const isLiveMode = Boolean(op?.include_drafts);
  return {
   ready: Boolean(op),
   available,
   tab,
   basisNote: tab === "bills"
    ? (asOfShort
     ? (isLiveMode && draftBillsCount > 0 ? `Posted & draft balances as of ${asOfShort}` : `Open balances as of ${asOfShort}`)
     : "Open supplier balances")
    : (isLiveMode ? "Live (Posted + Draft / Pending) in period" : "Posted in selected period"),
   tabs: [
    { key: "sales", label: "Sales", count: salesAll.length, isActive: tab === "sales", isUrgent: false },
    { key: "costs", label: "Costs", count: costsAll.length, isActive: tab === "costs", isUrgent: false },
    { key: "bills", label: "Supplier Bills", count: billsAll.length, overdueCount: overdueBillsCount, isActive: tab === "bills", isUrgent: overdueBillsCount > 0 },
   ],
   billFilter: this.state.opBillFilter,
   billFilterLabel,
   overdueBillsCount,
   draftBillsCount,
   upcomingBillsCount,
   billsAllCount: billsAll.length,
   rows: pageRows,
   allMatchedRows: filtered,
   sourceCount: source.length,
   matchedCount,
   page,
   pageCount,
   rangeStart: matchedCount ? startIdx + 1 : 0,
   rangeEnd: matchedCount ? Math.min(startIdx + pageSize, matchedCount) : 0,
   hasActiveFilters,
   activeFilterChips,
   activeFilterBadge: activeFilterChips.length,
   dimLabel: tab === "sales" ? "Channel" : "Category",
   unitOptions,
   dimOptions,
   statusOptions,
   colFilters: colF,
   columnFilters: {
    unit_name: { filterKey: "unit", selected: colF.unit, options: unitOptions },
    channel_label: { filterKey: "dim", selected: colF.dim, options: dimOptions },
    group_label: { filterKey: "dim", selected: colF.dim, options: dimOptions },
    status: { filterKey: "status", selected: colF.status, options: statusOptions },
    status_label: { filterKey: "status", selected: colF.status, options: statusOptions },
   },
  };
 }

 exportOperatingTxCsv() {
  const grid = this.operatingTxGrid;
  const rows = grid.allMatchedRows || [];
  if (!rows.length) return;
  const sc = this.activeOperating?.scope || {};
  const from = sc.date_from || this.state.from || "start";
  const to = sc.date_to || this.state.to || "end";
  if (grid.tab === "sales") {
   this.downloadCsv(
    `somot-operating-sales-${from}-to-${to}.csv`,
    ["Reference", "Date", "Channel", "Branch", "Gross Sales", "Commission", "Net Sales", "Status", "Origin"],
    rows.map(r => [r.reference, r.date, r.channel_label, r.unit_name, r.gross_num ?? r.amount, r.commission_num ?? 0, r.amount, r.status, r.origin]),
   );
  } else if (grid.tab === "costs") {
   this.downloadCsv(
    `somot-operating-costs-${from}-to-${to}.csv`,
    ["Reference", "Partner / Source", "Date", "Cost Group", "Category", "Branch", "Amount", "Status"],
    rows.map(r => [r.reference, r.partner, r.date, r.group_label, r.category_label, r.unit_name, r.amount, r.status]),
   );
  } else {
   this.downloadCsv(
    `somot-supplier-bills-as-of-${to}.csv`,
    ["Bill Ref", "Supplier", "Branch", "Bill Date", "Due Date", "Total", "Paid", "Remaining", "Overdue Days", "Status", "Currency"],
    rows.map(r => [r.reference, r.vendor, r.unit_name, r.date, r.due_date, r.total_amount, r.paid_amount, r.residual_amount, r.overdue_days, r.status_label, r.currency]),
   );
  }
 }

 get selectedBankBalance() {
  const totals = this.activeData?.totals || [];
  return totals.find(x => String(x.id) === String(this.state.bankCurrency)) || totals[0] || null;
 }

 chooseBankCurrency(id) {
  this.state.bankCurrency = String(id);
  this.state.movementCurrency = String(id);
  this.state.hoveredBank = null;
  this.state.cashHoverDayIdx = null;
 }

 setCashChartMode(mode) {
  if (this.state.cashChartMode === mode) return;
  this.state.cashChartMode = mode;
  this.state.cashHoverDayIdx = null;
 }

 setCashHoverDay(idx) {
  this.state.cashHoverDayIdx = idx === null || idx === undefined ? null : idx;
 }

 drillCashDay(day) {
  if (!day?.date) return;
  this.state.txQuery = day.date;
  this.state.txPage = 1;
  document.getElementById("somot-cash-bank-accounts")?.scrollIntoView({ behavior: "smooth", block: "start" });
 }

 focusBankFromCash(bankItem) {
  if (!bankItem?.rawRow) return;
  const row = bankItem.rawRow;
  if (row.currency && this.state.bankTableCurrency && this.state.bankTableCurrency !== row.currency) {
   this.state.bankTableCurrency = "";
  }
  this.state.selectedBankId = String(row.id);
  this.state.txPage = 1;
  document.getElementById("somot-cash-bank-accounts")?.scrollIntoView({ behavior: "smooth", block: "start" });
 }

 downloadCsv(filename, headers, rows) {
  const esc = v => {
   const s = v === null || v === undefined ? "" : String(v);
   return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
 }

 exportCashFlowCsv() {
  const cf = this.cashPositionFrame;
  const days = cf.chart?.days || [];
  if (!days.length) return;
  const from = this.activeData?.date_from || this.state.from || "start";
  const to = this.activeData?.date_to || this.state.to || "end";
  const rows = days.map(d => [d.date, cf.currency, d.inVal, d.outVal, d.netVal, d.balVal]);
  this.downloadCsv(
   `somot-cash-flow-${cf.currency}-${from}-to-${to}.csv`,
   ["Date", "Currency", "Money In", "Money Out", "Net Flow", "Running Balance"],
   rows,
  );
 }

 exportBankBalancesCsv() {
  const cf = this.cashPositionFrame;
  const banks = cf.bankList || [];
  if (!banks.length) return;
  const asOf = this.activeData?.date_to || this.state.to || "today";
  const rows = banks.map(b => {
   const r = b.rawRow || {};
   return [
    b.label,
    r.company || "",
    r.account_number || "",
    r.currency || cf.currency,
    Number(r.balance_amount || 0),
    Number(r.ledger_amount || 0),
    Number(r.gap_amount || 0),
    Number(r.inflow_amount || 0),
    Number(r.outflow_amount || 0),
    Number(r.pending || 0),
   ];
  });
  this.downloadCsv(
   `somot-bank-balances-${cf.currency}-${asOf}.csv`,
   ["Bank Account", "Company", "Account Number", "Currency", "Statement Balance", "Ledger Balance", "Gap", "Period Inflow", "Period Outflow", "Pending Reconcile"],
   rows,
  );
 }

 get cashPositionFrame() {
  const sel = this.selectedBankBalance;
  const totals = this.activeData?.totals || [];
  const cur = sel?.currency || "PHP";
  const selectedId = sel ? String(sel.id) : "";
  const rows = (this.activeData?.rows || []).filter(r => !sel || r.currency === cur);
  const netAmt = Number(sel?.net_amount || 0);
  const netPrefix = netAmt > 0 ? "+" : "";

  const fMoney = n => {
   const v = Number(n || 0);
   const sign = v < -0.005 ? "−" : "";
   const abs = Math.abs(v);
   const s = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
    minimumFractionDigits: cur === "VND" ? 0 : 2,
    maximumFractionDigits: cur === "VND" ? 0 : 2,
   }).format(abs);
   return cur === "PHP" ? `${sign}₱${s}` : `${sign}${s} ${cur}`;
  };
  const fAxis = n => {
   const v = Number(n || 0);
   const sign = v < -0.005 ? "−" : "";
   const abs = Math.abs(v);
   const sym = cur === "PHP" ? "₱" : "";
   if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(1)}B`;
   if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(1)}M`;
   if (abs >= 1e3) return `${sign}${sym}${Math.round(abs / 1e3)}k`;
   return `${sign}${sym}${Math.round(abs)}`;
  };
  const fmtShort = iso => (iso ? deserializeDate(iso).toFormat("dd LLL") : "—");
  const round1 = n => Math.round(n * 10) / 10;

  // --- Bank allocation (replaces separate Liquidity card) ---
  const rankedBanks = [...rows].sort((a, b) => Math.max(0, Number(b.balance_amount || 0)) - Math.max(0, Number(a.balance_amount || 0)));
  const totalPosBank = rankedBanks.reduce((s, r) => s + Math.max(0, Number(r.balance_amount || 0)), 0);
  const hoveredKey = this.state.hoveredBank;
  const hasBankHover = Boolean(hoveredKey && rankedBanks.some(r => String(r.id) === String(hoveredKey)));
  const palette = ["#009B0F", "#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e", "#10b981", "#94a3b8"];

  const bankList = rankedBanks.map((r, idx) => {
   const amt = Math.max(0, Number(r.balance_amount || 0));
   const share = totalPosBank > 0.01 ? round1((amt / totalPosBank) * 100) : 0;
   const hasGap = this.hasBalanceGap(r);
   const digits = String(r.account_number || "").replace(/\s+/g, "");
   const last4 = digits.length >= 4 ? `••${digits.slice(-4)}` : "";
   const subParts = [r.company, last4].filter(Boolean);
   const key = String(r.id);
   return {
    key,
    id: r.id,
    label: this.bankDisplayName(r),
    sub: subParts.join(" · ") || cur,
    balanceDisplay: r.balance ? this.moneyLabel(r.balance) : "—",
    sharePct: share,
    shareLabel: `${share}%`,
    color: palette[idx % palette.length],
    hasGap,
    gapDisplay: hasGap && r.balance_gap ? this.moneyLabel(r.balance_gap) : "",
    pending: Number(r.pending || 0),
    isHovered: hasBankHover && hoveredKey === key,
    isDimmed: hasBankHover && hoveredKey !== key,
    rawRow: r,
   };
  });

  const bankBarSegments = bankList
   .filter(b => b.sharePct > 0.1)
   .map(b => ({
    key: b.key,
    label: b.label,
    pct: b.sharePct,
    flex: Math.max(3, b.sharePct),
    color: b.color,
    isHovered: b.isHovered,
    isDimmed: b.isDimmed,
   }));

  // --- Interactive 3-Mode Treasury Chart (In vs Out | Net | Balance) ---
  const mode = this.state.cashChartMode || "inout";
  const rawDays = Array.isArray(sel?.days) ? sel.days : [];
  const W = 680, H = 210;
  const padL = 56, padR = 14, padT = 16, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // Running balance ending at sel.balance_amount (working backward through daily net)
  const endBal = sel?.balance_known ? Number(sel.balance_amount || 0) : 0;
  const balances = new Array(rawDays.length).fill(0);
  if (rawDays.length) {
   let running = endBal;
   for (let i = rawDays.length - 1; i >= 0; i--) {
    balances[i] = running;
    running -= Number(rawDays[i].amount || 0);
   }
  }

  const n = rawDays.length;
  const slotW = n > 0 ? plotW / n : plotW;
  const xCenter = i => padL + (i + 0.5) * slotW;
  const xPoint = i => (n > 1 ? padL + (i / (n - 1)) * plotW : padL + plotW / 2);

  let yMin = 0, yMax = 1;
  if (mode === "inout") {
   const maxInOut = Math.max(1, ...rawDays.map(d => Math.max(Number(d.in_amount || 0), Number(d.out_amount || 0))));
   yMin = 0;
   yMax = maxInOut * 1.12;
  } else if (mode === "net") {
   const maxAbs = Math.max(1, ...rawDays.map(d => Math.abs(Number(d.amount || 0))));
   yMin = -maxAbs * 1.15;
   yMax = maxAbs * 1.15;
  } else {
   const minB = balances.length ? Math.min(...balances) : 0;
   const maxB = balances.length ? Math.max(...balances) : 1;
   const spanB = Math.max(1, maxB - minB);
   yMin = minB - spanB * 0.18;
   yMax = maxB + spanB * 0.14;
  }
  const yScale = v => padT + ((yMax - v) / Math.max(0.0001, yMax - yMin)) * plotH;
  const zeroY = Math.max(padT, Math.min(padT + plotH, yScale(0)));

  // 4 clean horizontal gridlines
  const yTicks = [0, 1, 2, 3].map(idx => {
   const val = yMax - (idx / 3) * (yMax - yMin);
   return { key: idx, y: yScale(val).toFixed(1), label: fAxis(val) };
  });

  // Clean X-axis labels (~5–6 spaced ticks)
  const tickStep = n <= 6 ? 1 : Math.ceil(n / 6);
  const xTicks = rawDays
   .map((d, i) => ({ i, d }))
   .filter(({ i }) => i === 0 || i === n - 1 || i % tickStep === 0)
   .filter((item, idx, arr) => idx === 0 || (item.i - arr[idx - 1].i) >= Math.max(1, Math.floor(tickStep * 0.55)))
   .map(({ i, d }) => ({
    key: d.date,
    x: (mode === "balance" ? xPoint(i) : xCenter(i)).toFixed(1),
    label: fmtShort(d.date),
   }));

  const hoverIdx = this.state.cashHoverDayIdx !== null && this.state.cashHoverDayIdx < n ? this.state.cashHoverDayIdx : null;
  const dualBarW = Math.max(3, Math.min(11, slotW * 0.34));
  const netBarW = Math.max(5, Math.min(20, slotW * 0.58));

  const dayItems = rawDays.map((d, i) => {
   const inVal = Number(d.in_amount || 0);
   const outVal = Number(d.out_amount || 0);
   const netVal = Number(d.amount || 0);
   const balVal = balances[i] || 0;
   const cx = mode === "balance" ? xPoint(i) : xCenter(i);
   const inH = Math.max(0, zeroY - yScale(inVal));
   const outH = Math.max(0, zeroY - yScale(outVal));
   const netY = netVal >= 0 ? yScale(netVal) : zeroY;
   const netH = Math.max(2, Math.abs(yScale(netVal) - zeroY));
   const balY = yScale(balVal);
   return {
    idx: i,
    date: d.date,
    shortDate: fmtShort(d.date),
    inVal, outVal, netVal, balVal,
    inDisplay: `+${fMoney(inVal)}`,
    outDisplay: `−${fMoney(outVal)}`,
    netDisplay: `${netVal > 0 ? "+" : ""}${fMoney(netVal)}`,
    balDisplay: fMoney(balVal),
    netPositive: netVal >= 0,
    cx: cx.toFixed(1),
    bandX: (padL + i * slotW).toFixed(1),
    bandW: slotW.toFixed(1),
    inX: (cx - dualBarW - 1).toFixed(1),
    inY: (zeroY - inH).toFixed(1),
    inH: inH.toFixed(1),
    outX: (cx + 1).toFixed(1),
    outY: (zeroY - outH).toFixed(1),
    outH: outH.toFixed(1),
    dualBarW: dualBarW.toFixed(1),
    netX: (cx - netBarW / 2).toFixed(1),
    netY: netY.toFixed(1),
    netH: netH.toFixed(1),
    netBarW: netBarW.toFixed(1),
    balY: balY.toFixed(1),
    xPct: Math.max(8, Math.min(92, (cx / W) * 100)).toFixed(1),
    isHovered: hoverIdx === i,
   };
  });

  // Smooth monotone-like SVG curve for Balance Area mode
  let areaPath = "";
  let linePath = "";
  if (mode === "balance" && dayItems.length >= 2) {
   const pts = dayItems.map(d => [Number(d.cx), Number(d.balY)]);
   linePath = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
   for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = ((prev[0] + curr[0]) / 2).toFixed(1);
    linePath += ` C ${midX} ${prev[1].toFixed(1)}, ${midX} ${curr[1].toFixed(1)}, ${curr[0].toFixed(1)} ${curr[1].toFixed(1)}`;
   }
   const bottomY = (padT + plotH).toFixed(1);
   areaPath = `${linePath} L ${pts[pts.length - 1][0].toFixed(1)} ${bottomY} L ${pts[0][0].toFixed(1)} ${bottomY} Z`;
  } else if (mode === "balance" && dayItems.length === 1) {
   linePath = `M ${padL} ${dayItems[0].balY} L ${W - padR} ${dayItems[0].balY}`;
   areaPath = `${linePath} L ${W - padR} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;
  }

  const hoverDay = hoverIdx !== null ? dayItems[hoverIdx] : null;
  const gapCount = Number(sel?.gap_count || 0);
  const pendingCount = Number(sel?.pending || 0);
  const unknownCount = Number(sel?.unknown || 0);

  return {
   currency: cur,
   currencies: totals.map(c => ({ ...c, isActive: String(c.id) === selectedId })),
   balanceDisplay: sel?.balance_known ? this.moneyLabel(sel.balance) : "—",
   inflowDisplay: sel ? `+${this.moneyLabel(sel.inflow)}` : "—",
   outflowDisplay: sel ? `−${this.moneyLabel(sel.outflow)}` : "—",
   netDisplay: sel ? `${netPrefix}${this.moneyLabel(sel.net)}` : "—",
   netPositive: netAmt >= 0,
   bankCount: rows.length,
   gapCount,
   pendingCount,
   unknownCount,
   allMatched: gapCount === 0 && unknownCount === 0 && rows.length > 0,
   bankBarSegments,
   bankList,
   chart: {
    mode,
    hasDays: dayItems.length > 0,
    yTicks,
    xTicks,
    zeroY: zeroY.toFixed(1),
    plotLeft: padL,
    plotRight: W - padR,
    plotTop: padT,
    plotBottom: padT + plotH,
    days: dayItems,
    linePath,
    areaPath,
    hoverDay,
   },
  };
 }

 get cashHeroCard() {
  const sel = this.selectedBankBalance;
  const totals = this.activeData?.totals || [];
  const rows = (this.activeData?.rows || []).filter(r => !sel || r.currency === sel.currency);
  const netAmt = Number(sel?.net_amount || 0);
  const netPrefix = netAmt > 0 ? "+" : "";
  const selectedId = sel ? String(sel.id) : "";
  return {
   currency: sel?.currency || "PHP",
   currencies: totals.map(c => ({ ...c, isActive: String(c.id) === selectedId })),
   selectedId,
   balanceDisplay: sel?.balance_known ? this.moneyLabel(sel.balance) : "—",
   netPositive: netAmt >= 0,
   netDisplay: sel ? (netPrefix + this.moneyLabel(sel.net)) : "—",
   bankCount: rows.length,
   pendingCount: sel?.pending || 0,
   unknownCount: sel?.unknown || 0,
   dateFrom: this.activeData?.date_from || this.state.from,
   dateTo: this.activeData?.date_to || this.state.to,
   days: sel?.days || [],
   kpis: [
    { key: "peak", label: "Money In", value: sel ? this.moneyLabel(sel.inflow) : "—", detail: "Bank inflows in selected period" },
    { key: "total", label: "Money Out", value: sel ? this.moneyLabel(sel.outflow) : "—", detail: "Bank outflows in selected period" },
    { key: "vs", label: "Net Cash Flow", value: sel ? (netPrefix + this.moneyLabel(sel.net)) : "—", detail: "Money in minus money out" },
   ],
  };
 }

 get treasuryHeroCard() {
  const h = this.activeHero;
  const sel = this.selectedBankBalance;
  const cur = sel?.currency || h?.currency || "PHP";
  const allBanks = (this.activeData?.rows || []).filter(r => r.currency === cur);
  const ranked = [...allBanks].sort((a, b) => Math.max(0, b.balance_amount || 0) - Math.max(0, a.balance_amount || 0));
  const top4 = ranked.slice(0, 4);
  const rest = ranked.slice(4);
  const rawGroups = top4.map((r, i) => ({
   key: String(r.id),
   bankId: r.id,
   label: this.bankDisplayName(r),
   amount: Math.max(0, Number(r.balance_amount || 0)),
   value: r.balance ? this.moneyLabel(r.balance) : "—",
   color: DONUT_PALETTE[i % DONUT_PALETTE.length],
  }));
  if (rest.length) {
   const restAmt = rest.reduce((s, r) => s + Math.max(0, Number(r.balance_amount || 0)), 0);
   const fmtRest = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", { style: "currency", currency: cur }).format(restAmt);
   rawGroups.push({
    key: "others",
    bankId: null,
    label: `Other (${rest.length})`,
    amount: restAmt,
    value: this.moneyLabel(fmtRest),
    color: DONUT_PALETTE[4],
   });
  }
  const sumAmt = rawGroups.reduce((s, g) => s + g.amount, 0);
  const C = 2 * Math.PI * 42;
  let acc = 0;
  const groups = rawGroups.map(g => {
   const share = sumAmt > 0 ? Math.round((g.amount / sumAmt) * 1000) / 10 : 0;
   const segLen = sumAmt > 0 ? (g.amount / sumAmt) * C : 0;
   const gap = segLen > 4 ? 2.4 : 0;
   const dash = Math.max(0, segLen - gap);
   const offset = -acc;
   acc += segLen;
   return { ...g, share, dasharray: `${dash.toFixed(2)} ${(C - dash).toFixed(2)}`, dashoffset: offset.toFixed(2) };
  });
  const activeBank = groups.find(g => g.key === this.state.hoveredBank) || null;
  const hasOverdue = Boolean(h?.available && h?.supplier_overdue_count > 0);
  return {
   available: Boolean(h?.available),
   title: "Operating Result",
   value: h?.available ? this.moneyLabel(h.operating_result || "—") : "—",
   negative: Boolean(h?.available && h?.negative_result),
   margin: h?.available && h?.operating_margin !== undefined ? h.operating_margin : null,
   provisional: Boolean(h?.available && h?.provisional),
   statusLabel: h?.available ? (h.status || "Company P&L") : (h?.reason || "Accounting access required"),
   scopeName: h?.scope_name || "",
   kpis: [
    { key: "average", label: "Net Sales", value: h?.available ? this.moneyLabel(h.net_sales || "—") : "—", tone: "neutral", action: "sales" },
    { key: "total", label: "Recognized Costs", value: h?.available ? this.moneyLabel(h.recognized_costs || "—") : "—", tone: "neutral", action: "pnl" },
    { key: "ratio", label: hasOverdue ? `Payables (${h.supplier_overdue_count} overdue)` : "Supplier Payables", value: h?.available ? this.moneyLabel(h.supplier_payables || "—") : "—", tone: hasOverdue ? "unfavorable" : "neutral", action: "payables" },
   ],
   groups,
   hasDonutData: sumAmt > 0,
   centerLabel: activeBank ? activeBank.label : "LIQUIDITY",
   centerValue: activeBank ? `${activeBank.share}%` : `${allBanks.length} ${allBanks.length === 1 ? "Bank" : "Banks"}`,
   centerSub: activeBank ? activeBank.value : cur,
  };
 }

 get liquidityDonutCard() {
  const donut = this.treasuryHeroCard;
  const cash = this.cashHeroCard;
  return {
   title: "Bank Liquidity",
   currency: cash.currency,
   bankCount: cash.bankCount,
   balanceDisplay: cash.balanceDisplay,
   pendingCount: cash.pendingCount,
   unknownCount: cash.unknownCount,
   groups: donut.groups,
   hasDonutData: donut.hasDonutData,
   centerLabel: donut.centerLabel,
   centerValue: donut.centerValue,
   centerSub: donut.centerSub,
  };
 }

 openTreasuryKpi(action) {
  if (this.state.demo) return;
  if (action === "sales") return this.openHeroSales();
  if (action === "payables") return this.openSupplierPayables();
  return this.openHeroReport();
 }

 openBankFromDonut(grp) {
  if (this.state.demo || !grp?.bankId) return;
  return this.open(grp.bankId, "view");
 }

 // === ROW 2: FINANCIAL HEALTH (Segmented Semi-Circle Arc Gauge) & BRANCH PERFORMANCE HEATMAP ===
 get financialHealthGauge() {
  const h = this.activeHero?.health;
  const hasData = Boolean(h?.available);
  const defs = [
   { key: "cogs", label: "COGS Cost", pct: hasData ? Number(h.cogs_pct || 0) : 0, display: hasData ? this.moneyLabel(h.cogs_display || "—") : "—", start: "#F59E0B", end: "#FB923C", dot: "#F59E0B", target: "≤ 35%" },
   { key: "labor", label: "Labor Cost", pct: hasData ? Number(h.labor_pct || 0) : 0, display: hasData ? this.moneyLabel(h.labor_display || "—") : "—", start: "#0284C7", end: "#38BDF8", dot: "#0EA5E9", target: "≤ 15%" },
   { key: "operating", label: "Operating Cost", pct: hasData ? Number(h.operating_pct || 0) : 0, display: hasData ? this.moneyLabel(h.operating_display || "—") : "—", start: "#6366F1", end: "#A78BFA", dot: "#6366F1", target: "≤ 30%" },
   { key: "income", label: "Operating Income", pct: hasData ? Number(h.income_pct || 0) : 0, display: hasData ? this.moneyLabel(h.income_display || "—") : "—", start: "#009B0F", end: "#34D399", dot: "#009B0F", target: "≥ 20%" },
  ];
  const totalNotches = 32;
  const positiveWeights = defs.map(d => Math.max(0, d.pct));
  const weightSum = positiveWeights.reduce((s, v) => s + v, 0);
  // Allocate exact integer notches per segment summing to 32
  const counts = [0, 0, 0, 0];
  if (hasData && weightSum > 0) {
   const exact = positiveWeights.map(w => (w / weightSum) * totalNotches);
   let used = 0;
   exact.forEach((v, i) => {
    counts[i] = positiveWeights[i] > 0 ? Math.max(1, Math.floor(v)) : 0;
    used += counts[i];
   });
   while (used < totalNotches) {
    let best = 0;
    let bestRem = -1;
    exact.forEach((v, i) => {
     const rem = v - counts[i];
     if (positiveWeights[i] > 0 && rem > bestRem) { bestRem = rem; best = i; }
    });
    counts[best] += 1;
    used += 1;
   }
   while (used > totalNotches) {
    let best = 0;
    let maxC = 0;
    counts.forEach((c, i) => { if (c > maxC) { maxC = c; best = i; } });
    counts[best] -= 1;
    used -= 1;
   }
  }
  const notches = [];
  let cursor = 0;
  const hovered = this.state.hoveredHealth;
  if (hasData && weightSum > 0) {
   defs.forEach((d, segIdx) => {
    const n = counts[segIdx];
    for (let k = 0; k < n; k++) {
     const deg = -87 + (cursor * (174 / (totalNotches - 1)));
     const t = n > 1 ? k / (n - 1) : 0.5;
     const isActive = hovered === d.key;
     const isDim = Boolean(hovered && hovered !== d.key);
     notches.push({
      idx: cursor,
      key: d.key,
      label: d.label,
      color: lerpHex(d.start, d.end, t),
      transform: `translate(170 164) rotate(${deg.toFixed(2)})`,
      y: isActive ? -138 : -134,
      h: isActive ? 35 : 30,
      opacity: isDim ? 0.24 : 1,
     });
     cursor += 1;
    }
   });
  } else {
   for (let i = 0; i < totalNotches; i++) {
    const deg = -87 + (i * (174 / (totalNotches - 1)));
    notches.push({
     idx: i,
     key: "empty",
     label: "",
     color: "#ECECEB",
     transform: `translate(170 164) rotate(${deg.toFixed(2)})`,
     y: -134,
     h: 30,
     opacity: 1,
    });
   }
  }
  const activeItem = defs.find(d => d.key === hovered) || null;
  const incomePct = defs[3].pct;
  const statusText = !hasData ? "No P&L Activity" : (incomePct >= 20 ? "Healthy" : incomePct >= 10 ? "Watch Margin" : "Tight Margin");
  const statusTone = !hasData ? "muted" : (incomePct >= 20 ? "good" : incomePct >= 10 ? "warn" : "danger");
  return {
   hasData,
   statusText,
   statusTone,
   notches,
   items: defs.map(d => ({
    ...d,
    pctLabel: hasData ? `${d.pct.toFixed(1)}%` : "—",
    isActive: hovered === d.key,
    isDim: Boolean(hovered && hovered !== d.key),
    dotStyle: `background:linear-gradient(135deg,${d.start},${d.end})`,
   })),
   centerValue: activeItem ? `${activeItem.pct.toFixed(1)}%` : (hasData ? `${incomePct.toFixed(1)}%` : "—"),
   centerLabel: activeItem ? activeItem.label : "Operating Income",
   centerSub: activeItem ? activeItem.display : (hasData ? `of ${this.moneyLabel(this.activeHero?.net_sales || "Net Sales")}` : "Apply period with P&L"),
   centerColor: activeItem ? activeItem.dot : (hasData && incomePct < 0 ? "#C62828" : "#009B0F"),
  };
 }

 compactCurrencyShort(amount, currency = "PHP") {
  const sym = currency === "VND" ? "₫" : currency === "PHP" ? "₱" : currency + " ";
  const abs = Math.abs(Number(amount || 0));
  if (abs < 0.01) return "—";
  if (abs >= 1e9) return sym + (amount / 1e9).toFixed(2) + "B";
  if (abs >= 1e6) return sym + (amount / 1e6).toFixed(2) + "M";
  if (abs >= 1e3) return sym + (amount / 1e3).toFixed(0) + "K";
  return sym + Math.round(amount);
 }

 heatTierLowerBetter(val, tStrong, tGood, tWatch) {
  if (val === null || val === undefined) return "h0";
  if (val <= tStrong) return "h4";
  if (val <= tGood) return "h3";
  if (val <= tWatch) return "h2";
  return "h1";
 }

 heatTierHigherBetter(val, tStrong, tGood, tWatch) {
  if (val === null || val === undefined) return "h0";
  if (val >= tStrong) return "h4";
  if (val >= tGood) return "h3";
  if (val >= tWatch) return "h2";
  return "h1";
 }

 get branchHeatmapCard() {
  const raw = this.activeHero?.branch_heatmap || [];
  const cur = this.activeHero?.currency || "PHP";
  const restSales = raw.filter(u => !u.is_cwh).map(u => Number(u.net_sales || 0));
  const maxRestSales = Math.max(...restSales, 1);
  const activeScope = String(this.state.businessScope || "");
  const rows = raw.map(u => {
   const isCwh = Boolean(u.is_cwh);
   const salesNum = Number(u.net_sales || 0);
   const salesRatio = salesNum > 0 ? (isCwh ? 1 : salesNum / maxRestSales) : 0;
   const salesTier = salesNum <= 0 ? "h0" : (salesRatio >= 0.85 ? "h4" : salesRatio >= 0.60 ? "h3" : "h2");
   const cogsTier = isCwh
    ? this.heatTierLowerBetter(u.cogs_pct, 76, 82, 87)
    : this.heatTierLowerBetter(u.cogs_pct, 34, 38, 41);
   const laborTier = isCwh
    ? this.heatTierLowerBetter(u.labor_pct, 8, 12, 16)
    : this.heatTierLowerBetter(u.labor_pct, 13, 16, 19);
   const opexTier = isCwh
    ? this.heatTierLowerBetter(u.operating_pct, 8, 12, 16)
    : this.heatTierLowerBetter(u.operating_pct, 25, 29, 33);
   const marginTier = isCwh
    ? this.heatTierHigherBetter(u.margin_pct, 12, 8, 4)
    : this.heatTierHigherBetter(u.margin_pct, 24, 18, 12);
   const fmtPct = v => (v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`);
   return {
    id: u.id,
    name: u.name,
    isCwh,
    tag: u.tag || (isCwh ? "CWH" : "Restaurant"),
    isFocused: activeScope === String(u.id),
    salesNum,
    salesLabel: salesNum > 0 ? this.compactCurrencyShort(salesNum, cur) : "—",
    salesFull: u.net_sales_display || "—",
    salesTier,
    cogsLabel: fmtPct(u.cogs_pct),
    cogsTitle: `COGS: ${u.cogs_display || "—"}`,
    cogsDisplay: u.cogs_display || "—",
    cogsTier,
    laborLabel: fmtPct(u.labor_pct),
    laborTitle: `Labor: ${u.labor_display || "—"}`,
    laborDisplay: u.labor_display || "—",
    laborTier,
    opexLabel: fmtPct(u.operating_pct),
    opexTitle: `Operating Cost: ${u.operating_display || "—"}`,
    opexDisplay: u.operating_display || "—",
    opexTier,
    marginLabel: fmtPct(u.margin_pct),
    marginTitle: `Operating Income: ${u.ebit_display || "—"}`,
    ebitDisplay: u.ebit_display || "—",
    marginTier,
   };
  });
  const restaurantCount = rows.filter(r => !r.isCwh).length;
  const hasCwh = rows.some(r => r.isCwh);
  const badgeText = hasCwh ? `${restaurantCount} Restaurants + CWH` : `${restaurantCount} Branches`;
  return { rows, cur, badgeText, hasRows: rows.length > 0 };
 }

 exportBranchHeatmapCsv() {
  const hm = this.branchHeatmapCard;
  if (!hm?.rows?.length) return;
  const from = this.activeHero?.date_from || this.state.from || "start";
  const to = this.activeHero?.date_to || this.state.to || "end";
  this.downloadCsv(
   `somot-branch-performance-${from}-to-${to}.csv`,
   ["Unit", "Type", "Net Sales", "COGS %", "COGS", "Labor %", "Labor", "OPEX %", "OPEX", "Margin %", "Operating Income", "Currency"],
   hm.rows.map(r => [r.name, r.tag, r.salesFull, r.cogsLabel, r.cogsDisplay, r.laborLabel, r.laborDisplay, r.opexLabel, r.opexDisplay, r.marginLabel, r.ebitDisplay, hm.cur]),
  );
 }

 focusHeatmapUnit(row) {
  if (this.state.demo || !row?.id) return;
  const next = String(this.state.businessScope) === String(row.id) ? "" : String(row.id);
  this.state.businessScope = next;
  this.load(this.props, { swr: true });
 }

 // === PHASE 2: ACCOUNTING CONTROL CENTER & MULTI-CURRENCY CASH FLOW ===
 get workingCapitalCard() {
  const h = this.activeHero;
  const available = Boolean(h?.available);
  const arCount = Number(h?.pending_collection_count || 0);
  const apCount = Number(h?.supplier_payable_count || 0);
  const overdueCount = Number(h?.supplier_overdue_count || 0);
  const arList = h?.pending_collection_amounts || [];
  const apList = h?.supplier_payable_amounts || [];
  const sameSingleCur = arList.length <= 1 && apList.length <= 1 && (!arList.length || !apList.length || arList[0].currency === apList[0].currency);
  const arVal = sameSingleCur ? Number(arList[0]?.amount || 0) : 0;
  const apVal = sameSingleCur ? Number(apList[0]?.amount || 0) : 0;
  const sumVal = arVal + apVal;
  const arPct = sumVal > 0 ? Math.max(4, Math.round((arVal / sumVal) * 100)) : 0;
  const apPct = sumVal > 0 ? Math.max(4, 100 - arPct) : 0;
  return {
   available,
   hasOverdue: overdueCount > 0,
   statusText: !available ? "Restricted" : (overdueCount > 0 ? `${overdueCount} Overdue` : "On Track"),
   statusTone: !available ? "muted" : (overdueCount > 0 ? "danger" : "good"),
   arValue: available ? this.moneyLabel(h.pending_collections || "—") : "—",
   arSub: arCount ? `${arCount} unreconciled ${arCount === 1 ? "settlement" : "settlements"}` : "All settlements collected",
   apValue: available ? this.moneyLabel(h.supplier_payables || "—") : "—",
   apSub: apCount ? `${apCount} open vendor ${apCount === 1 ? "bill" : "bills"}` : "No open vendor bills",
   overdueValue: available ? this.moneyLabel(h.supplier_overdue || "—") : "—",
   overdueSub: overdueCount ? `${overdueCount} ${overdueCount === 1 ? "bill" : "bills"} past due date` : "No overdue payables",
   showBar: available && sameSingleCur && sumVal > 0,
   arPct,
   apPct,
   arStyle: `width:${arPct}%`,
   apStyle: `width:${apPct}%`,
  };
 }

 get reconciliationCard() {
  const rows = this.activeData?.rows || [];
  const totals = this.activeData?.totals || [];
  const totalBanks = rows.length;
  const pendingRows = rows.filter(r => Number(r.pending || 0) > 0);
  const unreconciledCount = rows.reduce((s, r) => s + Number(r.pending || 0), 0);
  const gapRows = rows.filter(r => this.hasBalanceGap(r));
  const missingCount = totals.reduce((s, t) => s + Number(t.unknown || 0), 0);
  const cleanBanks = rows.filter(r => Number(r.pending || 0) === 0 && !this.hasBalanceGap(r) && Boolean(r.balance)).length;
  const healthPct = totalBanks > 0 ? Math.round((cleanBanks / totalBanks) * 100) : 100;
  const isBalanced = unreconciledCount === 0 && gapRows.length === 0 && missingCount === 0;
  return {
   totalBanks,
   cleanBanks,
   healthPct,
   barStyle: `width:${healthPct}%`,
   isBalanced,
   statusText: isBalanced ? "Balanced" : "Action Needed",
   statusTone: isBalanced ? "good" : "warn",
   unreconciledCount,
   pendingBankCount: pendingRows.length,
   unreconciledSub: pendingRows.length ? `${pendingRows.length} ${pendingRows.length === 1 ? "bank" : "banks"} awaiting match` : "All statement lines matched",
   gapCount: gapRows.length,
   gapLabel: gapRows.length ? `${gapRows.length} ${gapRows.length === 1 ? "Discrepancy" : "Discrepancies"}` : "All Matched",
   gapSub: gapRows.length ? gapRows.slice(0, 2).map(r => this.bankShortName(r.name)).join(", ") : "Statement matches GL ledger",
   missingCount,
   missingLabel: missingCount ? `${missingCount} Missing` : "Complete",
   missingSub: missingCount ? (this.missingOpening || `${missingCount} banks need opening balance`) : "All opening balances recorded",
  };
 }

 get closingChecklistCard() {
  const h = this.activeHero;
  const rows = this.activeData?.rows || [];
  const pendingSources = Number(h?.pending_sources || 0);
  const draftBills = Number(h?.draft_bills || 0);
  const reviewNotesCount = Number(h?.review_count || 0);
  const firstNote = (h?.review_notes && h.review_notes[0]) || "No P&L audit exceptions";
  const reviewCount = pendingSources + draftBills + reviewNotesCount;
  const reconcileRows = rows
   .filter(r => Number(r.pending || 0) > 0)
   .sort((a, b) => Number(b.pending || 0) - Number(a.pending || 0))
   .slice(0, 4)
   .map(r => ({
    id: r.id,
    name: this.bankDisplayName(r),
    sub: `${r.currency}${r.company ? " · " + r.company : ""}`,
    pending: Number(r.pending || 0),
   }));
  const reconcileCount = rows.filter(r => Number(r.pending || 0) > 0).length;
  const totalIssues = reviewCount + reconcileCount;
  return {
   tab: this.state.attentionTab || "review",
   reviewCount,
   reconcileCount,
   totalIssues,
   isReady: totalIssues === 0,
   footerLabel: totalIssues === 0 ? "Ready for period close" : `${totalIssues} open ${totalIssues === 1 ? "item" : "items"} before close`,
   reviewRows: [
    { key: "sources", label: "Sales Sources to Confirm", sub: pendingSources ? "Daily POS / delivery sales unconfirmed" : "All sales sources confirmed", count: pendingSources, action: "sales" },
    { key: "drafts", label: "Draft Vendor Bills", sub: draftBills ? "Unposted bills in selected period" : "No draft bills remaining", count: draftBills, action: "bills" },
    { key: "notes", label: "P&L Review Notes", sub: reviewNotesCount ? firstNote : "Management P&L checks passed", count: reviewNotesCount, action: "pnl" },
   ],
   reconcileRows,
  };
 }

 setAttentionTab(tab) {
  this.state.attentionTab = tab;
 }

 openChecklistAction(action) {
  if (this.state.demo) return;
  if (action === "sales") return this.openHeroSales();
  if (action === "bills") return this.openExpenseBills(false);
  return this.openHeroReport();
 }

 reconcileTopPendingBank() {
  const top = (this.activeData?.rows || []).find(r => Number(r.pending || 0) > 0);
  if (top && !this.state.demo) return this.open(top.id, "reconcile");
  return this.reviewBanks();
 }

 get currencyCashFlowRows() {
  const totals = this.activeData?.totals || [];
  const rows = this.activeData?.rows || [];
  const sel = this.selectedBankBalance;
  const selectedId = sel ? String(sel.id) : "";
  return totals.map(t => {
   const curRows = rows.filter(r => r.currency === t.currency);
   const accountsCount = t.accounts !== undefined ? t.accounts : curRows.length;
   const netAmt = Number(t.net_amount || 0);
   const netPrefix = netAmt > 0 ? "+" : "";
   const inAmt = Math.max(0, Number(t.inflow_amount || 0));
   const outAmt = Math.max(0, Number(t.outflow_amount || 0));
   const flowTotal = inAmt + outAmt;
   const inPct = flowTotal > 0 ? Math.max(4, Math.min(96, Math.round((inAmt / flowTotal) * 100))) : 50;
   const outPct = flowTotal > 0 ? Math.max(4, 100 - inPct) : 50;
   const gapCount = t.gap_count !== undefined ? t.gap_count : curRows.filter(r => this.hasBalanceGap(r)).length;
   const flagFile = t.currency === "PHP" ? "philippines" : t.currency === "VND" ? "vietnam" : "";
   return {
    id: t.id,
    currency: t.currency,
    isSelected: String(t.id) === selectedId,
    hasFlag: Boolean(flagFile),
    flagStyle: flagFile ? `background-image:url(/somot_theme/static/src/img/flags/${flagFile}.png)` : "",
    accountsCount,
    accountsLabel: `${accountsCount} ${accountsCount === 1 ? "bank" : "banks"}`,
    balanceDisplay: t.balance_known ? this.moneyLabel(t.balance) : "—",
    unknownCount: Number(t.unknown || 0),
    ledgerDisplay: t.ledger_balance ? this.moneyLabel(t.ledger_balance) : "—",
    inflowDisplay: this.moneyLabel(t.inflow),
    outflowDisplay: this.moneyLabel(t.outflow),
    hasFlowBar: flowTotal > 0,
    inBarStyle: `width:${inPct}%`,
    outBarStyle: `width:${outPct}%`,
    inPct,
    outPct,
    netDisplay: netPrefix + this.moneyLabel(t.net),
    netPositive: netAmt >= 0,
    netZero: Math.abs(netAmt) < 0.01,
    pending: Number(t.pending || 0),
    hasPending: Number(t.pending || 0) > 0,
    hasGap: gapCount > 0,
    gapCount,
   };
  });
 }

 get hasActiveCashFilter() {
  return Boolean(this.state.journal || this.state.currency);
 }

 onCashFilterChange() {
  if (this.state.demo) return;
  this.load(this.props, { swr: true });
 }

 clearCashFilters() {
  this.state.journal = "";
  this.state.currency = "";
  if (!this.state.demo) this.load(this.props, { swr: true });
 }

 // === PHASE 3: BANK ACCOUNTS DIRECTORY & FILTERED RECENT TRANSACTIONS ===
 get bankCurrencyTabs() {
  const rows = this.activeData?.rows || [];
  const curs = [...new Set(rows.map(r => r.currency).filter(Boolean))];
  const active = this.state.bankTableCurrency || "";
  const tabs = [{ key: "", label: "All", count: rows.length, isActive: active === "" }];
  for (const cur of curs) {
   tabs.push({ key: cur, label: cur, count: rows.filter(r => r.currency === cur).length, isActive: active === cur });
  }
  return tabs;
 }

 get bankAttentionCount() {
  return (this.activeData?.rows || []).filter(r => Number(r.pending || 0) > 0 || this.hasBalanceGap(r) || !r.balance).length;
 }

 setBankTableCurrency(cur) {
  this.state.txPage = 1;
  this.state.bankTableCurrency = cur;
 }

 toggleBankAttention() {
  this.state.bankOnlyAttention = !this.state.bankOnlyAttention;
 }

 bankMaskAccount(acc) {
  const clean = String(acc || "").replace(/\s+/g, "");
  if (clean.length < 4) return clean;
  return "···· " + clean.slice(-4);
 }

 bankMonogram(row) {
  const key = row.logo || this.bankBadgeKey(row.name);
  return { bpi: "BPI", bdo: "BDO", pnb: "PNB", gcash: "GC", tpbank: "TPB" }[key] || String(row.name || "BK").slice(0, 2).toUpperCase();
 }

 bankLogoUrl(row) {
  const key = row.logo || this.bankBadgeKey(row.name);
  const valid = ["bpi", "bdo", "pnb", "gcash", "tpbank"];
  return valid.includes(key) ? `/somot_cash_dashboard/static/img/${key}.png` : "";
 }

 bankCutoutUrl(row) {
  const key = row.logo || this.bankBadgeKey(row.name);
  const valid = ["bpi", "bdo", "pnb", "gcash", "tpbank"];
  return valid.includes(key) ? `/somot_cash_dashboard/static/img/${key}_cutout.png` : "";
 }

 bankCardDigits(acc) {
  const clean = String(acc || "").replace(/[^0-9A-Za-z]/g, "");
  const last4 = clean.length >= 4 ? clean.slice(-4) : "0000";
  return `••••  ••••  ••••  ${last4}`;
 }

 bankLast4(row) {
  const numDigits = String(row.account_number || "").replace(/\D+/g, "");
  if (numDigits.length >= 4) return numDigits.slice(-4);
  const labelMatch = String(row.account_label || row.name || "").match(/\b(\d{4})\b/);
  if (labelMatch) return labelMatch[1];
  return row.currency || "";
 }

 bankCardShortLabel(row) {
  const short = this.bankShortName(row.name);
  const full = String(this.bankDisplayName(row) || row.name || "").trim();
  let rest = full;
  if (short && full.toLowerCase().startsWith(short.toLowerCase())) {
   rest = full.slice(short.length).replace(/^[\s\-—–:·/]+/, "").trim();
  }
  if (!rest || rest.toLowerCase() === short.toLowerCase()) {
   const comp = String(row.company || "").replace(/^So\s*Mot\s*[-—–:]?\s*/i, "").trim();
   if (comp) return comp;
   const digits = String(row.account_number || "").replace(/[^0-9A-Za-z]/g, "");
   return digits.length >= 4 ? `••${digits.slice(-4)}` : (row.currency || "Account");
  }
  return rest;
 }

 get filteredBankRows() {
  let rows = this.activeData?.rows || [];
  if (this.state.bankTableCurrency) {
   rows = rows.filter(r => r.currency === this.state.bankTableCurrency);
  }
  if (this.state.bankOnlyAttention) {
   rows = rows.filter(r => Number(r.pending || 0) > 0 || this.hasBalanceGap(r) || !r.balance);
  }
  const activeId = String(this.state.selectedBankId || "");
  const matchedActive = rows.some(r => String(r.id) === activeId);
  const resolvedId = matchedActive ? activeId : (rows[0] ? String(rows[0].id) : "");
  return rows.map(row => {
   const hasGap = this.hasBalanceGap(row);
   const hasBalance = Boolean(row.balance);
   const hasLedger = Boolean(row.ledger_balance);
   const isMatched = hasBalance && hasLedger && !hasGap;
   const gapAmt = Number(row.gap_amount || 0);
   const gapPrefix = gapAmt > 0 ? "+" : "";
   const maskedAcc = this.bankMaskAccount(row.account_number);
   const metaParts = [row.currency];
   if (row.company) metaParts.push(row.company);
   if (maskedAcc) metaParts.push(maskedAcc);
   const pendingNum = Number(row.pending || 0);
   const inAmt = Math.max(0, Number(row.inflow_amount || 0));
   const outAmt = Math.max(0, Number(row.outflow_amount || 0));
   const flowSum = inAmt + outAmt;
   const inPct = flowSum > 0 ? Math.max(6, Math.min(94, Math.round((inAmt / flowSum) * 100))) : 50;
   const outPct = flowSum > 0 ? Math.max(6, 100 - inPct) : 50;
   const flagFile = row.currency === "PHP" ? "philippines" : row.currency === "VND" ? "vietnam" : "";
   return {
    ...row,
    displayName: this.bankDisplayName(row),
    shortName: this.bankShortName(row.name),
    cardShortLabel: this.bankCardShortLabel(row),
    last4: this.bankLast4(row),
    monogram: this.bankMonogram(row),
    logoUrl: this.bankLogoUrl(row),
    cutoutUrl: this.bankCutoutUrl(row),
    badgeTone: row.logo || this.bankBadgeKey(row.name),
    cardDigits: this.bankCardDigits(row.account_number),
    holderName: row.account_holder || row.company || "So Mot Treasury",
    flagStyle: flagFile ? `background-image:url(/somot_theme/static/src/img/flags/${flagFile}.png)` : "",
    hasFlag: Boolean(flagFile),
    metaText: metaParts.join(" · "),
    hasBalance,
    balanceDisplay: hasBalance ? this.moneyLabel(row.balance) : "—",
    balanceDateLabel: row.balance_date ? `As of ${this.flowDate(row.balance_date)}` : "No opening statement",
    ledgerDisplay: hasLedger ? this.moneyLabel(row.ledger_balance) : "—",
    hasGap,
    isMatched,
    gapDisplay: hasGap ? (gapPrefix + this.moneyLabel(row.balance_gap)) : (isMatched ? "Matched" : "—"),
    inflowDisplay: this.moneyLabel(row.inflow),
    outflowDisplay: this.moneyLabel(row.outflow),
    hasFlowBar: flowSum > 0,
    inBarStyle: `width:${inPct}%`,
    outBarStyle: `width:${outPct}%`,
    pendingNum,
    hasPending: pendingNum > 0,
    isSelected: String(row.id) === resolvedId,
   };
  });
 }

 get selectedBankCard() {
  const rows = this.filteredBankRows;
  return rows.find(r => r.isSelected) || rows[0] || null;
 }

 selectBankCard(row) {
  if (!row) return;
  this.state.selectedBankId = String(row.id);
  this.state.txPage = 1;
 }

 onCardTiltMove(ev) {
  const el = ev.currentTarget;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const nx = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
  el.style.setProperty("--tilt-rx", `${(-ny * 10.5).toFixed(2)}deg`);
  el.style.setProperty("--tilt-ry", `${(nx * 11.5).toFixed(2)}deg`);
  el.style.setProperty("--tilt-gx", `${(((nx + 1) / 2) * 100).toFixed(1)}%`);
  el.style.setProperty("--tilt-gy", `${(((ny + 1) / 2) * 100).toFixed(1)}%`);
  el.style.setProperty("--tilt-px", nx.toFixed(3));
  el.style.setProperty("--tilt-py", ny.toFixed(3));
  el.classList.add("is-tilting");
 }

 onCardTiltLeave(ev) {
  const el = ev.currentTarget;
  if (!el) return;
  el.classList.remove("is-tilting");
  el.style.setProperty("--tilt-rx", "0deg");
  el.style.setProperty("--tilt-ry", "0deg");
  el.style.setProperty("--tilt-px", "0");
  el.style.setProperty("--tilt-py", "0");
 }

 get recentTransactionGrid() {
  const account = this.selectedBankCard;
  const { txFilter, txQuery, txSortKey, txSortDirection, txPage } = this.state;
  const terms = txQuery.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const rows = (this.activeData?.recent || []).filter(tx => {
   if (!account || String(tx.journal_id) !== String(account.id)) return false;
   if (txFilter === "in" && !tx.incoming || txFilter === "out" && tx.incoming) return false;
   const text = [tx.date, tx.label, tx.partner].join(" ").toLocaleLowerCase();
   return terms.every(term => text.includes(term));
  });
  const direction = txSortDirection === "descending" ? -1 : 1;
  rows.sort((a, b) => direction * (txSortKey === "amount_num"
   ? a.amount_num - b.amount_num
   : String(a[txSortKey] || "").localeCompare(String(b[txSortKey] || ""), undefined, { numeric: true })));
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(txPage, pageCount);
  const offset = (page - 1) * pageSize;
  const directionLabel = { all: "All", in: "Money In", out: "Money Out" }[txFilter] || "All";
  const filterChips = txFilter !== "all"
   ? [{ key: "dir", label: directionLabel, onRemove: () => this.setTxFilter("all") }]
   : [];
  return {
   page, pageCount, count: rows.length, first: rows.length ? offset + 1 : 0,
   last: Math.min(offset + pageSize, rows.length),
   directionLabel,
   activeFilterBadge: filterChips.length,
   filterChips,
   allMatchedRows: rows,
   rows: rows.slice(offset, offset + pageSize).map(tx => ({ ...tx, dateLabel: this.flowDate(tx.date) })),
  };
 }

 exportBankTransactionsCsv() {
  const grid = this.recentTransactionGrid;
  const rows = grid.allMatchedRows || [];
  if (!rows.length) return;
  const bank = this.selectedBankCard;
  const bankSlug = String(bank?.shortName || "bank").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const from = this.activeData?.date_from || this.state.from || "start";
  const to = this.activeData?.date_to || this.state.to || "end";
  this.downloadCsv(
   `somot-bank-tx-${bankSlug}-${from}-to-${to}.csv`,
   ["Date", "Bank", "Description", "Partner", "Direction", "Currency", "Amount"],
   rows.map(tx => [tx.date, tx.bank || bank?.displayName || "", tx.label, tx.partner || "", tx.incoming ? "In" : "Out", tx.currency || bank?.currency || "", tx.amount_num]),
  );
 }

 setTxFilter(mode) {
  this.state.txFilter = mode;
  this.state.txPage = 1;
 }

 setTxQuery(query) {
  this.state.txQuery = query;
  this.state.txPage = 1;
 }

 clearRecentTransactionFilters() {
  this.setTxQuery("");
  this.setTxFilter("all");
 }

 sortRecentTransactions(key, direction) {
  this.state.txSortKey = key;
  this.state.txSortDirection = direction;
  this.state.txPage = 1;
 }

 previewBankTransaction(transaction, event) {
  if (event.currentTarget.tagName === "TR") {
   event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
  }
  this.state.bankTransactionPreview = transaction;
 }

 closeBankTransactionPreview() {
  this.bankTransactionDialog.el?.close();
  this.state.bankTransactionPreview = null;
 }

 async openBankTransactionPreviewDetails() {
  const transaction = this.state.bankTransactionPreview;
  if (!transaction) return;
  this.closeBankTransactionPreview();
  await this.openRecentTransaction(transaction);
 }

 async setExpenseMode(mode) {
  this.state.expenseMode = mode;
  this.state.expensePage = 1;
  this.state.expandedColumns = [];
  if (this.state.demo) return;
  const seq = (this.boardRequest || 0) + 1;
  this.boardRequest = seq;
  this.state.boardBusy = true;
  try {
   const board = await this.orm.call("account.journal", "somot_expense_workspace", [], { date_from: this.state.hero?.date_from || this.state.data?.date_from, date_to: this.state.hero?.date_to || this.state.data?.date_to, scope_id: this.state.businessScope || false, mode, context: this.props.context });
   if (seq === this.boardRequest) this.state.board = board;
  } finally {
   if (seq === this.boardRequest) this.state.boardBusy = false;
  }
 }

 selectExpenseGroup(key) {
  this.state.expenseGroup = this.state.expenseGroup === key ? "" : key;
  this.state.expensePage = 1;
 }

 setExpenseCurrency(code) {
  this.state.expenseCurrency = code || "";
  this.state.expensePage = 1;
 }

 setExpenseQuery(query) {
  this.state.expenseQuery = query;
  this.state.expensePage = 1;
 }

 setExpenseColumnFilter(key, value) {
  this.state.expenseColumnFilters[key] = value;
  this.state.expensePage = 1;
 }

 clearExpenseColumnFilters() {
  this.state.expenseColumnFilters = { unit: "", category: "", statusLabel: "" };
  this.state.expensePage = 1;
 }

 sortExpenseDesk(key, direction) {
  this.state.expenseSortKey = key;
  this.state.expenseSortDirection = direction;
  this.state.expensePage = 1;
 }

 detectExpenseItemCurrency(item) {
  if (item?.currency) return String(item.currency).toUpperCase();
  const raw = String(item?.amount || "");
  if (raw.includes("₱") || /\bPHP\b/i.test(raw)) return "PHP";
  if (raw.includes("₫") || /\bVND\b/i.test(raw)) return "VND";
  if (raw.includes("$") || /\bUSD\b/i.test(raw)) return "USD";
  return "";
 }

 expenseGroupIcon(key) {
  const map = {
   purchases: "/somot_theme/static/src/img/glass/purchase-order.png",
   operating: "/somot_theme/static/src/img/glass/billing.png",
   petty: "/somot_theme/static/src/img/glass/banknotes.png",
   sales: "/somot_theme/static/src/img/glass/bar-chart.png",
  };
  return map[key] || "/somot_theme/static/src/img/glass/billing.png";
 }

 get expenseDesk() {
  const b = this.activeBoard;
  if (!b) return null;
  const groups = (b.groups || []).filter(g => g.available !== false);
  const mode = this.state.expenseMode || b.mode || "needs_action";
  const selectedKey = this.state.expenseGroup || "";

  const curSet = new Set();
  for (const g of groups) {
   for (const m of (g.money || [])) {
    if (m.currency) curSet.add(String(m.currency).toUpperCase());
   }
   for (const code of Object.keys(g.currency_counts || {})) {
    if (code) curSet.add(String(code).toUpperCase());
   }
   for (const item of (g.items || [])) {
    const code = this.detectExpenseItemCurrency(item);
    if (code) curSet.add(code);
   }
  }
  const curRank = c => (c === "PHP" ? 0 : c === "VND" ? 1 : c === "USD" ? 2 : 9);
  const currencyList = [...curSet].sort((a, bCur) => (curRank(a) - curRank(bCur)) || a.localeCompare(bCur));
  const hasMultiCurrency = currencyList.length > 1;
  const activeCurrency = hasMultiCurrency
   ? (currencyList.includes(this.state.expenseCurrency) ? this.state.expenseCurrency : currencyList[0])
   : (currencyList[0] || "");
  const currencies = currencyList.map(code => ({ code, isActive: code === activeCurrency }));

  const tiles = groups.map(g => {
   const rawItems = g.items || [];
   const scopedItems = hasMultiCurrency
    ? rawItems.filter(i => this.detectExpenseItemCurrency(i) === activeCurrency)
    : rawItems;
   const modeItems = this.state.demo
    ? (mode === "needs_action" ? scopedItems.filter(i => i.needs_action) : scopedItems)
    : scopedItems;
   const moneyRows = (g.money || []).map(m => ({
    currency: String(m.currency || "").toUpperCase(),
    display: this.moneyLabel(m.display),
    label: this.expenseMoneyLabel(m.label),
   }));
   const activeMoney = activeCurrency
    ? (moneyRows.find(m => m.currency === activeCurrency) || null)
    : (moneyRows[0] || null);

   let needsCount = Number(g.needs_count || 0);
   let allCount = Number(g.all_count || 0);
   if (hasMultiCurrency && activeCurrency) {
    if (g.currency_counts) {
     const cc = g.currency_counts[activeCurrency];
     needsCount = Number(cc?.needs || 0);
     allCount = Number(cc?.all || 0);
    } else {
     allCount = scopedItems.length;
     needsCount = scopedItems.filter(i => i.needs_action).length;
    }
   }

   return {
    key: g.key,
    title: g.title,
    shortLabel: this.expenseGroupLabel(g.key),
    iconUrl: this.expenseGroupIcon(g.key),
    description: g.description,
    moneyRows,
    primaryDisplay: activeMoney ? activeMoney.display : "",
    hasMoney: Boolean(activeMoney),
    basisLabel: activeMoney ? activeMoney.label : this.expenseGroupMoneyLabel(g.key),
    needsCount,
    allCount,
    activeCount: modeItems.length,
    hasNeeds: needsCount > 0,
    isActive: selectedKey === g.key,
   };
  });

  const totalNeedsCount = tiles.reduce((s, t) => s + t.needsCount, 0);
  const totalAllCount = tiles.reduce((s, t) => s + t.allCount, 0);

  const groupTabs = [
   { key: "", label: "All", count: mode === "needs_action" ? totalNeedsCount : totalAllCount, isActive: selectedKey === "" },
   ...tiles.map(t => ({ key: t.key, label: t.shortLabel, count: t.activeCount, isActive: t.isActive })),
  ];

  const rows = [];
  for (const g of groups) {
   if (selectedKey && g.key !== selectedKey) continue;
   const rawItems = g.items || [];
   const curItems = hasMultiCurrency
    ? rawItems.filter(i => this.detectExpenseItemCurrency(i) === activeCurrency)
    : rawItems;
   const list = this.state.demo
    ? (mode === "needs_action" ? curItems.filter(i => i.needs_action) : curItems)
    : curItems;
   for (const item of list) {
    const dueLabel = item.due ? `Due ${this.flowDate(item.due)}` : this.flowDate(item.date);
    rows.push({
     key: `${g.key}-${item.key}`,
     groupKey: g.key,
     groupLabel: this.expenseGroupLabel(g.key),
     title: item.title,
     reference: item.reference || "",
     unit: item.unit || "—",
     category: item.category || g.title,
     detail: item.detail || "",
     amountDisplay: this.moneyLabel(item.amount),
     basisLabel: this.expenseBasisLabel(item),
     statusLabel: this.expenseStatusLabel(item),
     tone: item.tone || "scheduled",
     dateDisplay: dueLabel || "—",
     dateTitle: item.due ? `Due ${item.due} · Date ${item.date}` : (item.date || ""),
     isDueUrgent: item.tone === "urgent",
     billCount: Number(item.bill_count || 1),
     isGrouped: Number(item.bill_count || 1) > 1,
     raw: item,
    });
   }
  }
  rows.sort((a, b) => (a.raw.priority - b.raw.priority) || String(a.raw.due || a.raw.date || "").localeCompare(String(b.raw.due || b.raw.date || "")));
  const filters = Object.entries(this.state.expenseColumnFilters);
  const activeFilters = filters.filter(([, selected]) => selected);
  const columnFilters = Object.fromEntries(filters.map(([key, selected]) => {
   const options = new Set(rows.map(row => row[key]).filter(Boolean));
   if (selected) options.add(selected);
   return [key, { selected, options: [...options].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) }];
  }));
  const searchTerms = this.state.expenseQuery.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const shownRows = rows.filter(row => {
   if (!activeFilters.every(([key, selected]) => row[key] === selected)) return false;
   if (!searchTerms.length) return true;
   const text = [row.title, row.reference, row.detail, row.unit, row.category, row.statusLabel].join(" ").toLocaleLowerCase();
   return searchTerms.every(term => text.includes(term));
  });
  const sortKey = this.state.expenseSortKey;
  if (sortKey) {
   const direction = this.state.expenseSortDirection === "descending" ? -1 : 1;
   const value = row => sortKey === "date" ? row.raw.due || row.raw.date || "" : row[sortKey] || "";
   shownRows.sort((a, b) => direction * String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true }));
  }
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(shownRows.length / pageSize));
  const page = Math.min(this.state.expensePage, pageCount);
  const pageOffset = (page - 1) * pageSize;

  const activeGroupTab = groupTabs.find(g => g.isActive);
  const deskFilterChips = [];
  if (mode === "all") {
   deskFilterChips.push({
    key: "mode",
    label: "All Items",
    onRemove: () => this.setExpenseMode("needs_action"),
   });
  }
  if (this.state.expenseGroup && activeGroupTab) {
   deskFilterChips.push({
    key: "group",
    label: activeGroupTab.label,
    onRemove: () => { this.state.expenseGroup = ""; this.state.expensePage = 1; },
   });
  }
  if (this.state.expenseColumnFilters.unit) {
   deskFilterChips.push({
    key: "unit",
    label: `Unit: ${this.state.expenseColumnFilters.unit}`,
    onRemove: () => this.setExpenseColumnFilter("unit", ""),
   });
  }
  if (this.state.expenseColumnFilters.category) {
   deskFilterChips.push({
    key: "category",
    label: `Category: ${this.state.expenseColumnFilters.category}`,
    onRemove: () => this.setExpenseColumnFilter("category", ""),
   });
  }
  if (this.state.expenseColumnFilters.statusLabel) {
   deskFilterChips.push({
    key: "statusLabel",
    label: `Status: ${this.state.expenseColumnFilters.statusLabel}`,
    onRemove: () => this.setExpenseColumnFilter("statusLabel", ""),
   });
  }
  const activeFilterBadge = deskFilterChips.length;
  return {
   available: groups.length > 0,
   scopeName: b.scope_name || "",
   mode,
   modeLabel: mode === "needs_action" ? "Needs Action" : "All Items",
   currencies,
   activeCurrency,
   hasMultiCurrency,
   canViewBills: Boolean(b.can_view_bills),
   canCreateBill: Boolean(b.can_create_bill),
   totalNeedsCount,
   totalAllCount,
   tiles,
   groupTabs,
   activeGroupLabel: activeGroupTab ? activeGroupTab.label : "All",
   columnFilters,
   activeColumnFilterCount: activeFilters.length,
   activeFilterBadge,
   filterChips: deskFilterChips,
   hasAnyFilter: Boolean(deskFilterChips.length || this.state.expenseQuery.trim()),
   allMatchedRows: shownRows,
   rows: shownRows.slice(pageOffset, pageOffset + pageSize),
   rowCount: rows.length,
   matchedCount: shownRows.length,
   page, pageCount,
   firstRow: shownRows.length ? pageOffset + 1 : 0,
   lastRow: Math.min(pageOffset + pageSize, shownRows.length),
  };
 }

 clearAllExpenseFilters() {
  this.state.expenseGroup = "";
  this.state.expenseQuery = "";
  this.state.expenseColumnFilters = { unit: "", category: "", statusLabel: "" };
  this.state.expensePage = 1;
  if (this.state.expenseMode === "all") {
   this.setExpenseMode("needs_action");
  }
 }

 exportExpenseDeskCsv() {
  const desk = this.expenseDesk;
  const rows = desk?.allMatchedRows || [];
  if (!rows.length) return;
  const from = this.state.from || "start";
  const to = this.state.to || "end";
  this.downloadCsv(
   `somot-expense-desk-${desk.activeCurrency || "all"}-${from}-to-${to}.csv`,
   ["Document / Supplier", "Reference", "Unit", "Group", "Category", "Status", "Date / Due", "Basis", "Amount", "Currency"],
   rows.map(r => [r.title, r.reference, r.unit, r.groupLabel, r.category, r.statusLabel, r.raw?.due || r.raw?.date || r.dateDisplay, r.basisLabel, r.amountDisplay, desk.activeCurrency || ""]),
  );
 }

 get expenseMoneyRows() { return Math.max(1, ...(this.state.board?.groups || []).map(g => g.money.length)); }
 expenseMoneyLabel(label) { return { "Open payables": "Open Payables", "Awaiting settlement": "To Settle", "Source costs · confirmed": "Confirmed Costs" }[label] || label; }
 expenseGroupMoneyLabel(key) { return key === "petty" ? "To Settle" : key === "sales" ? "Confirmed Costs" : "Open Payables"; }
 expenseGroupLabel(key) { return { purchases: "Purchases", operating: "Operations", petty: "Petty Cash", sales: "Sales & Marketing" }[key] || key; }
 expenseStatusLabel(item) { return { "Not due": "Not Due", "Due today": "Due Today", "Missing document": "Missing Doc", "Review due date": "Check Due Date", "Awaiting payment": "Unpaid", "Awaiting confirmation": "To Confirm", "Payment in progress": "In Payment", "Awaiting approval": "To Approve", "Awaiting replenishment": "To Replenish", "Bank settlement": "To Settle", "Source changed": "Changed", "Return to correct": "Returned", "Confirmation access required": "Access Required", "Review source": "To Review", "Review draft": "Draft", "Partially paid": "Partial", "Ready to submit": "Draft" }[item.status] || item.status; }
 expenseBasisLabel(item) { return { "Outstanding": "Due", "Available credit": "Credit", "Bill total": "Bill Total", "Credit note total": "Credit Total", "Settlement balance": "To Settle", "Expense batch total": "Batch Total", "Source costs — confirmed": "Confirmed", "Source cost estimate": "Estimate" }[item.basis] || item.basis; }
 visibleExpenseItems(group) { return this.state.expandedColumns.includes(group.key) ? group.items : group.items.slice(0, 3); }
 toggleExpenseGroup(key) { this.state.expandedColumns = this.state.expandedColumns.includes(key) ? this.state.expandedColumns.filter(k => k !== key) : [...this.state.expandedColumns, key]; }

 previewExpenseItem(item, event) {
  if (event.currentTarget.tagName === "TR") {
   event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
  }
  this.state.expensePreview = item;
  const raw = item.raw;
  if (!this.state.demo && raw.model === "account.move" && ["in_invoice", "in_refund"].includes(raw.move_type)) {
   const ids = raw.bill_ids?.length ? raw.bill_ids : [raw.id];
   this.state.expensePreviewInvoice = { ids, index: 0, record: null, lines: [], busy: false, error: false };
   void this.loadExpensePreviewInvoice(0);
  }
 }

 async loadExpensePreviewInvoice(index) {
  const preview = this.state.expensePreviewInvoice;
  const id = preview?.ids[index];
  if (!id) return;
  const request = this.expensePreviewInvoiceRequest = (this.expensePreviewInvoiceRequest || 0) + 1;
  Object.assign(preview, { index, busy: true, error: false, record: null, lines: [] });
  const context = this.props.context;
  try {
   const [bill] = await this.orm.read("account.move", [id], [
    "name", "ref", "invoice_date", "currency_id", "invoice_line_ids", "amount_untaxed", "amount_tax", "amount_total",
   ], { context });
   if (request !== this.expensePreviewInvoiceRequest) return;
   if (!bill) throw new Error("Invoice unavailable");
   const lines = bill.invoice_line_ids.length ? await this.orm.read("account.move.line", bill.invoice_line_ids, [
    "name", "quantity", "product_uom_id", "price_unit", "discount", "price_subtotal", "display_type", "sequence",
   ], { context }) : [];
   if (request !== this.expensePreviewInvoiceRequest) return;
   const money = amount => formatCurrency(amount, bill.currency_id[0]);
   preview.record = {
    name: bill.name !== "/" ? bill.name : "Draft bill",
    reference: bill.ref, date: bill.invoice_date ? this.flowDate(bill.invoice_date) : "",
    subtotal: money(bill.amount_untaxed), tax: money(bill.amount_tax), total: money(bill.amount_total),
   };
   preview.lines = lines.sort((a, b) => a.sequence - b.sequence || a.id - b.id).map(line => ({
    id: line.id, name: line.name, quantity: line.quantity, unit: line.product_uom_id?.[1],
    price: money(line.price_unit), discount: line.discount, subtotal: money(line.price_subtotal),
    isText: ["line_section", "line_subsection", "line_note"].includes(line.display_type),
    isNote: line.display_type === "line_note",
   }));
  } catch {
   if (request === this.expensePreviewInvoiceRequest) preview.error = true;
  } finally {
   if (request === this.expensePreviewInvoiceRequest) preview.busy = false;
  }
 }

 closeExpensePreview() {
  this.expensePreviewDialog.el?.close();
  this.state.expensePreview = null;
  this.state.expensePreviewInvoice = null;
  this.expensePreviewInvoiceRequest = (this.expensePreviewInvoiceRequest || 0) + 1;
 }

 async openExpensePreviewDetails() {
  const item = this.state.expensePreview?.raw;
  if (!item) return;
  this.closeExpensePreview();
  await this.openExpenseItem(item);
 }

 async openExpenseItem(item) {
  if (this.state.demo || !item.id) return;
  if (item.bill_ids?.length > 1) {
   await this.action.doAction({ type: "ir.actions.act_window", name: item.title, res_model: "account.move", views: this.state.board?.bill_views?.length ? this.state.board.bill_views : [[false, "list"], [false, "form"]], search_view_id: this.state.board?.bill_search_view_id || false, domain: [["id", "in", item.bill_ids]], target: "current", context: this.expenseBillContext(item.move_type) }, { onClose: () => this.load() });
   return;
  }
  await this.action.doAction({ type: "ir.actions.act_window", name: item.title, res_model: item.model, res_id: item.id, views: [[item.view_id || false, "form"]], target: "current", context: { ...this.props.context, form_view_initial_mode: item.initial_mode || "view" } }, { onClose: () => this.load() });
 }

 expenseBillContext(moveType = "in_invoice") {
  const context = { ...this.props.context, default_move_type: moveType || "in_invoice", display_account_trust: true };
  for (const key of Object.keys(context)) if (key.startsWith("search_default_")) delete context[key];
  delete context.default_journal_id;
  delete context.journal_id;
  return context;
 }

 async openExpenseBills(create = false) {
  if (this.state.demo || !this.state.board) return;
  const b = this.state.board;
  const context = { ...this.expenseBillContext(), default_company_id: b.default_company_id };
  const action = { type: "ir.actions.act_window", name: create ? "New Vendor Bill" : "Vendor Bills", res_model: "account.move", views: create ? [[false, "form"]] : (b.bill_views?.length ? b.bill_views : [[false, "list"], [false, "form"]]), search_view_id: b.bill_search_view_id || false, target: "current", context };
  if (!create) action.domain = [["company_id", "in", b.scope_ids], ["move_type", "in", ["in_invoice", "in_refund"]], ["date", ">=", b.date_from], ["date", "<=", b.date_to]];
  await this.action.doAction(action, { onClose: () => this.load() });
 }

 bankBadgeKey(name) { const key = String(name || "").toLowerCase(); return ["tpbank", "gcash", "bpi", "bdo", "pnb"].find(bank => key.replace(/[^a-z]/g, "").includes(bank)) || "other"; }
 bankShortName(name) { const key = this.bankBadgeKey(name); return { tpbank: "TPBank", gcash: "GCash", bpi: "BPI", bdo: "BDO", pnb: "PNB" }[key] || name; }
 bankDisplayName(row) { if (row.account_label) return row.account_label; return { bpi: "Bank of the Philippine Islands", bdo: "BDO Unibank", pnb: "Philippine National Bank", gcash: "GCash", tpbank: "TPBank" }[row.logo] || row.name; }
 get appliedRangeLabel() { return this.formatRange(this.state.data?.date_from, this.state.data?.date_to); }
 get hasPendingPeriod() { const data = this.state.data; return Boolean(data && (this.state.from !== data.date_from || this.state.to !== data.date_to)); }
 get rangeLabel() { return this.formatRange(this.state.from, this.state.to); }
 formatRange(from, to) {
  if (!from || !to) return "Select date range";
  return deserializeDate(from).toFormat("dd LLL yyyy") + " - " + deserializeDate(to).toFormat("dd LLL yyyy");
 }

 async openSupplierPayables() {
  if (this.state.demo || !this.state.hero?.available) return;
  await this.action.doAction({ type: "ir.actions.act_window", name: "Supplier Payables — Open Bills", res_model: "account.move", views: [[false, "list"], [false, "form"]], domain: this.state.hero.supplier_payable_domain || [["id", "=", 0]], context: { ...this.props.context, default_move_type: "in_invoice" } });
 }

 async openPendingCollections() {
  if (this.state.demo || !this.state.hero?.available) return;
  await this.action.doAction({ type: "ir.actions.act_window", name: "Pending Collections — Not Yet Reconciled", res_model: "somot.revenue.expectation", views: [[false, "list"], [false, "form"]], domain: [["id", "in", this.state.hero.pending_collection_ids || []]], context: this.props.context });
 }

 async openHeroReport() {
  if (this.state.demo || !(this.state.hero?.available || this.state.hero?.report_id)) return;
  await this.openOperatingReport();
 }

 async openHeroSales() {
  if (this.state.demo || !this.state.hero?.available) return;
  await this.action.doAction({ type: "ir.actions.act_window", name: "Daily Revenue", res_model: "somot.revenue.day", views: [[false, "list"], [false, "form"]], domain: [["branch_id", "in", this.state.hero.scope_ids], ["date", ">=", this.state.hero.date_from], ["date", "<=", this.state.hero.date_to], ["is_sample", "=", false]], context: this.props.context });
 }

 flowDate(value) { return value ? deserializeDate(value).toFormat("dd MMM") : ""; }
 get pendingBankCount() { return (this.activeData?.rows || []).filter(row => row.pending).length; }
 get missingOpening() { return (this.activeData?.totals || []).filter(t => t.unknown).map(t => t.currency + ": " + t.unknown + " bank" + (t.unknown === 1 ? "" : "s")).join(" · "); }

 async openRecentTransactions() {
  if (this.state.demo) return;
  await this.action.doAction({ type: "ir.actions.act_window", name: "Reconciled Bank Transactions", res_model: "account.bank.statement.line", views: [[false, "list"], [false, "form"]], target: "current", domain: [["journal_id", "in", (this.state.data?.rows || []).map(row => row.id)], ["is_reconciled", "=", true], ["move_id.state", "=", "posted"], ["date", ">=", this.state.data?.date_from], ["date", "<=", this.state.data?.date_to]], context: this.props.context });
 }

 async openRecentTransaction(transaction) {
  if (this.state.demo || !transaction.move_id) return;
  await this.action.doAction({ type: "ir.actions.act_window", name: "Bank Transaction", res_model: "account.move", res_id: transaction.move_id, views: [[false, "form"]], target: "current", context: this.props.context });
 }

 reviewBanks() { document.getElementById("somot-cash-bank-accounts")?.scrollIntoView({ behavior: "smooth", block: "start" }); }

 async open(id, mode) {
  if (this.state.demo) return;
  const method = mode === "import" ? "import_account_statement" : "open_action";
  const context = { ...this.props.context, active_model: "account.journal", active_id: id, active_ids: [id], default_journal_id: id, journal_id: id, search_default_journal_id: id };
  const action = await this.orm.call("account.journal", method, [[id]], { context });
  if (mode !== "import" && action.res_model === "account.bank.statement.line") {
   action.domain = [["journal_id", "=", id]];
   if (mode === "reconcile") {
    action.domain.push(["is_reconciled", "=", false]);
    if (this.state.data?.date_from) action.domain.push(["date", ">=", this.state.data.date_from]);
    if (this.state.data?.date_to) action.domain.push(["date", "<=", this.state.data.date_to]);
   }
  }
  await this.action.doAction(action, { additionalContext: context, onClose: () => this.load() });
 }
}
patch(DashboardKanbanRenderer, { components: { ...DashboardKanbanRenderer.components, CashOverview } });

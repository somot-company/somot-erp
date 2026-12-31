/** @odoo-module **/
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "./dashboard_money";
import { downloadLumaCsv, buildRosePieSlices } from "@somot_theme/reui_csv";
import { Component, onWillStart, onWillUnmount, useEffect, useRef, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { user } from "@web/core/user";

const REV_SWR_CACHE = new Map();
const REV_PNL_SWR_CACHE = new Map();
const REV_SWR_FRESH_MS = 30_000;
const REV_SWR_MAX_AGE_MS = 300_000;
const REV_SWR_MAX_ENTRIES = 24;

function revSwrSet(map, key, value) {
 if (!key) return;
 map.delete(key);
 map.set(key, { ts: Date.now(), value });
 while (map.size > REV_SWR_MAX_ENTRIES) {
  map.delete(map.keys().next().value);
 }
}
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { RevenueBarChart } from "./revenue_chart";

const CHANNEL_META = {
 dinein: { label: "Dine-in", color: "#009B0F", order: 0 },
 grabfood: { label: "GrabFood", color: "#0ea5e9", order: 1 },
 foodpanda: { label: "Foodpanda", color: "#f43f5e", order: 2 },
 online: { label: "Online Order", color: "#f59e0b", order: 3 },
 other: { label: "Other Channel", color: "#8A8A85", order: 4 },
};

const DEDUCTION_GROUP_META = {
 sales_deduction: { label: "Channel Commissions", shortLabel: "Commissions", badge: "Commission", color: "#f59e0b", tone: "warn", order: 0 },
 marketing: { label: "Marketing & Ads", shortLabel: "Marketing", badge: "Marketing", color: "#6366f1", tone: "indigo", order: 1 },
 sales_expense: { label: "Sales Expenses & Discounts", shortLabel: "Sales Expenses", badge: "Sales Expense", color: "#f43f5e", tone: "danger", order: 2 },
 tax_pending: { label: "Tax / VAT Pending", shortLabel: "Tax Pending", badge: "Tax Pending", color: "#8A8A85", tone: "neutral", order: 3 },
};

const DEDUCTION_FIELD_LABELS = {
 channelCommission: "Channel Commission",
 orderCommission: "Order Commission",
 commission: "Platform Commission",
 adsFee: "Ads Fee",
 marketingSuccessFee: "Marketing Success Fee",
 marketing: "Marketing",
 merchantDiscount: "Merchant Discount",
 adjustmentFee: "Adjustment Fee",
 otherBaFees: "Other Platform (BA) Fees",
 discount: "Platform / Order Discount",
 marketingFee: "Platform Marketing Fee",
 others: "Other Platform Fees",
 tax: "Platform / Tax Deduction",
 productDiscount: "Product Discount",
 invoiceDiscount: "Invoice Discount",
 discount100: "100% / Comp Discount",
 seniorCitizenDiscount: "Senior Citizen Discount",
 pwdDiscount: "PWD Discount",
 otherDiscount: "Other Discount",
 bankCardFee: "Bank Card / MDR Fee",
 ayalaGrabDineOut: "Ayala Grab Dine-Out",
 vatAdjustment: "VAT Adjustment",
 reviewedNetSettlementAdjustment: "Reviewed Settlement Adjustment",
 sales_expense: "Sales Expenses",
};

function formatFieldLabel(field) {
 if (DEDUCTION_FIELD_LABELS[field]) return DEDUCTION_FIELD_LABELS[field];
 return String(field || "Other")
  .replace(/([a-z])([A-Z])/g, "$1 $2")
  .replace(/[_-]+/g, " ")
  .replace(/\b\w/g, (c) => c.toUpperCase());
}

export class RevenueOverview extends Component {
 static template = "somot_revenue_control.Overview";
 static props = ["*"];
 static components = { RevenueBarChart, AnimatedAmount, Dropdown, DropdownItem, SomotCalendarPicker };

 setup() {
  this.orm = useService("orm");
  this.action = useService("action");
  this._unmounted = false;
  this._loadSeq = 0;
  onWillUnmount(() => { this._unmounted = true; });
  this.sheetDialog = useRef("rev-sheet-dialog");
  this.dedSearchRef = useRef("rev-ded-search");
  this.branchSearchRef = useRef("rev-branch-search");
  const sidebarDemo = useService("somot.dashboard_demo");
  const demoOwner = {};
  useEffect(() => {
   sidebarDemo.set(demoOwner, Boolean(this.state.uiDemoAllowed), this.state.demo, () => this.toggleDemo());
   return () => sidebarDemo.clear(demoOwner);
  }, () => [this.state.demo, this.state.uiDemoAllowed]);
  this.state = useState({
   rows: [],
   period: "",
   unit: "",
   dateFrom: "",
   dateTo: "",
   appliedFrom: "",
   appliedTo: "",
   error: "",
   busy: false,
   pnl: null,
   pnlBusy: false,
   hoveredCostGroup: null,
   hoveredCostSource: "chart",
   trendChartMode: "bars",
   hoveredTrendDay: null,
   includeDrafts: true,
   expenseGroupTab: "all",
   dedChannelFilter: "",
   dedQuery: "",
   dedPage: 1,
   dedSortKey: "amount",
   dedSortDir: "descending",
   channelSortKey: "netSales",
   channelSortDir: "descending",
   branchQuery: "",
   branchSortKey: "net_sales",
   branchSortDir: "descending",
   uiDemoAllowed: false,
   demo: false,
   sheet: null,
   sheetShowOpex: false,
   sheetBranchSort: "net_sales",
   sheetExpandedBranch: null,
   sheetDedGroup: "all",
   sheetCostSection: "all",
  });

  const owner = this;
  this.onDateRangeChange = ({ from, to }) => {
   if (!from || !to) return;
   if (from !== this.state.dateFrom || to !== this.state.dateTo) {
    this.state.dateFrom = from;
    this.state.dateTo = to;
    this.load({ swr: true });
   }
  };
  this.rangePicker = useDateTimePicker({
   target: "revenue-date-range",
   get pickerProps() {
    return {
     type: "date",
     range: true,
     value: [
      owner.state.dateFrom ? deserializeDate(owner.state.dateFrom) : false,
      owner.state.dateTo ? deserializeDate(owner.state.dateTo) : false,
     ],
    };
   },
   onApply: (values) => {
    if (Array.isArray(values) && values[0] && values[1]) {
     const nextFrom = values[0].toISODate();
     const nextTo = values[1].toISODate();
     if (nextFrom !== owner.state.dateFrom || nextTo !== owner.state.dateTo) {
      owner.state.dateFrom = nextFrom;
      owner.state.dateTo = nextTo;
      owner.load({ swr: true });
     }
    }
   },
  });

  useEffect(
   () => {
    const dlg = this.sheetDialog.el;
    if (!dlg) return;
    const open = Boolean(this.activeSheet);
    if (open && !dlg.open) {
     dlg.showModal();
    } else if (!open && dlg.open) {
     dlg.close();
    }
    if (open) {
     dlg.querySelector(".sm-luma-sheet-body")?.scrollTo(0, 0);
    }
   },
   () => [this.state.sheet, this.state.pnl, this.state.rows],
  );

  useEffect(
   () => {
    const onKey = (ev) => {
     if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey || this.activeSheet) return;
     const t = ev.target;
     if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
     const candidates = [this.dedSearchRef.el, this.branchSearchRef.el].filter(Boolean);
     if (!candidates.length) return;
     const mid = window.innerHeight / 2;
     const best = candidates.reduce((acc, el) => {
      const dist = Math.abs(el.getBoundingClientRect().top - mid);
      return !acc || dist < acc.dist ? { el, dist } : acc;
     }, null).el;
     ev.preventDefault();
     best.focus();
     best.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
   },
   () => [],
  );

  onWillStart(() => this.load({ swr: true }));
 }

 _revSwrKey(fromVal, toVal) {
  return JSON.stringify({
   uid: user.userId || 0,
   cids: Array.isArray(user.context?.allowed_company_ids) ? user.context.allowed_company_ids : [],
   from: fromVal || "",
   to: toVal || "",
   drafts: Boolean(this.state.includeDrafts),
  });
 }

 _revPnlSwrKey(fromVal, toVal, unitVal) {
  return JSON.stringify({
   uid: user.userId || 0,
   cids: Array.isArray(user.context?.allowed_company_ids) ? user.context.allowed_company_ids : [],
   from: fromVal || "",
   to: toVal || "",
   unit: unitVal ? String(unitVal) : "",
   drafts: Boolean(this.state.includeDrafts),
  });
 }

 _applyRevOverview(data, seq) {
  if (this._unmounted || seq !== this._loadSeq) return;
  const filteredRows = (data.rows || []).filter((r) => !r.is_cwh && !/central warehouse|\bcwh\b/i.test(r.name || ""));
  Object.assign(this.state, data, {
   rows: filteredRows,
   appliedFrom: data.dateFrom,
   appliedTo: data.dateTo,
   uiDemoAllowed: Boolean(data.uiDemoAllowed),
  });
  if (this.state.unit && !filteredRows.some((r) => String(r.id) === this.state.unit)) {
   this.state.unit = "";
  }
 }

 _applyRevPnl(pnl, seq) {
  if (this._unmounted || seq !== this.pnlReq) return;
  this.realPnl = pnl;
  this.state.uiDemoAllowed = Boolean(this.state.uiDemoAllowed || pnl?.uiDemoAllowed);
  const defaultDemo = Boolean(this.state.uiDemoAllowed);
  this.state.demo = Boolean(this.state.uiDemoAllowed && (this.demoChoice ?? defaultDemo));
  this.state.pnl = this.state.demo ? this.demoPnl(pnl) : pnl;
 }

 async _fetchRevOverview(reqKey, seq, { silent = false, pnlSwr = false } = {}) {
  if (!silent) {
   this.state.busy = true;
   this.state.error = "";
  }
  try {
   const data = await this.orm.call("res.company", "somot_overview_workspace", [], {
    date_from: this.state.dateFrom || null,
    date_to: this.state.dateTo || null,
    include_drafts: this.state.includeDrafts,
   });
   revSwrSet(REV_SWR_CACHE, reqKey, data);
   const resolvedKey = this._revSwrKey(data.dateFrom, data.dateTo);
   if (resolvedKey !== reqKey) revSwrSet(REV_SWR_CACHE, resolvedKey, data);
   this._applyRevOverview(data, seq);
   if (!this._unmounted && seq === this._loadSeq) {
    await this.loadPnl({ swr: pnlSwr, silent });
   }
  } catch (e) {
   if (!silent && !this._unmounted && seq === this._loadSeq) {
    this.state.error = e.message;
   }
  } finally {
   if (!silent && !this._unmounted && seq === this._loadSeq) {
    this.state.busy = false;
   }
  }
 }

 moneyLabel(value) {
  return dashboardMoney(value);
 }

 get appliedRangeLabel() {
  const { appliedFrom, appliedTo } = this.state;
  return appliedFrom && appliedTo
   ? deserializeDate(appliedFrom).toFormat("dd LLL yyyy") + " – " + deserializeDate(appliedTo).toFormat("dd LLL yyyy")
   : "Select dates";
 }

 get rangeLabel() {
  if (!this.state.dateFrom || !this.state.dateTo) return "Select dates";
  const a = deserializeDate(this.state.dateFrom);
  const b = deserializeDate(this.state.dateTo);
  return a.toFormat("dd LLL yyyy") + " – " + b.toFormat("dd LLL yyyy");
 }

 get selectedUnitLabel() {
  if (!this.state.unit) return "All Restaurant Branches";
  const found = this.orderedUnits.find((r) => String(r.id) === String(this.state.unit));
  return found ? this.unitLabel(found) : "All Restaurant Branches";
 }

 async selectUnit(unitId) {
  this.state.unit = unitId ? String(unitId) : "";
  this.state.hoveredCostGroup = null;
  this.state.expenseGroupTab = "all";
  this.state.dedChannelFilter = "";
  this.state.sheet = null;
  await this.loadPnl({ swr: true });
 }

 async load(opts) {
  const isEvent = typeof Event !== "undefined" && opts instanceof Event;
  const force = isEvent || Boolean(opts?.force);
  const swr = !force && Boolean(opts?.swr);
  if (this.state.busy && !force) return;
  const seq = ++this._loadSeq;
  const reqKey = this._revSwrKey(this.state.dateFrom, this.state.dateTo);
  if (force) {
   REV_SWR_CACHE.clear();
   REV_PNL_SWR_CACHE.clear();
  } else if (swr) {
   const entry = REV_SWR_CACHE.get(reqKey);
   if (entry) {
    const age = Date.now() - entry.ts;
    if (age < REV_SWR_MAX_AGE_MS) {
     this._applyRevOverview(entry.value, seq);
     this.state.busy = false;
     await this.loadPnl({ swr: true });
     if (age >= REV_SWR_FRESH_MS) {
      void this._fetchRevOverview(reqKey, seq, { silent: true, pnlSwr: false });
     }
     return;
    }
   }
  }
  await this._fetchRevOverview(reqKey, seq, { silent: false, pnlSwr: swr });
 }

 async toggleDrafts() {
  if (this.state.busy || this.state.pnlBusy) return;
  this.state.includeDrafts = !this.state.includeDrafts;
  this.state.sheet = null;
  this.state.dedChannelFilter = "";
  this.state.expenseGroupTab = "all";
  await this.load({ swr: true });
  if (this.state.error) this.state.includeDrafts = !this.state.includeDrafts;
 }

 async setIncludeDrafts(val) {
  const next = Boolean(val);
  if (this.state.busy || this.state.pnlBusy || this.state.demo || this.state.includeDrafts === next) return;
  this.state.includeDrafts = next;
  this.state.dedChannelFilter = "";
  this.state.expenseGroupTab = "all";
  await this.load({ swr: true });
  if (this.state.error) this.state.includeDrafts = !next;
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

 async loadPnl({ swr = false, silent = false } = {}) {
  const seq = (this.pnlReq = (this.pnlReq || 0) + 1);
  const fromVal = this.state.appliedFrom || this.state.dateFrom || null;
  const toVal = this.state.appliedTo || this.state.dateTo || null;
  const pnlKey = this._revPnlSwrKey(fromVal, toVal, this.state.unit);
  if (swr) {
   const entry = REV_PNL_SWR_CACHE.get(pnlKey);
   if (entry) {
    const age = Date.now() - entry.ts;
    if (age < REV_SWR_MAX_AGE_MS) {
     this._applyRevPnl(entry.value, seq);
     this.state.pnlBusy = false;
     if (age >= REV_SWR_FRESH_MS) {
      void this._fetchRevPnl(fromVal, toVal, pnlKey, seq, { silent: true });
     }
     return;
    }
   }
  }
  await this._fetchRevPnl(fromVal, toVal, pnlKey, seq, { silent });
 }

 async _fetchRevPnl(fromVal, toVal, pnlKey, seq, { silent = false } = {}) {
  if (!silent) this.state.pnlBusy = true;
  try {
   const pnl = await this.orm.call("res.company", "somot_overview_pnl", [], {
    date_from: fromVal,
    date_to: toVal,
    unit_id: this.state.unit ? Number(this.state.unit) : null,
    include_drafts: this.state.includeDrafts,
   });
   revSwrSet(REV_PNL_SWR_CACHE, pnlKey, pnl);
   this._applyRevPnl(pnl, seq);
  } catch (e) {
   if (!silent && !this._unmounted && seq === this.pnlReq) {
    this.state.pnl = { available: false, reason: e.message };
   }
  } finally {
   if (!silent && !this._unmounted && seq === this.pnlReq) {
    this.state.pnlBusy = false;
   }
  }
 }

 toggleDemo() {
  this.state.demo = !this.state.demo;
  this.demoChoice = this.state.demo;
  this.state.hoveredCostGroup = null;
  this.state.expenseGroupTab = "all";
  this.state.dedChannelFilter = "";
  this.state.sheet = null;
  this.state.pnl = this.state.demo ? this.demoPnl(this.realPnl) : this.realPnl;
 }

 demoPnl(real) {
  const currency = real?.currency || this.selectedCurrency || "PHP";
  const money = (n) => new Intl.NumberFormat(currency === "VND" ? "vi-VN" : "en-PH", { style: "currency", currency }).format(n);
  const netSales = 1428600;
  const totalCogs = 482400;
  const labor = 318200;
  const rental = 164000;
  const marketingSales = 154400;
  const other = 48600;
  const totalExpenses = totalCogs + labor + rental + marketingSales + other;
  const ebit = netSales - totalExpenses;
  const startStr = this.state.appliedFrom || "2026-11-01";
  const endStr = this.state.appliedTo || "2026-11-30";
  const sDate = new Date(startStr + "T00:00:00Z");
  const eDate = new Date(endStr + "T00:00:00Z");
  const countDays = Math.max(15, Math.min(31, Math.round((eDate - sDate) / 86400000) + 1));
  const trend = [];
  let acc = 0;
  const rawWeights = [];
  for (let i = 0; i < countDays; i++) {
   const d = new Date(eDate);
   d.setUTCDate(eDate.getUTCDate() - (countDays - 1 - i));
   const w = i % 7 === 0 ? 0 : 36000 + ((i * 13907) % 28000);
   rawWeights.push({ date: d.toISOString().slice(0, 10), w, has_data: w > 0 });
  }
  const sumW = rawWeights.reduce((s, x) => s + x.w, 0) || 1;
  const populated = rawWeights.filter((x) => x.has_data);
  rawWeights.forEach((x) => {
   let amt = 0;
   if (x.has_data) {
    const isLast = x === populated[populated.length - 1];
    amt = isLast ? netSales - acc : Math.round((x.w / sumW) * netSales);
    acc += amt;
   }
   trend.push({ date: x.date, in_amount: amt, out_amount: 0, has_data: x.has_data });
  });
  const totalOpex = labor + rental + marketingSales + other;
  const cogsBreakdown = [
   ["cogs_processed", "Processed Products", 148200],
   ["cogs_bread", "Bread", 96400],
   ["cogs_vegetables", "Vegetables", 78600],
   ["cogs_beverages", "Beverages", 62800],
   ["cogs_groceries", "Groceries", 44200],
   ["cogs_condiments", "Condiments", 30400],
   ["cogs_packaging", "Take-out Materials", 21800],
  ].map(([key, label, amount]) => ({ key, label, amount, value: money(amount), share: Math.round((amount / totalCogs) * 1000) / 10 }));
  const expenses = [
   ["labor", "Labor Costs", 318200],
   ["rental", "Rental", 164000],
   ["sales_expense", "Sales Expenses", 101000],
   ["marketing", "Marketing", 53400],
   ["utilities", "Utilities", 28600],
   ["other_expense", "Other Expenses", 20000],
  ].map(([key, label, amount]) => ({ key, label, amount, value: money(amount), share: Math.round((amount / totalOpex) * 1000) / 10 }));
  return {
   available: true,
   uiDemoAllowed: true,
   currency,
   hasActivity: true,
   netSales,
   netSalesDisplay: money(netSales),
   netSalesChange: 11.8,
   ebit,
   ebitDisplay: money(ebit),
   ebitNegative: false,
   ebitChange: 18.4,
   ebitMargin: Math.round((ebit / netSales) * 1000) / 10,
   totalCogs,
   cogsTotalDisplay: money(totalCogs),
   totalOpex,
   opexTotalDisplay: money(totalOpex),
   cogsBreakdown,
   expenses,
   totalExpenses,
   totalExpensesDisplay: money(totalExpenses),
   totalExpensesChange: 6.2,
   expenseRatio: Math.round((totalExpenses / netSales) * 1000) / 10,
   provisional: false,
   note: "UI demo · sample only",
   groups: [
    { key: "total_cogs", label: "Cost of Goods Sold", amount: totalCogs, value: money(totalCogs), color: "#009B0F" },
    { key: "labor", label: "Labor Costs", amount: labor, value: money(labor), color: "#0ea5e9" },
    { key: "rental", label: "Rental", amount: rental, value: money(rental), color: "#f59e0b" },
    { key: "marketing_sales", label: "Marketing & Sales", amount: marketingSales, value: money(marketingSales), color: "#6366f1" },
    { key: "other", label: "Other Operating", amount: other, value: money(other), color: "#f43f5e" },
   ],
   trend,
  };
 }

 get rows() {
  const unit = this.state.rows.find((r) => String(r.id) === this.state.unit);
  return this.state.rows.filter(
   (r) =>
    !r.is_cwh &&
    (!unit || r.id === unit.id || (unit.is_restaurant_group && (r.parent_path || "").split("/").includes(String(unit.id)))),
  );
 }

 get tableRows() {
  return this.rows.filter((r) => !r.is_restaurant_group && !r.is_cwh);
 }

 get orderedUnits() {
  const rank = (r) => (r.is_restaurant_group ? 0 : 1);
  return [...this.state.rows].filter((r) => !r.is_cwh).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
 }

 get branchUnitOptions() {
  return this.orderedUnits.filter((r) => !r.is_restaurant_group);
 }

 unitLabel(row) {
  return row.is_restaurant_group ? "Restaurant All Branches" : row.name;
 }

 get selectedCurrency() {
  return this.state.pnl?.currency || this.tableRows[0]?.currency_name || "PHP";
 }

 format(value, currency) {
  const cur = currency || this.selectedCurrency;
  const sym = cur === "VND" ? "₫" : cur === "PHP" ? "₱" : cur;
  return new Intl.NumberFormat(sym === "₫" ? "vi-VN" : "en-PH", {
   minimumFractionDigits: sym === "₫" ? 0 : 2,
   maximumFractionDigits: sym === "₫" ? 0 : 2,
  }).format(value) + " " + sym;
 }

 fmtMoney(value, currency) {
  const cur = currency || this.selectedCurrency;
  return this.moneyLabel(new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", { style: "currency", currency: cur }).format(value));
 }

 setCostHover(key, source = "chart") {
  this.state.hoveredCostGroup = key || null;
  this.state.hoveredCostSource = source;
 }

 compactAxisMoney(value, currency) {
  const cur = currency || this.selectedCurrency || "PHP";
  const sym = cur === "VND" ? "₫" : cur === "PHP" ? "₱" : cur + " ";
  const abs = Math.abs(Number(value || 0));
  if (abs < 0.01) return sym + "0";
  if (abs >= 1e9) return sym + (value / 1e9).toFixed(1) + "B";
  if (abs >= 1e6) return sym + (value / 1e6).toFixed(1) + "M";
  if (abs >= 1e3) return sym + (value / 1e3).toFixed(abs >= 1e4 ? 0 : 1) + "K";
  return sym + Math.round(value);
 }

 get fallbackTrendDays() {
  if (!this.state.appliedFrom || !this.state.appliedTo) return [];
  const days = new Map();
  const cursor = new Date(this.state.appliedFrom + "T00:00:00Z");
  const end = new Date(this.state.appliedTo + "T00:00:00Z");
  while (cursor <= end) {
   const date = cursor.toISOString().slice(0, 10);
   days.set(date, { date, in_amount: 0, out_amount: 0, has_data: false });
   cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const cur = this.selectedCurrency;
  for (const row of this.tableRows.filter((r) => r.currency_name === cur)) {
   for (const d of row.days || []) {
    if (days.has(d.date)) {
     const item = days.get(d.date);
     item.in_amount += d.net_sales || 0;
     item.has_data = true;
    }
   }
  }
  return [...days.values()];
 }

 get salesHeroCard() {
  const p = this.state.pnl;
  const currency = this.selectedCurrency;
  const days = p?.available && Array.isArray(p.trend) && p.trend.length ? p.trend : this.fallbackTrendDays;
  const recorded = days.filter(
   (d) => Number.isFinite(d.in_amount) && (d.has_data === true || (d.has_data === undefined && d.in_amount !== 0)),
  );
  const totalTrend = recorded.reduce((s, d) => s + d.in_amount, 0);
  const positive = recorded.filter((d) => d.in_amount > 0);
  const peak = positive.reduce((best, d) => (!best || d.in_amount > best.in_amount ? d : best), null);
  const peakDate = peak
   ? new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(peak.date + "T00:00:00Z"))
   : "—";
  const activePct = days.length ? Math.round((positive.length / days.length) * 100) : 0;
  const currencyRows = this.tableRows.filter((r) => r.currency_name === currency);
  // Value, change and average all use settlements (expected receipts). `trend` and `kpis` are daily net sales.
  const settlementRows = this.state.demo ? this.channelBreakdown.rows : currencyRows;
  const settlementSum = settlementRows.reduce((s, r) => s + Number(r.expected || 0), 0);
  const hasPrior = currencyRows.length > 0 && currencyRows.every((r) => Number.isFinite(r.prior_expected));
  const priorSum = hasPrior ? currencyRows.reduce((s, r) => s + r.prior_expected, 0) : 0;
  const settlementChange = priorSum ? Math.round(((settlementSum - priorSum) / Math.abs(priorSum)) * 1000) / 10 : null;
  return {
   title: "Net Settlements",
   value: settlementRows.length ? this.moneyLabel(this.format(settlementSum, currency)) : "—",
   change: this.state.demo ? p?.netSalesChange ?? null : settlementChange,
   averageDisplay: settlementRows.length && days.length ? this.fmtMoney(settlementSum / days.length, currency) : "—",
   note: p?.available ? (p.provisional ? "Provisional" : "Comparison not available") : "Selected period",
   currency,
   trend: days,
   kpis: [
    { key: "average", icon: "chart-avg", iconTone: "", label: "Average / Day", value: recorded.length && days.length ? this.fmtMoney(totalTrend / days.length, currency) : "—", meta: "", isBrand: false, detail: "Calendar days in selected period" },
    { key: "peak", icon: "trophy", iconTone: peak ? "is-brand" : "", label: "Highest Day", value: peak ? this.fmtMoney(peak.in_amount, currency) : "—", meta: peak ? peakDate : "", isBrand: Boolean(peak), detail: peakDate },
    { key: "active", icon: "calendar-check", iconTone: "", label: "Active Days", value: `${positive.length}/${days.length}`, meta: days.length ? `${activePct}%` : "", isBrand: false, detail: "Days with positive recognized sales" },
   ],
  };
 }

 get trendColumnChart() {
  const hero = this.salesHeroCard;
  const days = hero.trend || [];
  const cur = hero.currency || this.selectedCurrency || "PHP";
  const vals = days.map((d) => Math.max(0, Number(d.in_amount || 0)));
  const rawMax = Math.max(...vals, 0);
  const hasData = rawMax > 0;
  const rough = (rawMax || 100) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1))));
  const norm = rough / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = mult * mag;
  const niceMax = Math.max(step * 3, 1);
  const yTicks = [0, 1, 2, 3].map((i) => ({
   idx: i,
   bottomStyle: `bottom:${(i / 3) * 100}%`,
   label: i === 0 ? "0" : this.compactAxisMoney(step * i, cur),
   isZero: i === 0,
  }));
  const total = vals.reduce((s, v) => s + v, 0);
  const avg = days.length ? total / days.length : 0;
  const avgDisplay = this.fmtMoney(avg, cur);
  const avgPct = hasData ? Math.min(96, Math.max(4, (avg / niceMax) * 100)) : 0;
  const hoveredKey = this.state.hoveredTrendDay;
  const shortFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
  const fullFmt = new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  const count = days.length;
  const bars = days.map((d, idx) => {
   const amt = Math.max(0, Number(d.in_amount || 0));
   const isZero = amt <= 0;
   const isPeak = hasData && amt === rawMax;
   const pct = isZero ? 0 : Math.min(100, Math.max(6, (amt / niceMax) * 100));
   const isHovered = hoveredKey === d.date;
   const dt = d.date ? new Date(d.date + "T00:00:00Z") : null;
   const diffPct = avg > 0 ? Math.round(((amt - avg) / avg) * 100) : null;
   let vsAvgLabel = "No sales";
   let vsAvgTone = "is-down";
   if (!isZero && diffPct !== null) {
    vsAvgLabel = `${diffPct >= 0 ? "+" : ""}${diffPct}% vs avg`;
    vsAvgTone = diffPct >= 0 ? "is-up" : "is-down";
   }
   const periodShare = total > 0 && amt > 0 ? Math.round((amt / total) * 1000) / 10 : 0;
   const xPct = count > 0 ? ((idx + 0.5) / count) * 100 : 50;
   const popStyle =
    xPct <= 54
     ? `left:${Math.min(58, xPct + 3.5).toFixed(1)}%`
     : `right:${Math.min(58, 100 - xPct + 3.5).toFixed(1)}%`;
   return {
    idx,
    date: d.date,
    shortDate: dt ? shortFmt.format(dt) : d.date,
    fullDate: dt ? fullFmt.format(dt) : d.date,
    amount: amt,
    display: this.fmtMoney(amt, cur),
    avgDisplay,
    periodShare,
    dotColor: isPeak ? "#009B0F" : isZero ? "#B8B8B2" : "#56B45E",
    popStyle,
    heightStyle: isZero ? "height:4px" : `height:${pct.toFixed(1)}%`,
    isZero,
    isPeak,
    isHovered,
    isDim: Boolean(hoveredKey && !isHovered),
    vsAvgLabel,
    vsAvgTone,
   };
  });
  const xTicks = [];
  if (count > 0) {
   const slots = Math.min(count, 7);
   const seen = new Set();
   for (let s = 0; s < slots; s++) {
    const idx = slots === 1 ? 0 : Math.round((s / (slots - 1)) * (count - 1));
    if (seen.has(idx)) continue;
    seen.add(idx);
    const pct = count === 1 ? 50 : ((idx + 0.5) / count) * 100;
    xTicks.push({
     key: bars[idx].date,
     label: bars[idx].shortDate,
     leftStyle: `left:${pct.toFixed(2)}%`,
     align: s === 0 ? "is-start" : s === slots - 1 ? "is-end" : "is-mid",
    });
   }
  }
  const hoveredBar = hoveredKey ? bars.find((b) => b.date === hoveredKey) || null : null;
  const densityClass = count > 65 ? " is-ultra-dense" : count > 35 ? " is-dense" : "";
  return {
   bars,
   yTicks,
   xTicks,
   hasData,
   hasAvg: hasData && avg > 0,
   avgLineStyle: `bottom:${avgPct.toFixed(1)}%`,
   avgPillStyle: avgPct > 84 ? "top:4px" : "",
   avgLabel: `Avg ${this.compactAxisMoney(avg, cur)}`,
   hoveredBar,
   densityClass,
  };
 }

 get profitCard() {
  const p = this.state.pnl;
  const shortMap = {
   total_cogs: "COGS",
   labor: "Labor",
   rental: "Rental",
   marketing_sales: "Mktg & Sales",
   other: "OpEx",
  };
  const rawGroups = p?.available && Array.isArray(p.groups)
   ? p.groups
   : [
      { key: "total_cogs", label: "Cost of Goods Sold", amount: 0, value: "—", color: "#009B0F" },
      { key: "labor", label: "Labor Costs", amount: 0, value: "—", color: "#0ea5e9" },
      { key: "rental", label: "Rental", amount: 0, value: "—", color: "#f59e0b" },
      { key: "marketing_sales", label: "Marketing & Sales", amount: 0, value: "—", color: "#6366f1" },
      { key: "other", label: "Other Operating", amount: 0, value: "—", color: "#f43f5e" },
     ];
  const groupSum = rawGroups.reduce((s, g) => s + Math.max(0, g.amount || 0), 0);
  const C = 2 * Math.PI * 58;
  let acc = 0;
  const groups = rawGroups.map((g) => {
   const amt = Math.max(0, g.amount || 0);
   const share = groupSum > 0 ? Math.round((amt / groupSum) * 1000) / 10 : 0;
   const segLen = groupSum > 0 ? (amt / groupSum) * C : 0;
   const gap = segLen > 5 ? 2.8 : 0;
   const dash = Math.max(0, segLen - gap);
   const offset = -acc;
   acc += segLen;
   return {
    ...g,
    shortLabel: shortMap[g.key] || g.label,
    amount: amt,
    share,
    isZero: amt <= 0,
    value: this.moneyLabel(g.value),
    dasharray: `${dash.toFixed(2)} ${(C - dash).toFixed(2)}`,
    dashoffset: offset.toFixed(2),
   };
  });
  const roseSlices = buildRosePieSlices(groups, { size: 180 });
  const activeGroup = groups.find((g) => g.key === this.state.hoveredCostGroup) || null;
  const netSalesAmt = p?.available ? Number(p.netSales || 0) : 0;
  const activeSalesShare = activeGroup && netSalesAmt > 0 ? Math.round((activeGroup.amount / netSalesAmt) * 1000) / 10 : null;
  const activePopover = activeGroup
   ? {
      label: activeGroup.label,
      color: activeGroup.color,
      besideChart: this.state.hoveredCostSource === "chart",
      rows: [
       { key: "amount", label: "Amount", value: activeGroup.value },
       { key: "share", label: "Share of Costs", value: `${activeGroup.share}%` },
       ...(activeSalesShare !== null ? [{ key: "sales", label: "of Net Sales", value: `${activeSalesShare}%` }] : []),
      ],
     }
   : null;
  const topDriver = groups.filter((g) => g.amount > 0).sort((a, b) => b.amount - a.amount)[0] || null;
  const expChange = p?.available ? p.totalExpensesChange : null;
  const ratio = p?.available ? p.expenseRatio : null;
  const totalExpDisplay = p?.available ? this.moneyLabel(p.totalExpensesDisplay) : "—";
  return {
   title: "Operating Result",
   value: p?.available ? this.moneyLabel(p.ebitDisplay) : "—",
   negative: Boolean(p?.available && p.ebitNegative),
   margin: p?.available ? p.ebitMargin : null,
   change: p?.available ? p.ebitChange : null,
   note: p?.available ? p.note || "" : p?.reason || "Company P&L unavailable",
   totalExpDisplay,
   expChange,
   ratio,
   statStrip: [
    { key: "total", icon: "coins", iconTone: "", label: "Total Costs", value: totalExpDisplay, meta: "", detail: "COGS plus operating expenses" },
    { key: "ratio", icon: "pie-chart", iconTone: "", label: "Expense Ratio", value: ratio !== null ? `${ratio}%` : "—", meta: ratio !== null ? "of sales" : "", detail: "Share of net sales absorbed by total costs" },
    { key: "top", icon: "tag-top", iconTone: topDriver ? "is-brand" : "", label: "Top Driver", value: topDriver ? `${topDriver.share}%` : "—", meta: topDriver ? topDriver.shortLabel : "", detail: topDriver ? `${topDriver.label}: ${topDriver.value}` : "No costs recorded" },
   ],
   groups,
   roseSlices,
   activePopover,
   hasDonutData: groupSum > 0,
   centerLabel: activeGroup ? activeGroup.label : "Total Costs",
   centerValue: activeGroup ? `${activeGroup.share}%` : ratio !== null ? `${ratio}%` : "—",
   centerSub: activeGroup ? activeGroup.value : totalExpDisplay !== "—" ? totalExpDisplay : "No data",
   centerAccent: activeGroup ? activeGroup.color : "",
  };
 }

 get channelBreakdown() {
  const cur = this.selectedCurrency;
  let raw = [];
  if (this.state.demo) {
   raw = [
    { channel: "dinein", gross_sales: 814200, commission: 0, net_sales: 814200, marketing: 0, sales_expense: 42100, expected: 772100, total_deduction: 42100, count: 124 },
    { channel: "grabfood", gross_sales: 512400, commission: 108400, net_sales: 404000, marketing: 38600, sales_expense: 36200, expected: 329200, total_deduction: 183200, count: 118 },
    { channel: "foodpanda", gross_sales: 214800, commission: 46200, net_sales: 168600, marketing: 14800, sales_expense: 19400, expected: 134400, total_deduction: 80400, count: 92 },
    { channel: "online", gross_sales: 46800, commission: 5000, net_sales: 41800, marketing: 0, sales_expense: 3300, expected: 38500, total_deduction: 8300, count: 34 },
   ];
  } else {
   const byChannel = new Map();
   for (const row of this.tableRows.filter((r) => r.currency_name === cur)) {
    for (const ch of row.channels || []) {
     const key = ch.channel || "other";
     const acc = byChannel.get(key) || { channel: key, gross_sales: 0, commission: 0, net_sales: 0, marketing: 0, sales_expense: 0, expected: 0, total_deduction: 0, count: 0 };
     acc.gross_sales += ch.gross_sales || 0;
     acc.commission += ch.commission || 0;
     acc.net_sales += ch.net_sales || 0;
     acc.marketing += ch.marketing || 0;
     acc.sales_expense += ch.sales_expense || 0;
     acc.expected += ch.expected || 0;
     acc.total_deduction += ch.total_deduction || 0;
     acc.count += ch.count || 0;
     byChannel.set(key, acc);
    }
   }
   raw = [...byChannel.values()];
  }
  const totals = raw.reduce(
   (s, c) => ({
    gross_sales: s.gross_sales + c.gross_sales,
    commission: s.commission + c.commission,
    net_sales: s.net_sales + c.net_sales,
    marketing: s.marketing + c.marketing,
    sales_expense: s.sales_expense + c.sales_expense,
    expected: s.expected + c.expected,
    total_deduction: s.total_deduction + c.total_deduction,
    count: s.count + c.count,
   }),
   { gross_sales: 0, commission: 0, net_sales: 0, marketing: 0, sales_expense: 0, expected: 0, total_deduction: 0, count: 0 },
  );
  const rows = raw
   .map((c) => {
    const meta = CHANNEL_META[c.channel] || CHANNEL_META.other;
    const share = totals.net_sales > 0 ? Math.round((c.net_sales / totals.net_sales) * 1000) / 10 : 0;
    const dedRate = c.gross_sales > 0 ? Math.round((c.total_deduction / c.gross_sales) * 1000) / 10 : 0;
    return {
     key: c.channel,
     label: meta.label,
     color: meta.color,
     order: meta.order,
     count: c.count,
     share,
     dedRate,
     grossSales: c.gross_sales,
     commission: c.commission,
     netSales: c.net_sales,
     marketing: c.marketing,
     salesExpense: c.sales_expense,
     expected: c.expected,
     totalDeduction: c.total_deduction,
     grossDisplay: this.fmtMoney(c.gross_sales, cur),
     commissionDisplay: this.fmtMoney(c.commission, cur),
     netDisplay: this.fmtMoney(c.net_sales, cur),
     marketingDisplay: this.fmtMoney(c.marketing, cur),
     salesExpenseDisplay: this.fmtMoney(c.sales_expense, cur),
     expectedDisplay: this.fmtMoney(c.expected, cur),
     deductionDisplay: this.fmtMoney(c.total_deduction, cur),
    };
   })
   .sort((a, b) => b.netSales - a.netSales || a.order - b.order);
  const totalDedRate = totals.gross_sales > 0 ? Math.round((totals.total_deduction / totals.gross_sales) * 1000) / 10 : 0;
  return {
   rows,
   totalGross: totals.gross_sales,
   totals: {
    grossDisplay: this.fmtMoney(totals.gross_sales, cur),
    commissionDisplay: this.fmtMoney(totals.commission, cur),
    netDisplay: this.fmtMoney(totals.net_sales, cur),
    marketingDisplay: this.fmtMoney(totals.marketing, cur),
    salesExpenseDisplay: this.fmtMoney(totals.sales_expense, cur),
    expectedDisplay: this.fmtMoney(totals.expected, cur),
    deductionDisplay: this.fmtMoney(totals.total_deduction, cur),
    dedRate: totalDedRate,
   },
  };
 }

 get deductionBreakdown() {
  const cur = this.selectedCurrency;
  const totalGross = this.channelBreakdown.totalGross;
  let raw = [];
  if (this.state.demo) {
   raw = [
    { group: "sales_deduction", source_field: "channelCommission", amount: 92600, channels: ["grabfood"] },
    { group: "sales_deduction", source_field: "commission", amount: 46200, channels: ["foodpanda"] },
    { group: "sales_deduction", source_field: "orderCommission", amount: 20800, channels: ["grabfood", "online"] },
    { group: "marketing", source_field: "adsFee", amount: 34200, channels: ["grabfood", "foodpanda"] },
    { group: "marketing", source_field: "marketingSuccessFee", amount: 19200, channels: ["grabfood"] },
    { group: "sales_expense", source_field: "merchantDiscount", amount: 28400, channels: ["grabfood"] },
    { group: "sales_expense", source_field: "seniorCitizenDiscount", amount: 18600, channels: ["dinein"] },
    { group: "sales_expense", source_field: "bankCardFee", amount: 14200, channels: ["dinein"] },
    { group: "sales_expense", source_field: "discount", amount: 12400, channels: ["foodpanda", "online"] },
    { group: "sales_expense", source_field: "pwdDiscount", amount: 9300, channels: ["dinein"] },
    { group: "sales_expense", source_field: "marketingFee", amount: 7000, channels: ["foodpanda"] },
    { group: "sales_expense", source_field: "otherBaFees", amount: 5200, channels: ["grabfood"] },
    { group: "sales_expense", source_field: "adjustmentFee", amount: 2600, channels: ["grabfood"] },
    { group: "sales_expense", source_field: "others", amount: 3300, channels: ["foodpanda", "online"] },
   ];
  } else {
   const merged = new Map();
   for (const row of this.tableRows.filter((r) => r.currency_name === cur)) {
    for (const item of row.deduction_components || []) {
     const grp = item.group || "sales_expense";
     const sf = item.source_field || "other";
     const key = `${grp}::${sf}`;
     const acc = merged.get(key) || { group: grp, source_field: sf, amount: 0, channels: new Set() };
     acc.amount += Number(item.amount || 0);
     for (const ch of item.channels || []) acc.channels.add(ch);
     merged.set(key, acc);
    }
   }
   raw = [...merged.values()].map((x) => ({ ...x, channels: [...x.channels] }));
  }
  const totalDed = raw.reduce((s, i) => s + i.amount, 0);
  const allItems = raw
   .filter((i) => Math.abs(i.amount) > 0.0001)
   .map((i) => {
    const gmeta = DEDUCTION_GROUP_META[i.group] || DEDUCTION_GROUP_META.sales_expense;
    const shareDed = totalDed > 0 ? Math.round((i.amount / totalDed) * 1000) / 10 : 0;
    const shareGross = totalGross > 0 ? Math.round((i.amount / totalGross) * 1000) / 10 : 0;
    return {
     key: `${i.group}:${i.source_field}`,
     label: formatFieldLabel(i.source_field),
     sourceField: i.source_field,
     group: i.group,
     groupBadge: gmeta.badge,
     groupTone: gmeta.tone,
     color: gmeta.color,
     channelKeys: i.channels || [],
     channelBadges: (i.channels || []).map((ch) => ({
      key: ch,
      label: (CHANNEL_META[ch] || CHANNEL_META.other).label,
      color: (CHANNEL_META[ch] || CHANNEL_META.other).color,
     })),
     amount: i.amount,
     display: this.fmtMoney(i.amount, cur),
     shareDed,
     shareGross,
    };
   });

  const groupKeys = ["sales_deduction", "marketing", "sales_expense"];
  if (allItems.some((i) => i.group === "tax_pending")) groupKeys.push("tax_pending");
  const groups = groupKeys.map((gk) => {
   const meta = DEDUCTION_GROUP_META[gk];
   const items = allItems.filter((i) => i.group === gk);
   const amount = items.reduce((s, i) => s + i.amount, 0);
   return {
    key: gk,
    label: meta.label,
    shortLabel: meta.shortLabel,
    color: meta.color,
    tone: meta.tone,
    hasAmount: Math.abs(amount) > 0.0001,
    itemCount: items.length,
    amount,
    display: this.fmtMoney(amount, cur),
    shareDed: totalDed > 0 ? Math.round((amount / totalDed) * 1000) / 10 : 0,
    shareGross: totalGross > 0 ? Math.round((amount / totalGross) * 1000) / 10 : 0,
   };
  });

  const channelSet = new Set();
  for (const item of allItems) for (const c of item.channelKeys) channelSet.add(c);
  const channelOptions = [...channelSet]
   .map((key) => ({ key, label: (CHANNEL_META[key] || CHANNEL_META.other).label, order: (CHANNEL_META[key] || CHANNEL_META.other).order }))
   .sort((a, b) => a.order - b.order);

  const activeTab = this.state.expenseGroupTab;
  const chFilter = this.state.dedChannelFilter;
  const q = (this.state.dedQuery || "").trim().toLowerCase();

  let filteredItems = allItems.filter((item) => {
   if (activeTab !== "all" && item.group !== activeTab) return false;
   if (chFilter && !item.channelKeys.includes(chFilter)) return false;
   if (q) {
    const hay = [item.label, item.groupBadge, ...item.channelBadges.map((c) => c.label)].join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
   }
   return true;
  });

  const dir = this.state.dedSortDir === "ascending" ? 1 : -1;
  const sk = this.state.dedSortKey;
  filteredItems = [...filteredItems].sort((a, b) => {
   if (["amount", "shareDed", "shareGross"].includes(sk)) return (a[sk] - b[sk]) * dir;
   return String(a[sk] || "").localeCompare(String(b[sk] || "")) * dir;
  });

  const filterChips = [];
  if (activeTab !== "all") {
   const g = groups.find((x) => x.key === activeTab);
   if (g) filterChips.push({ key: "grp", label: g.shortLabel, onRemove: () => { this.state.expenseGroupTab = "all"; } });
  }
  if (chFilter) {
   const ch = CHANNEL_META[chFilter] || CHANNEL_META.other;
   filterChips.push({ key: "ch", label: `Channel: ${ch.label}`, onRemove: () => { this.state.dedChannelFilter = ""; } });
  }

  const filteredTotal = filteredItems.reduce((s, i) => s + i.amount, 0);
  const filteredShareDed = totalDed > 0 ? Math.round((filteredTotal / totalDed) * 1000) / 10 : 0;
  const filteredShareGross = totalGross > 0 ? Math.round((filteredTotal / totalGross) * 1000) / 10 : 0;
  const effectiveRate = totalGross > 0 ? Math.round((totalDed / totalGross) * 1000) / 10 : 0;
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const page = Math.min(Math.max(1, this.state.dedPage || 1), pageCount);
  const start = (page - 1) * pageSize;
  const pagedItems = filteredItems.slice(start, start + pageSize);

  return {
   groups,
   channelOptions,
   allItems,
   filteredItems,
   pagedItems,
   page,
   pageCount,
   firstRow: filteredItems.length ? start + 1 : 0,
   lastRow: Math.min(start + pagedItems.length, filteredItems.length),
   filterChips,
   filterBadge: filterChips.length,
   hasFilters: Boolean(filterChips.length || q),
   totalDed,
   totalDisplay: this.fmtMoney(totalDed, cur),
   filteredTotalDisplay: this.fmtMoney(filteredTotal, cur),
   filteredShareDed,
   filteredShareGross,
   effectiveRate,
  };
 }

 get sortedChannelRows() {
  const rows = this.channelBreakdown.rows || [];
  const dir = this.state.channelSortDir === "ascending" ? 1 : -1;
  const sk = this.state.channelSortKey || "netSales";
  return [...rows].sort((a, b) => {
   if (sk === "label") return String(a.label || "").localeCompare(String(b.label || "")) * dir;
   return (Number(a[sk] || 0) - Number(b[sk] || 0)) * dir;
  });
 }

 toggleChannelSort(key) {
  if (this.state.channelSortKey === key) {
   this.state.channelSortDir = this.state.channelSortDir === "descending" ? "ascending" : "descending";
  } else {
   this.state.channelSortKey = key;
   this.state.channelSortDir = key === "label" ? "ascending" : "descending";
  }
 }

 setExpenseGroupTab(tab) {
  this.state.expenseGroupTab = this.state.expenseGroupTab === tab && tab !== "all" ? "all" : tab;
  this.state.dedPage = 1;
 }

 setDedQuery(val) {
  this.state.dedQuery = val;
  this.state.dedPage = 1;
 }

 setDedChannelFilter(ch) {
  this.state.dedChannelFilter = ch;
  this.state.dedPage = 1;
 }

 setDedPage(p) {
  this.state.dedPage = Math.max(1, p);
 }

 clearDedFilters() {
  this.state.expenseGroupTab = "all";
  this.state.dedChannelFilter = "";
  this.state.dedQuery = "";
  this.state.dedPage = 1;
 }

 toggleDedSort(key) {
  if (this.state.dedSortKey === key) {
   this.state.dedSortDir = this.state.dedSortDir === "descending" ? "ascending" : "descending";
  } else {
   this.state.dedSortKey = key;
   this.state.dedSortDir = key === "label" || key === "groupBadge" ? "ascending" : "descending";
  }
  this.state.dedPage = 1;
 }

 get filteredBranchRows() {
  const q = (this.state.branchQuery || "").trim().toLowerCase();
  const dir = this.state.branchSortDir === "ascending" ? 1 : -1;
  const sk = this.state.branchSortKey;
  let rows = this.tableRows;
  if (q) rows = rows.filter((r) => String(r.name || "").toLowerCase().includes(q));
  return [...rows].sort((a, b) => {
   if (sk === "name") return String(a.name || "").localeCompare(String(b.name || "")) * dir;
   return (Number(a[sk] || 0) - Number(b[sk] || 0)) * dir;
  });
 }

 toggleBranchSort(key) {
  if (this.state.branchSortKey === key) {
   this.state.branchSortDir = this.state.branchSortDir === "descending" ? "ascending" : "descending";
  } else {
   this.state.branchSortKey = key;
   this.state.branchSortDir = key === "name" ? "ascending" : "descending";
  }
 }

 get revenueKpiCards() {
  const sales = this.salesHeroCard;
  const prof = this.profitCard;
  const ch = this.channelBreakdown;
  const ded = this.deductionBreakdown;

  const trendPill = (change, invertGood = false) => {
   if (change === null || change === undefined) return null;
   const isGood = change === 0 ? null : invertGood ? change < 0 : change > 0;
   return {
    icon: change > 0 ? "arrow-up" : change < 0 ? "arrow-down" : "minus",
    label: `${Math.abs(change)}%`,
    tone: isGood === null ? "is-neutral" : isGood ? "is-good" : "is-bad",
   };
  };

  const toSegs = (items) => {
   const pos = items.filter((i) => Number(i.amount || 0) > 0);
   const sum = pos.reduce((s, i) => s + Number(i.amount || 0), 0);
   if (sum <= 0) return [];
   return pos.map((i) => ({
    key: i.key,
    label: i.label,
    color: i.color,
    pct: Math.round((Number(i.amount || 0) / sum) * 1000) / 10,
    flex: Math.max(4, (Number(i.amount || 0) / sum) * 100),
   }));
  };

  const profitSegs = toSegs([
   { key: "costs", label: "Costs", amount: Math.max(0, Number(this.state.pnl?.totalExpenses || 0)), color: "#6366f1" },
   { key: "ebit", label: "Result", amount: Math.max(0, Number(this.state.pnl?.ebit || 0)), color: "#009B0F" },
  ]);
  const salesSegs = toSegs(ch.rows.slice(0, 4).map((r) => ({ key: r.key, label: r.label, amount: r.expected, color: r.color })));
  const dedSegs = toSegs(ded.groups.map((g) => ({ key: g.key, label: g.shortLabel, amount: g.amount, color: g.color })));
  const costSegs = toSegs(prof.groups.slice(0, 4).map((g) => ({ key: g.key, label: g.label.split(" ")[0], amount: g.amount, color: g.color })));

  const p = this.state.pnl;
  const salesNum = p?.available ? Number(p.netSales || 0) : 0;
  const cogsPct = salesNum > 0 && p?.totalCogs != null ? Math.round((Math.abs(Number(p.totalCogs)) / salesNum) * 1000) / 10 : null;
  const opexPct = salesNum > 0 && p?.totalOpex != null ? Math.round((Math.abs(Number(p.totalOpex)) / salesNum) * 1000) / 10 : null;
  const heroSpark = this._buildSparkline(sales.trend);

  return [
   {
    key: "result",
    isHero: true,
    spark: heroSpark,
    sparkLeft: cogsPct !== null ? `COGS ${cogsPct}%` : `Costs ${prof.totalExpDisplay}`,
    sparkRight: opexPct !== null ? `OpEx ${opexPct}%` : "",
    label: "Operating Result",
    value: prof.value,
    isBrand: !prof.negative,
    isNegative: prof.negative,
    pill: prof.margin !== null ? { label: `${prof.margin}% margin`, tone: prof.negative ? "is-danger" : "is-brand" } : null,
    trend: trendPill(prof.change, false),
    segments: profitSegs,
    footer: prof.ratio !== null ? `Expense ratio ${prof.ratio}%` : "Click to inspect P&L",
   },
   {
    key: "sales",
    label: "Net Settlements",
    value: sales.value,
    isBrand: false,
    isNegative: false,
    pill: ch.rows.length ? { label: `${ch.rows.length} channels`, tone: "" } : null,
    trend: trendPill(sales.change, false),
    segments: salesSegs,
    footer: `Avg ${sales.averageDisplay}/day · ${sales.kpis[2].value} active`,
   },
   {
    key: "deductions",
    label: "Sales Deductions",
    value: ded.totalDisplay,
    isBrand: false,
    isNegative: false,
    pill: { label: `${ded.effectiveRate}% of gross`, tone: ded.effectiveRate >= 20 ? "is-warn" : "" },
    trend: null,
    segments: dedSegs,
    footer: `Net = Gross − Comm. · Ads/Disc. in OPEX (${ded.allItems.length} items)`,
   },
   {
    key: "costs",
    label: "Total Operating Costs",
    value: prof.totalExpDisplay,
    isBrand: false,
    isNegative: false,
    pill: prof.ratio !== null ? { label: `${prof.ratio}% of sales`, tone: "" } : null,
    trend: trendPill(prof.expChange, true),
    segments: costSegs,
    footer: `COGS ${this.costStructure?.cogsTotal || "—"} · OpEx ${this.costStructure?.opexTotal || "—"}`,
   },
  ];
 }

 get costStructure() {
  const p = this.state.pnl;
  if (!p?.available) return null;
  const palette = ["#009B0F", "#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e", "#14b8a6", "#8b5cf6"];
  const decorate = (rows) => {
   const sum = rows.reduce((s, r) => s + Math.abs(r.amount || 0), 0);
   return rows.map((r, i) => {
    const color = palette[i % palette.length];
    const share = r.share !== null && r.share !== undefined ? r.share : sum > 0 ? Math.round((Math.abs(r.amount || 0) / sum) * 1000) / 10 : 0;
    return {
     ...r,
     color,
     display: this.moneyLabel(r.value),
     share,
     barStyle: `width:${Math.min(100, Math.max(4, share))}%;background:${color}`,
    };
   });
  };
  return {
   cogsTotal: p.cogsTotalDisplay ? this.moneyLabel(p.cogsTotalDisplay) : "—",
   opexTotal: p.opexTotalDisplay ? this.moneyLabel(p.opexTotalDisplay) : "—",
   cogsGroups: decorate(p.cogsBreakdown || []),
   opexGroups: decorate(p.expenses || []),
  };
 }

 // ==========================================================================
 // INTERACTIVE RIGHT DETAIL SHEET (ReUI Luma — Financial Overview parity)
 // ==========================================================================
 _buildSheetSegments(items, palette, maxNamed = 4) {
  const pos = (items || []).filter((i) => Number(i.amount || 0) > 0);
  const total = pos.reduce((s, i) => s + Number(i.amount || 0), 0);
  if (total <= 0) return [];
  const top = pos.slice(0, maxNamed);
  const rest = pos.slice(maxNamed).reduce((s, i) => s + Number(i.amount || 0), 0);
  const combined = rest > 0 ? [...top, { key: "other_rest", label: "Other", amount: rest }] : top;
  return combined.map((item, idx) => ({
   key: item.key || item.id || item.name || item.label || String(idx),
   label: item.label || item.name || "Other",
   pct: Math.round((Number(item.amount || 0) / total) * 1000) / 10,
   flex: Math.max(4, (Number(item.amount || 0) / total) * 100),
   color: item.color || palette[idx % palette.length],
  }));
 }

 async setSheetIncludeDrafts(val) {
  const next = Boolean(val);
  if (this.state.busy || this.state.pnlBusy || this.state.demo || this.state.includeDrafts === next) return;
  this.state.includeDrafts = next;
  this.state.dedChannelFilter = "";
  this.state.expenseGroupTab = "all";
  await this.load({ swr: true });
  if (this.state.error) this.state.includeDrafts = !next;
 }

 openKpiSheet(key, returnTo = null, opts = {}) {
  if (!["result", "sales", "deductions", "costs"].includes(key)) return;
  this.state.sheetShowOpex = false;
  this.state.sheetExpandedBranch = null;
  this.state.sheetDedGroup = opts.dedGroup || "all";
  this.state.sheetCostSection = opts.costSection || "all";
  this.state.sheet = { kind: key, id: null, returnTo };
 }

 openChannelSheet(ch, returnTo = null) {
  if (!ch) return;
  this.state.sheet = { kind: "channel", id: ch.key, returnTo };
 }

 openBranchSheet(row, returnTo = null) {
  if (!row) return;
  this.state.sheet = { kind: "branch", id: row.id, returnTo };
 }

 backFromSheet() {
  const ret = this.state.sheet?.returnTo;
  if (!ret) return;
  this.openKpiSheet(ret.kind, null);
 }

 toggleSheetOpex() {
  this.state.sheetShowOpex = !this.state.sheetShowOpex;
 }

 setSheetBranchSort(mode) {
  this.state.sheetBranchSort = mode;
 }

 toggleSheetBranch(id) {
  this.state.sheetExpandedBranch = this.state.sheetExpandedBranch === id ? null : id;
 }

 setSheetDedGroup(grp) {
  this.state.sheetDedGroup = this.state.sheetDedGroup === grp && grp !== "all" ? "all" : grp;
 }

 setSheetCostSection(sec) {
  this.state.sheetCostSection = sec;
 }

 async focusSheetBranch(row) {
  if (!row) return;
  const target = String(this.state.unit) === String(row.id) ? "" : String(row.id);
  await this.selectUnit(target);
 }

 async openSheetBranchRevenue(row, report = true) {
  if (!row || this.state.demo) return;
  this.closeSheet();
  await this.open(row, report);
 }

 async openSheetPnl() {
  if (this.state.demo) return;
  this.closeSheet();
  await this.openPnl();
 }

 closeSheet() {
  this.state.sheet = null;
  this.state.sheetShowOpex = false;
  this.state.sheetExpandedBranch = null;
 }

 get activeSheet() {
  const s = this.state.sheet;
  if (!s) return null;
  const period = this.appliedRangeLabel;
  const unitLbl = this.selectedUnitLabel;

  if (s.kind === "result") {
   return {
    kind: "result",
    eyebrow: "Restaurant P&L reconciliation",
    title: "Operating Result",
    subtitle: `${unitLbl} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportCostBreakdownCsv(),
    odooLabel: "Open Company P&L",
    odooAction: () => this.openPnl(),
   };
  }

  if (s.kind === "sales") {
   return {
    kind: "sales",
    eyebrow: "Revenue & channel payout bridge",
    title: "Net Settlements",
    subtitle: `${unitLbl} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportChannelsCsv(),
    odooLabel: "Open Daily Revenue",
    odooAction: () => this.openSelected(false),
   };
  }

  if (s.kind === "deductions") {
   return {
    kind: "deductions",
    eyebrow: "Net Sales = Gross − Commission (Ads & Discounts in OPEX, not deducted twice)",
    title: "Sales Deductions",
    subtitle: `${unitLbl} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportDeductionsCsv(),
    odooLabel: "Open Revenue P&L",
    odooAction: () => this.openSelected(true),
   };
  }

  if (s.kind === "costs") {
   return {
    kind: "costs",
    eyebrow: "COGS & restaurant overhead",
    title: "Total Operating Costs",
    subtitle: `${unitLbl} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportCostBreakdownCsv(),
    odooLabel: "Open Company P&L",
    odooAction: () => this.openPnl(),
   };
  }

  if (s.kind === "channel") {
   const ch = this.channelBreakdown.rows.find((c) => c.key === s.id);
   if (!ch) return null;
   return {
    kind: "channel",
    eyebrow: "Channel economics deep dive",
    title: ch.label,
    subtitle: `${unitLbl} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportChannelsCsv(),
    odooLabel: "Open Daily Revenue",
    odooAction: () => this.openSelected(false),
   };
  }

  if (s.kind === "branch") {
   const row = this.tableRows.find((r) => r.id === s.id);
   if (!row) return null;
   return {
    kind: "branch",
    eyebrow: "Branch revenue profile",
    title: row.name,
    subtitle: `Restaurant branch · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: false,
    exportAction: () => this.exportBranchesCsv(),
    odooLabel: "Open branch revenue",
    odooAction: () => this.open(row, true),
   };
  }

  return null;
 }

 get sheetResultData() {
  const p = this.state.pnl;
  const prof = this.profitCard;
  const cs = this.costStructure;
  const cur = this.selectedCurrency;
  const salesAmt = p?.available && p.netSales !== undefined && p.netSales !== null ? Number(p.netSales) : null;
  const cogsAmt = p?.available && p.totalCogs !== undefined && p.totalCogs !== null ? Math.abs(Number(p.totalCogs)) : null;
  const opexAmt = p?.available && p.totalOpex !== undefined && p.totalOpex !== null ? Math.abs(Number(p.totalOpex)) : null;
  const ebitAmt = p?.available && p.ebit !== undefined && p.ebit !== null ? Number(p.ebit) : null;
  const grossAmt = salesAmt !== null && cogsAmt !== null ? salesAmt - cogsAmt : null;

  const pctOfSales = (v) =>
   v !== null && v !== undefined && salesAmt && Math.abs(salesAmt) > 0
    ? Math.round((Number(v) / salesAmt) * 1000) / 10
    : null;

  const allocSegments = this._buildSheetSegments(
   [
    { key: "cogs", label: "COGS", amount: Math.max(0, cogsAmt || 0), color: "#6366f1" },
    { key: "opex", label: "OpEx", amount: Math.max(0, opexAmt || 0), color: "#f59e0b" },
    { key: "ebit", label: "Result", amount: Math.max(0, ebitAmt || 0), color: "#009B0F" },
   ],
   ["#6366f1", "#f59e0b", "#009B0F"],
   3,
  );

  const opexGroups = (cs?.opexGroups || []).map((g) => ({
   ...g,
   pctOfSales: pctOfSales(Math.abs(Number(g.amount || 0))),
  }));

  const sortMode = this.state.sheetBranchSort || "net_sales";
  const branches = [...this.tableRows]
   .sort((a, b) => Number(b[sortMode] || 0) - Number(a[sortMode] || 0))
   .map((r) => {
    const exp = Number(r.expected || 0);
    const rec = Number(r.received || 0);
    const recPct = exp > 0 && Number.isFinite(rec) ? Math.min(100, Math.round((rec / exp) * 100)) : null;
    return {
     ...r,
     recPct,
     recLabel: recPct !== null ? `${recPct}% matched` : "—",
     recTone: recPct === null ? "is-neutral" : recPct >= 95 ? "is-brand" : "is-warn",
     isExpanded: this.state.sheetExpandedBranch === r.id,
     isFocused: String(this.state.unit) === String(r.id),
    };
   });

  return {
   value: prof.value,
   negative: prof.negative,
   isMissing: ebitAmt === null,
   tagLabel: prof.margin !== null ? `${prof.margin}% margin` : (p?.provisional ? "Provisional" : "Pending close"),
   tagTone: ebitAmt === null ? "is-warn" : prof.negative ? "is-danger" : "is-brand",
   allocSegments,
   footnote: prof.note || (this.state.includeDrafts ? "Live · includes pending sales and draft bills." : "Posted Company P&L for selected branches."),
   salesDisplay: p?.available ? this.moneyLabel(p.netSalesDisplay) : "—",
   cogsDisplay: cs?.cogsTotal || "—",
   cogsHasAmount: cogsAmt !== null,
   cogsPct: pctOfSales(cogsAmt),
   grossDisplay: grossAmt !== null ? this.fmtMoney(grossAmt, cur) : "—",
   grossPct: pctOfSales(grossAmt),
   opexDisplay: cs?.opexTotal || "—",
   opexPct: pctOfSales(opexAmt),
   opexGroups,
   showOpex: this.state.sheetShowOpex,
   resultDisplay: prof.value,
   marginPct: prof.margin,
   ratioLabel: prof.ratio !== null ? `${prof.ratio}%` : "—",
   sortMode,
   branches,
  };
 }

 get sheetSalesData() {
  const sales = this.salesHeroCard;
  const ch = this.channelBreakdown;
  const cur = this.selectedCurrency;
  const gross = ch.totalGross || 0;
  const sumComm = ch.rows.reduce((s, r) => s + Number(r.commission || 0), 0);
  const sumNet = ch.rows.reduce((s, r) => s + Number(r.netSales || 0), 0);
  const sumMkt = ch.rows.reduce((s, r) => s + Number(r.marketing || 0), 0);
  const sumExp = ch.rows.reduce((s, r) => s + Number(r.salesExpense || 0), 0);
  const sumSettle = ch.rows.reduce((s, r) => s + Number(r.expected || 0), 0);

  const pctGross = (v) => (gross > 0 ? Math.round((Number(v || 0) / gross) * 1000) / 10 : null);
  const payoutPct = pctGross(sumSettle);

  const allocSegments = this._buildSheetSegments(
   ch.rows.map((r) => ({ key: r.key, label: r.label, amount: r.expected, color: r.color })),
   ["#009B0F", "#0ea5e9", "#f43f5e", "#f59e0b"],
   4,
  );

  const channels = ch.rows.map((r) => ({
   ...r,
   dedTone: r.dedRate >= 20 ? "is-warn" : r.dedRate > 0 ? "is-neutral" : "is-brand",
   barStyle: `width:${Math.min(100, Math.max(4, r.share || 0))}%;background:${r.color}`,
  }));

  const days = sales.trend || [];
  const maxAmt = Math.max(...days.map((d) => Math.max(0, Number(d.in_amount || 0))), 1);
  let peakAmt = 0;
  for (const d of days) {
   const v = Number(d.in_amount || 0);
   if (v > peakAmt) peakAmt = v;
  }
  const pulseDays = days.map((d) => {
   const amt = Math.max(0, Number(d.in_amount || 0));
   const pct = amt > 0 ? Math.max(10, Math.round((amt / maxAmt) * 100)) : 4;
   const dateObj = d.date ? new Date(d.date + "T00:00:00Z") : null;
   const fullDate = dateObj
    ? new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", timeZone: "UTC" }).format(dateObj)
    : d.date || "";
   const tick = d.date ? String(Number(d.date.slice(-2))) : "";
   return {
    date: d.date,
    tick,
    heightStyle: `height:${pct}%`,
    isPeak: peakAmt > 0 && amt === peakAmt,
    isZero: amt <= 0,
    tooltip: `${fullDate} · ${this.fmtMoney(amt, cur)}`,
   };
  });

  return {
   value: sales.value,
   tagLabel: payoutPct !== null ? `${payoutPct}% net payout` : `${ch.rows.length} channels`,
   tagTone: payoutPct !== null && payoutPct < 80 ? "is-warn" : "is-brand",
   allocSegments,
   bridge: {
    hasGross: gross > 0,
    grossDisplay: ch.totals.grossDisplay,
    commissionDisplay: ch.totals.commissionDisplay,
    hasCommission: Math.abs(sumComm) > 0.0001,
    commissionPct: pctGross(sumComm),
    netDisplay: ch.totals.netDisplay,
    netPct: pctGross(sumNet),
    marketingDisplay: ch.totals.marketingDisplay,
    hasMarketing: Math.abs(sumMkt) > 0.0001,
    marketingPct: pctGross(sumMkt),
    salesExpenseDisplay: ch.totals.salesExpenseDisplay,
    hasSalesExpense: Math.abs(sumExp) > 0.0001,
    salesExpensePct: pctGross(sumExp),
    settlementDisplay: ch.totals.expectedDisplay,
    settlementPct: payoutPct,
   },
   channels,
   trendKpis: sales.kpis,
   pulseDays,
   dayCount: days.length,
  };
 }

 get sheetDeductionsData() {
  const ded = this.deductionBreakdown;
  const cur = this.selectedCurrency;
  const activeGrp = this.state.sheetDedGroup || "all";
  const allocSegments = this._buildSheetSegments(
   ded.groups.map((g) => ({ key: g.key, label: g.shortLabel, amount: g.amount, color: g.color })),
   ["#f59e0b", "#6366f1", "#f43f5e", "#8A8A85"],
   4,
  );
  const groups = ded.groups.map((g) => ({
   ...g,
   isSelected: activeGrp === g.key,
   barStyle: `width:${Math.min(100, Math.max(4, g.shareDed || 0))}%;background:${g.color}`,
  }));
  const items = (activeGrp === "all" ? ded.allItems : ded.allItems.filter((i) => i.group === activeGrp))
   .slice()
   .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const filteredTotal = items.reduce((s, i) => s + Number(i.amount || 0), 0);
  const filteredShareDed = ded.totalDed > 0 ? Math.round((filteredTotal / ded.totalDed) * 1000) / 10 : 0;
  return {
   value: ded.totalDisplay,
   effectiveRate: ded.effectiveRate,
   tagTone: ded.effectiveRate >= 20 ? "is-warn" : "",
   allocSegments,
   groups,
   activeGrp,
   items,
   totalItemCount: ded.allItems.length,
   filteredTotalDisplay: this.fmtMoney(filteredTotal, cur),
   filteredShareDed,
  };
 }

 get sheetCostsData() {
  const p = this.state.pnl;
  const prof = this.profitCard;
  const cs = this.costStructure;
  const salesAmt = p?.available ? Number(p.netSales || 0) : 0;
  const cogsAmt = p?.available ? Math.abs(Number(p.totalCogs || 0)) : 0;
  const opexAmt = p?.available ? Math.abs(Number(p.totalOpex || 0)) : 0;
  const pctSales = (v) => (salesAmt > 0 ? Math.round((Math.abs(Number(v || 0)) / salesAmt) * 1000) / 10 : null);

  const allocSegments = this._buildSheetSegments(
   [
    { key: "cogs", label: "COGS", amount: cogsAmt, color: "#6366f1" },
    { key: "opex", label: "OpEx", amount: opexAmt, color: "#f59e0b" },
   ],
   ["#6366f1", "#f59e0b"],
   2,
  );

  const decorate = (rows) =>
   (rows || []).map((g) => ({
    ...g,
    shareOfSales: pctSales(g.amount),
    barStyle: `width:${Math.min(100, Math.max(4, g.share || 0))}%;background:${g.color}`,
   }));

  const section = this.state.sheetCostSection || "all";
  return {
   value: prof.totalExpDisplay,
   tagLabel: prof.ratio !== null ? `${prof.ratio}% of sales` : "",
   allocSegments,
   footnote: `COGS ${cs?.cogsTotal || "—"} · OpEx ${cs?.opexTotal || "—"}`,
   section,
   cogsTotal: cs?.cogsTotal || "—",
   opexTotal: cs?.opexTotal || "—",
   cogsGroups: decorate(cs?.cogsGroups),
   opexGroups: decorate(cs?.opexGroups),
  };
 }

 get sheetChannelData() {
  const key = this.state.sheet?.id;
  const ch = this.channelBreakdown.rows.find((c) => c.key === key);
  if (!ch) return null;
  const gross = Number(ch.grossSales || 0);
  const pctGross = (v) => (gross > 0 ? Math.round((Number(v || 0) / gross) * 1000) / 10 : null);

  const allocSegments = this._buildSheetSegments(
   [
    { key: "settle", label: "Net Settlement", amount: Math.max(0, ch.expected), color: "#009B0F" },
    { key: "comm", label: "Commissions", amount: Math.max(0, ch.commission), color: "#f59e0b" },
    { key: "mkt", label: "Marketing", amount: Math.max(0, ch.marketing), color: "#6366f1" },
    { key: "exp", label: "Sales Expenses", amount: Math.max(0, ch.salesExpense), color: "#f43f5e" },
   ],
   ["#009B0F", "#f59e0b", "#6366f1", "#f43f5e"],
   4,
  );

  const components = this.deductionBreakdown.allItems
   .filter((item) => item.channelKeys.includes(ch.key))
   .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));

  return {
   ch,
   tagTone: ch.dedRate >= 20 ? "is-warn" : "is-brand",
   allocSegments,
   pct: {
    commission: pctGross(ch.commission),
    net: pctGross(ch.netSales),
    marketing: pctGross(ch.marketing),
    salesExpense: pctGross(ch.salesExpense),
    expected: pctGross(ch.expected),
   },
   components,
  };
 }

 get sheetBranchData() {
  const id = this.state.sheet?.id;
  const row = this.tableRows.find((r) => r.id === id);
  if (!row) return null;
  const cur = row.currency_name || this.selectedCurrency;
  const totalNet = this.tableRows.reduce((s, r) => s + Number(r.net_sales || 0), 0);
  const sharePct = totalNet > 0 ? Math.round((Number(row.net_sales || 0) / totalNet) * 1000) / 10 : null;
  const expected = Math.max(0, Number(row.expected || 0));
  const received = Math.max(0, Number(row.received || 0));
  const pending = Math.max(0, expected - received);
  const recPct = expected > 0 && Number.isFinite(Number(row.received)) ? Math.min(100, Math.round((received / expected) * 100)) : null;

  const coverageSegments = expected > 0
   ? this._buildSheetSegments(
      [
       { key: "rec", label: "Reconciled", amount: Math.min(received, expected), color: "#009B0F" },
       { key: "pend", label: "Pending", amount: pending, color: "#f59e0b" },
      ],
      ["#009B0F", "#f59e0b"],
      2,
     )
   : [];

  const branchChannels = (row.channels || [])
   .map((c) => {
    const meta = CHANNEL_META[c.channel] || CHANNEL_META.other;
    const chNet = Number(c.net_sales || 0);
    const chGross = Number(c.gross_sales || 0);
    const chDed = Number(c.total_deduction || 0);
    const chShare = Number(row.net_sales || 0) > 0 ? Math.round((chNet / Number(row.net_sales)) * 1000) / 10 : 0;
    const dedRate = chGross > 0 ? Math.round((chDed / chGross) * 1000) / 10 : 0;
    return {
     key: c.channel || "other",
     label: meta.label,
     color: meta.color,
     netSales: chNet,
     netDisplay: this.fmtMoney(chNet, cur),
     expectedDisplay: this.fmtMoney(Number(c.expected || 0), cur),
     share: chShare,
     dedRate,
     barStyle: `width:${Math.min(100, Math.max(4, chShare))}%;background:${meta.color}`,
    };
   })
   .sort((a, b) => b.netSales - a.netSales);

  return {
   row,
   shareLabel: sharePct !== null ? `${sharePct}% of net sales` : (row.currency_name || this.selectedCurrency),
   recPct,
   coverageSegments,
   channels: branchChannels,
   isFocused: String(this.state.unit) === String(row.id),
  };
 }

 runSheetExport() {
  const act = this.activeSheet?.exportAction;
  if (act) act();
 }

 async runSheetOdooAction() {
  const act = this.activeSheet?.odooAction;
  this.closeSheet();
  if (act && !this.state.demo) await act();
 }

 // ==========================================================================
 // CSV EXPORTS (UTF-8 BOM)
 // ==========================================================================
 _periodSlug() {
  return `${this.state.appliedFrom || this.state.dateFrom || "start"}-to-${this.state.appliedTo || this.state.dateTo || "end"}`;
 }

 exportDailySalesCsv() {
  const s = this.salesHeroCard;
  if (!s.trend?.length) return;
  downloadLumaCsv(
   `somot-revenue-daily-${this._periodSlug()}.csv`,
   ["Date", "Net Sales", "Currency"],
   s.trend.map((d) => [d.date, Number(d.in_amount || 0), s.currency]),
  );
 }

 exportChannelsCsv() {
  const rows = this.channelBreakdown.rows || [];
  if (!rows.length) return;
  const cur = this.selectedCurrency;
  downloadLumaCsv(
   `somot-revenue-channels-${this._periodSlug()}.csv`,
   ["Channel", "Share %", "Gross Sales", "Commissions", "Net Sales", "Marketing", "Sales Expenses", "Net Settlement", "Ded. %", "Currency"],
   rows.map((r) => [r.label, r.share, r.grossSales, r.commission, r.netSales, r.marketing, r.salesExpense, r.expected, r.dedRate, cur]),
  );
 }

 exportDeductionsCsv() {
  const items = this.deductionBreakdown.filteredItems || [];
  if (!items.length) return;
  const cur = this.selectedCurrency;
  downloadLumaCsv(
   `somot-revenue-deductions-${this._periodSlug()}.csv`,
   ["Deduction Item", "Group", "Channels", "% of Deductions", "% of Gross", "Amount", "Currency"],
   items.map((i) => [i.label, i.groupBadge, i.channelBadges.map((c) => c.label).join(" / "), i.shareDed, i.shareGross, i.amount, cur]),
  );
 }

 exportBranchesCsv() {
  const rows = this.filteredBranchRows || [];
  if (!rows.length) return;
  downloadLumaCsv(
   `somot-revenue-branches-${this._periodSlug()}.csv`,
   ["Branch", "Gross Sales", "Net Sales", "Net Settlement", "Reconciled Receipts", "Currency"],
   rows.map((r) => [r.name, r.gross_sales_display, r.net_sales_display, r.expected_display, r.received_display, r.currency_name || this.selectedCurrency]),
  );
 }

 exportCostBreakdownCsv() {
  const cs = this.costStructure;
  if (!cs) return;
  const cur = this.selectedCurrency;
  const rows = [
   ...(cs.cogsGroups || []).map((g) => ["COGS", g.label, g.amount, g.share, cur]),
   ...(cs.opexGroups || []).map((g) => ["Operating Expense", g.label, g.amount, g.share, cur]),
  ];
  if (!rows.length) return;
  downloadLumaCsv(
   `somot-revenue-costs-${this._periodSlug()}.csv`,
   ["Section", "Category", "Amount", "Share %", "Currency"],
   rows,
  );
 }

 async open(row, report = false) {
  if (this.state.demo) return;
  return this.openUnits([row.id], report);
 }

 async openSelected(report = false) {
  if (this.state.demo) return;
  return this.openUnits(this.rows.map((r) => r.id), report);
 }

 async openUnits(ids, report) {
  if (!ids.length) return;
  REV_SWR_CACHE.clear();
  REV_PNL_SWR_CACHE.clear();
  return this.action.doAction(
   await this.orm.call("res.company", "somot_overview_open", [], {
    unit_ids: ids,
    report,
    date_from: this.state.appliedFrom || null,
    date_to: this.state.appliedTo || null,
   }),
  );
 }

 async openPnl() {
  if (this.state.demo) return;
  REV_SWR_CACHE.clear();
  REV_PNL_SWR_CACHE.clear();
  const ctx = {};
  if (this.state.appliedFrom) ctx.date_from = this.state.appliedFrom;
  if (this.state.appliedTo) ctx.date_to = this.state.appliedTo;
  if (this.state.unit) ctx.company_ids = [Number(this.state.unit)];
  return this.action.doAction("somot_revenue_control.action_company_pnl_matrix", {
   additionalContext: ctx,
  });
 }
}

registry.category("actions").add("somot_revenue_control.overview", RevenueOverview);

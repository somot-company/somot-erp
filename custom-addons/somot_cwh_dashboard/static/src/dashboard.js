/** @odoo-module **/
import { CwhLocationMap } from "./location_map";
import { RevenueBarChart } from "@somot_revenue_control/revenue_chart";
import { AnimatedAmount } from "@somot_revenue_control/animated_amount";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
import { downloadLumaCsv, buildRosePieSlices } from "@somot_theme/reui_csv";
import { Component, onWillStart, onWillUnmount, useEffect, useRef, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { user } from "@web/core/user";

const CWH_SWR_CACHE = new Map();
const CWH_SWR_FRESH_MS = 30_000;
const CWH_SWR_MAX_AGE_MS = 300_000;
const CWH_SWR_MAX_ENTRIES = 24;

function cwhSwrSet(key, value) {
 if (!key) return;
 CWH_SWR_CACHE.delete(key);
 CWH_SWR_CACHE.set(key, { ts: Date.now(), value });
 while (CWH_SWR_CACHE.size > CWH_SWR_MAX_ENTRIES) {
  CWH_SWR_CACHE.delete(CWH_SWR_CACHE.keys().next().value);
 }
}
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";

export class CwhDashboard extends Component {
 static template = "somot_cwh_dashboard.Overview";
 static path = "cwh-sales";
 static displayName = "Central Warehouse";
 static components = { AnimatedAmount, CwhLocationMap, RevenueBarChart, Dropdown, DropdownItem, SomotCalendarPicker };
 static props = ["*"];

 setup() {
  this.orm = useService("orm");
  this.action = useService("action");
  this.notification = useService("notification");
  this._unmounted = false;
  this._loadSeq = 0;
  onWillUnmount(() => { this._unmounted = true; });
  this.sheetDialog = useRef("cwh-sheet-dialog");
  this.topSalesSearchRef = useRef("cwh-top-sales-search");
  const sidebarDemo = useService("somot.dashboard_demo");
  const demoOwner = {};
  useEffect(() => {
   sidebarDemo.set(demoOwner, Boolean(this.state.business?.uiDemoAllowed), this.state.demo, () => this.toggleDemo());
   return () => sidebarDemo.clear(demoOwner);
  }, () => [this.state.demo, this.state.business?.uiDemoAllowed]);
  this.state = useState({
   data: null,
   business: null,
   selectedCustomer: null,
   hoveredCostGroup: null,
   hoveredCostSource: "chart",
   hoveredCategory: null,
   trendChartMode: "bars",
   hoveredTrendDay: null,
   topSalesTab: "revenue",
   includeDrafts: true,
   topSalesQuery: "",
   topSalesPage: 1,
   topSalesSortKey: "value",
   topSalesSortDir: "descending",
   opsTab: "attention",
   quantityUnit: "",
   demo: false,
   from: "",
   to: "",
   branch: "",
   busy: false,
   error: "",
   stockUnit: "",
   sheet: null,
   sheetShowOpex: false,
   sheetBranchSort: "sales",
   sheetExpandedBranch: null,
  });

  const owner = this;
  this.onDateRangeChange = ({ from, to }) => {
   if (!from || !to) return;
   if (from !== this.state.from || to !== this.state.to) {
    this.state.from = from;
    this.state.to = to;
    this.load({ swr: true });
   }
  };
  this.picker = useDateTimePicker({
   target: "cwh-date-range",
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
    if (values?.[0] && values?.[1]) {
     const nextFrom = values[0].toISODate();
     const nextTo = values[1].toISODate();
     if (nextFrom !== owner.state.from || nextTo !== owner.state.to) {
      owner.state.from = nextFrom;
      owner.state.to = nextTo;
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
   () => [this.state.sheet, this.state.business],
  );

  useEffect(
   () => {
    const onKey = (ev) => {
     if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey || this.activeSheet) return;
     const t = ev.target;
     if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
     const el = this.topSalesSearchRef.el;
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

  this.applied = {};
  onWillStart(() => this.load({ swr: true }));
 }

 _cwhSwrKey(fromVal, toVal) {
  return JSON.stringify({
   uid: user.userId || 0,
   cids: Array.isArray(user.context?.allowed_company_ids) ? user.context.allowed_company_ids : [],
   from: fromVal || "",
   to: toVal || "",
   branch: this.state.branch || "",
   drafts: Boolean(this.state.includeDrafts),
  });
 }

 _applyCwhBundle(bundle, seq, { resetSelection = true } = {}) {
  if (this._unmounted || seq !== this._loadSeq) return;
  const { data, applied, business } = bundle;
  if (resetSelection) this.state.selectedCustomer = null;
  this.live = data;
  this.applied = applied;
  this.state.from = data.dateFrom;
  this.state.to = data.dateTo;
  this.state.data = data;
  this.realBusiness = business;
  this.state.demo = Boolean(business.available && business.uiDemoAllowed && (this.demoChoice ?? true));
  this.state.business = this.state.demo ? this.demoBusiness(business) : business;
 }

 async _fetchCwhBundle(reqKey, seq, { silent = false } = {}) {
  if (!silent) {
   this.state.busy = true;
   this.state.error = "";
  }
  try {
   const args = {
    date_from: this.state.from || null,
    date_to: this.state.to || null,
    branch_id: this.state.branch ? Number(this.state.branch) : null,
   };
   const data = await this.orm.call("somot.cwh.dashboard", "overview", [], args);
   const applied = { ...args, date_from: data.dateFrom, date_to: data.dateTo };
   let business;
   try {
    business = await this.orm.call("somot.cwh.dashboard", "business_overview", [], { ...applied, include_drafts: this.state.includeDrafts });
   } catch (error) {
    business = { available: false, reason: error.message || "Financial results could not be loaded." };
   }
   const bundle = { data, applied, business };
   cwhSwrSet(reqKey, bundle);
   const resolvedKey = this._cwhSwrKey(data.dateFrom, data.dateTo);
   if (resolvedKey !== reqKey) cwhSwrSet(resolvedKey, bundle);
   this._applyCwhBundle(bundle, seq, { resetSelection: !silent });
  } catch (e) {
   if (!silent && !this._unmounted && seq === this._loadSeq) {
    this.state.error = e.message || "Unable to load CWH results.";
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
  const data = this.state.data;
  return data?.dateFrom && data?.dateTo
   ? deserializeDate(data.dateFrom).toFormat("dd LLL yyyy") + " – " + deserializeDate(data.dateTo).toFormat("dd LLL yyyy")
   : "Select period";
 }

 get rangeLabel() {
  return this.state.from && this.state.to
   ? deserializeDate(this.state.from).toFormat("dd LLL yyyy") + " – " + deserializeDate(this.state.to).toFormat("dd LLL yyyy")
   : "Select period";
 }

 async load(opts) {
  const isEvent = typeof Event !== "undefined" && opts instanceof Event;
  const force = isEvent || Boolean(opts?.force);
  const swr = !force && Boolean(opts?.swr);
  if (this.state.busy && !force) return;
  const seq = ++this._loadSeq;
  const reqKey = this._cwhSwrKey(this.state.from, this.state.to);
  if (force) {
   CWH_SWR_CACHE.clear();
  } else if (swr) {
   const entry = CWH_SWR_CACHE.get(reqKey);
   if (entry) {
    const age = Date.now() - entry.ts;
    if (age < CWH_SWR_MAX_AGE_MS) {
     this._applyCwhBundle(entry.value, seq, { resetSelection: true });
     this.state.busy = false;
     if (age >= CWH_SWR_FRESH_MS) {
      void this._fetchCwhBundle(reqKey, seq, { silent: true });
     }
     return;
    }
   }
  }
  await this._fetchCwhBundle(reqKey, seq, { silent: false });
 }

 async toggleDrafts() {
  this.state.includeDrafts = !this.state.includeDrafts;
  await this.load({ swr: true });
 }

 async setIncludeDrafts(val) {
  const next = Boolean(val);
  if (this.state.busy || this.state.demo || this.state.includeDrafts === next) return;
  this.state.includeDrafts = next;
  await this.load({ swr: true });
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

 async open(kind, id = null) {
  if (this.state.demo) return;
  CWH_SWR_CACHE.clear();
  try {
   await this.action.doAction(
    await this.orm.call("somot.cwh.dashboard", "open_records", [], { ...this.applied, kind, record_id: id }),
   );
  } catch (e) {
   this.notification.add(e.message, { type: "danger" });
  }
 }

 async openBusiness(kind = "pnl", id = null) {
  if (this.state.demo) return;
  CWH_SWR_CACHE.clear();
  try {
   await this.action.doAction(
    await this.orm.call("somot.cwh.dashboard", "open_business", [], { ...this.applied, kind, record_id: id }),
   );
  } catch (e) {
   this.notification.add(e.message, { type: "danger" });
  }
 }

 toggleDemo() {
  this.state.demo = !this.state.demo;
  this.demoChoice = this.state.demo;
  this.state.selectedCustomer = null;
  this.state.sheet = null;
  this.state.business = this.state.demo ? this.demoBusiness(this.realBusiness) : this.realBusiness;
 }

 demoBusiness(real) {
  const amounts = [186400, 112600, 73800, 29400, 44400];
  const money = (n) => new Intl.NumberFormat("en-PH", { style: "currency", currency: real.currency }).format(n);
  const metrics = real.metrics.map((m, i) => ({
   ...m,
   amount: amounts[i],
   value: money(amounts[i]),
   change: [12.4, 8.1, 19.6, 4.2, 24.8][i],
   margin: i === 2 ? 39.6 : i === 4 ? 23.8 : null,
   note: "UI demo · sample only",
   negative: false,
  }));
  const names = ["Pioneer Center", "Catholic Trade", "Unimart", "Ayala Mall", "UST"];
  const sales = [48200, 36400, 42000, 31800, 28000];
  const customers = names
   .map((name, i) => ({
    id: "demo-" + i,
    name,
    amount: sales[i],
    value: money(sales[i]),
    invoices: 8 + i,
    orderCount: [12, 9, 11, 8, 7][i],
    fullyInvoiced: [7, 6, 8, 5, 4][i],
    notFullyInvoiced: [5, 3, 3, 3, 3][i],
    share: Math.round(sales[i] / 186.4) / 10,
    percent: sales[i] / 482,
   }))
   .sort((a, b) => b.amount - a.amount);
  const expenses = [
   ["labor", "Labor Costs", 18400],
   ["rental", "Rental", 6200],
   ["utilities", "Utilities", 3200],
   ["other_expense", "Other Expenses", 1600],
  ].map(([key, label, amount]) => ({
   key,
   label,
   amount,
   value: money(amount),
   share: Math.round(amount / 29.4) / 10,
   percent: amount / 184,
  }));
  const cogsBreakdown = [
   ["cogs_processed", "Processed Products", 52400],
   ["cogs_vegetables", "Vegetables", 21800],
   ["cogs_beverages", "Beverages", 14600],
   ["cogs_groceries", "Groceries", 11200],
   ["cogs_condiments", "Condiments", 7400],
   ["cogs_packaging", "Take-out Materials", 5200],
  ].map(([key, label, amount]) => ({
   key,
   label,
   amount,
   value: money(amount),
   share: Math.round((amount / 1126) * 10) / 10,
  }));
  const trend = real.trend.map((d, i) => ({
   ...d,
   in_amount: i % 4 === 0 ? 0 : 4200 + ((i * 1739) % 9600),
   has_data: i % 4 !== 0,
  }));
  const trendTotal = trend.reduce((sum, d) => sum + d.in_amount, 0);
  if (trendTotal) {
   let allocated = 0;
   const populated = trend.filter((d) => d.has_data);
   populated.forEach((d, i) => {
    d.in_amount = i === populated.length - 1 ? 186400 - allocated : Math.round((d.in_amount / trendTotal) * 186400);
    allocated += d.in_amount;
   });
  }
  const treasury = real.treasury.map((t, i) => ({
   ...t,
   value: money([142000, 101200, 44400, 21800][i]),
   note: "UI demo · sample only",
  }));
  const productNames = [
   "Pho Broth Pack", "Rice Noodles Pack", "Banh Mi Bread Pack", "Beef Slices Pack",
   "Spring Rolls Pack", "Pork Marinade Pack", "Chicken Stock Pack", "Fish Sauce Bottle",
   "Coffee Concentrate", "Pickled Vegetables",
  ];
  const productAmounts = [37000, 29600, 25100, 21400, 18100, 16200, 12800, 10100, 9100, 7000];
  const products = productNames.map((name, i) => ({
   id: "demo-product-" + i,
   name,
   quantity: [185, 296, 502, 107, 181, 108, 128, 101, 91, 140][i],
   uom: "Units",
   amount: productAmounts[i],
   value: money(productAmounts[i]),
  }));
  const ranked = (rows, key) =>
   rows
    .map((r) => ({ ...r }))
    .sort((a, b) => b[key] - a[key])
    .map((r) => ({ ...r, percent: (r[key] / Math.max(...rows.map((x) => x[key]), 1)) * 100 }));
  const categories = [
   ["Meal Prep", 65000, 54200],
   ["Broths", 48200, 43500],
   ["Bakery", 39500, 41800],
   ["Sauces", 21900, 18400],
   ["Beverages", 11800, 9600],
  ].map(([name, amount, prevAmount], i) => ({
   id: "demo-category-" + i,
   name,
   amount,
   value: money(amount),
   prevAmount,
   prevValue: money(prevAmount),
   change: Math.round(((amount - prevAmount) / prevAmount) * 1000) / 10,
  }));
  const topSales = {
   productCount: 10,
   netRevenue: 186400,
   netRevenueDisplay: money(186400),
   quantityGroups: [{ id: "demo-units", name: "Units", rows: ranked(products, "quantity") }],
   revenue: ranked(products, "amount"),
   categories: ranked(categories, "amount"),
  };
  return {
   ...real,
   totalExpenses: 142000,
   totalExpensesDisplay: money(142000),
   totalExpensesChange: 7.2,
   cogsBreakdown,
   totalOrderCount: 47,
   fullyInvoiced: 30,
   notFullyInvoiced: 17,
   metrics,
   customers,
   expenses,
   trend,
   treasury,
   topSales,
   provisional: false,
   reviews: [],
   scopeNote: "UI DEMO — sample figures for layout only; no accounting records are created.",
  };
 }

 get operationsHero() {
  return this.state.demo ? null : this.state.business?.operations;
 }

 get heroTrend() {
  return this.operationsHero?.trend || this.state.business?.trend || [];
 }

 get trendKpis() {
  const business = this.state.business;
  const days = this.heroTrend;
  const recorded = days.filter(
   (d) => Number.isFinite(d.in_amount) && (d.has_data === true || (d.has_data === undefined && d.in_amount !== 0)),
  );
  const money = (value) => new Intl.NumberFormat("en-PH", { style: "currency", currency: business.currency }).format(value);
  const total = recorded.reduce((sum, d) => sum + d.in_amount, 0);
  const positive = recorded.filter((d) => d.in_amount > 0);
  const peak = positive.reduce((best, d) => (!best || d.in_amount > best.in_amount ? d : best), null);
  const peakDate = peak
   ? new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(peak.date + "T00:00:00Z"))
   : "—";
  const activePct = days.length ? Math.round((positive.length / days.length) * 100) : 0;
  return [
   {
    key: "average",
    icon: "chart-avg",
    iconTone: "",
    label: "Average / Day",
    value: recorded.length && days.length ? this.moneyLabel(money(total / days.length)) : "—",
    meta: "",
    isBrand: false,
    detail: "Calendar days in selected period",
   },
   {
    key: "peak",
    icon: "trophy",
    iconTone: peak ? "is-brand" : "",
    label: "Highest Day",
    value: peak ? this.moneyLabel(money(peak.in_amount)) : "—",
    meta: peak ? peakDate : "",
    isBrand: Boolean(peak),
    detail: peakDate,
   },
   {
    key: "active",
    icon: "calendar-check",
    iconTone: "",
    label: "Active Days",
    value: `${positive.length}/${days.length}`,
    meta: days.length ? `${activePct}%` : "",
    isBrand: false,
    detail: this.operationsHero ? "Days with confirmed sales orders" : "Days with positive recognized sales",
   },
  ];
 }

 get trendColumnChart() {
  const business = this.state.business;
  const days = this.heroTrend || [];
  const cur = business?.currency || "PHP";
  const fmtFull = (v) =>
   this.moneyLabel(new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", { style: "currency", currency: cur }).format(v));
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
   label: i === 0 ? "0" : this.compactAxisMoney(step * i),
   isZero: i === 0,
  }));
  const total = vals.reduce((s, v) => s + v, 0);
  const avg = days.length ? total / days.length : 0;
  const avgDisplay = fmtFull(avg);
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
    display: fmtFull(amt),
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
   avgLabel: `Avg ${this.compactAxisMoney(avg)}`,
   hoveredBar,
   densityClass,
  };
 }

 get cwhKpiCards() {
  const b = this.state.business;
  if (!b?.available) return [];
  const byKey = (k) => b.metrics.find((m) => m.key === k);
  const ebit = byKey("ebit");
  const sales = byKey("net_sales");
  const cogs = byKey("total_cogs");
  const opex = byKey("total_opex");
  const ops = this.operationsHero;
  const prof = this.profitCard;
  const salesPalette = ["#009B0F", "#0ea5e9", "#f59e0b", "#94a3b8"];
  const costPalette = ["#6366f1", "#06b6d4", "#f59e0b", "#94a3b8"];

  const buildSegments = (items, palette, maxNamed = 3) => {
   const pos = (items || []).filter((i) => Number(i.amount || 0) > 0);
   const total = pos.reduce((s, i) => s + Number(i.amount || 0), 0);
   if (total <= 0) return [];
   const top = pos.slice(0, maxNamed);
   const rest = pos.slice(maxNamed).reduce((s, i) => s + Number(i.amount || 0), 0);
   const combined = rest > 0 ? [...top, { label: "Other", amount: rest }] : top;
   return combined.map((item, idx) => ({
    key: item.key || item.name || item.label || String(idx),
    label: item.label || item.name || "Other",
    pct: Math.round((Number(item.amount || 0) / total) * 1000) / 10,
    flex: Math.max(4, (Number(item.amount || 0) / total) * 100),
    color: palette[idx % palette.length],
   }));
  };

  const trendPill = (change, invertGood = false) => {
   if (change === null || change === undefined) return null;
   const isGood = change === 0 ? null : invertGood ? change < 0 : change > 0;
   return {
    icon: change > 0 ? "arrow-up" : change < 0 ? "arrow-down" : "minus",
    label: `${Math.abs(change)}%`,
    tone: isGood === null ? "is-neutral" : isGood ? "is-good" : "is-bad",
   };
  };

  const salesAmt = ops?.orderAmount ?? Number(sales?.amount || 0);
  const cogsAmt = ops?.purchaseAmount ?? Number(cogs?.amount || 0);
  const opexAmt = Number(opex?.amount || 0);
  const cogsShare = salesAmt > 0 ? Math.round((cogsAmt / salesAmt) * 1000) / 10 : null;
  const opexShare = salesAmt > 0 ? Math.round((opexAmt / salesAmt) * 1000) / 10 : null;
  const salesSegs = buildSegments(
   (b.customers || []).map((c) => ({ key: c.id, label: c.name, amount: c.amount })),
   salesPalette,
   3,
  );
  const materialGroups = ops?.purchaseGroups ?? b.cogsBreakdown ?? [];
  const cogsSegs = buildSegments(materialGroups, costPalette, 3);
  const opexSegs = buildSegments(b.expenses || [], ["#0ea5e9", "#f59e0b", "#6366f1", "#94a3b8"], 3);
  const profitSegs = buildSegments(
   [
    { key: "cogs", label: "COGS", amount: Math.max(0, cogsAmt) },
    { key: "opex", label: "OpEx", amount: Math.max(0, opexAmt) },
    { key: "ebit", label: "Profit", amount: Math.max(0, Number(ops ? ops.balanceAmount : ebit?.amount || 0)) },
   ],
   ["#6366f1", "#f59e0b", "#009B0F"],
   3,
  );

  const profitSpark = this._buildSparkline(this.heroTrend);
  const profitSparkLeft = cogsShare !== null ? `COGS ${cogsShare}%` : (ops ? "PO receipt basis" : "Periodic COGS");
  const profitSparkRight = opexShare !== null ? `OpEx ${opexShare}%` : "";

  return [
   {
    key: "profit",
    isHero: true,
    spark: profitSpark,
    sparkLeft: profitSparkLeft,
    sparkRight: profitSparkRight,
    label: prof?.title || "Operating Profit",
    value: prof?.value || "—",
    isBrand: !prof?.negative,
    isNegative: Boolean(prof?.negative),
    pill: prof?.margin !== null && prof?.margin !== undefined
     ? { label: `${prof.margin}% margin`, tone: prof.negative ? "is-danger" : "is-brand" }
     : null,
    trend: trendPill(prof?.change, false),
    segments: profitSegs,
    footer: prof?.kpis?.[2] ? `Expense ratio ${prof.kpis[2].value}` : "Inspect P&L reconciliation",
   },
   {
    key: "sales",
    label: ops ? "Confirmed Sales Orders" : "Net Sales",
    value: ops ? this.moneyLabel(ops.orderValue) : (sales ? this.moneyLabel(sales.value) : "—"),
    isBrand: false,
    isNegative: false,
    pill: b.totalOrderCount ? { label: `${b.totalOrderCount} orders`, tone: "" } : null,
    trend: ops ? null : trendPill(sales?.change, false),
    segments: salesSegs,
    footer: `${b.customers?.length || 0} active branches · Click to inspect`,
   },
   {
    key: "cogs",
    label: ops ? "Goods Received (PO)" : "Cost of Goods Sold",
    value: this.moneyLabel(ops?.purchases ?? cogs?.value ?? "—"),
    isBrand: false,
    isNegative: false,
    pill: cogsShare !== null ? { label: `${cogsShare}% of sales`, tone: "" } : null,
    trend: ops ? null : trendPill(cogs?.change, true),
    segments: cogsSegs,
    footer: `${materialGroups.length} material groups`,
   },
   {
    key: "opex",
    label: "Operating Expenses",
    value: ops ? this.moneyLabel(ops.operatingExpenses) : (opex ? this.moneyLabel(opex.value) : "—"),
    isBrand: false,
    isNegative: false,
    pill: opexShare !== null ? { label: `${opexShare}% of sales`, tone: "" } : null,
    trend: ops ? null : trendPill(opex?.change, true),
    segments: opexSegs,
    footer: `${b.expenses?.length || 0} expense accounts`,
   },
  ];
 }

 get profitCard() {
  const b = this.state.business;
  if (!b?.available) return null;
  const byKey = (k) => b.metrics.find((m) => m.key === k);
  const ebit = byKey("ebit");
  const sales = byKey("net_sales");
  const cogs = byKey("total_cogs");
  const opex = byKey("total_opex");
  const ops = this.operationsHero;
  const fmt = (v) =>
   v === null || v === undefined
    ? "—"
    : this.moneyLabel(new Intl.NumberFormat("en-PH", { style: "currency", currency: b.currency }).format(v));
  const expMap = Object.fromEntries((b.expenses || []).map((e) => [e.key, e.amount || 0]));
  const cogsAmt = cogs?.amount ?? null;
  const opexAmt = opex?.amount ?? null;
  const laborAmt = expMap.labor || 0;
  const rentalAmt = expMap.rental || 0;
  const utilitiesAmt = expMap.utilities || 0;
  const otherAmt = (b.expenses || [])
   .filter((e) => !["labor", "rental", "utilities"].includes(e.key))
   .reduce((s, e) => s + (e.amount || 0), 0);
  const totalExp =
   ops?.totalCost ??
   (b.totalExpenses !== undefined
    ? b.totalExpenses
    : cogsAmt !== null && opexAmt !== null
     ? cogsAmt + opexAmt
     : opexAmt !== null
      ? opexAmt
      : null);
  const salesAmount = ops?.orderAmount ?? sales?.amount;
  const ratio = totalExp !== null && salesAmount ? Math.round((totalExp / salesAmount) * 1000) / 10 : null;
  const expChange = b.totalExpensesChange !== undefined ? b.totalExpensesChange : opex?.change ?? null;
  const rawGroups = [
   { key: "total_cogs", label: ops ? "Goods Received (PO)" : "Cost of Goods Sold", shortLabel: ops ? "PO Cost" : "COGS", amount: Math.max(0, ops?.purchaseAmount ?? cogsAmt ?? 0), color: "#009B0F", kind: ops ? null : "total_cogs", cat: null },
   { key: "labor", label: "Labor Costs", shortLabel: "Labor", amount: Math.max(0, laborAmt), color: "#0ea5e9", kind: "category", cat: "labor" },
   { key: "rental", label: "Rental", shortLabel: "Rental", amount: Math.max(0, rentalAmt), color: "#f59e0b", kind: "category", cat: "rental" },
   { key: "utilities", label: "Utilities", shortLabel: "Utilities", amount: Math.max(0, utilitiesAmt), color: "#6366f1", kind: "category", cat: "utilities" },
   { key: "other", label: "Other Operating", shortLabel: "OpEx", amount: Math.max(0, otherAmt), color: "#f43f5e", kind: "total_opex", cat: null },
  ];
  const groupSum = rawGroups.reduce((s, g) => s + g.amount, 0);
  const C = 2 * Math.PI * 58;
  let acc = 0;
  const groups = rawGroups.map((g) => {
   const share = groupSum > 0 ? Math.round((g.amount / groupSum) * 1000) / 10 : 0;
   const segLen = groupSum > 0 ? (g.amount / groupSum) * C : 0;
   const gap = segLen > 5 ? 2.8 : 0;
   const dash = Math.max(0, segLen - gap);
   const offset = -acc;
   acc += segLen;
   return { ...g, share, isZero: g.amount <= 0, value: fmt(g.amount), dasharray: `${dash.toFixed(2)} ${(C - dash).toFixed(2)}`, dashoffset: offset.toFixed(2) };
  });
  const roseSlices = buildRosePieSlices(groups, { size: 180 });
  const activeGroup = groups.find((g) => g.key === this.state.hoveredCostGroup) || null;
  const activeSalesShare = activeGroup && salesAmount > 0 ? Math.round((activeGroup.amount / salesAmount) * 1000) / 10 : null;
  const activePopover = activeGroup
   ? {
      label: activeGroup.label,
      color: activeGroup.color,
      besideChart: this.state.hoveredCostSource === "chart",
      rows: [
       { key: "amount", label: "Amount", value: activeGroup.value },
       { key: "share", label: "Share of Costs", value: `${activeGroup.share}%` },
       ...(activeSalesShare !== null ? [{ key: "sales", label: "of Period Sales", value: `${activeSalesShare}%` }] : []),
      ],
     }
   : null;
  const topDriver = groups.filter((g) => g.amount > 0).sort((a, b) => b.amount - a.amount)[0] || null;
  return {
   title: ops ? "Provisional Surplus / Deficit" : "Operating Profit",
   value: ops ? this.moneyLabel(ops.balance) : ebit ? this.moneyLabel(ebit.value) : "—",
   negative: ops ? ops.balanceAmount < 0 : Boolean(ebit?.negative),
   change: ops ? null : ebit?.change ?? null,
   note: ops ? (this.state.includeDrafts ? "Live · includes draft bills and received purchases." : "Confirmed orders less received purchases and posted expenses.") : ebit?.note || "",
   margin: ops ? null : ebit?.margin ?? null,
   statStrip: [
    { key: "total", icon: "coins", iconTone: "", label: "Total Costs", value: totalExp !== null ? fmt(totalExp) : "—", meta: "", detail: ops ? "Goods received plus operating expenses" : "COGS plus operating expenses" },
    { key: "ratio", icon: "pie-chart", iconTone: "", label: "Expense Ratio", value: ratio !== null ? `${ratio}%` : "—", meta: ratio !== null ? "of sales" : "", detail: "Share of period sales absorbed by total costs" },
    { key: "top", icon: "tag-top", iconTone: topDriver ? "is-brand" : "", label: "Top Driver", value: topDriver ? `${topDriver.share}%` : "—", meta: topDriver ? topDriver.shortLabel : "", detail: topDriver ? `${topDriver.label}: ${topDriver.value}` : "No costs recorded" },
   ],
   kpis: [
    { key: "total", label: ops ? "Total Recorded Costs" : "Total Expenses", value: totalExp !== null ? fmt(totalExp) : "—" },
    ops
     ? { key: "vs", label: this.state.includeDrafts ? "Expenses incl. draft bills" : "Posted Operating Expenses", value: this.moneyLabel(ops.operatingExpenses) }
     : { key: "vs", label: "vs Previous Period", value: expChange !== null ? `${expChange > 0 ? "+" : ""}${expChange}%` : "—" },
    { key: "ratio", label: "Expense Ratio", value: ratio !== null ? `${ratio}%` : "—" },
   ],
   groups,
   roseSlices,
   activePopover,
   hasDonutData: groupSum > 0,
   centerLabel: activeGroup ? activeGroup.label : "Total Costs",
   centerValue: activeGroup ? `${activeGroup.share}%` : ratio !== null ? `${ratio}%` : "—",
   centerSub: activeGroup ? activeGroup.value : totalExp !== null ? fmt(totalExp) : "No data",
   centerAccent: activeGroup ? activeGroup.color : "",
  };
 }

 get topSales() {
  return this.state.business?.topSales || { productCount: 0, netRevenueDisplay: "—", quantityGroups: [], revenue: [], categories: [] };
 }

 get quantityGroup() {
  return this.topSales.quantityGroups.find((g) => String(g.id) === String(this.state.quantityUnit)) || this.topSales.quantityGroups[0];
 }

 get salesRankings() {
  const revRows = this.topSales.revenue || [];
  const revBase = this.topSales.netRevenue || revRows.reduce((s, r) => s + (r.amount || 0), 0);
  const qtyRows = this.quantityGroup?.rows || [];
  const qtyBase = qtyRows.reduce((s, r) => s + (r.quantity || 0), 0);
  const decorate = (rows, valFn, base) =>
   rows.map((r) => ({
    ...r,
    share: base > 0 ? Math.round(((valFn(r) || 0) / base) * 1000) / 10 : null,
   }));
  return [
   {
    key: "revenue",
    label: "Net Revenue",
    rows: decorate(revRows.map((r) => ({ ...r, display: this.moneyLabel(r.value) })), (r) => r.amount, revBase),
   },
   {
    key: "quantity",
    label: "Quantity",
    rows: decorate(qtyRows.map((r) => ({ ...r, display: `${this.stockNumber(r.quantity)} ${r.uom}` })), (r) => r.quantity, qtyBase),
   },
  ];
 }

 get filteredTopSales() {
  const active = this.salesRankings.find((r) => r.key === this.state.topSalesTab) || this.salesRankings[0];
  const q = (this.state.topSalesQuery || "").trim().toLowerCase();
  const matched = q ? active.rows.filter((r) => String(r.name || "").toLowerCase().includes(q)) : active.rows;
  const dir = this.state.topSalesSortDir === "ascending" ? 1 : -1;
  const sk = this.state.topSalesSortKey || "value";
  const sorted = [...matched].sort((a, b) => {
   if (sk === "name") return String(a.name || "").localeCompare(String(b.name || "")) * dir;
   if (sk === "share") return (Number(a.share || 0) - Number(b.share || 0)) * dir;
   const av = active.key === "quantity" ? Number(a.quantity || 0) : Number(a.amount || 0);
   const bv = active.key === "quantity" ? Number(b.quantity || 0) : Number(b.amount || 0);
   return (av - bv) * dir;
  });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(Math.max(1, this.state.topSalesPage || 1), pageCount);
  const start = (page - 1) * pageSize;
  const rows = sorted.slice(start, start + pageSize).map((r, i) => ({ ...r, rank: start + i + 1 }));
  const chips = [];
  if (this.state.topSalesTab === "quantity") {
   const uLabel = this.quantityGroup?.name ? `Quantity (${this.quantityGroup.name})` : "Quantity";
   chips.push({ key: "mode", label: uLabel, onRemove: () => this.setTopSalesTab("revenue") });
  }
  return {
   mode: active.key,
   modeLabel: active.label,
   rows,
   allMatched: sorted,
   totalCount: active.rows.length,
   matchedCount: sorted.length,
   page,
   pageCount,
   firstRow: sorted.length ? start + 1 : 0,
   lastRow: Math.min(start + rows.length, sorted.length),
   chips,
   filterBadge: chips.length,
   hasFilters: Boolean(chips.length || q),
  };
 }

 setTopSalesQuery(val) {
  this.state.topSalesQuery = val;
  this.state.topSalesPage = 1;
 }

 setCostHover(key, source = "chart") {
  this.state.hoveredCostGroup = key || null;
  this.state.hoveredCostSource = source;
 }

 setTopSalesTab(tab) {
  this.state.topSalesTab = tab;
  this.state.topSalesPage = 1;
 }

 setTopSalesUnit(unitId) {
  this.state.quantityUnit = String(unitId);
  this.state.topSalesPage = 1;
 }

 toggleTopSalesSort(key) {
  if (this.state.topSalesSortKey === key) {
   this.state.topSalesSortDir = this.state.topSalesSortDir === "descending" ? "ascending" : "descending";
  } else {
   this.state.topSalesSortKey = key;
   this.state.topSalesSortDir = key === "name" ? "ascending" : "descending";
  }
  this.state.topSalesPage = 1;
 }

 setTopSalesPage(p) {
  this.state.topSalesPage = Math.max(1, p);
 }

 clearTopSalesFilters() {
  this.state.topSalesQuery = "";
  this.state.topSalesTab = "revenue";
  this.state.topSalesPage = 1;
 }

 compactAxisMoney(value) {
  const cur = this.state.business?.currency || "PHP";
  const sym = cur === "VND" ? "₫" : cur === "PHP" ? "₱" : cur + " ";
  const abs = Math.abs(Number(value || 0));
  if (abs < 0.01) return sym + "0";
  if (abs >= 1e9) return sym + (value / 1e9).toFixed(1) + "B";
  if (abs >= 1e6) return sym + (value / 1e6).toFixed(1) + "M";
  if (abs >= 1e3) return sym + (value / 1e3).toFixed(abs >= 1e4 ? 0 : 1) + "K";
  return sym + Math.round(value);
 }

 get categoryMixChart() {
  const palette = [
   { solid: "#009B0F", soft: "#B6EAC3" },
   { solid: "#0ea5e9", soft: "#BAE6FD" },
   { solid: "#f59e0b", soft: "#FDE68A" },
   { solid: "#6366f1", soft: "#C7D2FE" },
   { solid: "#f43f5e", soft: "#FECDD3" },
  ];
  const rows = (this.topSales.categories || []).slice(0, 5);
  const total = rows.reduce((s, r) => s + (r.amount || 0), 0);
  const rawMax = Math.max(...rows.flatMap((r) => [Number(r.amount || 0), Number(r.prevAmount || 0)]), 1);
  const rough = rawMax / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1))));
  const norm = rough / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = mult * mag;
  const niceMax = step * 4;
  const ticks = [0, 1, 2, 3, 4].map((i) => ({
   idx: i,
   leftStyle: `left:${i * 25}%`,
   label: i === 0 ? "0" : this.compactAxisMoney(step * i),
   align: i === 0 ? "is-start" : i === 4 ? "is-end" : "is-mid",
  }));
  const hovered = this.state.hoveredCategory;
  const items = rows.map((r, i) => {
   const pal = palette[i % palette.length];
   const curAmt = Math.max(0, Number(r.amount || 0));
   const prevAmt = Math.max(0, Number(r.prevAmount || 0));
   const curPct = curAmt > 0 ? Math.min(100, Math.max(2, Math.round((curAmt / niceMax) * 1000) / 10)) : 0;
   const prevPct = prevAmt > 0 ? Math.min(100, Math.max(2, Math.round((prevAmt / niceMax) * 1000) / 10)) : 0;
   const chg =
    r.change !== undefined && r.change !== null
     ? Number(r.change)
     : prevAmt > 0
      ? Math.round(((curAmt - prevAmt) / prevAmt) * 1000) / 10
      : null;
   const isHovered = hovered === r.id;
   return {
    ...r,
    color: pal.solid,
    lightColor: pal.soft,
    display: this.moneyLabel(r.value),
    prevDisplay: r.prevValue ? this.moneyLabel(r.prevValue) : "—",
    share: total > 0 ? Math.round((curAmt / total) * 1000) / 10 : 0,
    curBarStyle: `width:${curPct}%;background:${pal.solid}`,
    prevBarStyle: `width:${prevPct}%;background:${pal.soft}`,
    hasCur: curAmt > 0,
    hasPrev: prevAmt > 0,
    change: chg,
    changeLabel: chg === null ? "New" : `${chg >= 0 ? "+" : ""}${chg}%`,
    changeTone: chg === null ? "neutral" : chg >= 0 ? "good" : "bad",
    isHovered,
    isDim: Boolean(hovered && !isHovered),
   };
  });
  return { items, ticks, hasItems: items.length > 0 };
 }

 get activeHoveredCategory() {
  if (!this.state.hoveredCategory) return null;
  return this.categoryMixChart.items.find((c) => c.id === this.state.hoveredCategory) || null;
 }

 get costStructure() {
  const b = this.state.business;
  if (!b?.available) return null;
  const palette = ["#009B0F", "#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e", "#14b8a6", "#8b5cf6"];
  const cogsMetric = b.metrics.find((m) => m.key === "total_cogs");
  const opexMetric = b.metrics.find((m) => m.key === "total_opex");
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
   cogsTotal: cogsMetric?.amount == null ? "Pending close" : this.moneyLabel(cogsMetric.value),
   opexTotal: opexMetric ? this.moneyLabel(opexMetric.value) : "—",
   cogsGroups: decorate(b.cogsBreakdown || []),
   opexGroups: decorate(b.expenses || []),
  };
 }

 get distributionRows() {
  if (!this.state.business?.available) return [];
  const palette = ["#009B0F", "#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e", "#14b8a6", "#8b5cf6"];
  return (this.state.business.customers || []).map((c, idx) => {
   const color = palette[idx % palette.length];
   const shareNum = Number(c.share || 0);
   return {
    ...c,
    color,
    barStyle: `width:${shareNum > 0 ? Math.min(100, Math.max(4, shareNum)) : 0}%;background:${color}`,
   };
  });
 }

 onBranchRowKeydown(ev, customer) {
  if (ev.key === "Enter" || ev.key === " ") {
   ev.preventDefault();
   this.selectCustomer(customer);
  }
 }

 get distributionSelected() {
  return this.distributionRows.find((row) => row.id === this.state.selectedCustomer);
 }

 selectCustomer(customer) {
  this.state.selectedCustomer = this.state.selectedCustomer === customer.id ? null : customer.id;
 }

 selectMapCustomer(location) {
  const row = this.distributionRows.find((c) => c.id === location.partnerId || c.name === location.name);
  if (location.warehouse) this.state.selectedCustomer = null;
  else if (row) this.state.selectedCustomer = row.id;
 }

 get distributionKpis() {
  const b = this.state.business;
  if (!b?.available) return [];
  const selected = this.distributionSelected;
  const total = this.distributionRows.reduce((sum, r) => sum + r.amount, 0);
  const amount = selected
   ? selected.value
   : new Intl.NumberFormat("en-PH", { style: "currency", currency: b.currency }).format(total);
  const share = selected
   ? selected.share
   : b.metrics.find((m) => m.key === "net_sales")?.amount
    ? (this.distributionRows.reduce((sum, r) => sum + r.amount, 0) / b.metrics.find((m) => m.key === "net_sales").amount) * 100
    : null;
  return [
   { label: "Total Net Sales", value: this.moneyLabel(amount) },
   { label: "Confirmed Orders", value: String(selected ? selected.orderCount : b.totalOrderCount || 0).padStart(2, "0") },
   { label: "Sales Contribution", value: share === null ? "—" : `${Number(share).toFixed(1)}%` },
   { label: "Fully Invoiced", value: String(selected ? selected.fullyInvoiced : b.fullyInvoiced || 0) },
   { label: "Not Fully Invoiced", value: String(selected ? selected.notFullyInvoiced : b.notFullyInvoiced || 0) },
  ];
 }

 get mapData() {
  return {
   ...this.state.data,
   selectedBranchId: this.applied.branch_id || null,
   salesDistribution: this.state.business?.available
    ? {
       customers: this.distributionRows,
       selected: this.state.selectedCustomer,
       total: this.distributionKpis[0]?.value,
       orders: this.state.business.totalOrderCount,
       demo: this.state.demo,
      }
    : null,
  };
 }

 openMapLocation(location) {
  return this.open(location.warehouse ? "orders" : "branch", location.warehouse ? null : location.partnerId);
 }

 stockNumber(value) {
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
 }

 // ==========================================================================
 // INTERACTIVE RIGHT DETAIL SHEET (ReUI Luma — Financial Overview parity)
 // ==========================================================================
 _fmtCurrency(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return "—";
  const cur = this.state.business?.currency || "PHP";
  return this.moneyLabel(new Intl.NumberFormat("en-PH", { style: "currency", currency: cur }).format(Number(amount)));
 }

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
  if (this.state.busy || this.state.demo || this.state.includeDrafts === next) return;
  this.state.includeDrafts = next;
  await this.load({ swr: true });
 }

 openKpiSheet(key, returnTo = null) {
  if (!this.state.business?.available) return;
  if (!["profit", "sales", "cogs", "opex"].includes(key)) return;
  this.state.sheetShowOpex = false;
  this.state.sheetExpandedBranch = null;
  this.state.sheet = { kind: key, id: null, returnTo };
 }

 openBranchSheet(customer, returnTo = null) {
  if (!customer) return;
  this.state.sheet = { kind: "branch", id: customer.id, returnTo };
 }

 openCategorySheet(cat, returnTo = null) {
  if (!cat) return;
  this.state.sheet = { kind: "category", id: cat.id, returnTo };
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

 focusSheetBranch(customer) {
  if (!customer) return;
  this.state.selectedCustomer = customer.id;
  this.closeSheet();
 }

 async openSheetCategoryLedger(groupKey) {
  if (!groupKey || this.state.demo) return;
  this.closeSheet();
  await this.openBusiness("category", groupKey);
 }

 async openSheetBranchOrders(branchId) {
  if (!branchId || this.state.demo) return;
  this.closeSheet();
  await this.open("branch", branchId);
 }

 closeSheet() {
  this.state.sheet = null;
  this.state.sheetShowOpex = false;
  this.state.sheetExpandedBranch = null;
 }

 get activeSheet() {
  const s = this.state.sheet;
  const b = this.state.business;
  if (!s || !b?.available) return null;
  const ops = this.operationsHero;
  const period = this.appliedRangeLabel;

  if (s.kind === "profit") {
   return {
    kind: "profit",
    eyebrow: ops ? "Provisional warehouse result" : "Warehouse P&L reconciliation",
    title: this.profitCard?.title || "Operating Profit",
    subtitle: `${b.company || "Central Warehouse"} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportCostBreakdownCsv(),
    odooLabel: "Open CWH P&L",
    odooAction: () => this.openBusiness("ebit"),
   };
  }

  if (s.kind === "sales") {
   return {
    kind: "sales",
    eyebrow: ops ? "Confirmed supply orders" : "Recognized warehouse revenue",
    title: ops ? "Confirmed Sales Orders" : "Net Sales",
    subtitle: `${b.customers?.length || 0} active branches · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportBranchDistributionCsv(),
    odooLabel: ops ? "Open sales orders" : "Open net sales",
    odooAction: () => (ops ? this.open("orders") : this.openBusiness("net_sales")),
   };
  }

  if (s.kind === "cogs") {
   return {
    kind: "cogs",
    eyebrow: ops ? "Warehouse purchasing & receipts" : "Direct supply cost",
    title: ops ? "Goods Received (PO)" : "Cost of Goods Sold",
    subtitle: `${ops ? "PO receipt cost by category" : "Closed periodic COGS"} · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportCostBreakdownCsv(ops?.purchaseGroups),
    odooLabel: "Open COGS ledger",
    odooAction: () => this.openBusiness("total_cogs"),
   };
  }

  if (s.kind === "opex") {
   return {
    kind: "opex",
    eyebrow: "Warehouse overhead & payroll",
    title: "Operating Expenses",
    subtitle: `${b.expenses?.length || 0} expense accounts · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: true,
    exportAction: () => this.exportCostBreakdownCsv(),
    odooLabel: "Open OpEx ledger",
    odooAction: () => this.openBusiness("total_opex"),
   };
  }

  if (s.kind === "branch") {
   const customer = this.distributionRows.find((c) => c.id === s.id);
   if (!customer) return null;
   return {
    kind: "branch",
    eyebrow: "Branch supply profile",
    title: customer.name,
    subtitle: `Central Warehouse supply · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: false,
    exportAction: () => this.exportBranchDistributionCsv(),
    odooLabel: "Open branch orders",
    odooAction: () => this.open("branch", customer.id),
   };
  }

  if (s.kind === "category") {
   const cat = this.categoryMixChart.items.find((c) => c.id === s.id);
   if (!cat) return null;
   return {
    kind: "category",
    eyebrow: "Category mix comparison",
    title: cat.name,
    subtitle: `Current vs preceding period · ${period}`,
    returnTo: s.returnTo,
    showBasisSwitch: false,
    exportAction: () => this.exportCategoryMixCsv(),
    odooLabel: "Open net sales",
    odooAction: () => this.openBusiness("net_sales"),
   };
  }

  return null;
 }

 get sheetProfitData() {
  const b = this.state.business;
  if (!b?.available) return null;
  const byKey = (k) => b.metrics.find((m) => m.key === k);
  const salesM = byKey("net_sales");
  const cogsM = byKey("total_cogs");
  const grossM = byKey("gross_profit");
  const opexM = byKey("total_opex");
  const ebitM = byKey("ebit");
  const ops = this.operationsHero;
  const prof = this.profitCard;
  const cs = this.costStructure;

  const salesAmt = ops ? Number(ops.orderAmount || 0) : (salesM?.amount ?? null);
  const cogsAmt = ops ? Number(ops.purchaseAmount || 0) : (cogsM?.amount ?? null);
  const opexAmt = ops
   ? Math.max(0, Number(ops.totalCost || 0) - Number(ops.purchaseAmount || 0))
   : (opexM?.amount ?? null);
  const grossAmt = ops
   ? salesAmt - cogsAmt
   : (grossM?.amount ?? (salesAmt !== null && cogsAmt !== null ? salesAmt - cogsAmt : null));
  const resultAmt = ops ? Number(ops.balanceAmount || 0) : (ebitM?.amount ?? null);

  const pctOfSales = (v) =>
   v !== null && v !== undefined && salesAmt && Math.abs(salesAmt) > 0
    ? Math.round((Number(v) / salesAmt) * 1000) / 10
    : null;

  const marginPct = ops ? pctOfSales(resultAmt) : (ebitM?.margin ?? pctOfSales(resultAmt));
  const negative = resultAmt !== null ? resultAmt < 0 : Boolean(prof?.negative);

  const allocSegments = this._buildSheetSegments(
   [
    { key: "cogs", label: ops ? "Goods Received" : "COGS", amount: Math.max(0, cogsAmt || 0), color: "#6366f1" },
    { key: "opex", label: "OpEx", amount: Math.max(0, opexAmt || 0), color: "#f59e0b" },
    { key: "result", label: ops ? "Surplus" : "Profit", amount: Math.max(0, resultAmt || 0), color: "#009B0F" },
   ],
   ["#6366f1", "#f59e0b", "#009B0F"],
   3,
  );

  const opexGroups = (cs?.opexGroups || []).map((g) => ({
   ...g,
   pctOfSales: pctOfSales(Math.abs(g.amount || 0)),
  }));

  return {
   title: prof?.title || "Operating Profit",
   value: prof?.value || "—",
   negative,
   isMissing: resultAmt === null,
   tagLabel: ops
    ? (marginPct !== null ? `${marginPct}% net ratio` : "Provisional")
    : (marginPct !== null ? `${marginPct}% margin` : "Pending close"),
   tagTone: resultAmt === null ? "is-warn" : negative ? "is-danger" : "is-brand",
   allocSegments,
   footnote: ops
    ? (ops.overlap
       ? `${prof?.note || ""} Shared PO/bill overlap (${this.moneyLabel(ops.overlap)}) deduplicated once.`
       : (prof?.note || "Confirmed orders less received purchases and operating expenses."))
    : (resultAmt === null
       ? "Monthly inventory valuation is not closed yet — COGS and final profit stay pending."
       : (prof?.note || "Posted Central Warehouse P&L for the selected period.")),
   salesLabel: ops ? "Confirmed sales orders" : "Net sales",
   salesDisplay: ops ? this.moneyLabel(ops.orderValue) : (salesM ? this.moneyLabel(salesM.value) : "—"),
   cogsLabel: ops ? "Goods received at PO cost" : "Cost of goods sold (COGS)",
   cogsDisplay: ops ? this.moneyLabel(ops.purchases) : (cogsM?.amount != null ? this.moneyLabel(cogsM.value) : "Pending close"),
   cogsHasAmount: cogsAmt !== null,
   cogsPct: pctOfSales(cogsAmt),
   grossLabel: ops ? "Gross operational margin" : "Gross profit",
   grossDisplay: grossAmt !== null ? this._fmtCurrency(grossAmt) : "—",
   grossPct: pctOfSales(grossAmt),
   opexLabel: ops && this.state.includeDrafts ? "Operating expenses (incl. drafts)" : "Operating expenses (OpEx)",
   opexDisplay: ops ? this.moneyLabel(ops.operatingExpenses) : (opexM ? this.moneyLabel(opexM.value) : "—"),
   opexPct: pctOfSales(opexAmt),
   opexGroups,
   showOpex: this.state.sheetShowOpex,
   resultLabel: ops ? "Provisional surplus / deficit" : "Operating profit",
   resultDisplay: prof?.value || "—",
   marginPct,
   ratioLabel: prof?.kpis?.[2]?.value || "—",
  };
 }

 get sheetSalesData() {
  const b = this.state.business;
  if (!b?.available) return null;
  const ops = this.operationsHero;
  const salesM = b.metrics.find((m) => m.key === "net_sales");
  const salesPalette = ["#009B0F", "#0ea5e9", "#f59e0b", "#6366f1", "#94a3b8"];

  const allocSegments = this._buildSheetSegments(
   (this.distributionRows || []).map((c) => ({ key: c.id, label: c.name, amount: c.amount })),
   salesPalette,
   4,
  );

  const sortMode = this.state.sheetBranchSort || "sales";
  const branches = [...(this.distributionRows || [])]
   .sort((a, c) => {
    if (sortMode === "orders") return (c.orderCount || 0) - (a.orderCount || 0) || (c.amount || 0) - (a.amount || 0);
    if (sortMode === "open") return (c.notFullyInvoiced || 0) - (a.notFullyInvoiced || 0) || (c.amount || 0) - (a.amount || 0);
    return (c.amount || 0) - (a.amount || 0);
   })
   .map((c, idx) => {
    const orderTotal = Number(c.orderCount || 0);
    const invPct = orderTotal > 0 ? Math.round((Number(c.fullyInvoiced || 0) / orderTotal) * 100) : null;
    return {
     ...c,
     color: salesPalette[idx % salesPalette.length],
     display: this.moneyLabel(c.value),
     shareLabel: c.share !== null && c.share !== undefined ? `${c.share}%` : "—",
     invLabel: c.notFullyInvoiced > 0 ? `${c.notFullyInvoiced} open` : (orderTotal > 0 ? "All invoiced" : "No orders"),
     invTone: c.notFullyInvoiced > 0 ? "is-warn" : (orderTotal > 0 ? "is-brand" : "is-neutral"),
     invPct,
     isExpanded: this.state.sheetExpandedBranch === c.id,
    };
   });

  const days = this.heroTrend || [];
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
    tooltip: `${fullDate} · ${this._fmtCurrency(amt)}`,
   };
  });

  return {
   eyebrow: ops ? "Confirmed sales orders" : "Recognized net sales",
   value: ops ? this.moneyLabel(ops.orderValue) : (salesM ? this.moneyLabel(salesM.value) : "—"),
   orderCount: b.totalOrderCount || 0,
   fullyInvoiced: b.fullyInvoiced || 0,
   notFullyInvoiced: b.notFullyInvoiced || 0,
   allocSegments,
   footnote: `${b.fullyInvoiced || 0} fully invoiced · ${b.notFullyInvoiced || 0} awaiting delivery or billing`,
   sortMode,
   branches,
   trendKpis: this.trendKpis,
   pulseDays,
   dayCount: days.length,
  };
 }

 get sheetCogsData() {
  const b = this.state.business;
  if (!b?.available) return null;
  const ops = this.operationsHero;
  const salesM = b.metrics.find((m) => m.key === "net_sales");
  const cogsM = b.metrics.find((m) => m.key === "total_cogs");
  const cs = this.costStructure;
  const palette = ["#6366f1", "#0ea5e9", "#f59e0b", "#009B0F", "#f43f5e", "#14b8a6", "#8b5cf6"];

  const salesAmt = ops ? Number(ops.orderAmount || 0) : Number(salesM?.amount || 0);
  const cogsAmt = ops ? Number(ops.purchaseAmount || 0) : (cogsM?.amount ?? null);
  const cogsShareOfSales = cogsAmt !== null && salesAmt > 0 ? Math.round((cogsAmt / salesAmt) * 1000) / 10 : null;

  const rawGroups = ops?.purchaseGroups ?? cs?.cogsGroups ?? [];
  const totalGroupAmt = rawGroups.reduce((s, g) => s + Math.abs(Number(g.amount || 0)), 0) || 1;
  const groups = rawGroups.map((g, idx) => {
   const amt = Math.abs(Number(g.amount || 0));
   const shareOfCogs = g.share !== null && g.share !== undefined ? g.share : Math.round((amt / totalGroupAmt) * 1000) / 10;
   const shareOfSales = salesAmt > 0 ? Math.round((amt / salesAmt) * 1000) / 10 : null;
   return {
    key: g.key,
    label: g.label,
    amount: amt,
    display: g.display ?? this.moneyLabel(g.value),
    color: g.color || palette[idx % palette.length],
    shareOfCogs,
    shareOfSales,
    barStyle: `width:${Math.min(100, Math.max(4, shareOfCogs))}%;background:${g.color || palette[idx % palette.length]}`,
    canOpenLedger: !ops && !this.state.demo && typeof g.key === "string",
   };
  });

  const allocSegments = this._buildSheetSegments(groups, palette, 4);
  const topProducts = (this.salesRankings[0]?.rows || []).slice(0, 5);

  return {
   eyebrow: ops ? "Received purchases at PO cost" : "Cost of goods sold",
   value: this.moneyLabel(ops?.purchases ?? cogsM?.value ?? "—"),
   isMissing: !ops && cogsAmt === null,
   tagLabel: cogsShareOfSales !== null ? `${cogsShareOfSales}% of sales` : (ops ? "PO receipt basis" : "Pending close"),
   tagTone: !ops && cogsAmt === null ? "is-warn" : "",
   allocSegments,
   footnote: ops
    ? "Done warehouse supplier receipts valued at confirmed PO subtotal, grouped by product category."
    : (cogsAmt === null
       ? "Waiting for monthly inventory closing to finalize periodic COGS consumption."
       : "Closed periodic COGS across warehouse material groups."),
   groups,
   shareBasisLabel: ops ? "% of receipts" : "% of COGS",
   topProducts,
   productCount: this.topSales.productCount || 0,
  };
 }

 get sheetOpexData() {
  const b = this.state.business;
  if (!b?.available) return null;
  const ops = this.operationsHero;
  const salesM = b.metrics.find((m) => m.key === "net_sales");
  const opexM = b.metrics.find((m) => m.key === "total_opex");
  const cs = this.costStructure;
  const palette = ["#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e", "#14b8a6", "#8b5cf6"];

  const salesAmt = ops ? Number(ops.orderAmount || 0) : Number(salesM?.amount || 0);
  const opexAmt = ops
   ? Math.max(0, Number(ops.totalCost || 0) - Number(ops.purchaseAmount || 0))
   : Number(opexM?.amount || 0);
  const opexShareOfSales = salesAmt > 0 ? Math.round((opexAmt / salesAmt) * 1000) / 10 : null;

  const groups = (cs?.opexGroups || []).map((g, idx) => {
   const amt = Math.abs(Number(g.amount || 0));
   const shareOfSales = salesAmt > 0 ? Math.round((amt / salesAmt) * 1000) / 10 : null;
   return {
    key: g.key,
    label: g.label,
    amount: amt,
    display: g.display,
    color: g.color || palette[idx % palette.length],
    shareOfOpex: g.share,
    shareOfSales,
    barStyle: `width:${Math.min(100, Math.max(4, g.share || 0))}%;background:${g.color || palette[idx % palette.length]}`,
    canOpenLedger: !this.state.demo && typeof g.key === "string",
   };
  });

  const allocSegments = this._buildSheetSegments(groups, palette, 4);

  return {
   eyebrow: ops && this.state.includeDrafts ? "Operating expenses (incl. draft bills)" : "Posted operating expenses",
   value: ops ? this.moneyLabel(ops.operatingExpenses) : (opexM ? this.moneyLabel(opexM.value) : "—"),
   tagLabel: opexShareOfSales !== null ? `${opexShareOfSales}% of sales` : `${groups.length} accounts`,
   allocSegments,
   footnote: ops?.overlap
    ? `Includes ${this.state.includeDrafts ? "draft bills and " : ""}posted overhead. Overlap with received PO lines (${this.moneyLabel(ops.overlap)}) is deduplicated.`
    : "Warehouse labor, rental, utilities, and operating overhead accounts.",
   groups,
  };
 }

 get sheetBranchData() {
  const id = this.state.sheet?.id;
  const customer = this.distributionRows.find((c) => c.id === id);
  if (!customer) return null;
  const orders = Number(customer.orderCount || 0);
  const full = Number(customer.fullyInvoiced || 0);
  const open = Number(customer.notFullyInvoiced || 0);
  const coveragePct = orders > 0 ? Math.round((full / orders) * 100) : null;
  const coverageSegments = this._buildSheetSegments(
   [
    { key: "full", label: "Fully invoiced", amount: full, color: "#009B0F" },
    { key: "open", label: "Not fully invoiced", amount: open, color: "#f59e0b" },
   ],
   ["#009B0F", "#f59e0b"],
   2,
  );
  return {
   customer,
   value: this.moneyLabel(customer.value),
   shareLabel: customer.share !== null && customer.share !== undefined ? `${customer.share}% of CWH sales` : "",
   orders,
   full,
   open,
   coveragePct,
   coverageSegments,
   isFocused: this.state.selectedCustomer === customer.id,
  };
 }

 get sheetCategoryData() {
  const id = this.state.sheet?.id;
  const cat = this.categoryMixChart.items.find((c) => c.id === id);
  if (!cat) return null;
  const curAmt = Math.max(0, Number(cat.amount || 0));
  const prevAmt = Math.max(0, Number(cat.prevAmount || 0));
  const maxBar = Math.max(curAmt, prevAmt, 1);
  const diff = curAmt - prevAmt;
  return {
   cat,
   curWidth: `width:${curAmt > 0 ? Math.max(6, Math.round((curAmt / maxBar) * 100)) : 0}%;background:${cat.color}`,
   prevWidth: `width:${prevAmt > 0 ? Math.max(6, Math.round((prevAmt / maxBar) * 100)) : 0}%;background:${cat.lightColor}`,
   diffDisplay: prevAmt > 0 ? `${diff >= 0 ? "+" : "−"}${this._fmtCurrency(Math.abs(diff))}` : "New category in period",
   changeToneClass: cat.changeTone === "good" ? "is-brand" : cat.changeTone === "bad" ? "is-danger" : "",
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
  return `${this.state.from || "start"}-to-${this.state.to || "end"}`;
 }

 exportDailyTrendCsv() {
  const days = this.heroTrend || [];
  if (!days.length) return;
  const cur = this.state.business?.currency || "PHP";
  downloadLumaCsv(
   `somot-cwh-daily-sales-${this._periodSlug()}.csv`,
   ["Date", "Amount", "Currency"],
   days.map((d) => [d.date, Number(d.in_amount || 0), cur]),
  );
 }

 exportBranchDistributionCsv() {
  const rows = this.distributionRows || [];
  if (!rows.length) return;
  const cur = this.state.business?.currency || "PHP";
  downloadLumaCsv(
   `somot-cwh-branch-sales-${this._periodSlug()}.csv`,
   ["Branch", "Net Sales", "Share %", "Confirmed Orders", "Fully Invoiced", "Not Fully Invoiced", "Currency"],
   rows.map((r) => [r.name, r.amount, r.share ?? "", r.orderCount || 0, r.fullyInvoiced || 0, r.notFullyInvoiced || 0, cur]),
  );
 }

 exportTopSalesCsv() {
  const data = this.filteredTopSales;
  const rows = data.allMatched || [];
  if (!rows.length) return;
  downloadLumaCsv(
   `somot-cwh-top-sales-${data.mode}-${this._periodSlug()}.csv`,
   ["Rank", "Product", "Mode", "Value", "Share %"],
   rows.map((r, i) => [i + 1, r.name, data.modeLabel, r.display, r.share ?? ""]),
  );
 }

 exportCategoryMixCsv() {
  const items = this.categoryMixChart.items || [];
  if (!items.length) return;
  const cur = this.state.business?.currency || "PHP";
  downloadLumaCsv(
   `somot-cwh-category-mix-${this._periodSlug()}.csv`,
   ["Category", "Current Period", "Previous Period", "Change %", "Share %", "Currency"],
   items.map((c) => [c.name, c.amount, c.prevAmount || 0, c.changeLabel, c.share, cur]),
  );
 }

 exportCostBreakdownCsv(purchases = null) {
  const cs = this.costStructure;
  if (!cs) return;
  const cur = this.state.business?.currency || "PHP";
  const rows = purchases
   ? purchases.map((g) => ["Goods received", g.label, g.amount, g.share, cur])
   : [
   ...(cs.cogsGroups || []).map((g) => ["COGS", g.label, g.amount, g.share, cur]),
   ...(cs.opexGroups || []).map((g) => ["Operating Expense", g.label, g.amount, g.share, cur]),
  ];
  if (!rows.length) return;
  downloadLumaCsv(
   `somot-cwh-cost-breakdown-${this._periodSlug()}.csv`,
   ["Section", "Category", "Amount", "Share %", "Currency"],
   rows,
  );
 }
}

registry.category("actions").add("somot_cwh_dashboard.overview", CwhDashboard);

// Handle bookmarks/reloads from the old native /odoo/dashboards URL too.
class LegacyCwhDashboard extends CwhDashboard {
 static path = "dashboards";
}
registry.category("actions").add("action_spreadsheet_dashboard", LegacyCwhDashboard, { force: true });

// Dedicated native stock dashboard; do not route this through the CWH sales view.
import { addSpreadsheetActionLazyLoader } from "@spreadsheet/assets_backend/spreadsheet_action_loader";
addSpreadsheetActionLazyLoader("somot_cwh_dashboard.warehouse_metrics", "warehouse-metrics", "Warehouse Metrics");

/** @odoo-module **/
import { Component, useState, onWillStart, onWillUpdateProps } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { useDateTimePicker } from "@web/core/datetime/datetime_picker_hook";
import { deserializeDate } from "@web/core/l10n/dates";
import { patch } from "@web/core/utils/patch";
import { DashboardKanbanRenderer } from "@account/views/account_dashboard_kanban/account_dashboard_kanban_renderer";
import { dashboardMoney } from "@somot_revenue_control/dashboard_money";
import { MovementChart, CashFlowHeroChart } from "./movement_chart";
import { AnimatedAmount } from "./animated_amount";
import { FxConverter } from "./fx_converter";

const DONUT_PALETTE = ["#009b0f", "#0ea5e9", "#f59e0b", "#6366f1", "#f43f5e"];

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
 static components = { MovementChart, CashFlowHeroChart, AnimatedAmount, FxConverter };
 static template = "somot_cash_dashboard.Overview";
 static props = ["domain", "context"];

 setup() {
  this.orm = useService("orm");
  this.action = useService("action");
  this.state = useState({
   data: null, hero: null, board: null,
   from: "", to: "", journal: "", currency: "",
   businessScope: "", bankCurrency: "", movementCurrency: "",
   attentionTab: "review", expenseMode: "needs_action", expenseGroup: "", expenseCurrency: "",
   bankTableCurrency: "", bankOnlyAttention: false, selectedBankId: "",
   txFilter: "all", txBank: "",
   expandedColumns: [], hoveredBank: null, hoveredHealth: null,
   busy: false, boardBusy: false,
   uiDemoAllowed: false, demo: false,
  });
  this.request = 0;
  const owner = this;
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
     owner.state.from = values[0].toISODate();
     owner.state.to = values[1].toISODate();
    }
   },
  });
  onWillStart(() => this.load());
  onWillUpdateProps(async p => {
   if (JSON.stringify(p) !== JSON.stringify(this.props)) {
    if (JSON.stringify(p.context?.allowed_company_ids) !== JSON.stringify(this.props.context?.allowed_company_ids)) {
     this.state.businessScope = "";
     this.state.expandedColumns = [];
    }
    await this.load(p);
   }
  });
 }

 moneyLabel(value) { return dashboardMoney(value); }
 hasBalanceGap(row) { return Boolean(row?.gap_amount && Math.abs(Number(row.gap_amount)) > 0.01); }

 async load(props = this.props) {
  const seq = ++this.request;
  const boardSeq = (this.boardRequest || 0) + 1;
  this.boardRequest = boardSeq;
  this.state.boardBusy = false;
  this.state.busy = true;
  try {
   const [hero, board, data] = await Promise.all([
    this.orm.call("account.journal", "somot_finance_hero", [], { date_from: this.state.from || false, date_to: this.state.to || false, scope_id: this.state.businessScope || false, context: props.context }),
    this.orm.call("account.journal", "somot_expense_workspace", [], { date_from: this.state.from || false, date_to: this.state.to || false, scope_id: this.state.businessScope || false, mode: this.state.expenseMode, context: props.context }),
    this.orm.call("account.journal", "somot_cash_overview", [], { journal_domain: props.domain || [], date_from: this.state.from || false, date_to: this.state.to || false, journal_id: this.state.journal || false, currency_id: this.state.currency || false, context: props.context }),
   ]);
   if (seq === this.request) {
    this.realHero = hero;
    this.realData = data;
    this.state.hero = hero;
    if (boardSeq === this.boardRequest) this.state.board = board;
    this.state.data = data;
    this.state.from = data.date_from;
    this.state.to = data.date_to;
    this.state.uiDemoAllowed = Boolean(data?.ui_demo_allowed || hero?.ui_demo_allowed);
    const hasLiveCash = (data?.totals || []).some(t => Math.abs(t.balance_amount || 0) > 0 || Math.abs(t.inflow_amount || 0) > 0 || Math.abs(t.outflow_amount || 0) > 0);
    const hasLivePnl = Boolean(hero?.available && hero?.activity);
    const defaultDemo = Boolean(this.state.uiDemoAllowed && !hasLiveCash && !hasLivePnl);
    this.state.demo = Boolean(this.state.uiDemoAllowed && (this.demoChoice ?? defaultDemo));
   }
  } finally {
   if (seq === this.request) this.state.busy = false;
  }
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
  this.state.txBank = "";
  this.state.expenseGroup = "";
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

 get selectedBankBalance() {
  const totals = this.activeData?.totals || [];
  return totals.find(x => String(x.id) === String(this.state.bankCurrency)) || totals[0] || null;
 }

 chooseBankCurrency(id) {
  this.state.bankCurrency = String(id);
  this.state.movementCurrency = String(id);
  this.state.hoveredBank = null;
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
    salesLabel: salesNum > 0 ? this.compactCurrencyShort(salesNum, cur) : "—",
    salesFull: u.net_sales_display || "—",
    salesTier,
    cogsLabel: fmtPct(u.cogs_pct),
    cogsTitle: `COGS: ${u.cogs_display || "—"}`,
    cogsTier,
    laborLabel: fmtPct(u.labor_pct),
    laborTitle: `Labor: ${u.labor_display || "—"}`,
    laborTier,
    opexLabel: fmtPct(u.operating_pct),
    opexTitle: `Operating Cost: ${u.operating_display || "—"}`,
    opexTier,
    marginLabel: fmtPct(u.margin_pct),
    marginTitle: `Operating Income: ${u.ebit_display || "—"}`,
    marginTier,
   };
  });
  const restaurantCount = rows.filter(r => !r.isCwh).length;
  const hasCwh = rows.some(r => r.isCwh);
  const badgeText = hasCwh ? `${restaurantCount} Restaurants + CWH` : `${restaurantCount} Branches`;
  return { rows, badgeText, hasRows: rows.length > 0 };
 }

 focusHeatmapUnit(row) {
  if (this.state.demo || !row?.id) return;
  const next = String(this.state.businessScope) === String(row.id) ? "" : String(row.id);
  this.state.businessScope = next;
  this.load();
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
  this.load();
 }

 clearCashFilters() {
  this.state.journal = "";
  this.state.currency = "";
  if (!this.state.demo) this.load();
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
  const recent = this.activeData?.recent || [];
  const matchingTx = recent.find(tx => tx.journal_id === row.id || tx.bank === row.account_label || tx.bank === row.name);
  if (matchingTx) {
   this.state.txBank = matchingTx.bank;
  } else {
   this.state.txBank = "";
  }
 }

 cycleBankCard(delta) {
  const rows = this.filteredBankRows;
  if (rows.length <= 1) return;
  const idx = rows.findIndex(r => r.isSelected);
  const next = (idx + delta + rows.length) % rows.length;
  this.selectBankCard(rows[next]);
 }

 clearTxBankFilter() {
  this.state.txBank = "";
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

 get recentBankOptions() {
  const recent = this.activeData?.recent || [];
  const names = [...new Set(recent.map(tx => tx.bank).filter(Boolean))];
  return names.map(name => ({ value: name, label: this.bankShortName(name) === name ? name : `${this.bankShortName(name)} — ${name}` }));
 }

 get recentFilterCounts() {
  const recent = this.activeData?.recent || [];
  const byBank = this.state.txBank ? recent.filter(tx => tx.bank === this.state.txBank) : recent;
  return {
   all: byBank.length,
   inCount: byBank.filter(tx => tx.incoming).length,
   outCount: byBank.filter(tx => !tx.incoming).length,
  };
 }

 get filteredRecentRows() {
  let list = this.activeData?.recent || [];
  if (this.state.txBank) {
   list = list.filter(tx => tx.bank === this.state.txBank);
  }
  if (this.state.txFilter === "in") {
   list = list.filter(tx => tx.incoming);
  } else if (this.state.txFilter === "out") {
   list = list.filter(tx => !tx.incoming);
  }
  return list.slice(0, 24).map(tx => ({
   ...tx,
   dateLabel: this.flowDate(tx.date),
   bankLabel: `${this.bankShortName(tx.bank)}${tx.currency ? " · " + tx.currency : ""}`,
   metaLine: tx.partner ? `${tx.partner} · ${this.bankShortName(tx.bank)}` : `${this.bankShortName(tx.bank)}${tx.currency ? " · " + tx.currency : ""}`,
  }));
 }

 get groupedRecentActivity() {
  const groups = [];
  const byDate = new Map();
  for (const tx of this.filteredRecentRows.slice(0, 8)) {
   const key = tx.date || "other";
   let bucket = byDate.get(key);
   if (!bucket) {
    bucket = { date: key, dateLabel: tx.dateLabel || "Recent", items: [] };
    byDate.set(key, bucket);
    groups.push(bucket);
   }
   bucket.items.push(tx);
  }
  return groups;
 }

 setTxFilter(mode) {
  this.state.txFilter = mode;
 }

 async setExpenseMode(mode) {
  this.state.expenseMode = mode;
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
 }

 setExpenseCurrency(code) {
  this.state.expenseCurrency = code || "";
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

  return {
   available: groups.length > 0,
   scopeName: b.scope_name || "",
   mode,
   currencies,
   activeCurrency,
   hasMultiCurrency,
   canViewBills: Boolean(b.can_view_bills),
   canCreateBill: Boolean(b.can_create_bill),
   totalNeedsCount,
   totalAllCount,
   tiles,
   groupTabs,
   rows,
  };
 }

 get expenseMoneyRows() { return Math.max(1, ...(this.state.board?.groups || []).map(g => g.money.length)); }
 expenseMoneyLabel(label) { return { "Open payables": "Open Payables", "Awaiting settlement": "To Settle", "Source costs · confirmed": "Confirmed Costs" }[label] || label; }
 expenseGroupMoneyLabel(key) { return key === "petty" ? "To Settle" : key === "sales" ? "Confirmed Costs" : "Open Payables"; }
 expenseGroupLabel(key) { return { purchases: "Purchases", operating: "Operations", petty: "Petty Cash", sales: "Sales & Marketing" }[key] || key; }
 expenseStatusLabel(item) { return { "Not due": "Not Due", "Due today": "Due Today", "Missing document": "Missing Doc", "Review due date": "Check Due Date", "Awaiting payment": "Unpaid", "Awaiting confirmation": "To Confirm", "Payment in progress": "In Payment", "Awaiting approval": "To Approve", "Awaiting replenishment": "To Replenish", "Bank settlement": "To Settle", "Source changed": "Changed", "Return to correct": "Returned", "Confirmation access required": "Access Required", "Review source": "To Review", "Review draft": "Draft", "Partially paid": "Partial", "Ready to submit": "Draft" }[item.status] || item.status; }
 expenseBasisLabel(item) { return { "Outstanding": "Due", "Available credit": "Credit", "Bill total": "Bill Total", "Credit note total": "Credit Total", "Settlement balance": "To Settle", "Expense batch total": "Batch Total", "Source costs — confirmed": "Confirmed", "Source cost estimate": "Estimate" }[item.basis] || item.basis; }
 visibleExpenseItems(group) { return this.state.expandedColumns.includes(group.key) ? group.items : group.items.slice(0, 3); }
 toggleExpenseGroup(key) { this.state.expandedColumns = this.state.expandedColumns.includes(key) ? this.state.expandedColumns.filter(k => k !== key) : [...this.state.expandedColumns, key]; }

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
  if (this.state.demo || !this.state.hero?.report_id) return;
  await this.action.doAction({ type: "ir.actions.act_window", name: "Company P&L", res_model: "somot.pnl.report", res_id: this.state.hero.report_id, views: [[false, "form"]], target: "current", context: this.props.context });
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

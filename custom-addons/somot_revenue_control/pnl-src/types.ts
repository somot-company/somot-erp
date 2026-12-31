export type PnlMode = "months" | "units";
export type PnlScale = "full" | "k";
export type PnlSubMetric = "pct_sales" | "mom" | "none";

export interface PnlCurrency {
  symbol: string;
  position: "before" | "after";
  digits: number;
  name: string;
}

export interface PnlCompanyOption {
  id: number;
  name: string;
  parent_id: number | false | null;
  is_root: boolean;
}

export interface PnlOptionsResponse {
  companies: PnlCompanyOption[];
  default_company_ids: number[];
  years: number[];
  default_year: number;
  default_date_from: string;
  default_date_to: string;
  currency: PnlCurrency;
}

export interface PnlColumn {
  key: string;
  label: string;
  full_label?: string;
  quarter: string;
  state: "closed" | "provisional" | "future";
  date_from: string;
  date_to: string;
  unit_id?: number | null;
  is_elimination?: boolean;
  issue_count?: number;
}

export interface PnlQuarter {
  label: string;
  state: string;
  span: number;
}

export interface PnlTreeRow {
  id: string;
  code: string;
  label: string;
  subtitle?: string | null;
  row_type: "group" | "item" | "subtotal" | "ratio";
  icon?: string | null;
  positive_is_good?: boolean;
  is_percent?: boolean;
  values: Record<string, number | null>;
  pct_of_sales?: Record<string, number | null>;
  mom_pct?: Record<string, number | null>;
  total: number | null;
  total_pct_of_sales?: number | null;
  status_badge?: string | null;
  status_tone?: "success" | "warning" | "danger" | "neutral";
  drillable?: boolean;
  child_type?: "channel" | "account" | null;
  child_id?: string | number | null;
  children?: PnlTreeRow[];
}

export interface PnlChartBar {
  key: string;
  label: string;
  value: number | null;
  state: string;
}

export interface PnlChartMetric {
  key: string;
  label: string;
  positive_is_good: boolean;
  total: number | null;
  margin_pct: number | null;
  bars: PnlChartBar[];
}

export interface PnlKpis {
  net_sales: number | null;
  gross_profit: number | null;
  total_opex: number | null;
  ebit: number | null;
  net_result: number | null;
}

export interface PnlUnitSummaryItem {
  id: number;
  name: string;
  label?: string;
  net_sales?: number | null;
  total_cogs?: number | null;
  gross_profit?: number | null;
  total_opex?: number | null;
  ebit?: number | null;
  net_result?: number | null;
  gross_margin?: number | null;
  operating_margin?: number | null;
}

export interface PnlMatrixData {
  mode: PnlMode;
  year: number;
  date_from: string;
  date_to: string;
  consolidate: boolean;
  company_ids: number[];
  currency: PnlCurrency;
  columns: PnlColumn[];
  quarters: PnlQuarter[];
  rows: PnlTreeRow[];
  chart_metrics: PnlChartMetric[];
  scope_status: "ready" | "review";
  issues: string[];
  notes: string[];
  matched_internal_pairs: number;
  closed_through: string;
  unit_summary: string | PnlUnitSummaryItem[];
  kpis: Record<string, unknown>;
}

export function formatUnitSummaryLabel(
  unitSummary: string | PnlUnitSummaryItem[] | null | undefined,
  companyCount?: number
): string {
  if (typeof unitSummary === "string") return unitSummary;
  if (Array.isArray(unitSummary) && unitSummary.length > 0) {
    if (unitSummary.length === 1) {
      return unitSummary[0].label || unitSummary[0].name || "1 Unit";
    }
    return `${unitSummary.length} Units`;
  }
  if (companyCount && companyCount > 0) {
    return companyCount === 1 ? "1 Unit" : `${companyCount} Units`;
  }
  return "Selected Units";
}

export interface PnlFilterState {
  mode: PnlMode;
  year: number;
  date_from: string;
  date_to: string;
  company_ids: number[];
  consolidate: boolean;
}

export interface PnlDrilldownPayload {
  row_code: string;
  col_key: string;
  date_from: string;
  date_to: string;
  company_ids: number[];
  consolidate: boolean;
  unit_id?: number | null;
  child_type?: string | null;
  child_id?: string | number | null;
  action_type?: string;
}

export interface PnlMatrixProps {
  options: PnlOptionsResponse | null;
  data: PnlMatrixData | null;
  filters: PnlFilterState;
  loading: boolean;
  refreshing: boolean;
  drilling: boolean;
  error: string;
  previousPageName?: string;
  onToggleSidebar?: () => void;
  onBack?: () => void;
  onApplyFilters: (next: Partial<PnlFilterState>) => void;
  onRefresh: () => void;
  onDrilldown: (payload: PnlDrilldownPayload) => void;
  onOpenReviewSales: () => void;
  onOpenSourceDetail: () => void;
}

const DEFAULT_CURRENCY: PnlCurrency = {
  symbol: "₱",
  position: "before",
  digits: 2,
  name: "PHP",
};

export function safeCurrency(cur?: PnlCurrency | null): PnlCurrency {
  if (!cur) return DEFAULT_CURRENCY;
  return {
    symbol: cur.symbol || "₱",
    position: cur.position === "after" ? "after" : "before",
    digits: typeof cur.digits === "number" ? cur.digits : 2,
    name: cur.name || "PHP",
  };
}

function localeForCurrency(cur: PnlCurrency): string {
  return cur.name === "VND" ? "vi-VN" : "en-US";
}

function attachSymbol(numStr: string, cur: PnlCurrency): string {
  if (!cur.symbol) return numStr;
  return cur.position === "after" ? `${numStr} ${cur.symbol}` : `${cur.symbol}${numStr}`;
}

export function formatAccounting(
  value: number | null | undefined,
  currency: PnlCurrency | null | undefined,
  opts: { scale?: PnlScale; isPercent?: boolean; withSymbol?: boolean; exact?: boolean } = {}
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const cur = safeCurrency(currency);
  const { scale = "full", isPercent = false, withSymbol = false, exact = false } = opts;

  if (isPercent) {
    const abs = Math.abs(value);
    const formatted = `${abs.toFixed(1)}%`;
    return value < -0.005 ? `(${formatted})` : formatted;
  }

  const locale = localeForCurrency(cur);
  const scaled = scale === "k" ? value / 1000 : value;
  const abs = Math.abs(scaled);

  let digits = 0;
  if (exact) {
    digits = cur.name === "VND" ? 0 : Math.min(2, Math.max(0, cur.digits));
  } else if (scale === "k") {
    digits = abs > 0 && abs < 10 ? 1 : 0;
  } else {
    digits = abs > 0 && abs < 1 ? 2 : 0;
  }

  const roundedZero = abs < (digits === 0 ? 0.5 : Math.pow(10, -digits) / 2);
  const num = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(roundedZero ? 0 : abs);

  const core = withSymbol ? attachSymbol(num, cur) : num;
  if (!roundedZero && scaled < 0) {
    return `(${core})`;
  }
  return core;
}

export function formatCompactCurrency(
  value: number | null | undefined,
  currency: PnlCurrency | null | undefined
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const cur = safeCurrency(currency);
  const abs = Math.abs(value);
  let numStr = "";
  if (abs >= 1e9) {
    numStr = `${(abs / 1e9).toFixed(2)}B`;
  } else if (abs >= 1e6) {
    numStr = `${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2)}M`;
  } else if (abs >= 1e3) {
    numStr = `${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1)}K`;
  } else {
    numStr = new Intl.NumberFormat(localeForCurrency(cur), { maximumFractionDigits: 0 }).format(abs);
  }
  const core = attachSymbol(numStr, cur);
  return value < -0.005 ? `(${core})` : core;
}

export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "";
  if (Math.abs(value) < 0.05) return "0%";
  const sign = value > 0 ? "+" : "-";
  const abs = Math.abs(value);
  const str = abs >= 10 ? Math.round(abs).toString() : abs.toFixed(1);
  return `${sign}${str}%`;
}

export function formatSharePct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "";
  const abs = Math.abs(value);
  if (abs < 0.05) return "0.0%";
  const str = `${abs.toFixed(1)}%`;
  return value < 0 ? `(${str})` : str;
}

export function getVarianceTone(
  momPct: number | null | undefined,
  positiveIsGood = true
): "favourable" | "adverse" | null {
  if (momPct === null || momPct === undefined || !Number.isFinite(momPct)) return null;
  if (Math.abs(momPct) < 5) return null;
  const good = positiveIsGood ? momPct > 0 : momPct < 0;
  return good ? "favourable" : "adverse";
}

export function formatDateRangeLabel(from?: string, to?: string): string {
  if (!from || !to) return "";
  const fmt = (iso: string) => {
    const parts = iso.split("-").map(Number);
    if (parts.length !== 3 || !parts[0]) return iso;
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(d);
  };
  return `${fmt(from)} – ${fmt(to)}`;
}

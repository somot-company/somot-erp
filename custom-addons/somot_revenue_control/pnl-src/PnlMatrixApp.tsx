import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ColumnDef,
  ExpandedState,
  Row,
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  PnlColumn,
  PnlMatrixProps,
  PnlScale,
  PnlSubMetric,
  PnlTreeRow,
  formatAccounting,
  formatDateRangeLabel,
  formatSharePct,
  formatSignedPct,
  formatUnitSummaryLabel,
  getVarianceTone,
  safeCurrency,
} from "./types";
import { IssuesModal, PnlToolbar } from "./PnlToolbar";
import { AlignedBarStrip } from "./AlignedBarStrip";

function GroupIcon({ icon }: { icon?: string | null }) {
  const kind = (icon || "other").toLowerCase();
  if (kind === "sales" || kind === "revenue") {
    return (
      <span className="sm-pnl-row-ico is-sales" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6" />
          <path d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
        </svg>
      </span>
    );
  }
  if (kind === "cogs" || kind === "goods") {
    return (
      <span className="sm-pnl-row-ico is-cogs" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      </span>
    );
  }
  if (kind === "opex" || kind === "operating") {
    return (
      <span className="sm-pnl-row-ico is-opex" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          <line x1="2" y1="13" x2="22" y2="13" />
        </svg>
      </span>
    );
  }
  if (kind === "supplies" || kind === "logistics") {
    return (
      <span className="sm-pnl-row-ico is-supplies" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" rx="1.5" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      </span>
    );
  }
  return (
    <span className="sm-pnl-row-ico is-other" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    </span>
  );
}

function isRowAllZero(row: PnlTreeRow, colKeys: string[]): boolean {
  if (row.row_type === "subtotal" || row.row_type === "ratio") return false;
  if (row.total !== null && row.total !== undefined && Math.abs(row.total) > 0.005) {
    return false;
  }
  for (const k of colKeys) {
    const v = row.values?.[k];
    if (v !== null && v !== undefined && Math.abs(v) > 0.005) {
      return false;
    }
  }
  return true;
}

function filterTreeRows(
  rows: PnlTreeRow[],
  query: string,
  hideZero: boolean,
  colKeys: string[]
): PnlTreeRow[] {
  const q = query.trim().toLowerCase();

  const walk = (list: PnlTreeRow[]): PnlTreeRow[] => {
    const out: PnlTreeRow[] = [];
    for (const row of list) {
      const nextChildren = row.children?.length ? walk(row.children) : [];
      const selfMatchesQuery =
        !q ||
        row.label.toLowerCase().includes(q) ||
        (row.subtitle || "").toLowerCase().includes(q) ||
        (row.code || "").toLowerCase().includes(q);

      if (q && !selfMatchesQuery && nextChildren.length === 0) {
        continue;
      }

      if (hideZero && row.row_type === "item" && nextChildren.length === 0 && isRowAllZero(row, colKeys)) {
        continue;
      }

      if (hideZero && row.row_type === "group" && nextChildren.length === 0 && isRowAllZero(row, colKeys)) {
        continue;
      }

      out.push({
        ...row,
        children: nextChildren,
      });
    }
    return out;
  };

  return walk(rows);
}

function buildDefaultExpanded(rows: PnlTreeRow[]): ExpandedState {
  const state: Record<string, boolean> = {};
  const defaultCodes = new Set(["grp_net_sales", "grp_cogs", "grp_opex", "net_sales", "cogs", "opex"]);
  let matchedAny = false;
  for (const r of rows) {
    if (r.children?.length && (defaultCodes.has(r.id) || defaultCodes.has(r.code))) {
      state[r.id] = true;
      matchedAny = true;
    }
  }
  if (!matchedAny) {
    let count = 0;
    for (const r of rows) {
      if (r.row_type === "group" && r.children?.length && count < 3) {
        state[r.id] = true;
        count++;
      }
    }
  }
  return state;
}

function collectExpandableIds(rows: PnlTreeRow[]): string[] {
  const ids: string[] = [];
  const walk = (list: PnlTreeRow[]) => {
    for (const r of list) {
      if (r.children && r.children.length > 0) {
        ids.push(r.id);
        walk(r.children);
      }
    }
  };
  walk(rows);
  return ids;
}

function csvQuote(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

export function PnlMatrixApp(props: PnlMatrixProps) {
  const {
    options,
    data,
    filters,
    loading,
    refreshing,
    drilling,
    error,
    previousPageName,
    onToggleSidebar,
    onBack,
    onApplyFilters,
    onRefresh,
    onDrilldown,
    onOpenReviewSales,
    onOpenSourceDetail,
  } = props;

  const [searchQuery, setSearchQuery] = useState("");
  const [hideZeroRows, setHideZeroRows] = useState(false);
  const [subMetric, setSubMetric] = useState<PnlSubMetric>("pct_sales");
  const [scale, setScale] = useState<PnlScale>("full");
  const [selectedMetricKey, setSelectedMetricKey] = useState<string>("net_sales");
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [hoveredColKey, setHoveredColKey] = useState<string | null>(null);
  const [issuesOpen, setIssuesOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastDatasetSigRef = useRef<string>("");

  const currency = useMemo(
    () => safeCurrency(data?.currency || options?.currency),
    [data?.currency, options?.currency]
  );

  const columnsList: PnlColumn[] = data?.columns || [];
  const colKeys = useMemo(() => columnsList.map((c) => c.key), [columnsList]);
  const rawRows: PnlTreeRow[] = data?.rows || [];
  const chartMetrics = data?.chart_metrics || [];

  // Reset default expanded state only when dataset structure changes (mode/year/unit switch)
  useEffect(() => {
    if (!data) return;
    const sig = `${data.mode}|${data.year}|${data.date_from}|${data.date_to}|${(data.company_ids || []).join(",")}|${rawRows.map((r) => r.id).join(",")}`;
    if (sig !== lastDatasetSigRef.current) {
      lastDatasetSigRef.current = sig;
      setExpanded(buildDefaultExpanded(rawRows));
    }
  }, [data, rawRows]);

  // Keep selectedMetricKey valid when chart_metrics changes
  useEffect(() => {
    if (!chartMetrics.length) return;
    if (!chartMetrics.some((m) => m.key === selectedMetricKey)) {
      setSelectedMetricKey(chartMetrics[0].key);
    }
  }, [chartMetrics, selectedMetricKey]);

  // Keep subMetric sensible if switching to units mode where mom_pct might not exist
  const hasMomData = useMemo(() => {
    const check = (list: PnlTreeRow[]): boolean => {
      for (const r of list) {
        if (r.mom_pct && Object.values(r.mom_pct).some((v) => v !== null && v !== undefined)) {
          return true;
        }
        if (r.children?.length && check(r.children)) return true;
      }
      return false;
    };
    return check(rawRows);
  }, [rawRows]);

  useEffect(() => {
    if (subMetric === "mom" && !hasMomData && data?.mode === "units") {
      setSubMetric("pct_sales");
    }
  }, [subMetric, hasMomData, data?.mode]);

  // Keyboard shortcut `/` focuses search lines input
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey || issuesOpen) return;
      const t = ev.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) {
        return;
      }
      if (searchInputRef.current) {
        ev.preventDefault();
        searchInputRef.current.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [issuesOpen]);

  const filteredRows = useMemo(
    () => filterTreeRows(rawRows, searchQuery, hideZeroRows, colKeys),
    [rawRows, searchQuery, hideZeroRows, colKeys]
  );

  // When searching, expand all matching parent nodes automatically
  const effectiveExpanded = useMemo<ExpandedState>(() => {
    if (!searchQuery.trim()) return expanded;
    const all: Record<string, boolean> = {};
    collectExpandableIds(filteredRows).forEach((id) => {
      all[id] = true;
    });
    return all;
  }, [searchQuery, expanded, filteredRows]);

  const expandableIds = useMemo(() => collectExpandableIds(filteredRows), [filteredRows]);

  const allExpanded = useMemo(() => {
    if (!expandableIds.length) return false;
    if (effectiveExpanded === true) return true;
    return expandableIds.every((id) => Boolean((effectiveExpanded as Record<string, boolean>)[id]));
  }, [expandableIds, effectiveExpanded]);

  const toggleExpandAll = useCallback(() => {
    if (allExpanded) {
      setExpanded({});
    } else {
      const next: Record<string, boolean> = {};
      expandableIds.forEach((id) => {
        next[id] = true;
      });
      setExpanded(next);
    }
  }, [allExpanded, expandableIds]);

  const triggerCellDrilldown = useCallback(
    (row: PnlTreeRow, col: PnlColumn | null) => {
      if (!data || !row.drillable || drilling) return;
      onDrilldown({
        row_code: row.code,
        col_key: col ? col.key : "total",
        date_from: col ? col.date_from : data.date_from,
        date_to: col ? col.date_to : data.date_to,
        company_ids: data.company_ids,
        consolidate: data.consolidate,
        unit_id: col?.unit_id ?? null,
        child_type: row.child_type ?? null,
        child_id: row.child_id ?? null,
      });
    },
    [data, drilling, onDrilldown]
  );

  const handleBarClick = useCallback(
    (col: PnlColumn, metricKey: string) => {
      if (!data || drilling) return;
      const findByCode = (list: PnlTreeRow[]): PnlTreeRow | null => {
        for (const r of list) {
          if (r.code === metricKey || r.id === metricKey) return r;
          if (r.children?.length) {
            const found = findByCode(r.children);
            if (found) return found;
          }
        }
        return null;
      };
      const matched = findByCode(rawRows);
      if (matched && matched.drillable) {
        triggerCellDrilldown(matched, col);
      }
    },
    [data, drilling, rawRows, triggerCellDrilldown]
  );

  const tableColumns = useMemo<ColumnDef<PnlTreeRow>[]>(() => {
    const mode = data?.mode || filters.mode;
    const totalCols = columnsList.length;

    const lineCol: ColumnDef<PnlTreeRow> = {
      id: "line",
      header: () => <span>Line</span>,
      cell: ({ row }) => {
        const item = row.original;
        const canExpand = row.getCanExpand();
        const isExpanded = row.getIsExpanded();
        const depth = row.depth;
        const isSubtotal = item.row_type === "subtotal";
        const isGroup = item.row_type === "group";
        const isRatio = item.row_type === "ratio";

        const subText =
          item.subtitle ||
          (isSubtotal && item.total_pct_of_sales !== null && item.total_pct_of_sales !== undefined
            ? `${formatSharePct(item.total_pct_of_sales)} of net sales`
            : "");

        return (
          <div
            className={`sm-pnl-line-cell is-depth-${Math.min(depth, 3)} ${isGroup ? "is-group" : ""} ${isSubtotal ? "is-subtotal" : ""} ${isRatio ? "is-ratio" : ""} ${canExpand ? "is-expandable" : ""}`}
            onClick={canExpand ? row.getToggleExpandedHandler() : undefined}
            role={canExpand ? "button" : undefined}
            tabIndex={canExpand ? 0 : undefined}
            onKeyDown={
              canExpand
                ? (ev) => {
                    if (ev.key === "Enter" || ev.key === " ") {
                      ev.preventDefault();
                      row.toggleExpanded();
                    }
                  }
                : undefined
            }
          >
            {depth === 0 && isGroup && <GroupIcon icon={item.icon} />}
            {depth > 0 && canExpand && (
              <span className={`sm-pnl-tree-chev ${isExpanded ? "is-open" : ""}`} aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </span>
            )}
            <div className="sm-pnl-line-text">
              <span className="sm-pnl-line-name" title={item.label}>
                {item.label}
              </span>
              {subText && <span className="sm-pnl-line-sub">{subText}</span>}
            </div>
            {depth === 0 && canExpand && (
              <span
                className={`sm-pnl-group-chev ${isExpanded ? "is-open" : ""}`}
                aria-hidden="true"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </span>
            )}
          </div>
        );
      },
    };

    const valueCols: ColumnDef<PnlTreeRow>[] = columnsList.map((col, idx) => {
      const isQuarterEnd =
        mode === "months" && idx < totalCols - 1 && col.quarter && columnsList[idx + 1]?.quarter !== col.quarter;

      return {
        id: `col_${col.key}`,
        meta: { col, isQuarterEnd },
        header: () => (
          <div
            className={`sm-pnl-col-hdr ${col.state === "provisional" ? "is-provisional" : ""} ${col.is_elimination ? "is-elim" : ""}`}
            title={col.full_label || col.label}
          >
            <span className="sm-pnl-col-hdr-lbl">{col.label}</span>
            {(col.issue_count || 0) > 0 && (
              <span
                className="sm-pnl-col-warn-dot"
                title={`${col.issue_count} review item(s) in ${col.full_label || col.label}`}
                aria-label={`${col.issue_count} review items`}
              />
            )}
          </div>
        ),
        cell: ({ row }) => {
          const item = row.original;
          const val = item.values ? item.values[col.key] : null;
          const isNull = val === null || val === undefined || !Number.isFinite(val);
          const isNeg = !isNull && val < -0.005;
          const isSubtotal = item.row_type === "subtotal";
          const isRatio = item.row_type === "ratio";
          const isPercent = Boolean(item.is_percent || isRatio);

          const momVal = item.mom_pct ? item.mom_pct[col.key] : null;
          const pctSalesVal = item.pct_of_sales ? item.pct_of_sales[col.key] : null;

          const variance =
            !isNull && !isPercent && col.state !== "future"
              ? getVarianceTone(momVal, item.positive_is_good !== false)
              : null;

          let subText = "";
          let subTone = "";
          if (!isNull && !isPercent && subMetric !== "none") {
            if (subMetric === "pct_sales") {
              subText = formatSharePct(pctSalesVal);
            } else if (subMetric === "mom") {
              subText = formatSignedPct(momVal);
              if (variance === "favourable") subTone = "is-good";
              else if (variance === "adverse") subTone = "is-bad";
            }
          }

          const canDrill = Boolean(item.drillable && !isNull);
          const exactTooltip = isNull
            ? col.state === "future"
              ? `${col.full_label || col.label}: Future / Not closed`
              : `${col.full_label || col.label}: No activity`
            : `${item.label} · ${col.full_label || col.label}: ${formatAccounting(val, currency, {
                scale: "full",
                isPercent,
                withSymbol: !isPercent,
                exact: true,
              })}${canDrill ? " — Click to inspect source entries" : ""}`;

          return (
            <div
              className={`sm-pnl-num-cell ${canDrill ? "is-drillable" : ""} ${isNeg ? "is-neg" : ""} ${isSubtotal ? "is-subtotal" : ""} ${col.state === "provisional" ? "is-provisional" : ""} ${col.state === "future" ? "is-future" : ""}`}
              title={exactTooltip}
              onClick={canDrill ? () => triggerCellDrilldown(item, col) : undefined}
              role={canDrill ? "button" : undefined}
              tabIndex={canDrill ? 0 : undefined}
              onKeyDown={
                canDrill
                  ? (ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        triggerCellDrilldown(item, col);
                      }
                    }
                  : undefined
              }
            >
              {variance && (
                <span
                  className={`sm-pnl-tri is-${variance}`}
                  aria-hidden="true"
                />
              )}
              {isNull ? (
                isSubtotal && col.state === "future" ? (
                  <span className="sm-pnl-not-closed">Not closed</span>
                ) : (
                  <span className="sm-pnl-dash">—</span>
                )
              ) : (
                <>
                  <span className="sm-pnl-val-main">
                    {formatAccounting(val, currency, { scale, isPercent })}
                  </span>
                  {subText && (
                    <span className={`sm-pnl-val-sub ${subTone}`}>{subText}</span>
                  )}
                </>
              )}
            </div>
          );
        },
      };
    });

    const totalCol: ColumnDef<PnlTreeRow> = {
      id: "total",
      header: () => <span>{mode === "months" ? "YTD" : "Total"}</span>,
      cell: ({ row }) => {
        const item = row.original;
        const val = item.total;
        const isNull = val === null || val === undefined || !Number.isFinite(val);
        const isNeg = !isNull && val < -0.005;
        const isSubtotal = item.row_type === "subtotal";
        const isRatio = item.row_type === "ratio";
        const isPercent = Boolean(item.is_percent || isRatio);
        const canDrill = Boolean(item.drillable && !isNull);

        const shareStr =
          !isNull && !isPercent && item.total_pct_of_sales !== null && item.total_pct_of_sales !== undefined
            ? `${formatSharePct(item.total_pct_of_sales)} sales`
            : "";

        const exactTitle = isNull
          ? "Not closed"
          : `${item.label} · Total: ${formatAccounting(val, currency, {
              scale: "full",
              isPercent,
              withSymbol: !isPercent,
              exact: true,
            })}${canDrill ? " — Click to inspect all source entries" : ""}`;

        return (
          <div
            className={`sm-pnl-num-cell is-total ${canDrill ? "is-drillable" : ""} ${isNeg ? "is-neg" : ""} ${isSubtotal ? "is-subtotal" : ""}`}
            title={exactTitle}
            onClick={canDrill ? () => triggerCellDrilldown(item, null) : undefined}
            role={canDrill ? "button" : undefined}
            tabIndex={canDrill ? 0 : undefined}
            onKeyDown={
              canDrill
                ? (ev) => {
                    if (ev.key === "Enter" || ev.key === " ") {
                      ev.preventDefault();
                      triggerCellDrilldown(item, null);
                    }
                  }
                : undefined
            }
          >
            {isNull ? (
              isSubtotal ? (
                <span className="sm-pnl-not-closed">Not closed</span>
              ) : (
                <span className="sm-pnl-dash">—</span>
              )
            ) : (
              <>
                <span className="sm-pnl-val-main">
                  {formatAccounting(val, currency, {
                    scale,
                    isPercent,
                    withSymbol: isSubtotal && !isPercent,
                  })}
                </span>
                {shareStr && <span className="sm-pnl-val-sub">{shareStr}</span>}
              </>
            )}
          </div>
        );
      },
    };

    const statusCol: ColumnDef<PnlTreeRow> = {
      id: "status",
      header: () => <span>Status</span>,
      cell: ({ row }) => {
        const item = row.original;
        const badge = item.status_badge;
        const tone = item.status_tone || "neutral";
        if (!badge) {
          return <span className="sm-pnl-status-empty">—</span>;
        }
        return (
          <span className={`sm-pnl-cell-badge is-${tone}`}>
            <i className="sm-pnl-cell-badge-dot" aria-hidden="true" />
            <span>{badge}</span>
          </span>
        );
      },
    };

    return [lineCol, ...valueCols, totalCol, statusCol];
  }, [columnsList, currency, data?.mode, filters.mode, scale, subMetric, triggerCellDrilldown]);

  const table = useReactTable({
    data: filteredRows,
    columns: tableColumns,
    state: {
      expanded: effectiveExpanded,
    },
    onExpandedChange: setExpanded,
    getSubRows: (row) => row.children,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
  });

  const visibleRows: Row<PnlTreeRow>[] = table.getRowModel().rows;

  const handleExportCsv = useCallback(() => {
    if (!data || !visibleRows.length) return;
    const mode = data.mode;
    const totalLabel = mode === "months" ? "YTD" : "Total";
    const header = [
      "Line",
      "Type",
      ...columnsList.map((c) => c.full_label || c.label),
      totalLabel,
      "% of Net Sales",
      "Status",
      "Currency",
    ];

    const body = visibleRows.map((r) => {
      const orig = r.original;
      const indent = "  ".repeat(r.depth);
      const isPct = Boolean(orig.is_percent || orig.row_type === "ratio");
      const fmtRaw = (v: number | null | undefined) => {
        if (v === null || v === undefined || !Number.isFinite(v)) return "";
        return isPct ? `${v.toFixed(2)}%` : v.toFixed(2);
      };
      return [
        `${indent}${orig.label}`,
        orig.row_type,
        ...columnsList.map((c) => fmtRaw(orig.values?.[c.key])),
        fmtRaw(orig.total),
        orig.total_pct_of_sales !== null && orig.total_pct_of_sales !== undefined
          ? `${orig.total_pct_of_sales.toFixed(2)}%`
          : "",
        orig.status_badge || "",
        currency.name,
      ];
    });

    const csvText = "\uFEFF" + [header, ...body].map((row) => row.map(csvQuote).join(",")).join("\r\n");
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const slug =
      mode === "months"
        ? `fy${data.year}`
        : `${data.date_from || "from"}-to-${data.date_to || "to"}`;
    a.download = `somot-pnl-${mode}-${slug}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [data, visibleRows, columnsList, currency.name]);

  const cardTitle = useMemo(() => {
    if (!data) return "P&L Outlook";
    if (data.mode === "months") return "P&L Outlook";
    if (data.consolidate && (data.company_ids?.length || 0) > 1) return "Consolidated P&L";
    return "Branch P&L Comparison";
  }, [data]);

  const cardSubtitle = useMemo(() => {
    if (!data) return "Loading financial outlook…";
    const parts: string[] = [];
    if (data.mode === "months") {
      parts.push(`FY ${data.year}`);
    } else {
      parts.push(formatDateRangeLabel(data.date_from, data.date_to));
    }
    parts.push(scale === "k" ? `${currency.symbol} thousands` : currency.symbol);
    if (data.closed_through) {
      parts.push(`Closed through ${data.closed_through}`);
    }
    const unitLabel = formatUnitSummaryLabel(data.unit_summary, data.company_ids?.length);
    if (unitLabel) {
      parts.push(unitLabel);
    }
    if (data.consolidate && (data.company_ids?.length || 0) > 1) {
      parts.push("Internal trade eliminated");
    }
    return parts.join(" · ");
  }, [data, scale, currency.symbol]);

  const colWidthPx = (data?.mode || filters.mode) === "units" ? 124 : 90;

  return (
    <div className="sm-pnl-root" aria-busy={loading || refreshing || drilling}>
      {/* Top Command Bar */}
      <PnlToolbar
        options={options}
        data={data}
        filters={filters}
        loading={loading}
        refreshing={refreshing}
        previousPageName={previousPageName}
        onToggleSidebar={onToggleSidebar}
        onBack={onBack}
        onApplyFilters={onApplyFilters}
        onRefresh={onRefresh}
        onOpenReviewSales={onOpenReviewSales}
        onOpenSourceDetail={onOpenSourceDetail}
        onOpenIssues={() => setIssuesOpen(true)}
      />

      {/* Main Containerless Warm-Stone Canvas with Single Unified 24px White Frame Card */}
      <main className="sm-pnl-canvas">
        {error && (
          <div className="sm-pnl-error-banner" role="alert">
            <div className="sm-pnl-error-copy">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
            <button type="button" className="sm-pnl-btn-brand" onClick={onRefresh}>
              Retry
            </button>
          </div>
        )}

        <section className="sm-pnl-card">
          {(refreshing || drilling) && !loading && (
            <div className="sm-pnl-progress-bar" aria-hidden="true" />
          )}

          {/* Unified Card Header */}
          <div className="sm-pnl-card-head">
            <div className="sm-pnl-card-title-block">
              <h2 className="sm-pnl-card-title">{cardTitle}</h2>
              <p className="sm-pnl-card-sub">{cardSubtitle}</p>
            </div>

            <div className="sm-pnl-card-tools">
              {/* Search lines with / shortcut */}
              <div className="sm-pnl-search">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchQuery("");
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="Search lines"
                  aria-label="Search P&L lines"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    className="sm-pnl-search-clear"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                ) : (
                  <kbd className="sm-pnl-kbd" aria-hidden="true">/</kbd>
                )}
              </div>

              {/* Hide zero rows toggle */}
              <button
                type="button"
                className={`sm-pnl-tool-btn ${hideZeroRows ? "is-active" : ""}`}
                onClick={() => setHideZeroRows((v) => !v)}
                aria-pressed={hideZeroRows}
                title="Hide lines with zero activity across all columns"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>Hide Zero</span>
              </button>

              {/* Sub-line metric switcher: % Sales | MoM % | None */}
              <div className="sm-pnl-mini-seg" role="group" aria-label="Cell sub-line metric">
                <button
                  type="button"
                  className={subMetric === "pct_sales" ? "is-active" : ""}
                  onClick={() => setSubMetric("pct_sales")}
                  title="Show % of Net Sales below each value"
                >
                  % Sales
                </button>
                <button
                  type="button"
                  className={subMetric === "mom" ? "is-active" : ""}
                  onClick={() => setSubMetric("mom")}
                  disabled={!hasMomData && data?.mode === "units"}
                  title="Show month-over-month % change"
                >
                  MoM %
                </button>
                <button
                  type="button"
                  className={subMetric === "none" ? "is-active" : ""}
                  onClick={() => setSubMetric("none")}
                  title="Show values only"
                >
                  None
                </button>
              </div>

              {/* Scale toggle: Full | K */}
              <div className="sm-pnl-mini-seg" role="group" aria-label="Number scale">
                <button
                  type="button"
                  className={scale === "full" ? "is-active" : ""}
                  onClick={() => setScale("full")}
                  title="Display full currency amounts"
                >
                  Full
                </button>
                <button
                  type="button"
                  className={scale === "k" ? "is-active" : ""}
                  onClick={() => setScale("k")}
                  title="Display amounts in thousands"
                >
                  K
                </button>
              </div>

              {/* Expand / Collapse All */}
              <button
                type="button"
                className="sm-pnl-tool-btn"
                onClick={toggleExpandAll}
                disabled={!expandableIds.length}
                title={allExpanded ? "Collapse all groups" : "Expand all groups"}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {allExpanded ? (
                    <>
                      <polyline points="17 11 12 6 7 11" />
                      <polyline points="17 18 12 13 7 18" />
                    </>
                  ) : (
                    <>
                      <polyline points="7 7 12 12 17 7" />
                      <polyline points="7 14 12 19 17 14" />
                    </>
                  )}
                </svg>
                <span>{allExpanded ? "Collapse" : "Expand"}</span>
              </button>

              {/* Export CSV */}
              <button
                type="button"
                className="sm-pnl-tool-btn is-icon"
                onClick={handleExportCsv}
                disabled={!visibleRows.length}
                title="Export visible P&L matrix to CSV"
                aria-label="Export CSV"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </button>
            </div>
          </div>

          {/* Body: Shimmer Skeleton | Calm Empty State | Unified Aligned Chart + TanStack Table */}
          {loading && !data ? (
            <div className="sm-pnl-skeleton" aria-label="Loading P&L matrix">
              <div className="sm-pnl-sk-chart">
                <div className="sm-pnl-sk-left">
                  <span className="sm-pnl-sk-bar is-w60" />
                  <span className="sm-pnl-sk-bar is-w40" />
                </div>
                <div className="sm-pnl-sk-bars">
                  {[58, 48, 66, 72, 84, 78, 64, 70, 62, 76, 92, 98].map((h, i) => (
                    <div key={i} className="sm-pnl-sk-col">
                      <span className="sm-pnl-sk-pillar" style={{ height: `${h}%` }} />
                    </div>
                  ))}
                </div>
                <div className="sm-pnl-sk-right">
                  <span className="sm-pnl-sk-bar is-w70" />
                  <span className="sm-pnl-sk-bar is-w90" />
                </div>
              </div>
              <div className="sm-pnl-sk-rows">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((r) => (
                  <div key={r} className={`sm-pnl-sk-row ${r === 4 || r === 8 ? "is-sub" : ""}`}>
                    <span className="sm-pnl-sk-bar is-name" />
                    <span className="sm-pnl-sk-bar is-num" />
                    <span className="sm-pnl-sk-bar is-num" />
                    <span className="sm-pnl-sk-bar is-num" />
                    <span className="sm-pnl-sk-bar is-num" />
                    <span className="sm-pnl-sk-bar is-num" />
                  </div>
                ))}
              </div>
            </div>
          ) : !data || columnsList.length === 0 ? (
            <div className="sm-pnl-empty">
              <div className="sm-pnl-empty-ico" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
              </div>
              <h3>No P&amp;L data for this selection</h3>
              <p>Try selecting another fiscal year, date range, or business unit scope, then refresh.</p>
              <button type="button" className="sm-pnl-btn-brand" onClick={onRefresh}>
                Refresh P&amp;L
              </button>
            </div>
          ) : (
            <div className="sm-pnl-scroll">
              <table className="sm-pnl-table">
                <colgroup>
                  <col style={{ width: "268px", minWidth: "268px" }} />
                  {columnsList.map((col) => (
                    <col
                      key={col.key}
                      style={{ width: `${colWidthPx}px`, minWidth: `${colWidthPx}px` }}
                    />
                  ))}
                  <col style={{ width: "142px", minWidth: "142px" }} />
                  <col style={{ width: "98px", minWidth: "98px" }} />
                </colgroup>

                <thead>
                  {/* ReUI Signature Aligned Bar-Chart Strip (pixel-exact 1:1 col alignment!) */}
                  <AlignedBarStrip
                    mode={data.mode}
                    dateFrom={data.date_from}
                    dateTo={data.date_to}
                    currency={currency}
                    scale={scale}
                    columns={columnsList}
                    quarters={data.quarters || []}
                    metrics={chartMetrics}
                    selectedMetricKey={selectedMetricKey}
                    onSelectMetricKey={setSelectedMetricKey}
                    hoveredColKey={hoveredColKey}
                    onHoverColKey={setHoveredColKey}
                    onBarClick={handleBarClick}
                  />

                  {/* TanStack Table v8 Column Header Row */}
                  {table.getHeaderGroups().map((hg) => (
                    <tr key={hg.id} className="sm-pnl-col-row">
                      {hg.headers.map((header) => {
                        const colId = header.column.id;
                        const meta = (header.column.columnDef.meta || {}) as {
                          col?: PnlColumn;
                          isQuarterEnd?: boolean;
                        };
                        const isHovered = meta.col && hoveredColKey === meta.col.key;
                        const cls = [
                          "sm-pnl-th",
                          colId === "line" ? "sm-pnl-pin-left is-line" : "",
                          colId === "total" ? "sm-pnl-pin-total is-num" : "",
                          colId === "status" ? "sm-pnl-pin-status is-status" : "",
                          meta.col ? "is-num" : "",
                          meta.col?.state === "provisional" ? "is-provisional" : "",
                          meta.isQuarterEnd ? "is-q-end" : "",
                          isHovered ? "is-hovered" : "",
                        ]
                          .filter(Boolean)
                          .join(" ");

                        return (
                          <th
                            key={header.id}
                            scope="col"
                            className={cls}
                            onMouseEnter={meta.col ? () => setHoveredColKey(meta.col!.key) : undefined}
                            onMouseLeave={meta.col ? () => setHoveredColKey(null) : undefined}
                          >
                            {header.isPlaceholder
                              ? null
                              : flexRender(header.column.columnDef.header, header.getContext())}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>

                <tbody>
                  {visibleRows.length === 0 ? (
                    <tr className="sm-pnl-no-match-row">
                      <td colSpan={columnsList.length + 3}>
                        <div className="sm-pnl-no-match">
                          <span>No P&amp;L lines match “{searchQuery}”.</span>
                          <button
                            type="button"
                            className="sm-pnl-link-btn"
                            onClick={() => {
                              setSearchQuery("");
                              setHideZeroRows(false);
                            }}
                          >
                            Clear filters
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => {
                      const orig = row.original;
                      const rowCls = [
                        "sm-pnl-tr",
                        `is-${orig.row_type}`,
                        `is-depth-${Math.min(row.depth, 3)}`,
                        orig.code === "net_result" ? "is-net-result" : "",
                      ]
                        .filter(Boolean)
                        .join(" ");

                      return (
                        <tr key={row.id} className={rowCls}>
                          {row.getVisibleCells().map((cell) => {
                            const colId = cell.column.id;
                            const meta = (cell.column.columnDef.meta || {}) as {
                              col?: PnlColumn;
                              isQuarterEnd?: boolean;
                            };
                            const isHovered = meta.col && hoveredColKey === meta.col.key;
                            const tdCls = [
                              "sm-pnl-td",
                              colId === "line" ? "sm-pnl-pin-left is-line" : "",
                              colId === "total" ? "sm-pnl-pin-total is-num" : "",
                              colId === "status" ? "sm-pnl-pin-status is-status" : "",
                              meta.col ? "is-num" : "",
                              meta.col?.state === "provisional" ? "is-provisional" : "",
                              meta.isQuarterEnd ? "is-q-end" : "",
                              isHovered ? "is-hovered" : "",
                            ]
                              .filter(Boolean)
                              .join(" ");

                            return (
                              <td key={cell.id} className={tdCls}>
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Bottom Legend Footer */}
          <footer className="sm-pnl-card-foot">
            <div className="sm-pnl-foot-left">
              <span>Confirmed sales + posted ledger</span>
              <span className="sm-pnl-foot-sep" aria-hidden="true">·</span>
              <span>Read-only (no accounting posted)</span>
              <span className="sm-pnl-foot-sep" aria-hidden="true">·</span>
              <span>Click any value cell to inspect source entries</span>
            </div>
            <div className="sm-pnl-foot-right">
              <span className="sm-pnl-foot-tri-item">
                <i className="sm-pnl-foot-tri is-adverse" aria-hidden="true" />
                <span>Adverse &gt;5%</span>
              </span>
              <span className="sm-pnl-foot-tri-item">
                <i className="sm-pnl-foot-tri is-favourable" aria-hidden="true" />
                <span>Favourable &gt;5%</span>
              </span>
              <span className="sm-pnl-foot-muted">MoM delta</span>
            </div>
          </footer>
        </section>
      </main>

      {/* Issues / Review Notes Modal */}
      <IssuesModal
        open={issuesOpen}
        data={data}
        onClose={() => setIssuesOpen(false)}
        onOpenReviewSales={onOpenReviewSales}
        onOpenSourceDetail={onOpenSourceDetail}
      />
    </div>
  );
}

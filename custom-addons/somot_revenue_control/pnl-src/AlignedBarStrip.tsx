import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PnlChartBar,
  PnlChartMetric,
  PnlColumn,
  PnlCurrency,
  PnlMode,
  PnlQuarter,
  PnlScale,
  formatAccounting,
  formatCompactCurrency,
  formatDateRangeLabel,
} from "./types";

interface AlignedBarStripProps {
  mode: PnlMode;
  dateFrom: string;
  dateTo: string;
  currency: PnlCurrency;
  scale: PnlScale;
  columns: PnlColumn[];
  quarters: PnlQuarter[];
  metrics: PnlChartMetric[];
  selectedMetricKey: string;
  onSelectMetricKey: (key: string) => void;
  hoveredColKey: string | null;
  onHoverColKey: (key: string | null) => void;
  onBarClick?: (col: PnlColumn, metricKey: string) => void;
}

const CHART_HEIGHT = 112;
const TOP_PAD = 12;
const BOTTOM_PAD = 8;

function stateLabel(state: string): string {
  if (state === "closed") return "Closed";
  if (state === "provisional") return "Provisional";
  if (state === "future") return "Future";
  return state ? state.charAt(0).toUpperCase() + state.slice(1) : "";
}

export function AlignedBarStrip({
  mode,
  dateFrom,
  dateTo,
  currency,
  scale,
  columns,
  quarters,
  metrics,
  selectedMetricKey,
  onSelectMetricKey,
  hoveredColKey,
  onHoverColKey,
  onBarClick,
}: AlignedBarStripProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const activeMetric = useMemo(() => {
    if (!metrics.length) return null;
    return metrics.find((m) => m.key === selectedMetricKey) || metrics[0];
  }, [metrics, selectedMetricKey]);

  const barMap = useMemo(() => {
    const map = new Map<string, PnlChartBar>();
    (activeMetric?.bars || []).forEach((b) => map.set(b.key, b));
    return map;
  }, [activeMetric]);

  // Compute y-axis domain across columns for crisp aligned bars (handling both positive and negative values)
  const geometry = useMemo(() => {
    const vals = columns
      .map((c) => barMap.get(c.key)?.value)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));

    const maxPos = Math.max(0, ...vals);
    const minNeg = Math.min(0, ...vals);
    const hasNeg = minNeg < -0.01;
    const plotH = CHART_HEIGHT - TOP_PAD - BOTTOM_PAD;

    if (!hasNeg) {
      const domainMax = maxPos > 0 ? maxPos * 1.08 : 1;
      return {
        hasNeg: false,
        baselineY: TOP_PAD + plotH,
        maxPos: domainMax,
        minNeg: 0,
        plotH,
      };
    }

    const totalSpan = Math.max(1, maxPos - minNeg) * 1.1;
    const posRatio = maxPos / (maxPos - minNeg || 1);
    const clampedPosRatio = Math.max(0.22, Math.min(0.82, posRatio));
    const baselineY = TOP_PAD + plotH * clampedPosRatio;

    return {
      hasNeg: true,
      baselineY,
      maxPos: maxPos > 0 ? maxPos * 1.1 : totalSpan * clampedPosRatio,
      minNeg: Math.abs(minNeg) * 1.1,
      plotH,
    };
  }, [columns, barMap]);

  // Compute quarter groups (fallback if backend sends empty quarters)
  const quarterCells = useMemo(() => {
    if (quarters && quarters.length > 0) {
      const totalSpan = quarters.reduce((s, q) => s + (q.span || 0), 0);
      if (totalSpan === columns.length) {
        return quarters;
      }
    }
    if (!columns.length) return [];
    return [
      {
        label: mode === "units" ? `Branches & Units · ${formatDateRangeLabel(dateFrom, dateTo)}` : "Reporting Period",
        state: "",
        span: columns.length,
      },
    ];
  }, [quarters, columns.length, mode, dateFrom, dateTo]);

  // Gauge geometry for right sticky summary panel
  const gauge = useMemo(() => {
    const pct = activeMetric?.margin_pct;
    if (pct === null || pct === undefined || !Number.isFinite(pct)) {
      return null;
    }
    // If net_sales itself (margin_pct == 100), show a clean 0..100% scale; for profit/cost margins, show -25%..+100% or 0..100%
    const isSignedScale = pct < 0;
    const minVal = isSignedScale ? -40 : 0;
    const maxVal = 100;
    const clamped = Math.max(minVal, Math.min(maxVal, pct));
    const markerLeft = ((clamped - minVal) / (maxVal - minVal)) * 100;
    const zeroLeft = ((0 - minVal) / (maxVal - minVal)) * 100;

    let fillLeft = zeroLeft;
    let fillWidth = 0;
    let fillTone: "positive" | "negative" | "cost" = "positive";

    if (pct < 0) {
      fillLeft = markerLeft;
      fillWidth = Math.max(2, zeroLeft - markerLeft);
      fillTone = "negative";
    } else {
      fillLeft = zeroLeft;
      fillWidth = Math.max(2, markerLeft - zeroLeft);
      fillTone = activeMetric?.positive_is_good === false ? "cost" : "positive";
    }

    return {
      pct,
      isSignedScale,
      markerLeft,
      zeroLeft,
      fillLeft,
      fillWidth,
      fillTone,
    };
  }, [activeMetric]);

  const totalColumns = columns.length;

  return (
    <>
      {/* Row 1: Metric Dropdown (left sticky) + Quarter Headers (aligned) + Summary Header (right sticky) */}
      <tr className="sm-pnl-chart-top">
        <th className="sm-pnl-pin-left sm-pnl-chart-metric-th" scope="col">
          <div className="sm-pnl-metric-dd" ref={menuRef}>
            <button
              type="button"
              className="sm-pnl-metric-trigger"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="listbox"
              disabled={!metrics.length}
            >
              <span className="sm-pnl-metric-name">{activeMetric?.label || "Net Sales"}</span>
              <svg
                className={`sm-pnl-chev ${menuOpen ? "is-open" : ""}`}
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {menuOpen && (
              <div className="sm-pnl-popover sm-pnl-metric-pop" role="listbox" aria-label="Chart metric">
                <div className="sm-pnl-pop-label">Chart Metric</div>
                {metrics.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    role="option"
                    aria-selected={m.key === activeMetric?.key}
                    className={`sm-pnl-pop-item ${m.key === activeMetric?.key ? "is-selected" : ""}`}
                    onClick={() => {
                      onSelectMetricKey(m.key);
                      setMenuOpen(false);
                    }}
                  >
                    <span>{m.label}</span>
                    {m.key === activeMetric?.key && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </th>

        {quarterCells.map((q, idx) => (
          <th
            key={`${q.label}-${idx}`}
            colSpan={q.span}
            scope="colgroup"
            className={`sm-pnl-q-th ${q.state === "provisional" ? "is-provisional" : ""} ${q.state === "future" ? "is-future" : ""}`}
          >
            <span className="sm-pnl-q-label">{q.label}</span>
            {q.state && (
              <span className={`sm-pnl-q-state is-${q.state}`}>
                {stateLabel(q.state)}
              </span>
            )}
          </th>
        ))}

        <th colSpan={2} scope="colgroup" className="sm-pnl-pin-right-span sm-pnl-summary-th">
          <span>{mode === "months" ? "YTD Outlook" : "Period Total"}</span>
          <span className="sm-pnl-summary-sub">% of Net Sales</span>
        </th>
      </tr>

      {/* Row 2: Legend (left sticky) + Aligned Vertical Bars (1 cell per col) + Margin Gauge (right sticky) */}
      <tr className="sm-pnl-chart-strip">
        <td className="sm-pnl-pin-left sm-pnl-chart-legend-td">
          <div className="sm-pnl-chart-legend">
            <div className="sm-pnl-leg-item">
              <span>Closed</span>
              <i className="sm-pnl-leg-pill is-closed" aria-hidden="true" />
            </div>
            <div className="sm-pnl-leg-item">
              <span>Provisional</span>
              <i className="sm-pnl-leg-pill is-provisional" aria-hidden="true" />
            </div>
            <div className="sm-pnl-leg-item">
              <span>Negative</span>
              <i className="sm-pnl-leg-pill is-negative" aria-hidden="true" />
            </div>
            {scale === "k" && (
              <div className="sm-pnl-leg-scale">
                {currency.symbol} thousands
              </div>
            )}
          </div>
        </td>

        {columns.map((col, idx) => {
          const bar = barMap.get(col.key);
          const val = bar?.value ?? null;
          const barState = bar?.state || col.state || "closed";
          const isHovered = hoveredColKey === col.key;
          const hasVal = val !== null && Number.isFinite(val);
          const isNeg = hasVal && val < -0.005;
          const isZero = hasVal && Math.abs(val) <= 0.005;

          let barY = geometry.baselineY;
          let barH = 0;

          if (hasVal && !isZero) {
            if (!isNeg) {
              const availH = geometry.baselineY - TOP_PAD;
              barH = Math.max(4, Math.min(availH, (val / (geometry.maxPos || 1)) * availH));
              barY = geometry.baselineY - barH;
            } else {
              const availDown = CHART_HEIGHT - BOTTOM_PAD - geometry.baselineY;
              barH = Math.max(4, Math.min(availDown, (Math.abs(val) / (geometry.minNeg || 1)) * availDown));
              barY = geometry.baselineY;
            }
          }

          let fill = "#009B0F";
          if (!hasVal || isZero) {
            fill = "#D9D9D4";
          } else if (isNeg) {
            fill = "#C93545";
          } else if (barState === "provisional") {
            fill = "#D99B26";
          } else if (barState === "future") {
            fill = "#C8C8C2";
          }

          const trackTop = TOP_PAD;
          const trackHeight = CHART_HEIGHT - TOP_PAD - BOTTOM_PAD;
          const isQuarterEnd =
            mode === "months" && idx < totalColumns - 1 && col.quarter && columns[idx + 1]?.quarter !== col.quarter;

          // Position tooltip left-aligned near left edge, right-aligned near right edge
          const tipAlign =
            idx <= 1 ? "is-left" : idx >= totalColumns - 2 ? "is-right" : "is-center";

          return (
            <td
              key={col.key}
              className={`sm-pnl-bar-td ${isHovered ? "is-hovered" : ""} ${barState === "provisional" ? "is-provisional" : ""} ${isQuarterEnd ? "is-q-end" : ""}`}
              onMouseEnter={() => onHoverColKey(col.key)}
              onMouseLeave={() => onHoverColKey(null)}
              onClick={() => onBarClick && activeMetric && onBarClick(col, activeMetric.key)}
            >
              <div className="sm-pnl-bar-stage">
                <svg
                  className="sm-pnl-bar-svg"
                  viewBox={`0 0 44 ${CHART_HEIGHT}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  {/* Subtle horizontal guide lines */}
                  <line x1="0" y1={TOP_PAD + trackHeight * 0.25} x2="44" y2={TOP_PAD + trackHeight * 0.25} stroke="#F1F1EE" strokeWidth="1" />
                  <line x1="0" y1={TOP_PAD + trackHeight * 0.5} x2="44" y2={TOP_PAD + trackHeight * 0.5} stroke="#F1F1EE" strokeWidth="1" />
                  <line x1="0" y1={TOP_PAD + trackHeight * 0.75} x2="44" y2={TOP_PAD + trackHeight * 0.75} stroke="#F1F1EE" strokeWidth="1" />

                  {/* Zero baseline when chart has negative values */}
                  {geometry.hasNeg && (
                    <line
                      x1="0"
                      y1={geometry.baselineY}
                      x2="44"
                      y2={geometry.baselineY}
                      stroke="#DCDCD6"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}

                  {/* Soft vertical pill track */}
                  <rect
                    x="14"
                    y={trackTop}
                    width="16"
                    height={trackHeight}
                    rx="5"
                    fill={isHovered ? "#ECECE8" : "#F5F5F2"}
                  />

                  {/* Value bar */}
                  {hasVal && barH > 0 ? (
                    <rect
                      x="16"
                      y={barY}
                      width="12"
                      height={barH}
                      rx="4"
                      fill={fill}
                      opacity={isHovered ? 1 : 0.92}
                    />
                  ) : (
                    <rect
                      x="16"
                      y={geometry.baselineY - 2}
                      width="12"
                      height="2"
                      rx="1"
                      fill="#DCDCD7"
                    />
                  )}
                </svg>

                {isHovered && (
                  <div className={`sm-pnl-bar-tip ${tipAlign}`} role="tooltip">
                    <div className="sm-pnl-bar-tip-head">
                      <strong>{col.full_label || col.label}</strong>
                      <span className={`sm-pnl-bar-tip-st is-${barState}`}>
                        {stateLabel(barState)}
                      </span>
                    </div>
                    <div className={`sm-pnl-bar-tip-val ${isNeg ? "is-neg" : ""}`}>
                      {hasVal
                        ? formatAccounting(val, currency, {
                            scale: "full",
                            withSymbol: true,
                            exact: true,
                          })
                        : "Not closed"}
                    </div>
                  </div>
                )}
              </div>
            </td>
          );
        })}

        {/* Sticky Right Summary Cell with Total + Margin % + Sleek Horizontal Gauge */}
        <td colSpan={2} className="sm-pnl-pin-right-span sm-pnl-summary-td">
          <div className="sm-pnl-summary-box">
            <div className="sm-pnl-summary-metric">{activeMetric?.label || "Net Sales"}</div>
            <div className="sm-pnl-summary-val-row">
              <strong
                className={`sm-pnl-summary-total ${
                  activeMetric?.total !== null && activeMetric?.total !== undefined && activeMetric.total < 0
                    ? "is-neg"
                    : ""
                }`}
                title={
                  activeMetric?.total !== null && activeMetric?.total !== undefined
                    ? formatAccounting(activeMetric.total, currency, { withSymbol: true, exact: true })
                    : ""
                }
              >
                {formatCompactCurrency(activeMetric?.total, currency)}
              </strong>
              {gauge && (
                <span
                  className={`sm-pnl-summary-pct ${
                    gauge.pct < 0 ? "is-neg" : activeMetric?.positive_is_good === false ? "is-cost" : "is-pos"
                  }`}
                >
                  {gauge.pct < 0 ? `(${Math.abs(gauge.pct).toFixed(1)}%)` : `${gauge.pct.toFixed(1)}%`}
                </span>
              )}
            </div>

            {gauge ? (
              <div className="sm-pnl-gauge-wrap" aria-label={`${gauge.pct.toFixed(1)}% of net sales`}>
                <div className="sm-pnl-gauge-track">
                  <div
                    className={`sm-pnl-gauge-fill is-${gauge.fillTone}`}
                    style={{
                      left: `${gauge.fillLeft}%`,
                      width: `${gauge.fillWidth}%`,
                    }}
                  />
                  <span
                    className="sm-pnl-gauge-needle"
                    style={{ left: `${gauge.markerLeft}%` }}
                  />
                </div>
                <div className="sm-pnl-gauge-ticks">
                  <span>{gauge.isSignedScale ? "-40%" : "0%"}</span>
                  <span>{gauge.isSignedScale ? "0%" : "50%"}</span>
                  <span>100%</span>
                </div>
              </div>
            ) : (
              <div className="sm-pnl-summary-muted">No recognized net sales yet</div>
            )}
          </div>
        </td>
      </tr>
    </>
  );
}

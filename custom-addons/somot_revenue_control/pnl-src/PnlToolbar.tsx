import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PnlCompanyOption,
  PnlFilterState,
  PnlMatrixData,
  PnlMode,
  PnlOptionsResponse,
  formatDateRangeLabel,
  formatUnitSummaryLabel,
} from "./types";

interface PnlToolbarProps {
  options: PnlOptionsResponse | null;
  data: PnlMatrixData | null;
  filters: PnlFilterState;
  loading: boolean;
  refreshing: boolean;
  previousPageName?: string;
  onToggleSidebar?: () => void;
  onBack?: () => void;
  onApplyFilters: (next: Partial<PnlFilterState>) => void;
  onRefresh: () => void;
  onOpenReviewSales: () => void;
  onOpenSourceDetail: () => void;
  onOpenIssues: () => void;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function PnlToolbar(props: PnlToolbarProps) {
  const {
    options,
    data,
    filters,
    loading,
    refreshing,
    previousPageName,
    onToggleSidebar,
    onBack,
    onApplyFilters,
    onRefresh,
    onOpenReviewSales,
    onOpenSourceDetail,
    onOpenIssues,
  } = props;

  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [unitMenuOpen, setUnitMenuOpen] = useState(false);

  const [draftFrom, setDraftFrom] = useState(filters.date_from);
  const [draftTo, setDraftTo] = useState(filters.date_to);
  const [draftCompanyIds, setDraftCompanyIds] = useState<number[]>(filters.company_ids);
  const [draftConsolidate, setDraftConsolidate] = useState<boolean>(filters.consolidate);

  const yearRef = useRef<HTMLDivElement | null>(null);
  const dateRef = useRef<HTMLDivElement | null>(null);
  const unitRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftFrom(filters.date_from);
    setDraftTo(filters.date_to);
  }, [filters.date_from, filters.date_to]);

  useEffect(() => {
    setDraftCompanyIds(filters.company_ids);
    setDraftConsolidate(filters.consolidate);
  }, [filters.company_ids, filters.consolidate]);

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (yearRef.current && target && !yearRef.current.contains(target)) {
        setYearMenuOpen(false);
      }
      if (dateRef.current && target && !dateRef.current.contains(target)) {
        setDateMenuOpen(false);
      }
      if (unitRef.current && target && !unitRef.current.contains(target)) {
        setUnitMenuOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setYearMenuOpen(false);
        setDateMenuOpen(false);
        setUnitMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const companies: PnlCompanyOption[] = options?.companies || [];
  const years: number[] = useMemo(() => {
    if (options?.years?.length) return options.years;
    const y = filters.year || new Date().getFullYear();
    return [y, y - 1];
  }, [options?.years, filters.year]);

  const unitsLabel = useMemo(() => {
    const selected = companies.filter((c) => filters.company_ids.includes(c.id));
    if (!companies.length) return "Units";
    if (selected.length === companies.length) {
      return `All Units (${companies.length})`;
    }
    if (selected.length === 1) {
      return selected[0].name;
    }
    if (selected.length === 0) {
      return "Select Units";
    }
    return `${selected.length} Units`;
  }, [companies, filters.company_ids]);

  const issuesCount = data?.issues?.length || 0;
  const notesCount = data?.notes?.length || 0;
  const scopeStatus = data?.scope_status || "ready";

  const handleModeSwitch = (mode: PnlMode) => {
    if (mode === filters.mode) return;
    onApplyFilters({ mode });
  };

  const handleYearSelect = (yr: number) => {
    setYearMenuOpen(false);
    if (yr === filters.year && filters.mode === "months") return;
    onApplyFilters({ year: yr, mode: "months" });
  };

  const applyDatePreset = (preset: "this_month" | "last_month" | "ytd" | "full_year") => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    let from = "";
    let to = "";
    if (preset === "this_month") {
      from = toIsoDate(new Date(y, m, 1));
      to = toIsoDate(new Date(y, m + 1, 0));
    } else if (preset === "last_month") {
      from = toIsoDate(new Date(y, m - 1, 1));
      to = toIsoDate(new Date(y, m, 0));
    } else if (preset === "ytd") {
      from = `${y}-01-01`;
      to = toIsoDate(now);
    } else {
      const targetYear = filters.year || y;
      from = `${targetYear}-01-01`;
      to = `${targetYear}-12-31`;
    }
    setDraftFrom(from);
    setDraftTo(to);
    setDateMenuOpen(false);
    onApplyFilters({ date_from: from, date_to: to, mode: "units" });
  };

  const handleApplyDates = () => {
    if (!draftFrom || !draftTo) return;
    const from = draftFrom <= draftTo ? draftFrom : draftTo;
    const to = draftFrom <= draftTo ? draftTo : draftFrom;
    setDateMenuOpen(false);
    onApplyFilters({ date_from: from, date_to: to, mode: "units" });
  };

  const toggleDraftCompany = (id: number) => {
    setDraftCompanyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyUnits = () => {
    if (!draftCompanyIds.length) return;
    setUnitMenuOpen(false);
    onApplyFilters({
      company_ids: draftCompanyIds,
      consolidate: draftConsolidate,
    });
  };

  const openUnitPopover = () => {
    setDraftCompanyIds(filters.company_ids);
    setDraftConsolidate(filters.consolidate);
    setYearMenuOpen(false);
    setDateMenuOpen(false);
    setUnitMenuOpen((v) => !v);
  };

  return (
    <header className="sm-pnl-head">
      <div className="sm-pnl-head-left">
        {onToggleSidebar && (
          <button
            type="button"
            className="sm-pnl-nav-btn sm-pnl-sidebar-btn sm-pt-sidebar-btn"
            onClick={onToggleSidebar}
            title="Toggle sidebar"
            aria-label="Toggle sidebar"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <line x1="9" y1="4" x2="9" y2="20" />
            </svg>
          </button>
        )}
        {onBack && (
          <button
            type="button"
            className="sm-pnl-nav-btn sm-pnl-back-btn"
            onClick={onBack}
            title={previousPageName ? `Back to ${previousPageName}` : "Back"}
            aria-label="Back"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span className="sm-pnl-back-lbl">{previousPageName || "Back"}</span>
          </button>
        )}

        <h1 className="sm-pnl-title">Company P&amp;L</h1>

        {data && (
          <button
            type="button"
            className={`sm-pnl-status-pill ${scopeStatus === "review" ? "is-review" : "is-ready"}`}
            onClick={onOpenIssues}
            title={
              scopeStatus === "review"
                ? `View ${issuesCount} review item(s) and notes`
                : notesCount > 0
                  ? `View ${notesCount} reporting note(s)`
                  : "Report status & assumptions"
            }
          >
            <span className="sm-pnl-status-dot" aria-hidden="true" />
            {scopeStatus === "review"
              ? `Review Needed${issuesCount > 0 ? ` · ${issuesCount}` : ""}`
              : "Ready"}
          </button>
        )}
      </div>

      <div className="sm-pnl-head-right">
        {/* Mode Switcher: By Month | By Branch */}
        <div className="sm-pnl-seg" role="tablist" aria-label="Matrix breakdown mode">
          <button
            type="button"
            role="tab"
            aria-selected={filters.mode === "months"}
            className={filters.mode === "months" ? "is-active" : ""}
            onClick={() => handleModeSwitch("months")}
            disabled={loading}
          >
            By Month
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filters.mode === "units"}
            className={filters.mode === "units" ? "is-active" : ""}
            onClick={() => handleModeSwitch("units")}
            disabled={loading}
          >
            By Branch
          </button>
        </div>

        {/* Period Control: Year selector in By Month | Date Range popover in By Branch */}
        {filters.mode === "months" ? (
          <div className="sm-pnl-pop-wrap" ref={yearRef}>
            <button
              type="button"
              className="sm-pnl-ctl-btn"
              onClick={() => {
                setUnitMenuOpen(false);
                setDateMenuOpen(false);
                setYearMenuOpen((v) => !v);
              }}
              aria-expanded={yearMenuOpen}
              aria-haspopup="listbox"
              disabled={loading}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>FY {filters.year}</span>
              <svg className={`sm-pnl-chev ${yearMenuOpen ? "is-open" : ""}`} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {yearMenuOpen && (
              <div className="sm-pnl-popover sm-pnl-year-pop" role="listbox" aria-label="Select fiscal year">
                <div className="sm-pnl-pop-label">Fiscal Year</div>
                {years.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    role="option"
                    aria-selected={yr === filters.year}
                    className={`sm-pnl-pop-item ${yr === filters.year ? "is-selected" : ""}`}
                    onClick={() => handleYearSelect(yr)}
                  >
                    <span>FY {yr}</span>
                    {yr === filters.year && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="sm-pnl-pop-wrap" ref={dateRef}>
            <button
              type="button"
              className="sm-pnl-ctl-btn"
              onClick={() => {
                setUnitMenuOpen(false);
                setYearMenuOpen(false);
                setDateMenuOpen((v) => !v);
              }}
              aria-expanded={dateMenuOpen}
              disabled={loading}
              title="Select reporting period"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>{formatDateRangeLabel(filters.date_from, filters.date_to) || "Select Dates"}</span>
              <svg className={`sm-pnl-chev ${dateMenuOpen ? "is-open" : ""}`} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {dateMenuOpen && (
              <div className="sm-pnl-popover sm-pnl-date-pop">
                <div className="sm-pnl-pop-label">Quick Range</div>
                <div className="sm-pnl-date-presets">
                  <button type="button" onClick={() => applyDatePreset("this_month")}>This Month</button>
                  <button type="button" onClick={() => applyDatePreset("last_month")}>Last Month</button>
                  <button type="button" onClick={() => applyDatePreset("ytd")}>Year to Date</button>
                  <button type="button" onClick={() => applyDatePreset("full_year")}>FY {filters.year}</button>
                </div>
                <div className="sm-pnl-pop-divider" />
                <div className="sm-pnl-date-fields">
                  <label className="sm-pnl-date-field">
                    <span>From</span>
                    <input
                      type="date"
                      value={draftFrom}
                      onChange={(e) => setDraftFrom(e.target.value)}
                    />
                  </label>
                  <label className="sm-pnl-date-field">
                    <span>To</span>
                    <input
                      type="date"
                      value={draftTo}
                      onChange={(e) => setDraftTo(e.target.value)}
                    />
                  </label>
                </div>
                <div className="sm-pnl-pop-foot">
                  <button type="button" className="sm-pnl-btn-ghost" onClick={() => setDateMenuOpen(false)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="sm-pnl-btn-brand"
                    onClick={handleApplyDates}
                    disabled={!draftFrom || !draftTo}
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Multi-Select Units Popover + Eliminate Internal Trade Toggle */}
        <div className="sm-pnl-pop-wrap" ref={unitRef}>
          <button
            type="button"
            className="sm-pnl-ctl-btn"
            onClick={openUnitPopover}
            aria-expanded={unitMenuOpen}
            disabled={loading || !companies.length}
            title={companies.filter((c) => filters.company_ids.includes(c.id)).map((c) => c.name).join(" · ")}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 21h18" />
              <path d="M5 21V7l8-4v18" />
              <path d="M19 21V11l-6-4" />
              <path d="M9 9v.01" />
              <path d="M9 12v.01" />
              <path d="M9 15v.01" />
            </svg>
            <span className="sm-pnl-ctl-ellipsis">{unitsLabel}</span>
            {filters.consolidate && filters.company_ids.length > 1 && (
              <span className="sm-pnl-elim-dot" title="Internal trade elimination enabled" aria-hidden="true" />
            )}
            <svg className={`sm-pnl-chev ${unitMenuOpen ? "is-open" : ""}`} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {unitMenuOpen && (
            <div className="sm-pnl-popover sm-pnl-unit-pop">
              <div className="sm-pnl-pop-head-row">
                <span className="sm-pnl-pop-label">Business Units</span>
                <div className="sm-pnl-pop-quick">
                  <button
                    type="button"
                    onClick={() => setDraftCompanyIds(companies.map((c) => c.id))}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftCompanyIds(companies.length ? [companies[0].id] : [])}
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="sm-pnl-unit-list">
                {companies.map((comp) => {
                  const checked = draftCompanyIds.includes(comp.id);
                  const isChild = Boolean(comp.parent_id && !comp.is_root);
                  return (
                    <label
                      key={comp.id}
                      className={`sm-pnl-unit-opt ${isChild ? "is-child" : ""} ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDraftCompany(comp.id)}
                      />
                      <span className="sm-pnl-unit-name">{comp.name}</span>
                      {comp.is_root && <span className="sm-pnl-unit-tag">HQ</span>}
                    </label>
                  );
                })}
              </div>

              <div className="sm-pnl-pop-divider" />

              <label className="sm-pnl-switch-row">
                <div className="sm-pnl-switch-copy">
                  <span className="sm-pnl-switch-title">Eliminate Internal Trade</span>
                  <span className="sm-pnl-switch-sub">Removes matched inter-company trade</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draftConsolidate}
                  className={`sm-pnl-switch ${draftConsolidate ? "is-on" : ""}`}
                  onClick={() => setDraftConsolidate((v) => !v)}
                >
                  <span className="sm-pnl-switch-thumb" />
                </button>
              </label>

              <div className="sm-pnl-pop-foot">
                <button
                  type="button"
                  className="sm-pnl-btn-ghost"
                  onClick={() => setUnitMenuOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="sm-pnl-btn-brand"
                  onClick={handleApplyUnits}
                  disabled={!draftCompanyIds.length}
                >
                  Apply ({draftCompanyIds.length})
                </button>
              </div>
            </div>
          )}
        </div>

        <span className="sm-pnl-head-sep" aria-hidden="true" />

        <button
          type="button"
          className="sm-pnl-ctl-btn"
          onClick={onOpenReviewSales}
          disabled={loading}
          title="Open sales source reconciliation"
        >
          <span>Review Sales</span>
        </button>

        <button
          type="button"
          className="sm-pnl-ctl-btn"
          onClick={onOpenSourceDetail}
          disabled={loading}
          title="Inspect underlying P&L source lines"
        >
          <span>Source Detail</span>
        </button>

        <button
          type="button"
          className="sm-pnl-ctl-btn is-icon"
          onClick={onRefresh}
          disabled={loading || refreshing}
          title="Refresh P&L"
          aria-label="Refresh P&L"
        >
          <svg
            className={refreshing ? "sm-pnl-spin" : ""}
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
        </button>
      </div>
    </header>
  );
}

interface IssuesModalProps {
  open: boolean;
  data: PnlMatrixData | null;
  onClose: () => void;
  onOpenReviewSales: () => void;
  onOpenSourceDetail: () => void;
}

export function IssuesModal({
  open,
  data,
  onClose,
  onOpenReviewSales,
  onOpenSourceDetail,
}: IssuesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !data) return null;

  const issues = data.issues || [];
  const notes = data.notes || [];
  const isReview = data.scope_status === "review" || issues.length > 0;

  return (
    <div
      className="sm-pnl-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sm-pnl-issues-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sm-pnl-modal">
        <div className="sm-pnl-modal-head">
          <div className="sm-pnl-modal-title-wrap">
            <span className={`sm-pnl-status-pill ${isReview ? "is-review" : "is-ready"}`}>
              <span className="sm-pnl-status-dot" aria-hidden="true" />
              {isReview ? "Review Needed" : "Ready"}
            </span>
            <h2 id="sm-pnl-issues-title">P&amp;L Review Notes &amp; Scope</h2>
          </div>
          <button
            type="button"
            className="sm-pnl-modal-close"
            onClick={onClose}
            aria-label="Close review notes"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="sm-pnl-modal-body">
          <div className="sm-pnl-modal-meta">
            <div>
              <span>Scope</span>
              <strong>{formatUnitSummaryLabel(data.unit_summary, data.company_ids?.length)}</strong>
            </div>
            <div>
              <span>Closed Through</span>
              <strong>{data.closed_through || "—"}</strong>
            </div>
            <div>
              <span>Eliminated Pairs</span>
              <strong>{data.matched_internal_pairs ?? 0}</strong>
            </div>
          </div>

          {issues.length > 0 ? (
            <div className="sm-pnl-modal-section">
              <h3>Unresolved Items ({issues.length})</h3>
              <ul className="sm-pnl-issue-list">
                {issues.map((issue, idx) => (
                  <li key={idx} className="sm-pnl-issue-item">
                    <span className="sm-pnl-issue-badge" aria-hidden="true">!</span>
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="sm-pnl-modal-ok">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>No blocking scope or reconciliation issues found for this selection.</span>
            </div>
          )}

          {notes.length > 0 && (
            <div className="sm-pnl-modal-section">
              <h3>Reporting Notes ({notes.length})</h3>
              <ul className="sm-pnl-note-list">
                {notes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="sm-pnl-modal-foot">
          <button type="button" className="sm-pnl-btn-ghost" onClick={onOpenSourceDetail}>
            Open Source Detail
          </button>
          <div className="sm-pnl-modal-foot-right">
            <button type="button" className="sm-pnl-btn-ghost" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="sm-pnl-btn-brand"
              onClick={() => {
                onClose();
                onOpenReviewSales();
              }}
            >
              Review Sales Sources
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

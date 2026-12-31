import React, { useMemo, useState } from "react";
import {
  BomItem,
  KanbanGroupMode,
  KanbanScopeMode,
  ScheduleProps,
  addDays,
  addMonths,
  monthBounds,
  parseIsoDate,
  todayManila,
} from "./types";
import { MonthView } from "./MonthView";
import { DayView } from "./DayView";
import { KanbanView } from "./KanbanView";
import { PlanMonthModal } from "./PlanMonthModal";
import { QuickAddModal } from "./QuickAddModal";
import { ReuiSelect } from "./ReuiSelect";

export function ProductionScheduleApp(props: ScheduleProps) {
  const [query, setQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [showBomRail, setShowBomRail] = useState(false);
  const [kanbanGroup, setKanbanGroup] = useState<KanbanGroupMode>("stage");
  const [kanbanScope, setKanbanScope] = useState<KanbanScopeMode>("month");
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState<{ date: string; bom: BomItem | null } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const uniqueOwners = useMemo(() => {
    const names = new Set<string>();
    props.rows.forEach((r) => { if (r.owner) names.add(r.owner); });
    props.owners.forEach((o) => names.add(o.name));
    return Array.from(names).sort();
  }, [props.rows, props.owners]);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.rows.filter((r) => {
      if (ownerFilter !== "all" && r.owner !== ownerFilter) return false;
      if (q && !`${r.name} ${r.reference} ${r.owner}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [props.rows, ownerFilter, query]);

  const rows = useMemo(() => {
    if (stageFilter === "all") return baseFiltered;
    if (stageFilter === "shortage") return baseFiltered.filter((r) => r.stage === "waiting" || r.shortage);
    return baseFiltered.filter((r) => r.stage === stageFilter);
  }, [baseFiltered, stageFilter]);

  const stats = useMemo(() => {
    const total = baseFiltered.length;
    const planned = baseFiltered.filter((r) => r.stage === "planned").length;
    const ready = baseFiltered.filter((r) => r.stage === "ready").length;
    const shortage = baseFiltered.filter((r) => r.stage === "waiting" || r.shortage).length;
    const progress = baseFiltered.filter((r) => r.stage === "progress").length;
    const done = baseFiltered.filter((r) => r.stage === "done").length;
    return { total, planned, ready, shortage, progress, done };
  }, [baseFiltered]);

  const isCurrentPeriod = useMemo(() => {
    const t = todayManila();
    if (props.viewMode === "day") return props.activeDay === t;
    return (props.activeDay || "").slice(0, 7) === t.slice(0, 7);
  }, [props.activeDay, props.viewMode]);

  const periodTitle = useMemo(() => {
    const d = parseIsoDate(props.activeDay);
    if (props.viewMode === "day") {
      return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    }
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [props.activeDay, props.viewMode]);

  const stepPeriod = (delta: number) => {
    const nextDay = props.viewMode === "day" ? addDays(props.activeDay, delta) : addMonths(props.activeDay, delta);
    const mb = monthBounds(nextDay);
    props.onNavigateDay(nextDay, mb.from, mb.to);
  };

  const goToday = () => {
    const t = todayManila();
    const mb = monthBounds(t);
    props.onNavigateDay(t, mb.from, mb.to);
  };

  const openDayFromMonth = (iso: string) => {
    const mb = monthBounds(iso);
    props.onNavigateDay(iso, mb.from, mb.to, "day");
  };

  const selectDayInWeek = (iso: string) => {
    const mb = monthBounds(iso);
    props.onNavigateDay(iso, mb.from, mb.to);
  };

  const handleConfirmAllPlanned = async () => {
    if (confirming || stats.planned === 0) return;
    setConfirming(true);
    try {
      await props.onConfirmRange(props.dateFrom, props.dateTo);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="sm-ps-root" aria-busy={props.busy}>
      {/* Unified ReUI Luma Workspace Frame */}
      <section className="sm-ps-frame">
        {/* Top Command Header (Unified ReUI Luma Control Bar) */}
        <header className="sm-ps-head">
          <div className="sm-ps-head-left">
            {props.onToggleSidebar && (
              <button
                type="button"
                className="sm-ps-nav-btn sm-ps-sidebar-btn sm-pt-sidebar-btn"
                onClick={props.onToggleSidebar}
                title="Toggle sidebar"
                aria-label="Toggle sidebar"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="3" />
                  <line x1="9" y1="4" x2="9" y2="20" />
                </svg>
              </button>
            )}
            {props.onBack && (
              <button
                type="button"
                className="sm-ps-nav-btn sm-ps-back-btn"
                onClick={props.onBack}
                title={props.previousPageName ? `Back to ${props.previousPageName}` : "Back"}
                aria-label="Back"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="19" y1="12" x2="5" y2="12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
                <span className="sm-ps-back-lbl">{props.previousPageName || "Back"}</span>
              </button>
            )}
            {/* Period Stepper: [‹ December 2026 ›] + contextual Jump to Today */}
            <div className="sm-ps-stepper" role="group" aria-label={props.viewMode === "day" ? "Change day" : "Change month"}>
              <button
                type="button"
                className="sm-ps-step-btn"
                onClick={() => stepPeriod(-1)}
                title={props.viewMode === "day" ? "Previous day" : "Previous month"}
                aria-label={props.viewMode === "day" ? "Previous day" : "Previous month"}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <span className="sm-ps-period-label">{periodTitle}</span>
              <button
                type="button"
                className="sm-ps-step-btn"
                onClick={() => stepPeriod(1)}
                title={props.viewMode === "day" ? "Next day" : "Next month"}
                aria-label={props.viewMode === "day" ? "Next day" : "Next month"}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>

            {!isCurrentPeriod && (
              <button
                type="button"
                className="sm-ps-btn sm-ps-today-btn"
                onClick={goToday}
                title="Jump back to today"
              >
                Today
              </button>
            )}

            {/* View Switcher: Month | Day | Kanban */}
            <div className="sm-ps-seg" role="tablist" aria-label="Schedule view mode">
              <button
                type="button"
                role="tab"
                aria-selected={props.viewMode === "month"}
                className={props.viewMode === "month" ? "is-active" : ""}
                onClick={() => props.onViewModeChange("month")}
              >
                Month
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={props.viewMode === "day"}
                className={props.viewMode === "day" ? "is-active" : ""}
                onClick={() => props.onViewModeChange("day")}
              >
                Day
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={props.viewMode === "kanban"}
                className={props.viewMode === "kanban" ? "is-active" : ""}
                onClick={() => props.onViewModeChange("kanban")}
              >
                Kanban
              </button>
            </div>
          </div>

          <div className="sm-ps-head-right">
            {props.uiDemoAllowed && (
              <button
                type="button"
                className={`sm-ps-btn${props.demo ? " is-warn" : ""}`}
                onClick={props.onToggleDemo}
                title="Switch between Live UAT data and Sample Preview"
              >
                {props.demo ? "Preview" : "Live"}
              </button>
            )}
            {props.viewMode === "month" && (
              <button
                type="button"
                className={`sm-ps-btn${showBomRail ? " is-toggled" : ""}`}
                onClick={() => setShowBomRail((v) => !v)}
                title="Toggle drag-and-drop BOM recipe rail"
              >
                Recipes
              </button>
            )}
            <button type="button" className="sm-ps-btn" onClick={() => setPlanModalOpen(true)}>
              Plan Month
            </button>
            <button type="button" className="sm-ps-btn is-primary" onClick={() => setQuickAdd({ date: props.activeDay, bom: null })}>
              + New Batch
            </button>
          </div>
        </header>

        {/* Sub-Toolbar: KPI Stage Filter Pills + Confirm Planned + Search + Owner Filter */}
        <div className="sm-ps-subbar">
          <div className="sm-ps-kpi-pills" role="group" aria-label="Filter by stage">
            <button type="button" className={`sm-ps-kpill${stageFilter === "all" ? " is-active" : ""}`} onClick={() => setStageFilter("all")}>
              <span>All</span><strong>{stats.total}</strong>
            </button>
            <button type="button" className={`sm-ps-kpill${stageFilter === "planned" ? " is-active" : ""}`} onClick={() => setStageFilter(stageFilter === "planned" ? "all" : "planned")}>
              <i className="is-neutral" /><span>Planned</span><strong>{stats.planned}</strong>
            </button>
            <button type="button" className={`sm-ps-kpill${stageFilter === "ready" ? " is-active" : ""}`} onClick={() => setStageFilter(stageFilter === "ready" ? "all" : "ready")}>
              <i className="is-info" /><span>Ready</span><strong>{stats.ready}</strong>
            </button>
            <button type="button" className={`sm-ps-kpill${stageFilter === "shortage" ? " is-active" : ""}`} onClick={() => setStageFilter(stageFilter === "shortage" ? "all" : "shortage")}>
              <i className="is-danger" /><span>Shortage</span><strong>{stats.shortage}</strong>
            </button>
            <button type="button" className={`sm-ps-kpill${stageFilter === "progress" ? " is-active" : ""}`} onClick={() => setStageFilter(stageFilter === "progress" ? "all" : "progress")}>
              <i className="is-brand" /><span>In Production</span><strong>{stats.progress}</strong>
            </button>
            <button type="button" className={`sm-ps-kpill${stageFilter === "done" ? " is-active" : ""}`} onClick={() => setStageFilter(stageFilter === "done" ? "all" : "done")}>
              <i className="is-done" /><span>Done</span><strong>{stats.done}</strong>
            </button>
            {stats.planned > 0 && (
              <button
                type="button"
                className="sm-ps-confirm-pill"
                disabled={confirming}
                onClick={handleConfirmAllPlanned}
                title="Confirm all Draft orders in the visible period"
              >
                {confirming ? "Confirming…" : `Confirm Planned (${stats.planned})`}
              </button>
            )}
          </div>

          <div className="sm-ps-filters">
            <div className="sm-ps-search-combo">
              <label className="sm-ps-search-field">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.3 15.3 4.7 4.7" />
                </svg>
                <input
                  type="search"
                  placeholder="Search recipe or MO…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <ReuiSelect
                className="sm-ps-owner-select"
                ariaLabel="Filter by responsible"
                align="right"
                value={ownerFilter}
                options={[
                  { value: "all", label: "All staff" },
                  ...uniqueOwners.map((name) => ({ value: name, label: name })),
                ]}
                onChange={setOwnerFilter}
              />
            </div>
            <button type="button" className="sm-ps-icon-btn" onClick={props.onRefresh} title="Refresh schedule" aria-label="Refresh schedule">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19.5 12a7.5 7.5 0 1 1-2.15-5.25L19.5 9M19.5 4.5V9H15" />
              </svg>
            </button>
          </div>
        </div>

        {/* Main Flush Panel */}
        <div className="sm-ps-panel">
          {props.viewMode === "month" && (
            <MonthView
              activeDay={props.activeDay}
              rows={rows}
              boms={props.boms}
              selectedId={props.selectedId}
              showBomRail={showBomRail}
              onSelectBatch={props.onSelectBatch}
              onOpenDay={openDayFromMonth}
              onQuickAddDay={(iso, bom) => setQuickAdd({ date: iso, bom: bom || null })}
              onReschedule={(id, targetDay) => props.onReschedule(id, targetDay)}
            />
          )}

          {props.viewMode === "day" && (
            <DayView
              activeDay={props.activeDay}
              rows={rows}
              owners={props.owners}
              selectedId={props.selectedId}
              onSelectDay={selectDayInWeek}
              onSelectBatch={props.onSelectBatch}
              onQuickAddDay={(iso) => setQuickAdd({ date: iso, bom: null })}
              onReschedule={props.onReschedule}
            />
          )}

          {props.viewMode === "kanban" && (
            <KanbanView
              activeDay={props.activeDay}
              rows={rows}
              selectedId={props.selectedId}
              groupMode={kanbanGroup}
              scopeMode={kanbanScope}
              onGroupModeChange={setKanbanGroup}
              onScopeModeChange={setKanbanScope}
              onSelectBatch={props.onSelectBatch}
              onQuickAddDay={(iso) => setQuickAdd({ date: iso, bom: null })}
              onMoveStage={props.onMoveStage}
              onReschedule={(id, targetDay) => props.onReschedule(id, targetDay)}
            />
          )}
        </div>
      </section>

      {planModalOpen && (
        <PlanMonthModal
          activeDay={props.activeDay}
          boms={props.boms}
          owners={props.owners}
          onClose={() => setPlanModalOpen(false)}
          onGenerate={props.onCreateBatchPlan}
          onCopyPeriod={props.onCopyPeriod}
        />
      )}

      {quickAdd && (
        <QuickAddModal
          date={quickAdd.date}
          initialBom={quickAdd.bom}
          boms={props.boms}
          owners={props.owners}
          onClose={() => setQuickAdd(null)}
          onCreate={props.onCreateBatchPlan}
        />
      )}
    </div>
  );
}

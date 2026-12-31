import React, { useMemo, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  BatchItem,
  KanbanGroupMode,
  KanbanScopeMode,
  batchClock,
  batchDay,
  fmtQty,
  parseIsoDate,
  shortName,
  stageColumnKey,
  stageInfo,
  todayManila,
  weekDays,
} from "./types";

const STAGE_COLUMNS: { key: "planned" | "ready" | "progress" | "done"; title: string; sub: string; tone: string }[] = [
  { key: "planned", title: "Planned", sub: "Draft schedule", tone: "neutral" },
  { key: "ready", title: "Ready / To Pick", sub: "Confirmed & materials", tone: "info" },
  { key: "progress", title: "In Production", sub: "Active kitchen batches", tone: "brand" },
  { key: "done", title: "Done", sub: "Received to CWH stock", tone: "done" },
];

interface KanbanViewProps {
  activeDay: string;
  rows: BatchItem[];
  selectedId: number | string | null;
  groupMode: KanbanGroupMode;
  scopeMode: KanbanScopeMode;
  onGroupModeChange: (m: KanbanGroupMode) => void;
  onScopeModeChange: (m: KanbanScopeMode) => void;
  onSelectBatch: (batch: BatchItem) => void;
  onQuickAddDay: (iso: string) => void;
  onMoveStage: (batchId: number | string, targetStage: "planned" | "ready" | "progress" | "done", qtyProduced?: number | null) => Promise<void>;
  onReschedule: (batchId: number | string, targetDay: string) => Promise<void>;
}

function KanbanCard({
  batch,
  activeDay,
  isSelected,
  onClick,
}: {
  batch: BatchItem;
  activeDay: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  const locked = batch.stage === "done";
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `kb:${batch.id}`,
    data: { batch },
    disabled: locked,
  });
  const dStr = batchDay(batch, activeDay);
  const dLabel = parseIsoDate(dStr).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const shortCount = batch.components.filter((c) => c.forecast < c.qty && batch.stage !== "done").length;
  const info = stageInfo(batch.stage);
  const pct = batch.qty > 0 ? Math.min(100, Math.round((Number(batch.produced || 0) / Number(batch.qty)) * 100)) : 0;

  return (
    <article
      ref={setNodeRef}
      className={`sm-ps-kcard${isSelected ? " is-selected" : ""}${isDragging ? " is-dragging" : ""}${locked ? " is-locked" : ""}`}
      onClick={onClick}
      {...listeners}
      {...attributes}
    >
      <div className="sm-ps-kcard-top">
        <span className="sm-ps-kcard-ref">{batch.reference}</span>
        {shortCount > 0 ? (
          <span className="sm-ps-stage-pill is-danger">{shortCount} short</span>
        ) : (
          <span className={`sm-ps-stage-pill is-${info.tone}`}>{info.label}</span>
        )}
      </div>

      <h4 className="sm-ps-kcard-title" title={batch.name}>{shortName(batch.name)}</h4>
      <div className="sm-ps-kcard-qty">{fmtQty(batch.qty, batch.unit)}</div>

      {(batch.stage === "progress" || batch.stage === "done") && (
        <div className="sm-ps-kcard-prog">
          <div className="sm-ps-kcard-prog-track">
            <i style={{ width: `${batch.stage === "done" ? 100 : pct}%` }} />
          </div>
          <span>{batch.stage === "done" ? "100%" : `${pct}%`}</span>
        </div>
      )}

      <div className="sm-ps-kcard-foot">
        <span className="sm-ps-kcard-owner">
          <i className="sm-ps-mini-av">{(batch.owner || "?").slice(0, 1).toUpperCase()}</i>
          {batch.owner}
        </span>
        <span className="sm-ps-kcard-date">{dLabel} · {batchClock(batch.start)}</span>
      </div>
    </article>
  );
}

function KanbanColumn({
  colId,
  title,
  sub,
  tone,
  count,
  onQuickAdd,
  children,
}: {
  colId: string;
  title: string;
  sub: string;
  tone: string;
  count: number;
  onQuickAdd?: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: colId,
    data: { colId },
  });
  return (
    <section ref={setNodeRef} className={`sm-ps-kcol${isOver ? " is-drop-over" : ""}`}>
      <header className="sm-ps-kcol-head">
        <div className="sm-ps-kcol-title">
          <span className={`sm-ps-kcol-dot is-${tone}`} aria-hidden="true" />
          <div>
            <h3>{title}</h3>
            <span>{sub}</span>
          </div>
        </div>
        <div className="sm-ps-kcol-right">
          <span className="sm-ps-kcol-cnt">{count}</span>
          {onQuickAdd && (
            <button type="button" className="sm-ps-cell-add is-always" onClick={onQuickAdd} title={`Add batch to ${title}`}>
              +
            </button>
          )}
        </div>
      </header>
      <div className="sm-ps-kcol-body">{children}</div>
    </section>
  );
}

export function KanbanView({
  activeDay,
  rows,
  selectedId,
  groupMode,
  scopeMode,
  onGroupModeChange,
  onScopeModeChange,
  onSelectBatch,
  onQuickAddDay,
  onMoveStage,
  onReschedule,
}: KanbanViewProps) {
  const [dragBatch, setDragBatch] = useState<BatchItem | null>(null);
  const [completeModal, setCompleteModal] = useState<{ batch: BatchItem; qty: string; submitting: boolean } | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const todayIso = useMemo(() => todayManila(), []);
  const wDays = useMemo(() => weekDays(activeDay), [activeDay]);

  const scopedRows = useMemo(() => {
    if (groupMode === "week" || scopeMode === "week") {
      const set = new Set(wDays);
      return rows.filter((r) => set.has(batchDay(r, activeDay)));
    }
    if (scopeMode === "day") {
      return rows.filter((r) => batchDay(r, activeDay) === activeDay);
    }
    return rows;
  }, [rows, groupMode, scopeMode, wDays, activeDay]);

  const handleDragStart = (ev: DragStartEvent) => {
    const b = (ev.active.data.current as { batch?: BatchItem } | undefined)?.batch;
    if (b) setDragBatch(b);
  };

  const handleDragEnd = (ev: DragEndEvent) => {
    const b = dragBatch;
    setDragBatch(null);
    const targetCol = (ev.over?.data.current as { colId?: string } | undefined)?.colId;
    if (!b || !targetCol) return;

    if (targetCol.startsWith("stage:")) {
      const nextStage = targetCol.slice(6) as "planned" | "ready" | "progress" | "done";
      if (stageColumnKey(b.stage) === nextStage) return;
      if (nextStage === "done") {
        setCompleteModal({ batch: b, qty: String(b.produced > 0 ? b.produced : b.qty), submitting: false });
        return;
      }
      void onMoveStage(b.id, nextStage);
    } else if (targetCol.startsWith("wday:")) {
      const targetDay = targetCol.slice(5);
      if (batchDay(b, activeDay) !== targetDay) {
        void onReschedule(b.id, targetDay);
      }
    }
  };

  const confirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModal || completeModal.submitting) return;
    const qtyNum = Number(completeModal.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return;
    setCompleteModal({ ...completeModal, submitting: true });
    try {
      await onMoveStage(completeModal.batch.id, "done", qtyNum);
      setCompleteModal(null);
    } catch {
      setCompleteModal((prev) => (prev ? { ...prev, submitting: false } : null));
    }
  };

  return (
    <div className="sm-ps-kanban-wrap">
      <div className="sm-ps-kanban-bar">
        <div className="sm-ps-seg" role="group" aria-label="Kanban grouping">
          <button type="button" className={groupMode === "stage" ? "is-active" : ""} onClick={() => onGroupModeChange("stage")}>
            By Stage
          </button>
          <button type="button" className={groupMode === "week" ? "is-active" : ""} onClick={() => onGroupModeChange("week")}>
            By Day (Mon–Sun)
          </button>
        </div>

        {groupMode === "stage" && (
          <div className="sm-ps-seg" role="group" aria-label="Kanban time scope">
            <button type="button" className={scopeMode === "day" ? "is-active" : ""} onClick={() => onScopeModeChange("day")}>
              Day
            </button>
            <button type="button" className={scopeMode === "week" ? "is-active" : ""} onClick={() => onScopeModeChange("week")}>
              Week
            </button>
            <button type="button" className={scopeMode === "month" ? "is-active" : ""} onClick={() => onScopeModeChange("month")}>
              Month
            </button>
          </div>
        )}

        <span className="sm-ps-kanban-hint">
          {groupMode === "stage"
            ? "Drag cards across columns to confirm, start, or complete batches"
            : "Drag cards across days to rebalance weekly kitchen workload"}
        </span>
      </div>

      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setDragBatch(null)}>
        {groupMode === "stage" ? (
          <div className="sm-ps-kboard is-4col">
            {STAGE_COLUMNS.map((col) => {
              const items = scopedRows.filter((r) => stageColumnKey(r.stage) === col.key);
              return (
                <KanbanColumn
                  key={col.key}
                  colId={`stage:${col.key}`}
                  title={col.title}
                  sub={col.sub}
                  tone={col.tone}
                  count={items.length}
                  onQuickAdd={col.key === "planned" ? () => onQuickAddDay(activeDay) : undefined}
                >
                  {items.map((b) => (
                    <KanbanCard
                      key={String(b.id)}
                      batch={b}
                      activeDay={activeDay}
                      isSelected={selectedId === b.id}
                      onClick={() => onSelectBatch(b)}
                    />
                  ))}
                  {!items.length && <div className="sm-ps-kcol-empty">Drop batch here</div>}
                </KanbanColumn>
              );
            })}
          </div>
        ) : (
          <div className="sm-ps-kboard is-7col">
            {wDays.map((iso) => {
              const d = parseIsoDate(iso);
              const items = scopedRows.filter((r) => batchDay(r, activeDay) === iso);
              return (
                <KanbanColumn
                  key={iso}
                  colId={`wday:${iso}`}
                  title={d.toLocaleDateString("en-US", { weekday: "short" })}
                  sub={d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  tone={iso === todayIso ? "brand" : "neutral"}
                  count={items.length}
                  onQuickAdd={() => onQuickAddDay(iso)}
                >
                  {items.map((b) => (
                    <KanbanCard
                      key={String(b.id)}
                      batch={b}
                      activeDay={activeDay}
                      isSelected={selectedId === b.id}
                      onClick={() => onSelectBatch(b)}
                    />
                  ))}
                  {!items.length && <div className="sm-ps-kcol-empty">Drop here</div>}
                </KanbanColumn>
              );
            })}
          </div>
        )}

        <DragOverlay dropAnimation={null}>
          {dragBatch && (
            <article className="sm-ps-kcard is-overlay">
              <div className="sm-ps-kcard-top">
                <span className="sm-ps-kcard-ref">{dragBatch.reference}</span>
                <span className={`sm-ps-stage-pill is-${stageInfo(dragBatch.stage).tone}`}>
                  {stageInfo(dragBatch.stage).label}
                </span>
              </div>
              <h4 className="sm-ps-kcard-title">{shortName(dragBatch.name)}</h4>
              <div className="sm-ps-kcard-qty">{fmtQty(dragBatch.qty, dragBatch.unit)}</div>
            </article>
          )}
        </DragOverlay>
      </DndContext>

      {/* Safe Complete Confirmation Modal (never silently closes stock on accidental drop!) */}
      {completeModal && (
        <div className="sm-ps-modal-backdrop" onClick={() => !completeModal.submitting && setCompleteModal(null)}>
          <form className="sm-ps-modal" onClick={(e) => e.stopPropagation()} onSubmit={confirmComplete}>
            <header className="sm-ps-modal-head">
              <div>
                <strong>Complete Production Batch</strong>
                <span>{completeModal.batch.reference} · {shortName(completeModal.batch.name)}</span>
              </div>
              <button type="button" className="sm-ps-icon-btn" onClick={() => setCompleteModal(null)} aria-label="Close">×</button>
            </header>
            <div className="sm-ps-modal-body">
              <label className="sm-ps-field">
                <span>Actual quantity produced ({completeModal.batch.unit})</span>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={completeModal.qty}
                  onChange={(e) => setCompleteModal({ ...completeModal, qty: e.target.value })}
                  autoFocus
                />
              </label>
              <p className="sm-ps-modal-note">
                Confirming posts real finished-goods receipt and component consumption in Odoo Manufacturing.
              </p>
            </div>
            <footer className="sm-ps-modal-foot">
              <button type="button" className="sm-ps-btn" onClick={() => setCompleteModal(null)} disabled={completeModal.submitting}>
                Cancel
              </button>
              <button type="submit" className="sm-ps-btn is-primary" disabled={completeModal.submitting}>
                {completeModal.submitting ? "Completing…" : "Confirm & Mark Done"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}

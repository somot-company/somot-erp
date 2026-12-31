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
  BomItem,
  batchClock,
  batchDay,
  fmtQty,
  monthBounds,
  parseIsoDate,
  shortName,
  stageInfo,
  todayManila,
} from "./types";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface MonthViewProps {
  activeDay: string;
  rows: BatchItem[];
  boms: BomItem[];
  selectedId: number | string | null;
  showBomRail: boolean;
  onSelectBatch: (batch: BatchItem) => void;
  onOpenDay: (iso: string) => void;
  onQuickAddDay: (iso: string, bom?: BomItem | null) => void;
  onReschedule: (batchId: number | string, targetDay: string) => Promise<void>;
}

function DraggableChip({
  batch,
  isSelected,
  onClick,
}: {
  batch: BatchItem;
  isSelected: boolean;
  onClick: () => void;
}) {
  const locked = batch.stage === "done";
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `batch:${batch.id}`,
    data: { kind: "batch", batch },
    disabled: locked,
  });
  const info = stageInfo(batch.stage);
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`sm-ps-chip is-${info.tone}${isSelected ? " is-selected" : ""}${isDragging ? " is-dragging" : ""}${locked ? " is-locked" : ""}`}
      title={`${shortName(batch.name)} · ${fmtQty(batch.qty, batch.unit)} · ${batch.owner} · ${batchClock(batch.start)}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      {...listeners}
      {...attributes}
    >
      <span className="sm-ps-chip-dot" aria-hidden="true" />
      <span className="sm-ps-chip-name">{shortName(batch.name)}</span>
      <span className="sm-ps-chip-qty">{fmtQty(batch.qty, batch.unit)}</span>
    </button>
  );
}

function DraggableBomCard({ bom, onQuickAdd }: { bom: BomItem; onQuickAdd: () => void }) {
  const key = bom.key || bom.id;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `bom:${key}`,
    data: { kind: "bom", bom },
  });
  return (
    <div
      ref={setNodeRef}
      className={`sm-ps-bom-drag${isDragging ? " is-dragging" : ""}`}
      {...listeners}
      {...attributes}
    >
      <div className="sm-ps-bom-drag-main">
        <strong title={bom.name}>{shortName(bom.name)}</strong>
        <span>{fmtQty(bom.batch || bom.qty, bom.unit)}</span>
      </div>
      <button
        type="button"
        className="sm-ps-bom-add"
        title="Schedule this recipe"
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd();
        }}
      >
        +
      </button>
    </div>
  );
}

function DayCell({
  iso,
  inMonth,
  isToday,
  isActive,
  batches,
  selectedId,
  onOpenDay,
  onQuickAdd,
  onSelectBatch,
}: {
  iso: string;
  inMonth: boolean;
  isToday: boolean;
  isActive: boolean;
  batches: BatchItem[];
  selectedId: number | string | null;
  onOpenDay: () => void;
  onQuickAdd: () => void;
  onSelectBatch: (b: BatchItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day:${iso}`,
    data: { kind: "day", day: iso },
  });
  const d = parseIsoDate(iso);
  const dayNum = d.getDate();
  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
  const visible = batches.slice(0, 4);
  const hiddenCount = Math.max(0, batches.length - visible.length);
  const shortageCount = batches.filter((b) => b.stage === "waiting" || b.shortage).length;

  return (
    <div
      ref={setNodeRef}
      className={`sm-ps-cal-cell${!inMonth ? " is-outside" : ""}${isWeekend ? " is-weekend" : ""}${isToday ? " is-today" : ""}${isActive ? " is-active-day" : ""}${isOver ? " is-drop-over" : ""}`}
    >
      <div className="sm-ps-cal-cell-head">
        <button
          type="button"
          className={`sm-ps-cal-daynum${isToday ? " is-today" : ""}`}
          onClick={onOpenDay}
          title={`Open Day view for ${iso}`}
        >
          {dayNum}
        </button>
        <div className="sm-ps-cal-cell-meta">
          {shortageCount > 0 && (
            <span className="sm-ps-cell-shortage" title={`${shortageCount} batch(es) short on materials`}>
              !{shortageCount}
            </span>
          )}
          {batches.length > 0 && <span className="sm-ps-cell-cnt">{batches.length}</span>}
          <button
            type="button"
            className="sm-ps-cell-add"
            title={`Add production batch on ${iso}`}
            aria-label={`Add batch on ${iso}`}
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd();
            }}
          >
            +
          </button>
        </div>
      </div>

      <div className="sm-ps-cal-chips">
        {visible.map((b) => (
          <DraggableChip
            key={String(b.id)}
            batch={b}
            isSelected={selectedId === b.id}
            onClick={() => onSelectBatch(b)}
          />
        ))}
        {hiddenCount > 0 && (
          <button type="button" className="sm-ps-cal-more" onClick={onOpenDay}>
            +{hiddenCount} more
          </button>
        )}
      </div>
    </div>
  );
}

export function MonthView({
  activeDay,
  rows,
  boms,
  selectedId,
  showBomRail,
  onSelectBatch,
  onOpenDay,
  onQuickAddDay,
  onReschedule,
}: MonthViewProps) {
  const [bomQuery, setBomQuery] = useState("");
  const [dragItem, setDragItem] = useState<{ kind: "batch"; batch: BatchItem } | { kind: "bom"; bom: BomItem } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const bounds = useMemo(() => monthBounds(activeDay), [activeDay]);
  const todayIso = useMemo(() => todayManila(), []);

  const byDay = useMemo(() => {
    const map = new Map<string, BatchItem[]>();
    for (const r of rows) {
      const d = batchDay(r, activeDay);
      const list = map.get(d) || [];
      list.push(r);
      map.set(d, list);
    }
    return map;
  }, [rows, activeDay]);

  const filteredBoms = useMemo(() => {
    const q = bomQuery.trim().toLowerCase();
    return boms.filter((b) => !q || `${b.name} ${b.code || ""}`.toLowerCase().includes(q));
  }, [boms, bomQuery]);

  const handleDragStart = (ev: DragStartEvent) => {
    const data = ev.active.data.current as { kind: "batch"; batch: BatchItem } | { kind: "bom"; bom: BomItem } | undefined;
    if (data) setDragItem(data);
  };

  const handleDragEnd = (ev: DragEndEvent) => {
    const current = dragItem;
    setDragItem(null);
    const overData = ev.over?.data.current as { kind?: string; day?: string } | undefined;
    if (!current || overData?.kind !== "day" || !overData.day) return;
    if (current.kind === "batch") {
      const curDay = batchDay(current.batch, activeDay);
      if (curDay !== overData.day) {
        void onReschedule(current.batch.id, overData.day);
      }
    } else if (current.kind === "bom") {
      onQuickAddDay(overData.day, current.bom);
    }
  };

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setDragItem(null)}>
      <div className={`sm-ps-month-layout${showBomRail ? " has-rail" : ""}`}>
        {showBomRail && (
          <aside className="sm-ps-bom-rail" aria-label="Drag recipes onto calendar">
            <div className="sm-ps-bom-rail-head">
              <strong>BOM Recipes</strong>
              <span>Drag onto any day</span>
            </div>
            <input
              type="search"
              className="sm-ps-bom-rail-search"
              placeholder="Search recipes…"
              value={bomQuery}
              onChange={(e) => setBomQuery(e.target.value)}
            />
            <div className="sm-ps-bom-rail-list">
              {filteredBoms.map((b) => (
                <DraggableBomCard
                  key={String(b.key || b.id)}
                  bom={b}
                  onQuickAdd={() => onQuickAddDay(activeDay, b)}
                />
              ))}
              {!filteredBoms.length && <p className="sm-ps-empty-mini">No recipes match.</p>}
            </div>
          </aside>
        )}

        <div className="sm-ps-cal-wrap">
          <div className="sm-ps-cal-weekdays">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="sm-ps-cal-grid">
            {bounds.gridDays.map((iso) => {
              const d = parseIsoDate(iso);
              return (
                <DayCell
                  key={iso}
                  iso={iso}
                  inMonth={d.getMonth() === bounds.month}
                  isToday={iso === todayIso}
                  isActive={iso === activeDay}
                  batches={byDay.get(iso) || []}
                  selectedId={selectedId}
                  onOpenDay={() => onOpenDay(iso)}
                  onQuickAdd={() => onQuickAddDay(iso, null)}
                  onSelectBatch={onSelectBatch}
                />
              );
            })}
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {dragItem?.kind === "batch" && (
          <div className={`sm-ps-chip is-${stageInfo(dragItem.batch.stage).tone} is-overlay`}>
            <span className="sm-ps-chip-dot" aria-hidden="true" />
            <span className="sm-ps-chip-name">{shortName(dragItem.batch.name)}</span>
            <span className="sm-ps-chip-qty">{fmtQty(dragItem.batch.qty, dragItem.batch.unit)}</span>
          </div>
        )}
        {dragItem?.kind === "bom" && (
          <div className="sm-ps-bom-drag is-overlay">
            <div className="sm-ps-bom-drag-main">
              <strong>{shortName(dragItem.bom.name)}</strong>
              <span>{fmtQty(dragItem.bom.batch || dragItem.bom.qty, dragItem.bom.unit)}</span>
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

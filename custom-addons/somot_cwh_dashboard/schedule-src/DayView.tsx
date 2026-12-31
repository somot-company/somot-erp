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
  OwnerItem,
  batchClock,
  batchDay,
  batchHour,
  fmtQty,
  parseIsoDate,
  shortName,
  stageInfo,
  todayManila,
  weekDays,
} from "./types";

const HOURS = Array.from({ length: 10 }, (_, i) => i + 8); // 08:00..17:00

interface DayViewProps {
  activeDay: string;
  rows: BatchItem[];
  owners: OwnerItem[];
  selectedId: number | string | null;
  onSelectDay: (iso: string) => void;
  onSelectBatch: (batch: BatchItem) => void;
  onQuickAddDay: (iso: string) => void;
  onReschedule: (
    batchId: number | string,
    targetDay: string,
    startHour?: number | null,
    ownerId?: number | false | null,
    ownerName?: string
  ) => Promise<void>;
}

function HourDropCell({ ownerKey, ownerId, ownerName, hour }: { ownerKey: string; ownerId: number | false; ownerName: string; hour: number }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${ownerKey}:${hour}`,
    data: { ownerId, ownerName, hour },
  });
  return (
    <div
      ref={setNodeRef}
      className={`sm-ps-day-slot${isOver ? " is-drop-over" : ""}`}
      style={{ left: `${(hour - 8) * 10}%`, width: "10%" }}
    />
  );
}

function DraggableBar({
  batch,
  lane,
  isSelected,
  onClick,
}: {
  batch: BatchItem;
  lane: number;
  isSelected: boolean;
  onClick: () => void;
}) {
  const locked = batch.stage === "done";
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `daybar:${batch.id}`,
    data: { batch },
    disabled: locked,
  });
  const startH = Math.max(8, Math.min(17.5, batchHour(batch.start)));
  const endH = Math.max(startH + 0.8, Math.min(18, batchHour(batch.end || batch.due)));
  const leftPct = (startH - 8) * 10;
  const widthPct = Math.max(9, Math.min(100 - leftPct, (endH - startH) * 10));
  const info = stageInfo(batch.stage);

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`sm-ps-bar is-${info.tone}${isSelected ? " is-selected" : ""}${isDragging ? " is-dragging" : ""}`}
      style={{ left: `${leftPct}%`, width: `${widthPct}%`, top: `${10 + lane * 64}px` }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      {...listeners}
      {...attributes}
    >
      <div className="sm-ps-bar-top">
        <strong>{shortName(batch.name)}</strong>
        {batch.stage === "waiting" && <span className="sm-ps-badge-short">Shortage</span>}
      </div>
      <span className="sm-ps-bar-sub">
        {fmtQty(batch.qty, batch.unit)} · {batchClock(batch.start)}–{batchClock(batch.end || batch.due)}
      </span>
    </button>
  );
}

export function DayView({
  activeDay,
  rows,
  owners,
  selectedId,
  onSelectDay,
  onSelectBatch,
  onQuickAddDay,
  onReschedule,
}: DayViewProps) {
  const [dragBatch, setDragBatch] = useState<BatchItem | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const todayIso = useMemo(() => todayManila(), []);

  const stripDays = useMemo(() => weekDays(activeDay), [activeDay]);

  const countsByDay = useMemo(() => {
    const m = new Map<string, { total: number; shortage: number }>();
    for (const r of rows) {
      const d = batchDay(r, activeDay);
      const cur = m.get(d) || { total: 0, shortage: 0 };
      cur.total += 1;
      if (r.stage === "waiting" || r.shortage) cur.shortage += 1;
      m.set(d, cur);
    }
    return m;
  }, [rows, activeDay]);

  const dayRows = useMemo(
    () => rows.filter((r) => batchDay(r, activeDay) === activeDay),
    [rows, activeDay]
  );

  const swimlanes = useMemo(() => {
    const ownerMap = new Map<string, { key: string; id: number | false; name: string; items: BatchItem[] }>();
    for (const r of dayRows) {
      const key = r.owner || "Unassigned";
      const entry = ownerMap.get(key) || { key, id: r.owner_id || false, name: key, items: [] };
      entry.items.push(r);
      ownerMap.set(key, entry);
    }
    // Add up to 2 extra available owners as empty drop targets if fewer than 3 rows exist
    for (const o of owners) {
      if (ownerMap.size >= 4) break;
      if (!ownerMap.has(o.name)) {
        ownerMap.set(o.name, { key: o.name, id: o.id, name: o.name, items: [] });
      }
    }
    return Array.from(ownerMap.values()).map((g) => {
      const lanes: number[] = [];
      const positioned = g.items
        .slice()
        .sort((a, b) => batchHour(a.start) - batchHour(b.start))
        .map((r) => {
          const sh = batchHour(r.start);
          const eh = Math.max(sh + 0.8, batchHour(r.end || r.due));
          let lane = lanes.findIndex((endH) => endH <= sh);
          if (lane < 0) lane = lanes.length;
          lanes[lane] = eh;
          return { batch: r, lane };
        });
      return { ...g, positioned, height: Math.max(82, 20 + Math.max(1, lanes.length) * 64) };
    });
  }, [dayRows, owners]);

  const nowLeftPct = useMemo(() => {
    if (activeDay !== todayIso) return null;
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
        .format(new Date())
        .split(":")
        .map(Number);
      const hr = parts[0] + parts[1] / 60;
      if (hr < 8 || hr > 18) return null;
      return `${((hr - 8) * 10).toFixed(2)}%`;
    } catch {
      return null;
    }
  }, [activeDay, todayIso]);

  const handleDragStart = (ev: DragStartEvent) => {
    const b = (ev.active.data.current as { batch?: BatchItem } | undefined)?.batch;
    if (b) setDragBatch(b);
  };

  const handleDragEnd = (ev: DragEndEvent) => {
    const b = dragBatch;
    setDragBatch(null);
    const over = ev.over?.data.current as { ownerId?: number | false; ownerName?: string; hour?: number } | undefined;
    if (!b || over?.hour === undefined) return;
    void onReschedule(b.id, activeDay, over.hour, over.ownerId ?? null, over.ownerName);
  };

  const handoffs = useMemo(
    () => dayRows.filter((r) => r.stage === "ready" || r.stage === "waiting"),
    [dayRows]
  );

  return (
    <div className="sm-ps-day-wrap">
      {/* 7-day quick week strip */}
      <div className="sm-ps-week-strip" role="tablist" aria-label="Days of week">
        {stripDays.map((iso) => {
          const d = parseIsoDate(iso);
          const stat = countsByDay.get(iso) || { total: 0, shortage: 0 };
          const wd = d.toLocaleDateString("en-US", { weekday: "short" });
          const dn = d.getDate();
          return (
            <button
              key={iso}
              type="button"
              role="tab"
              aria-selected={iso === activeDay}
              className={`sm-ps-wday-pill${iso === activeDay ? " is-active" : ""}${iso === todayIso ? " is-today" : ""}`}
              onClick={() => onSelectDay(iso)}
            >
              <span className="sm-ps-wday-name">{wd}</span>
              <strong className="sm-ps-wday-num">{dn}</strong>
              <span className="sm-ps-wday-meta">
                {stat.total > 0 ? `${stat.total} batch${stat.total > 1 ? "es" : ""}` : "—"}
                {stat.shortage > 0 && <i className="sm-ps-dot-danger" aria-hidden="true" />}
              </span>
            </button>
          );
        })}
      </div>

      {/* Drag-and-drop Swimlane Timeline */}
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setDragBatch(null)}>
        <div className="sm-ps-timeline-scroll">
          <div className="sm-ps-timeline">
            <div className="sm-ps-tl-head">
              <div className="sm-ps-tl-person-col">Responsible</div>
              <div className="sm-ps-tl-hours">
                {HOURS.map((h) => (
                  <span key={h}>{String(h).padStart(2, "0")}:00</span>
                ))}
              </div>
            </div>

            {swimlanes.map((lane, idx) => (
              <div key={lane.key} className="sm-ps-tl-row" style={{ minHeight: `${lane.height}px` }}>
                <div className="sm-ps-tl-person">
                  <span className="sm-ps-avatar">{lane.name.slice(0, 1).toUpperCase()}</span>
                  <div className="sm-ps-person-copy">
                    <strong>{lane.name}</strong>
                    <span>{lane.items.length} batch{lane.items.length === 1 ? "" : "es"}</span>
                  </div>
                </div>
                <div className="sm-ps-tl-track">
                  {HOURS.map((h) => (
                    <HourDropCell
                      key={h}
                      ownerKey={lane.key}
                      ownerId={lane.id}
                      ownerName={lane.name}
                      hour={h}
                    />
                  ))}
                  {nowLeftPct && (
                    <span className="sm-ps-now-line" style={{ left: nowLeftPct }} aria-hidden="true">
                      {idx === 0 && <b>Now</b>}
                    </span>
                  )}
                  {lane.positioned.map(({ batch, lane: lIdx }) => (
                    <DraggableBar
                      key={String(batch.id)}
                      batch={batch}
                      lane={lIdx}
                      isSelected={selectedId === batch.id}
                      onClick={() => onSelectBatch(batch)}
                    />
                  ))}
                </div>
              </div>
            ))}

            {!dayRows.length && (
              <div className="sm-ps-day-empty">
                <span>No batches scheduled for {activeDay}.</span>
                <button type="button" className="sm-ps-btn is-primary" onClick={() => onQuickAddDay(activeDay)}>
                  + Add batch for this day
                </button>
              </div>
            )}
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {dragBatch && (
            <div className={`sm-ps-bar is-${stageInfo(dragBatch.stage).tone} is-overlay`}>
              <div className="sm-ps-bar-top">
                <strong>{shortName(dragBatch.name)}</strong>
              </div>
              <span className="sm-ps-bar-sub">{fmtQty(dragBatch.qty, dragBatch.unit)}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Warehouse handoff compact strip */}
      <div className="sm-ps-handoff-card">
        <div className="sm-ps-handoff-head">
          <strong>Warehouse handoff · Pick Components</strong>
          <span>{handoffs.length} pending for {activeDay}</span>
        </div>
        {handoffs.length > 0 ? (
          <div className="sm-ps-handoff-list">
            {handoffs.map((r) => (
              <button key={String(r.id)} type="button" className="sm-ps-handoff-row" onClick={() => onSelectBatch(r)}>
                <strong>{r.reference} · {shortName(r.name)}</strong>
                <span className={`sm-ps-stage-pill is-${stageInfo(r.stage).tone}`}>{stageInfo(r.stage).label}</span>
                <span className="sm-ps-handoff-time">{batchClock(r.start)}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="sm-ps-empty-mini">No pending warehouse material handoffs for this day.</p>
        )}
      </div>
    </div>
  );
}

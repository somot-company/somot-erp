import React, { useMemo, useState } from "react";
import { BatchCreateSpec, BomItem, OwnerItem, shortName } from "./types";
import { ReuiCalendar } from "./ReuiCalendar";
import { ReuiSelect } from "./ReuiSelect";

interface QuickAddModalProps {
  date: string;
  initialBom: BomItem | null;
  boms: BomItem[];
  owners: OwnerItem[];
  onClose: () => void;
  onCreate: (items: BatchCreateSpec[]) => Promise<void>;
}

export function QuickAddModal({ date, initialBom, boms, owners, onClose, onCreate }: QuickAddModalProps) {
  const defaultBom = initialBom || boms[0] || null;
  const [bomId, setBomId] = useState(() => (defaultBom ? String(defaultBom.key || defaultBom.id) : ""));
  const [qty, setQty] = useState(() => (defaultBom ? String(defaultBom.batch || defaultBom.qty || 1) : "1"));
  const [targetDate, setTargetDate] = useState(date);
  const [startTime, setStartTime] = useState("08:30");
  const [duration, setDuration] = useState("2");
  const [ownerId, setOwnerId] = useState(() => (owners[0] ? String(owners[0].id) : ""));
  const [submitting, setSubmitting] = useState(false);

  const selectedBom = boms.find((b) => String(b.key || b.id) === bomId);
  const bomOptions = useMemo(
    () => boms.map((b) => ({ value: String(b.key || b.id), label: shortName(b.name), hint: b.unit })),
    [boms]
  );
  const ownerOptions = useMemo(
    () => owners.map((o) => ({ value: String(o.id), label: o.name })),
    [owners]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBom || submitting) return;
    const qVal = Number(qty);
    if (!Number.isFinite(qVal) || qVal <= 0) return;
    const [hh, mm] = startTime.split(":").map(Number);
    const sh = (Number.isFinite(hh) ? hh : 8) + (Number.isFinite(mm) ? mm / 60 : 0);
    const owner = owners.find((o) => String(o.id) === ownerId);
    setSubmitting(true);
    try {
      await onCreate([
        {
          bom_id: selectedBom.key || selectedBom.id,
          qty: qVal,
          date: targetDate,
          start_hour: sh,
          duration_hours: Math.max(0.5, Number(duration) || 2),
          owner_id: owner ? owner.id : false,
          owner_name: owner?.name,
        },
      ]);
      onClose();
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <div className="sm-ps-modal-backdrop" onClick={() => !submitting && onClose()}>
      <form className="sm-ps-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <header className="sm-ps-modal-head">
          <div>
            <strong>Schedule Production Batch</strong>
            <span>Creates a Draft manufacturing order on {targetDate}</span>
          </div>
          <button type="button" className="sm-ps-icon-btn" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="sm-ps-modal-body">
          <div className="sm-ps-field">
            <span className="sm-ps-field-lbl">Recipe (BOM)</span>
            <ReuiSelect
              value={bomId}
              options={bomOptions}
              searchable={true}
              searchPlaceholder="Search recipe…"
              ariaLabel="Recipe (BOM)"
              onChange={(val) => {
                setBomId(val);
                const next = boms.find((b) => String(b.key || b.id) === val);
                if (next) setQty(String(next.batch || next.qty || 1));
              }}
            />
          </div>
          <div className="sm-ps-field-row">
            <label className="sm-ps-field">
              <span>Quantity ({selectedBom?.unit || "unit"})</span>
              <input type="number" step="any" min="0.01" value={qty} onChange={(e) => setQty(e.target.value)} required autoFocus />
            </label>
            <label className="sm-ps-field">
              <span>Duration (hrs)</span>
              <input type="number" step="0.5" min="0.5" max="10" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </label>
          </div>
          <div className="sm-ps-field">
            <span className="sm-ps-field-lbl">Date &amp; Start time</span>
            <ReuiCalendar
              mode="datetime"
              value={targetDate}
              time={startTime}
              title="Select date & start time"
              ariaLabel="Date and start time"
              onChange={({ date: nextDate, time: nextTime }: { date: string; time: string }) => {
                if (nextDate) setTargetDate(nextDate);
                if (nextTime) setStartTime(nextTime);
              }}
            />
          </div>
          {owners.length > 0 && (
            <div className="sm-ps-field">
              <span className="sm-ps-field-lbl">Responsible</span>
              <ReuiSelect
                value={ownerId}
                options={ownerOptions}
                ariaLabel="Responsible"
                onChange={setOwnerId}
              />
            </div>
          )}
        </div>
        <footer className="sm-ps-modal-foot">
          <button type="button" className="sm-ps-btn" onClick={onClose} disabled={submitting}>Cancel</button>
          <button type="submit" className="sm-ps-btn is-primary" disabled={submitting || !selectedBom}>
            {submitting ? "Scheduling…" : "Schedule Draft Batch"}
          </button>
        </footer>
      </form>
    </div>
  );
}

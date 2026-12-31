import React, { useMemo, useState } from "react";
import { BatchCreateSpec, BomItem, OwnerItem, addDays, pad2, shortName } from "./types";
import { ReuiCalendar } from "./ReuiCalendar";
import { ReuiSelect } from "./ReuiSelect";

const DOW_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface PlanRow {
  uid: string;
  bomId: string;
  qty: string;
  days: number[]; // 0=Mon..6=Sun
  startHour: string;
  duration: string;
  ownerId: string;
}

interface PlanMonthModalProps {
  activeDay: string;
  boms: BomItem[];
  owners: OwnerItem[];
  onClose: () => void;
  onGenerate: (items: BatchCreateSpec[]) => Promise<void>;
  onCopyPeriod: (sourceFrom: string, sourceTo: string, targetStart: string) => Promise<void>;
}

export function PlanMonthModal({
  activeDay,
  boms,
  owners,
  onClose,
  onGenerate,
  onCopyPeriod,
}: PlanMonthModalProps) {
  const [tab, setTab] = useState<"recurring" | "copy">("recurring");
  const [monthVal, setMonthVal] = useState(() => (activeDay ? activeDay.slice(0, 7) : "2026-12"));
  const [submitting, setSubmitting] = useState(false);

  const firstBom = boms[0];
  const [planRows, setPlanRows] = useState<PlanRow[]>(() => [
    {
      uid: "r1",
      bomId: firstBom ? String(firstBom.key || firstBom.id) : "",
      qty: firstBom ? String(firstBom.batch || firstBom.qty || 1) : "1",
      days: [0, 2, 4], // Mon, Wed, Fri
      startHour: "08:00",
      duration: "2",
      ownerId: owners[0] ? String(owners[0].id) : "",
    },
  ]);

  // Copy Previous Period state
  const [copyFrom, setCopyFrom] = useState(() => addDays(activeDay, -7));
  const [copyTo, setCopyTo] = useState(() => addDays(activeDay, -1));
  const [copyTarget, setCopyTarget] = useState(() => activeDay);

  const generatedItems = useMemo<BatchCreateSpec[]>(() => {
    const [y, m] = monthVal.split("-").map(Number);
    if (!y || !m) return [];
    const daysInMonth = new Date(y, m, 0).getDate();
    const items: BatchCreateSpec[] = [];
    for (const row of planRows) {
      const bom = boms.find((b) => String(b.key || b.id) === row.bomId);
      const qty = Number(row.qty);
      if (!bom || !Number.isFinite(qty) || qty <= 0 || !row.days.length) continue;
      const [hh, mm] = (row.startHour || "08:00").split(":").map(Number);
      const sh = (Number.isFinite(hh) ? hh : 8) + (Number.isFinite(mm) ? mm / 60 : 0);
      const dur = Math.max(0.5, Number(row.duration) || 2);
      const owner = owners.find((o) => String(o.id) === row.ownerId);
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(y, m - 1, d, 12, 0, 0);
        const dow = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
        if (row.days.includes(dow)) {
          items.push({
            bom_id: bom.key || bom.id,
            qty,
            date: `${y}-${pad2(m)}-${pad2(d)}`,
            start_hour: sh,
            duration_hours: dur,
            owner_id: owner ? owner.id : false,
            owner_name: owner?.name,
          });
        }
      }
    }
    return items;
  }, [monthVal, planRows, boms, owners]);

  const uniqueDays = useMemo(() => new Set(generatedItems.map((i) => i.date)).size, [generatedItems]);
  const bomOptions = useMemo(
    () => boms.map((b) => ({ value: String(b.key || b.id), label: shortName(b.name), hint: b.unit })),
    [boms]
  );
  const ownerOptions = useMemo(
    () => owners.map((o) => ({ value: String(o.id), label: o.name })),
    [owners]
  );

  const updateRow = (uid: string, patch: Partial<PlanRow>) => {
    setPlanRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
  };

  const toggleDow = (uid: string, dow: number) => {
    setPlanRows((prev) =>
      prev.map((r) => {
        if (r.uid !== uid) return r;
        const has = r.days.includes(dow);
        return { ...r, days: has ? r.days.filter((x) => x !== dow) : [...r.days, dow].sort() };
      })
    );
  };

  const addRow = () => {
    const b = boms[planRows.length % Math.max(1, boms.length)] || firstBom;
    setPlanRows((prev) => [
      ...prev,
      {
        uid: `r_${Date.now()}_${prev.length}`,
        bomId: b ? String(b.key || b.id) : "",
        qty: b ? String(b.batch || b.qty || 1) : "1",
        days: [1, 3], // Tue, Thu
        startHour: "09:00",
        duration: "2",
        ownerId: owners[0] ? String(owners[0].id) : "",
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (tab === "recurring") {
        if (!generatedItems.length) {
          setSubmitting(false);
          return;
        }
        await onGenerate(generatedItems.slice(0, 150));
      } else {
        await onCopyPeriod(copyFrom, copyTo, copyTarget);
      }
      onClose();
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <div className="sm-ps-modal-backdrop" onClick={() => !submitting && onClose()}>
      <form className="sm-ps-modal is-wide" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <header className="sm-ps-modal-head">
          <div>
            <strong>Plan Production Month</strong>
            <span>Generate Draft manufacturing orders across the month — confirm when ready</span>
          </div>
          <button type="button" className="sm-ps-icon-btn" onClick={onClose} aria-label="Close">×</button>
        </header>

        <div className="sm-ps-modal-tabs">
          <div className="sm-ps-seg">
            <button type="button" className={tab === "recurring" ? "is-active" : ""} onClick={() => setTab("recurring")}>
              Recurring Recipes
            </button>
            <button type="button" className={tab === "copy" ? "is-active" : ""} onClick={() => setTab("copy")}>
              Copy Previous Period
            </button>
          </div>
        </div>

        <div className="sm-ps-modal-body">
          {tab === "recurring" ? (
            <>
              <div className="sm-ps-plan-top">
                <div className="sm-ps-field">
                  <span className="sm-ps-field-lbl">Target month</span>
                  <ReuiCalendar
                    mode="month"
                    value={monthVal}
                    title="Target month"
                    ariaLabel="Target month"
                    onChange={(nextMonth: string) => nextMonth && setMonthVal(nextMonth)}
                  />
                </div>
                <div className="sm-ps-plan-summary">
                  <strong>{Math.min(150, generatedItems.length)} Draft batches</strong>
                  <span>across {uniqueDays} production day{uniqueDays === 1 ? "" : "s"}</span>
                </div>
              </div>

              <div className="sm-ps-plan-rows">
                {planRows.map((row) => {
                  const activeBom = boms.find((b) => String(b.key || b.id) === row.bomId);
                  return (
                    <div key={row.uid} className="sm-ps-plan-row">
                      <div className="sm-ps-plan-row-top">
                        <div className="sm-ps-field is-grow">
                          <span className="sm-ps-field-lbl">Recipe (BOM)</span>
                          <ReuiSelect
                            value={row.bomId}
                            options={bomOptions}
                            searchable={true}
                            searchPlaceholder="Search recipe…"
                            ariaLabel="Recipe (BOM)"
                            onChange={(val) => {
                              const nextBom = boms.find((b) => String(b.key || b.id) === val);
                              updateRow(row.uid, {
                                bomId: val,
                                qty: nextBom ? String(nextBom.batch || nextBom.qty || 1) : row.qty,
                              });
                            }}
                          />
                        </div>
                        <label className="sm-ps-field is-sm">
                          <span>Qty ({activeBom?.unit || "unit"})</span>
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            value={row.qty}
                            onChange={(e) => updateRow(row.uid, { qty: e.target.value })}
                          />
                        </label>
                        <div className="sm-ps-field is-sm">
                          <span className="sm-ps-field-lbl">Start</span>
                          <ReuiCalendar
                            mode="time"
                            value={row.startHour}
                            title="Start time"
                            ariaLabel="Start time"
                            className="is-compact"
                            onChange={(t: string) => t && updateRow(row.uid, { startHour: t })}
                          />
                        </div>
                        {owners.length > 0 && (
                          <div className="sm-ps-field is-md">
                            <span className="sm-ps-field-lbl">Responsible</span>
                            <ReuiSelect
                              value={row.ownerId}
                              options={ownerOptions}
                              ariaLabel="Responsible"
                              align="right"
                              onChange={(val) => updateRow(row.uid, { ownerId: val })}
                            />
                          </div>
                        )}
                        {planRows.length > 1 && (
                          <button
                            type="button"
                            className="sm-ps-icon-btn is-del"
                            title="Remove row"
                            onClick={() => setPlanRows((prev) => prev.filter((r) => r.uid !== row.uid))}
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <div className="sm-ps-dow-bar" role="group" aria-label="Repeat on weekdays">
                        {DOW_LABELS.map((lbl, idx) => (
                          <button
                            key={lbl}
                            type="button"
                            className={`sm-ps-dow-pill${row.days.includes(idx) ? " is-active" : ""}`}
                            onClick={() => toggleDow(row.uid, idx)}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button type="button" className="sm-ps-btn" onClick={addRow}>
                + Add another recipe
              </button>
            </>
          ) : (
            <div className="sm-ps-copy-grid">
              <div className="sm-ps-field">
                <span className="sm-ps-field-lbl">Copy source window</span>
                <ReuiCalendar
                  mode="range"
                  from={copyFrom}
                  to={copyTo}
                  title="Copy source period"
                  ariaLabel="Copy source date range"
                  onChange={({ from: f, to: t }: { from: string; to: string }) => {
                    if (f) setCopyFrom(f);
                    if (t) setCopyTo(t);
                  }}
                />
              </div>
              <div className="sm-ps-field">
                <span className="sm-ps-field-lbl">Paste starting on</span>
                <ReuiCalendar
                  mode="single"
                  futurePresets={true}
                  value={copyTarget}
                  title="Paste starting date"
                  ariaLabel="Paste starting date"
                  onChange={(iso: string) => iso && setCopyTarget(iso)}
                />
              </div>
              <p className="sm-ps-modal-note">
                All non-cancelled batches with a BOM in the source window will be cloned as <strong>Draft (Planned)</strong> orders starting on your target date. You can then drag-and-drop dates freely before confirming.
              </p>
            </div>
          )}
        </div>

        <footer className="sm-ps-modal-foot">
          <button type="button" className="sm-ps-btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="submit"
            className="sm-ps-btn is-primary"
            disabled={submitting || (tab === "recurring" && !generatedItems.length)}
          >
            {submitting
              ? "Generating…"
              : tab === "recurring"
              ? `Generate ${Math.min(150, generatedItems.length)} Draft Batches`
              : "Copy Schedule as Draft"}
          </button>
        </footer>
      </form>
    </div>
  );
}

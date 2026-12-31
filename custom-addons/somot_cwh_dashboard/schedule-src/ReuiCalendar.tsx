import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIsoLocal(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseIsoLocal(iso: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function addDaysLocal(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

function formatShortDisplay(iso: string | undefined): string {
  const d = parseIsoLocal(iso);
  if (!d) return "";
  return `${pad2(d.getDate())} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function buildTimeSlots(startHour = 6, endHour = 22, stepMin = 30): string[] {
  const out: string[] = [];
  for (let h = startHour; h <= endHour; h++) {
    for (let m = 0; m < 60; m += stepMin) {
      if (h === endHour && m > 0) break;
      out.push(`${pad2(h)}:${pad2(m)}`);
    }
  }
  return out;
}

function nextMondayIso(base: Date): string {
  const day = base.getDay(); // 0=Sun..6=Sat
  const delta = day === 0 ? 1 : 8 - day;
  return toIsoLocal(addDaysLocal(base, delta));
}

export interface ReuiCalendarProps {
  mode: "single" | "range" | "datetime" | "month" | "time";
  value?: string;
  time?: string;
  from?: string;
  to?: string;
  placeholder?: string;
  title?: string;
  ariaLabel?: string;
  className?: string;
  align?: "left" | "right";
  showPresets?: boolean;
  futurePresets?: boolean;
  disabled?: boolean;
  onChange: (val: any) => void;
}

const CalendarIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="sm-rc-trig-ico" aria-hidden="true">
    <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
    <path d="M16 2.5v4M8 2.5v4M3 9.5h18" />
  </svg>
);

const ClockIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="sm-rc-trig-ico" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

const ChevronDownIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="sm-rc-trig-chev" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const ChevronLeftIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18l6-6-6-6" />
  </svg>
);

export function ReuiCalendar({
  mode,
  value,
  time,
  from,
  to,
  placeholder,
  title,
  ariaLabel,
  className = "",
  align = "left",
  showPresets,
  futurePresets = true,
  disabled = false,
  onChange,
}: ReuiCalendarProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({ top: 0, left: 0, ready: false });

  const todayIso = useMemo(() => toIsoLocal(new Date()), []);

  const anchorDate = useMemo(() => {
    if (mode === "month" && value) {
      const m = /^(\d{4})-(\d{2})/.exec(value);
      if (m) return new Date(Number(m[1]), Number(m[2]) - 1, 1);
    }
    const raw = mode === "range" ? (to || from) : value;
    return parseIsoLocal(raw) || new Date();
  }, [mode, value, from, to]);

  const [viewYear, setViewYear] = useState(() => anchorDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => anchorDate.getMonth());
  const [pickerLevel, setPickerLevel] = useState<"day" | "month">(mode === "month" ? "month" : "day");
  const [pickingEnd, setPickingEnd] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from || "");
  const [draftTo, setDraftTo] = useState(to || "");
  const [hoverIso, setHoverIso] = useState("");
  const [draftDate, setDraftDate] = useState(value || todayIso);
  const [draftTime, setDraftTime] = useState((mode === "time" ? value : time) || "08:30");

  const hasPresets = useMemo(() => {
    if (mode === "datetime" || mode === "month" || mode === "time") return false;
    return showPresets !== false;
  }, [mode, showPresets]);

  const timeSlots = useMemo(() => buildTimeSlots(6, 22, 30), []);

  const presets = useMemo(() => {
    const now = new Date();
    const tIso = toIsoLocal(now);
    if (mode === "range") {
      return [
        { key: "last7", label: "Last 7 days", from: toIsoLocal(addDaysLocal(now, -7)), to: toIsoLocal(addDaysLocal(now, -1)) },
        { key: "last14", label: "Last 14 days", from: toIsoLocal(addDaysLocal(now, -14)), to: toIsoLocal(addDaysLocal(now, -1)) },
        { key: "last30", label: "Last 30 days", from: toIsoLocal(addDaysLocal(now, -30)), to: toIsoLocal(addDaysLocal(now, -1)) },
        { key: "this_month", label: "This month", from: toIsoLocal(new Date(now.getFullYear(), now.getMonth(), 1)), to: toIsoLocal(new Date(now.getFullYear(), now.getMonth() + 1, 0)) },
        { key: "last_month", label: "Last month", from: toIsoLocal(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: toIsoLocal(new Date(now.getFullYear(), now.getMonth(), 0)) },
      ];
    }
    if (futurePresets) {
      return [
        { key: "today", label: "Today", value: tIso },
        { key: "tomorrow", label: "Tomorrow", value: toIsoLocal(addDaysLocal(now, 1)) },
        { key: "next_mon", label: "Next Monday", value: nextMondayIso(now) },
        { key: "in7", label: "In 7 days", value: toIsoLocal(addDaysLocal(now, 7)) },
      ];
    }
    return [
      { key: "today", label: "Today", value: tIso },
      { key: "yesterday", label: "Yesterday", value: toIsoLocal(addDaysLocal(now, -1)) },
      { key: "last_week", label: "Last week", value: toIsoLocal(addDaysLocal(now, -7)) },
    ];
  }, [mode, futurePresets]);

  const openPicker = () => {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    setViewYear(anchorDate.getFullYear());
    setViewMonth(anchorDate.getMonth());
    setPickerLevel(mode === "month" ? "month" : "day");
    setPickingEnd(false);
    setHoverIso("");
    setDraftFrom(from || "");
    setDraftTo(to || "");
    setDraftDate(value || todayIso);
    setDraftTime((mode === "time" ? value : time) || "08:30");
    setPos({ top: 0, left: 0, ready: false });
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !popRef.current) return;
    const place = () => {
      if (!triggerRef.current || !popRef.current) return;
      const tr = triggerRef.current.getBoundingClientRect();
      const pr = popRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = 10;
      let left = align === "right" ? tr.right - pr.width : tr.left;
      if (left + pr.width > vw - pad) left = vw - pr.width - pad;
      if (left < pad) left = pad;
      let top = tr.bottom + 6;
      if (top + pr.height > vh - pad && tr.top - pr.height - 6 >= pad) {
        top = tr.top - pr.height - 6;
      } else if (top + pr.height > vh - pad) {
        top = Math.max(pad, vh - pr.height - pad);
      }
      setPos({ top, left, ready: true });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align, pickerLevel]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (triggerRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const displayLabel = useMemo(() => {
    if (mode === "range") {
      const f = formatShortDisplay(from);
      const t = formatShortDisplay(to);
      if (f && t) return f === t ? f : `${f} – ${t}`;
      return placeholder || "Select date range";
    }
    if (mode === "month") {
      const m = /^(\d{4})-(\d{2})/.exec(String(value || ""));
      if (m) return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
      return placeholder || "Select month";
    }
    if (mode === "time") {
      return value || time || placeholder || "Select time";
    }
    if (mode === "datetime") {
      const d = formatShortDisplay(value);
      const tm = time || "";
      if (d && tm) return `${d} · ${tm}`;
      if (d) return d;
      return placeholder || "Select date & time";
    }
    return formatShortDisplay(value) || placeholder || "Select date";
  }, [mode, value, time, from, to, placeholder]);

  const selectedDayHeading = useMemo(() => {
    const d = parseIsoLocal(draftDate || value || todayIso);
    if (!d) return "";
    return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()}`;
  }, [draftDate, value, todayIso]);

  const cells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const startDate = new Date(viewYear, viewMonth, 1 - startOffset);

    let rStart = "";
    let rEnd = "";
    if (mode === "range") {
      if (pickingEnd && draftFrom) {
        rStart = draftFrom;
        rEnd = hoverIso || draftFrom;
      } else {
        rStart = draftFrom;
        rEnd = draftTo;
      }
      if (rStart && rEnd && rStart > rEnd) {
        [rStart, rEnd] = [rEnd, rStart];
      }
    }
    const singleSel = mode !== "range" ? (draftDate || value || "") : "";

    const out = [];
    for (let i = 0; i < 42; i++) {
      const d = addDaysLocal(startDate, i);
      const iso = toIsoLocal(d);
      const isStart = mode === "range" && Boolean(rStart && iso === rStart);
      const isEnd = mode === "range" && Boolean(rEnd && iso === rEnd);
      const isInRange = mode === "range" && Boolean(rStart && rEnd && iso > rStart && iso < rEnd);
      const isSelected = mode !== "range" && Boolean(singleSel && iso === singleSel);
      out.push({
        iso,
        day: d.getDate(),
        outside: d.getMonth() !== viewMonth,
        isToday: iso === todayIso,
        isStart,
        isEnd,
        isSameEndpoint: isStart && isEnd,
        isInRange,
        isSelected,
      });
    }
    return out;
  }, [viewYear, viewMonth, mode, pickingEnd, draftFrom, draftTo, hoverIso, draftDate, value, todayIso]);

  const prevPeriod = () => {
    if (pickerLevel === "month") {
      setViewYear((y) => y - 1);
      return;
    }
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextPeriod = () => {
    if (pickerLevel === "month") {
      setViewYear((y) => y + 1);
      return;
    }
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (iso: string) => {
    if (mode === "single") {
      setDraftDate(iso);
      onChange(iso);
      setOpen(false);
      return;
    }
    if (mode === "datetime") {
      setDraftDate(iso);
      const d = parseIsoLocal(iso);
      if (d) {
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      }
      onChange({ date: iso, time: draftTime || "08:30" });
      return;
    }
    if (!pickingEnd) {
      setDraftFrom(iso);
      setDraftTo(iso);
      setHoverIso(iso);
      setPickingEnd(true);
      return;
    }
    let f = draftFrom;
    let t = iso;
    if (f > t) [f, t] = [t, f];
    setDraftFrom(f);
    setDraftTo(t);
    setPickingEnd(false);
    setHoverIso("");
    onChange({ from: f, to: t });
    setOpen(false);
  };

  const handlePresetClick = (p: any) => {
    if (mode === "range") {
      setDraftFrom(p.from);
      setDraftTo(p.to);
      setPickingEnd(false);
      setHoverIso("");
      onChange({ from: p.from, to: p.to });
      setOpen(false);
      return;
    }
    setDraftDate(p.value);
    onChange(p.value);
    setOpen(false);
  };

  const handleMonthClick = (mIdx: number) => {
    setViewMonth(mIdx);
    if (mode === "month") {
      onChange(`${viewYear}-${pad2(mIdx + 1)}`);
      setOpen(false);
      return;
    }
    setPickerLevel("day");
  };

  const handleTimeClick = (slot: string) => {
    setDraftTime(slot);
    if (mode === "time") {
      onChange(slot);
    } else {
      onChange({ date: draftDate || value || todayIso, time: slot });
    }
    setOpen(false);
  };

  const popover = open
    ? createPortal(
        <div
          ref={popRef}
          className="sm-rc-portal-pop"
          style={{
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            visibility: pos.ready ? "visible" : "hidden",
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={`sm-rc-card is-mode-${mode}${hasPresets ? " has-presets" : ""}`}>
            {hasPresets && (
              <div className="sm-rc-presets" role="listbox" aria-label="Quick presets">
                {presets.map((p: any) => {
                  const active =
                    mode === "range"
                      ? Boolean(p.from === from && p.to === to)
                      : Boolean(p.value === value);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      className={`sm-rc-preset-btn${active ? " is-active" : ""}`}
                      onClick={() => handlePresetClick(p)}
                    >
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {mode !== "time" && (
              <div className="sm-rc-cal">
                <header className="sm-rc-head">
                  <button type="button" className="sm-rc-nav-btn" onClick={prevPeriod} aria-label="Previous">
                    <ChevronLeftIcon />
                  </button>
                  <button
                    type="button"
                    className="sm-rc-title-btn"
                    disabled={mode === "month"}
                    onClick={() => setPickerLevel((lvl) => (lvl === "day" ? "month" : "day"))}
                  >
                    <span>{pickerLevel === "month" ? viewYear : `${MONTHS[viewMonth]} ${viewYear}`}</span>
                  </button>
                  <button type="button" className="sm-rc-nav-btn" onClick={nextPeriod} aria-label="Next">
                    <ChevronRightIcon />
                  </button>
                </header>

                {pickerLevel === "month" ? (
                  <div className="sm-rc-months-grid">
                    {MONTHS_SHORT.map((lbl, idx) => (
                      <button
                        key={lbl}
                        type="button"
                        className={`sm-rc-month-cell${viewMonth === idx ? " is-active" : ""}`}
                        onClick={() => handleMonthClick(idx)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="sm-rc-grid-wrap">
                    <div className="sm-rc-weekdays" aria-hidden="true">
                      {WEEKDAYS_SHORT.map((wd) => (
                        <span key={wd}>{wd}</span>
                      ))}
                    </div>
                    <div className="sm-rc-days" onMouseLeave={() => pickingEnd && setHoverIso("")}>
                      {cells.map((c) => (
                        <div
                          key={c.iso}
                          className={`sm-rc-cell-wrap${c.isInRange ? " is-in-range" : ""}${c.isStart && !c.isSameEndpoint ? " is-range-start" : ""}${c.isEnd && !c.isSameEndpoint ? " is-range-end" : ""}`}
                        >
                          <button
                            type="button"
                            className={`sm-rc-day${c.outside ? " is-outside" : ""}${c.isToday ? " is-today" : ""}${c.isSelected || c.isStart || c.isEnd ? " is-selected" : ""}${c.isInRange ? " is-in-range" : ""}`}
                            onMouseEnter={() => mode === "range" && pickingEnd && setHoverIso(c.iso)}
                            onClick={() => handleDayClick(c.iso)}
                            aria-label={c.iso}
                          >
                            {c.day}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {mode === "range" && pickingEnd && (
                  <div className="sm-rc-hint">Select end date</div>
                )}
              </div>
            )}

            {(mode === "datetime" || mode === "time") && (
              <div className={`sm-rc-times${mode === "time" ? " is-standalone" : ""}`}>
                <div className="sm-rc-times-head">{mode === "time" ? (title || "Start time") : selectedDayHeading}</div>
                <div className="sm-rc-times-list" role="listbox" aria-label="Time slots">
                  {timeSlots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`sm-rc-time-btn${draftTime === slot ? " is-active" : ""}`}
                      onClick={() => handleTimeClick(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={`sm-ps-rc-trigger sm-rc-inline-trigger ${className}`.trim()}
        aria-label={ariaLabel || title || "Select date"}
        title={title || displayLabel}
        onClick={openPicker}
      >
        {mode === "time" ? <ClockIcon /> : <CalendarIcon />}
        <span className="sm-rc-trig-label">{displayLabel}</span>
        <ChevronDownIcon />
      </button>
      {popover}
    </>
  );
}

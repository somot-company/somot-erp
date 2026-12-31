/** @odoo-module **/

import { hasTouch } from "@web/core/browser/feature_detection";
import { Component, useRef, useState } from "@odoo/owl";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";

const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function pad2(n) {
    return String(n).padStart(2, "0");
}

export function toIsoLocal(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoLocal(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "").trim());
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
}

export function addDaysLocal(date, delta) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

export function formatShortDisplay(iso) {
    const d = parseIsoLocal(iso);
    if (!d) return "";
    return `${pad2(d.getDate())} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function buildDefaultRangePresets() {
    const today = new Date();
    const todayIso = toIsoLocal(today);
    const yestIso = toIsoLocal(addDaysLocal(today, -1));
    const last7From = toIsoLocal(addDaysLocal(today, -6));
    const last30From = toIsoLocal(addDaysLocal(today, -29));
    const mtdFrom = toIsoLocal(new Date(today.getFullYear(), today.getMonth(), 1));
    const lastMonthStart = toIsoLocal(new Date(today.getFullYear(), today.getMonth() - 1, 1));
    const lastMonthEnd = toIsoLocal(new Date(today.getFullYear(), today.getMonth(), 0));
    const ytdFrom = toIsoLocal(new Date(today.getFullYear(), 0, 1));
    const lastYearStart = toIsoLocal(new Date(today.getFullYear() - 1, 0, 1));
    const lastYearEnd = toIsoLocal(new Date(today.getFullYear() - 1, 11, 31));

    return [
        { key: "today", label: "Today", from: todayIso, to: todayIso },
        { key: "yesterday", label: "Yesterday", from: yestIso, to: yestIso },
        { key: "last7", label: "Last 7 days", from: last7From, to: todayIso },
        { key: "last30", label: "Last 30 days", from: last30From, to: todayIso },
        { key: "mtd", label: "Month to date", from: mtdFrom, to: todayIso },
        { key: "last_month", label: "Last month", from: lastMonthStart, to: lastMonthEnd },
        { key: "ytd", label: "Year to date", from: ytdFrom, to: todayIso },
        { key: "last_year", label: "Last year", from: lastYearStart, to: lastYearEnd },
    ];
}

export function buildDefaultSinglePresets(future = false) {
    const today = new Date();
    const todayIso = toIsoLocal(today);
    if (future) {
        return [
            { key: "today", label: "Today", value: todayIso },
            { key: "tomorrow", label: "Tomorrow", value: toIsoLocal(addDaysLocal(today, 1)) },
            { key: "yesterday", label: "Yesterday", value: toIsoLocal(addDaysLocal(today, -1)) },
            { key: "next_week", label: "In 7 days", value: toIsoLocal(addDaysLocal(today, 7)) },
        ];
    }
    return [
        { key: "today", label: "Today", value: todayIso },
        { key: "yesterday", label: "Yesterday", value: toIsoLocal(addDaysLocal(today, -1)) },
        { key: "last_week", label: "Last week", value: toIsoLocal(addDaysLocal(today, -7)) },
        { key: "last_month", label: "Last month", value: toIsoLocal(new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())) },
        { key: "last_year", label: "Last year", value: toIsoLocal(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())) },
    ];
}

function buildTimeSlots(startHour = 6, endHour = 22, stepMin = 30) {
    const out = [];
    for (let h = startHour; h <= endHour; h++) {
        for (let m = 0; m < 60; m += stepMin) {
            if (h === endHour && m > 0) break;
            out.push(`${pad2(h)}:${pad2(m)}`);
        }
    }
    return out;
}

/**
 * Unified ReUI Calendar Picker (supports 4 archetypes matching reui.io/components/calendar):
 *   - mode="range"    : Range + Presets (@reui/c-calendar-16)
 *   - mode="single"   : Single Date + Optional Presets (@reui/c-calendar-15)
 *   - mode="datetime" : Single Date + Time Slots (@reui/c-calendar-14)
 *   - mode="month"    : Month Grid (Jan–Dec)
 */
export class SomotCalendarPicker extends Component {
    static template = "somot_theme.SomotCalendarPicker";
    static components = { Dropdown };
    static props = {
        mode: { type: String, optional: true }, // "range" | "single" | "datetime" | "month"
        from: { type: [String, Boolean], optional: true },
        to: { type: [String, Boolean], optional: true },
        value: { type: [String, Boolean], optional: true },
        time: { type: [String, Boolean], optional: true },
        label: { type: String, optional: true },
        placeholder: { type: String, optional: true },
        ariaLabel: { type: String, optional: true },
        title: { type: String, optional: true },
        triggerClass: { type: String, optional: true },
        position: { type: String, optional: true },
        showPresets: { type: Boolean, optional: true },
        futurePresets: { type: Boolean, optional: true },
        presets: { type: Array, optional: true },
        allowClear: { type: Boolean, optional: true },
        clearLabel: { type: String, optional: true },
        disabled: { type: Boolean, optional: true },
        showChevron: { type: Boolean, optional: true },
        startHour: { type: Number, optional: true },
        endHour: { type: Number, optional: true },
        stepMin: { type: Number, optional: true },
        onChange: { type: Function },
        onClear: { type: Function, optional: true },
    };

    get showPickerHeader() {
        return this.env.isSmall && hasTouch() && document.body.classList.contains("somot-shell-active");
    }

    setup() {
        this.gridRef = useRef("grid");
        this.weekdays = WEEKDAYS_SHORT;
        this.monthsShort = MONTHS_SHORT;

        const initDate = this._initialAnchorDate();
        this.state = useState({
            viewYear: initDate.getFullYear(),
            viewMonth: initDate.getMonth(),
            pickingEnd: false,
            draftFrom: "",
            draftTo: "",
            hoverIso: "",
            draftDate: "",
            draftTime: "",
            pickerLevel: "day", // "day" | "month"
        });

        this.dropdown = useDropdownState({
            onOpen: () => this._syncFromProps(),
        });
    }

    get mode() {
        return this.props.mode || "range";
    }

    get showPresets() {
        if (this.mode === "datetime" || this.mode === "month" || this.mode === "time") return false;
        return this.props.showPresets !== false;
    }

    get triggerIconName() {
        return this.mode === "time" ? "clock" : "calendar";
    }

    get showChevron() {
        return this.props.showChevron !== false;
    }

    get todayIso() {
        return toIsoLocal(new Date());
    }

    get displayLabel() {
        if (this.props.label) return this.props.label;
        if (this.mode === "range") {
            const f = this.props.from ? formatShortDisplay(this.props.from) : "";
            const t = this.props.to ? formatShortDisplay(this.props.to) : "";
            if (f && t) return f === t ? f : `${f} – ${t}`;
            return this.props.placeholder || "All dates";
        }
        if (this.mode === "month") {
            const m = /^(\d{4})-(\d{2})/.exec(String(this.props.value || ""));
            if (m) return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
            return this.props.placeholder || "Select month";
        }
        if (this.mode === "datetime") {
            const d = this.props.value ? formatShortDisplay(this.props.value) : "";
            const t = this.props.time || "";
            if (d && t) return `${d} · ${t}`;
            if (d) return d;
            return this.props.placeholder || "Select date & time";
        }
        if (this.mode === "time") {
            const t = this.props.value || this.props.time || "";
            return t || this.props.placeholder || "Select time";
        }
        const d = this.props.value ? formatShortDisplay(this.props.value) : "";
        return d || this.props.placeholder || "Select date";
    }

    get monthTitle() {
        return `${MONTHS[this.state.viewMonth]} ${this.state.viewYear}`;
    }

    get presetItems() {
        if (Array.isArray(this.props.presets) && this.props.presets.length) {
            return this.props.presets;
        }
        if (this.mode === "range") {
            return buildDefaultRangePresets();
        }
        return buildDefaultSinglePresets(Boolean(this.props.futurePresets));
    }

    get timeSlots() {
        return buildTimeSlots(
            this.props.startHour ?? 6,
            this.props.endHour ?? 22,
            this.props.stepMin ?? 30
        );
    }

    get selectedDayHeading() {
        const d = parseIsoLocal(this.state.draftDate || this.props.value || this.todayIso);
        if (!d) return "";
        return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()}`;
    }

    isPresetActive(preset) {
        if (this.mode === "range") {
            return Boolean(
                preset.from &&
                preset.to &&
                this.props.from === preset.from &&
                this.props.to === preset.to
            );
        }
        return Boolean(preset.value && this.props.value === preset.value);
    }

    get isAllDatesActive() {
        return Boolean(this.props.allowClear && !this.props.from && !this.props.to && !this.props.value);
    }

    get calendarCells() {
        const year = this.state.viewYear;
        const month = this.state.viewMonth;
        const firstOfMonth = new Date(year, month, 1);
        const startOffset = firstOfMonth.getDay(); // Sunday = 0 (matches ReUI Su..Sa)
        const startDate = new Date(year, month, 1 - startOffset);

        const todayIso = this.todayIso;
        let rangeStart = "";
        let rangeEnd = "";
        if (this.mode === "range") {
            if (this.state.pickingEnd && this.state.draftFrom) {
                rangeStart = this.state.draftFrom;
                rangeEnd = this.state.hoverIso || this.state.draftFrom;
            } else {
                rangeStart = this.state.draftFrom || "";
                rangeEnd = this.state.draftTo || "";
            }
            if (rangeStart && rangeEnd && rangeStart > rangeEnd) {
                [rangeStart, rangeEnd] = [rangeEnd, rangeStart];
            }
        }
        const singleSelected = this.mode !== "range" ? (this.state.draftDate || this.props.value || "") : "";

        const cells = [];
        for (let i = 0; i < 42; i++) {
            const d = addDaysLocal(startDate, i);
            const iso = toIsoLocal(d);
            const outside = d.getMonth() !== month;
            const isStart = this.mode === "range" && Boolean(rangeStart && iso === rangeStart);
            const isEnd = this.mode === "range" && Boolean(rangeEnd && iso === rangeEnd);
            const isInRange =
                this.mode === "range" &&
                Boolean(rangeStart && rangeEnd && iso > rangeStart && iso < rangeEnd);
            const isSelected = this.mode !== "range" && Boolean(singleSelected && iso === singleSelected);

            cells.push({
                iso,
                day: d.getDate(),
                outside,
                isToday: iso === todayIso,
                isStart,
                isEnd,
                isSameEndpoint: isStart && isEnd,
                isInRange,
                isSelected,
                isHoverPreview: this.state.pickingEnd && isInRange,
            });
        }
        return cells;
    }

    _initialAnchorDate() {
        if (this.mode === "month" && this.props.value) {
            const m = /^(\d{4})-(\d{2})/.exec(String(this.props.value));
            if (m) return new Date(Number(m[1]), Number(m[2]) - 1, 1);
        }
        const raw = this.mode === "range" ? (this.props.to || this.props.from) : this.props.value;
        return parseIsoLocal(raw) || new Date();
    }

    _syncFromProps() {
        const anchor = this._initialAnchorDate();
        this.state.viewYear = anchor.getFullYear();
        this.state.viewMonth = anchor.getMonth();
        this.state.pickingEnd = false;
        this.state.hoverIso = "";
        this.state.draftFrom = this.props.from || "";
        this.state.draftTo = this.props.to || "";
        this.state.draftDate = this.props.value || this.todayIso;
        this.state.draftTime = (this.mode === "time" ? (this.props.value || this.props.time) : this.props.time) || "09:00";
        this.state.pickerLevel = this.mode === "month" ? "month" : "day";
    }

    _glideGrid(dir) {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        requestAnimationFrame(() => {
            const el = this.gridRef.el;
            if (!el || !el.animate) return;
            el.animate(
                [
                    { opacity: 0.45, transform: `translate3d(${dir * 14}px, 0, 0)` },
                    { opacity: 1, transform: "translate3d(0, 0, 0)" },
                ],
                { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
            );
        });
    }

    prevPeriod() {
        if (this.state.pickerLevel === "month") {
            this.state.viewYear -= 1;
            this._glideGrid(-1);
            return;
        }
        if (this.state.viewMonth === 0) {
            this.state.viewMonth = 11;
            this.state.viewYear -= 1;
        } else {
            this.state.viewMonth -= 1;
        }
        this._glideGrid(-1);
    }

    nextPeriod() {
        if (this.state.pickerLevel === "month") {
            this.state.viewYear += 1;
            this._glideGrid(1);
            return;
        }
        if (this.state.viewMonth === 11) {
            this.state.viewMonth = 0;
            this.state.viewYear += 1;
        } else {
            this.state.viewMonth += 1;
        }
        this._glideGrid(1);
    }

    toggleMonthLevel() {
        if (this.mode === "month") return;
        this.state.pickerLevel = this.state.pickerLevel === "day" ? "month" : "day";
    }

    selectMonth(monthIdx) {
        this.state.viewMonth = monthIdx;
        if (this.mode === "month") {
            const val = `${this.state.viewYear}-${pad2(monthIdx + 1)}`;
            this.props.onChange(val);
            this.dropdown.close();
            return;
        }
        this.state.pickerLevel = "day";
    }

    onDaysMouseLeave() {
        if (this.state.pickingEnd) {
            this.state.hoverIso = "";
        }
    }

    noop() {}

    onDayHover(cell) {
        if (this.mode === "range" && this.state.pickingEnd) {
            this.state.hoverIso = cell.iso;
        }
    }

    onDayClick(cell) {
        const iso = cell.iso;
        if (this.mode === "single") {
            this.state.draftDate = iso;
            this.props.onChange(iso);
            this.dropdown.close();
            return;
        }
        if (this.mode === "datetime") {
            this.state.draftDate = iso;
            const d = parseIsoLocal(iso);
            if (d) {
                this.state.viewYear = d.getFullYear();
                this.state.viewMonth = d.getMonth();
            }
            this.props.onChange({ date: iso, time: this.state.draftTime || "09:00" });
            return;
        }
        // Range mode: 1st click sets anchor, 2nd click applies & closes automatically!
        if (!this.state.pickingEnd) {
            this.state.draftFrom = iso;
            this.state.draftTo = iso;
            this.state.hoverIso = iso;
            this.state.pickingEnd = true;
            return;
        }
        let from = this.state.draftFrom;
        let to = iso;
        if (from > to) [from, to] = [to, from];
        this.state.draftFrom = from;
        this.state.draftTo = to;
        this.state.pickingEnd = false;
        this.state.hoverIso = "";
        this.props.onChange({ from, to });
        this.dropdown.close();
    }

    selectPreset(preset) {
        if (this.mode === "range") {
            this.state.draftFrom = preset.from;
            this.state.draftTo = preset.to;
            this.state.pickingEnd = false;
            this.state.hoverIso = "";
            this.props.onChange({ from: preset.from, to: preset.to });
            this.dropdown.close();
            return;
        }
        this.state.draftDate = preset.value;
        this.props.onChange(preset.value);
        this.dropdown.close();
    }

    selectTimeSlot(slot) {
        this.state.draftTime = slot;
        if (this.mode === "time") {
            this.props.onChange(slot);
        } else {
            this.props.onChange({ date: this.state.draftDate || this.props.value || this.todayIso, time: slot });
        }
        this.dropdown.close();
    }

    clearSelection() {
        this.state.pickingEnd = false;
        this.state.draftFrom = "";
        this.state.draftTo = "";
        this.state.hoverIso = "";
        if (this.props.onClear) {
            this.props.onClear();
        } else if (this.mode === "range") {
            this.props.onChange({ from: "", to: "" });
        } else {
            this.props.onChange("");
        }
        this.dropdown.close();
    }
}

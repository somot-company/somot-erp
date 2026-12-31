/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { DateTimePicker } from "@web/core/datetime/datetime_picker";
import { Time } from "@web/core/l10n/time";
import { isInRange, today } from "@web/core/l10n/dates";

const REUI_TIME_SLOTS = (() => {
    const slots = [];
    for (let hour = 6; hour <= 22; hour++) {
        for (let minute = 0; minute < 60; minute += 30) {
            if (hour === 22 && minute > 0) break;
            slots.push({
                key: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
                label: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
                hour,
                minute,
            });
        }
    }
    return slots;
})();

/**
 * Upgrade Odoo's native DateTimePicker (PO Order Deadline / Expected Arrival,
 * SO Order Date / Expiration / Delivery Date, Transfers, MOs, Vendor Bills, Invoices)
 * to match ReUI Calendar (@reui/c-calendar-14 Date+Time Slots & @reui/c-calendar-15 Single+Presets)
 * with zero Odoo core edits.
 */
patch(DateTimePicker.prototype, {
    onWillRender() {
        super.onWillRender();
        if (this.state.precision === "days" && Array.isArray(this.items)) {
            for (const month of this.items) {
                if (!Array.isArray(month.daysOfWeek)) continue;
                // Remove Odoo's blank week-number header slot so all 7 weekdays sit cleanly in 1 row
                const cleaned = month.daysOfWeek.filter((d) => d && (d[0] || d[2]));
                month.daysOfWeek = cleaned.map((d) => {
                    const two = String(d[0] || d[2]).slice(0, 2);
                    return [d[0], d[1], two];
                });
            }
        }
    },

    get smShowReuiTimeRail() {
        return (
            this.props.type === "datetime" &&
            !this.props.range &&
            this.state.precision === "days"
        );
    },

    get smShowReuiDatePresets() {
        return (
            this.props.type === "date" &&
            !this.props.range &&
            this.state.precision === "days"
        );
    },

    get smTimeSlots() {
        return REUI_TIME_SLOTS;
    },

    get smActiveDate() {
        const idx = this.props.focusedDateIndex || 0;
        return this.values?.[idx] || this.values?.[0] || today();
    },

    get smSelectedDayHeading() {
        const dt = this.smActiveDate;
        if (!dt || !dt.isValid) return "Select time";
        return `${dt.weekdayLong}, ${dt.day}`;
    },

    smIsTimeSlotActive(slot) {
        const idx = this.props.focusedDateIndex || 0;
        const tv = this.state.timeValues?.[idx];
        return Boolean(tv && tv.hour === slot.hour && tv.minute === slot.minute);
    },

    smSelectTimeSlot(slot) {
        const idx = this.props.focusedDateIndex || 0;
        const nextTime = new Time({ hour: slot.hour, minute: slot.minute, second: 0 });
        this.onTimeChange(idx, nextTime);
    },

    get smDatePresets() {
        const now = today();
        const candidates = [
            { key: "today", label: "Today", dt: now },
            { key: "tomorrow", label: "Tomorrow", dt: now.plus({ days: 1 }) },
            { key: "yesterday", label: "Yesterday", dt: now.minus({ days: 1 }) },
            { key: "in7", label: "In 7 days", dt: now.plus({ days: 7 }) },
            { key: "last_week", label: "Last week", dt: now.minus({ days: 7 }) },
        ];
        return candidates.filter((p) => {
            const okRange = isInRange([p.dt, p.dt.endOf("day")], [this.minDate, this.maxDate]);
            const okValid = this.props.isDateValid ? this.props.isDateValid(p.dt) : true;
            return okRange && okValid;
        });
    },

    smIsDatePresetActive(preset) {
        const idx = this.props.focusedDateIndex || 0;
        const cur = this.values?.[idx];
        return Boolean(cur && cur.isValid && cur.toISODate() === preset.dt.toISODate());
    },

    smSelectDatePreset(preset) {
        const idx = this.props.focusedDateIndex || 0;
        this.state.focusDate = this.clamp(preset.dt.startOf("month"));
        this.validateAndSelect(preset.dt, idx, "date");
    },
});

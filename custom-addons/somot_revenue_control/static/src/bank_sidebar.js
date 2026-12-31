/** @odoo-module **/
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { SomotCalendarPicker } from "@somot_theme/reui_calendar";
import { Component, onWillStart, onMounted, onWillUnmount, useRef, useState, useExternalListener } from "@odoo/owl";
import { useBus, useService } from "@web/core/utils/hooks";
import { DateTimePicker } from "@web/core/datetime/datetime_picker";
import { getCurrency } from "@web/core/currency";
import { formatMonetary } from "@web/views/fields/formatters";
import { ReconcileRenderer } from "@account_reconcile_oca/views/reconcile_kanban/reconcile_renderer.esm";
import { ReconcileController } from "@account_reconcile_oca/views/reconcile_kanban/reconcile_controller.esm";

// Update WithSearch in place so the existing controller/sidebar stay mounted.
// Await the one model load started by its normal props update (no second query).
export async function reloadBankSearch(controller, action) {
    const search = controller.env.searchModel;
    const previous = {
        context: search.globalContext, domain: search.globalDomain,
        groupBy: search.globalGroupBy, orderBy: search.globalOrderBy,
    };
    const model = controller.model;
    const originalLoad = model.load;
    let restoreLoad;
    try {
        await search.reload({
            ...previous,
            context: {...previous.context, ...action.context},
            domain: action.domain,
        });
        const loaded = new Promise((resolve, reject) => {
            model.load = function (...args) {
                model.load = originalLoad;
                try {
                    const result = originalLoad.apply(this, args);
                    Promise.resolve(result).then(resolve, reject);
                    return result;
                } catch (error) {
                    reject(error);
                    throw error;
                }
            };
            restoreLoad = () => { model.load = originalLoad; };
        });
        search.trigger("update");
        await loaded;
        controller.initialLoad = false;
        controller.selectedRecordIndex = -1;
        const first = model.root.records[0];
        if (first) {
            controller.somotBankEntrance = {recordId: first.resId};
            await controller.selectRecord(first);
        } else {
            controller.somotBankEntrance = null;
            controller.state.selectedRecordId = false;
            controller.selectedRecordIndex = -1;
            controller.updateURL(false);
        }
        await controller.updateJournalInfo();
    } catch (error) {
        controller.somotBankEntrance = null;
        restoreLoad?.();
        await search.reload(previous);
        search.trigger("update");
        throw error;
    } finally {
        restoreLoad?.();
    }
}

/**
 * Top Workspace Scope Bar (ReUI Luma SaaS Bank Reconciliation — Batch 1):
 * Moves Bank Account selector, Period range picker, Statement Balance, and live
 * Session Progress out of the narrow left column onto a single 52px top bar.
 */
export class BankTopScopeBar extends Component {
    static template = "somot_revenue_control.BankTopScopeBar";
    static props = { controller: Object };
    static components = { DateTimePicker, Dropdown, DropdownItem, SomotCalendarPicker };

    setup() {
        this.orm = useService("orm");
        this.notification = useService("notification");
        this.state = useState({
            journals: [],
            journalId: 0,
            range: [false, false],
            draftRange: [false, false],
            calendar: false,
            rangeIndex: 0,
            busy: false,
            overview: null,
        });

        this.onPeriodRangeChange = ({ from, to }) => {
            const startStr = from || "";
            const endStr = to || "";
            this.props.controller.somotSetPeriod({
                preventDefault() {},
                target: {
                    elements: {
                        namedItem: (name) => ({
                            value: name === "periodStart" ? startStr : endStr,
                            setCustomValidity() {},
                        }),
                    },
                    reportValidity() {},
                },
            });
            this.state.range = [startStr || false, endStr || false];
            this.state.calendar = false;
        };

        useExternalListener(document, "click", (ev) => {
            if (this.state.calendar && !ev.target.closest?.(".somot-range-control,.somot-range-popover,.o_datetime_picker,.o_popover")) {
                this.state.calendar = false;
            }
        });
        useExternalListener(document, "keydown", (ev) => {
            if (ev.key === "Escape") this.state.calendar = false;
        });

        useBus(this.env.bus, "SOMOT_RECONCILE_OVERVIEW", ({ detail }) => {
            if (detail && typeof detail === "object") {
                this.state.overview = detail;
            }
        });

        onWillStart(async () => {
            const types = this.props.controller.props.context?.somot_bank_entry ? ["bank"] : ["bank", "cash"];
            this.state.journals = await this.orm.searchRead(
                "account.journal",
                [["type", "in", types]],
                ["display_name", "current_statement_balance", "currency_id", "company_currency_id"],
                { order: "name" }
            );
            const context = this.props.controller.props.context || {};
            const domain = this.props.controller.env.searchModel.domain;
            const bankTerm = domain.find((term) => Array.isArray(term) && term[0] === "journal_id" && term[1] === "=");
            const id = bankTerm?.[2] || context.default_journal_id || (context.active_model === "account.journal" && context.active_id);
            this.state.journalId = this.state.journals.some((j) => j.id === Number(id)) ? Number(id) : 0;
        });
    }

    _balanceParts() {
        const banks = this.state.journalId ? this.state.journals.filter((j) => j.id === this.state.journalId) : this.state.journals;
        if (!banks.length) return [];
        const byCur = new Map();
        for (const j of banks) {
            const cid = (j.currency_id || j.company_currency_id)[0];
            byCur.set(cid, (byCur.get(cid) || 0) + (j.current_statement_balance || 0));
        }
        return [...byCur.entries()].map(([currencyId, value]) => {
            const cur = getCurrency(currencyId);
            const symbol = cur?.symbol || cur?.name || "";
            const amount = formatMonetary(Math.abs(value), { currencyId, noSymbol: true });
            return {
                currencyId,
                name: cur?.name || "",
                text: formatMonetary(value, { currencyId }),
                leading: (value < 0 ? "−" : "") + symbol + "\u00a0" + amount,
            };
        }).sort((a, b) => a.name.localeCompare(b.name));
    }

    get balance() {
        const parts = this._balanceParts();
        if (!parts.length) return "—";
        return parts.map((p) => p.text).join(" · ");
    }

    get balanceLeading() {
        const parts = this._balanceParts();
        if (!parts.length) return "—";
        return parts.map((p) => p.leading).join(" · ");
    }

    get bankLabel() {
        return this.state.journals.find((j) => j.id === this.state.journalId)?.display_name || "All Available Banks";
    }

    get periodLabel() {
        const [start, end] = this.state.range;
        return start && end ? start.toFormat("MMM d") + " – " + end.toFormat("MMM d, yyyy") : "All dates";
    }

    get progressPercent() {
        const ov = this.state.overview;
        if (!ov || !ov.total) return 0;
        return Math.min(100, Math.max(0, Math.round((ov.completed / ov.total) * 100)));
    }

    get progressTooltip() {
        const ov = this.state.overview;
        if (!ov) return "";
        return `${ov.completed} reconciled · ${ov.pending} pending · ${ov.to_check || 0} to check (all dates)`;
    }

    get periodFromIso() {
        const v = this.state.range[0];
        return typeof v === "string" ? v : v?.toISODate?.() || "";
    }

    get periodToIso() {
        const v = this.state.range[1];
        return typeof v === "string" ? v : v?.toISODate?.() || "";
    }

    openCalendar() {
        this.state.draftRange = [...this.state.range];
        this.state.rangeIndex = 0;
        this.state.calendar = !this.state.calendar;
    }

    selectRange(value) {
        const range = Array.isArray(value) ? [...value] : [value, false];
        if (this.state.rangeIndex === 0) {
            this.state.draftRange = [range[0], false];
            this.state.rangeIndex = 1;
        } else {
            if (range[0] && range[1] && range[0] > range[1]) range.reverse();
            this.state.draftRange = range;
            this.state.rangeIndex = 0;
        }
    }

    applyRange(clear = false) {
        const range = clear ? [false, false] : this.state.draftRange;
        if (!clear && (!range[0] || !range[1])) return;
        this.props.controller.somotSetPeriod({
            preventDefault() {},
            target: {
                elements: {
                    namedItem: (name) => ({
                        value: (name === "periodStart" ? range[0] : range[1])?.toISODate?.() || "",
                        setCustomValidity() {},
                    }),
                },
                reportValidity() {},
            },
        });
        this.state.range = [...range];
        this.state.calendar = false;
    }

    async switchBank(event) {
        const controller = this.props.controller;
        if (controller?.props?.resModel !== "account.bank.statement.line") return;
        const id = Number(event.target.value);
        if (!id || id === this.state.journalId || this.state.busy) return;
        this.state.busy = true;
        try {
            const form = controller.form_controller?.model?.root;
            if (form && await form.isDirty()) {
                const saved = await form.save({ noReload: true, stayInEdition: true, useSaveErrorDialog: true });
                if (saved === false) return;
            }
            // Keep server journal validation and access checks, without opening a new action.
            const action = await this.orm.call("account.bank.statement.line", "action_somot_switch_bank", [id]);
            this.state.overview = null;
            await reloadBankSearch(controller, action);
            this.state.journalId = id;
            this.state.calendar = false;
            const [fresh] = await this.orm.read("account.journal", [id], ["current_statement_balance"]);
            if (fresh) {
                const hit = this.state.journals.find((j) => j.id === id);
                if (hit) hit.current_statement_balance = fresh.current_statement_balance;
            }
        } catch (error) {
            this.notification.add(error.data?.message || error.message || "Could not switch bank. Please try again.", { type: "danger" });
        } finally {
            this.state.busy = false;
        }
    }
}

/**
 * Compact Left Queue Header (Status Segmented Pill + Search).
 * Account / Period / Balance now live cleanly in BankTopScopeBar.
 */
export class BankSidebar extends Component {
    static template = "somot_revenue_control.BankSidebar";
    static props = { controller: Object };

    setup() {
        this.sidebarRef = useRef("bankFilters");
        onMounted(() => {
            this.syncScrollHeader = () => {
                const header = this.sidebarRef.el;
                const list = header?.closest(".o_account_reconcile_oca_selector");
                if (!header || !list) return;
                list.style.scrollPaddingTop = Math.ceil(header.getBoundingClientRect().height) + "px";
            };
            this.scrollHeaderObserver = new ResizeObserver(this.syncScrollHeader);
            this.scrollHeaderObserver.observe(this.sidebarRef.el);
            this.syncScrollHeader();
        });
        onWillUnmount(() => this.scrollHeaderObserver?.disconnect());
    }

    get queueCount() {
        return this.props.controller?.model?.root?.records?.length ?? 0;
    }
}

ReconcileController.components = { ...ReconcileController.components, BankTopScopeBar };
ReconcileRenderer.components = { ...ReconcileRenderer.components, BankSidebar };

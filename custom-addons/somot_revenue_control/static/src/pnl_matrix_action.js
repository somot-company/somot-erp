/** @odoo-module **/
import { Component, onMounted, onWillUnmount, useEffect, useRef, useState } from "@odoo/owl";
import { loadJS } from "@web/core/assets";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";

let runtimePromise;
function loadPnlMatrixRuntime() {
    if (!runtimePromise) {
        runtimePromise = loadJS("/somot_revenue_control/static/lib/pnl-matrix/pnl-matrix.js?v=5a0d041d5675")
            .then(() => {
                if (!window.SomotPnlMatrix) {
                    throw new Error("P&L Matrix runtime unavailable");
                }
                return window.SomotPnlMatrix;
            })
            .catch((err) => {
                runtimePromise = null;
                throw err;
            });
    }
    return runtimePromise;
}

function errorMessage(err, fallback) {
    return err?.data?.message || err?.message || fallback;
}

export class PnlMatrixAction extends Component {
    static template = "somot_revenue_control.PnlMatrixAction";
    static props = ["*"];

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.notification = useService("notification");

        this.hostRef = useRef("host");
        this.runtime = null;
        this._unmounted = false;
        this._loadSeq = 0;
        this._renderSeq = 0;

        const nowYear = new Date().getFullYear();
        this.state = useState({
            runtimeReady: false,
            runtimeFailed: false,
            options: null,
            data: null,
            loading: true,
            refreshing: false,
            drilling: false,
            error: "",
            revision: 0,
            filters: {
                mode: "months",
                year: nowYear,
                date_from: `${nowYear}-01-01`,
                date_to: `${nowYear}-12-31`,
                company_ids: [],
                consolidate: true,
            },
        });

        useEffect(
            () => {
                const seq = ++this._renderSeq;
                const host = this.hostRef.el;
                if (!host) return;
                loadPnlMatrixRuntime()
                    .then((runtime) => {
                        if (this._unmounted || seq !== this._renderSeq || !host.isConnected) return;
                        this.runtime = runtime;
                        runtime.render(host, {
                            options: this.state.options,
                            data: this.state.data,
                            filters: { ...this.state.filters },
                            loading: this.state.loading,
                            refreshing: this.state.refreshing,
                            drilling: this.state.drilling,
                            error: this.state.error,
                            previousPageName: this.previousPageName,
                            onToggleSidebar: this.toggleSidebar,
                            onBack: this.goBack,
                            onApplyFilters: this.onApplyFilters,
                            onRefresh: this.onRefresh,
                            onDrilldown: this.onDrilldown,
                            onOpenReviewSales: this.onOpenReviewSales,
                            onOpenSourceDetail: this.onOpenSourceDetail,
                        });
                        this.state.runtimeReady = true;
                        this.state.runtimeFailed = false;
                    })
                    .catch((err) => {
                        console.error("P&L Matrix island error:", err);
                        if (!this._unmounted && seq === this._renderSeq) {
                            this.state.runtimeReady = false;
                            this.state.runtimeFailed = true;
                        }
                    });
            },
            () => [
                this.state.revision,
                this.state.loading,
                this.state.refreshing,
                this.state.drilling,
                this.state.error,
            ]
        );

        onMounted(() => {
            void this.initialize();
        });

        onWillUnmount(() => {
            this._unmounted = true;
            ++this._loadSeq;
            ++this._renderSeq;
            if (this.runtime && this.hostRef.el) {
                this.runtime.unmount(this.hostRef.el);
            }
        });
    }

    get previousPageName() {
        const crumbs = this.env.config?.breadcrumbs || [];
        return crumbs.length >= 2 ? crumbs[crumbs.length - 2]?.name || "" : "";
    }

    toggleSidebar = () => {
        this.env.bus.trigger("SOMOT:SECONDARY:TOGGLE");
    };

    goBack = () => {
        const crumbs = this.env.config?.breadcrumbs || [];
        if (crumbs.length >= 2 && this.env.config?.historyBack) {
            return this.env.config.historyBack();
        }
        if (window.history.length > 1) {
            window.history.back();
            return;
        }
        return this.action.doAction("somot_revenue_control.action_revenue_overview");
    };

    _extractIncomingParams() {
        const p = this.props.action?.params || {};
        const c = this.props.action?.context || {};
        return {
            mode: p.mode || c.default_mode || c.mode || null,
            year: Number(p.year || c.default_year || c.year || 0) || null,
            date_from: p.date_from || c.default_date_from || c.date_from || null,
            date_to: p.date_to || c.default_date_to || c.date_to || null,
            company_ids: Array.isArray(p.company_ids)
                ? p.company_ids
                : Array.isArray(c.company_ids)
                  ? c.company_ids
                  : p.unit_id || c.unit_id
                    ? [Number(p.unit_id || c.unit_id)]
                    : null,
            consolidate:
                typeof p.consolidate === "boolean"
                    ? p.consolidate
                    : typeof c.consolidate === "boolean"
                      ? c.consolidate
                      : null,
        };
    }

    async initialize() {
        const seq = ++this._loadSeq;
        this.state.loading = true;
        this.state.error = "";
        try {
            const opts = await this.orm.call("somot.pnl.report", "get_pnl_matrix_options", []);
            if (this._unmounted || seq !== this._loadSeq) return;
            this.state.options = opts;

            const incoming = this._extractIncomingParams();
            const allowedIds = new Set((opts.companies || []).map((c) => c.id));
            const incomingIds = (incoming.company_ids || []).filter((id) => allowedIds.has(id));
            const defaultIds =
                incomingIds.length > 0
                    ? incomingIds
                    : opts.default_company_ids?.length
                      ? opts.default_company_ids
                      : (opts.companies || []).map((c) => c.id);

            const defaultYear =
                incoming.year ||
                (incoming.date_from ? Number(String(incoming.date_from).slice(0, 4)) : 0) ||
                opts.default_year ||
                new Date().getFullYear();

            this.state.filters = {
                mode: incoming.mode === "units" ? "units" : "months",
                year: defaultYear,
                date_from: incoming.date_from || opts.default_date_from || `${defaultYear}-01-01`,
                date_to: incoming.date_to || opts.default_date_to || `${defaultYear}-12-31`,
                company_ids: defaultIds,
                consolidate: incoming.consolidate !== null ? incoming.consolidate : defaultIds.length > 1,
            };
            this.state.revision++;

            await this.fetchMatrixData({ initial: true });
        } catch (err) {
            if (!this._unmounted && seq === this._loadSeq) {
                this.state.error = errorMessage(err, "Could not load P&L options.");
                this.state.loading = false;
                this.state.revision++;
            }
        }
    }

    async fetchMatrixData({ initial = false } = {}) {
        const seq = ++this._loadSeq;
        if (initial && !this.state.data) {
            this.state.loading = true;
        } else {
            this.state.refreshing = true;
        }
        this.state.error = "";

        const f = this.state.filters;
        const payload = {
            mode: f.mode,
            year: f.year,
            date_from: f.date_from,
            date_to: f.date_to,
            company_ids: f.company_ids,
            consolidate: f.consolidate,
        };

        try {
            const data = await this.orm.call("somot.pnl.report", "get_pnl_matrix_data", [payload]);
            if (this._unmounted || seq !== this._loadSeq) return;
            this.state.data = data;
            if (data?.date_from && data?.date_to && f.mode === "units") {
                this.state.filters.date_from = data.date_from;
                this.state.filters.date_to = data.date_to;
            }
            if (data?.year && f.mode === "months") {
                this.state.filters.year = data.year;
            }
        } catch (err) {
            if (!this._unmounted && seq === this._loadSeq) {
                this.state.error = errorMessage(err, "Could not load P&L matrix data.");
            }
        } finally {
            if (!this._unmounted && seq === this._loadSeq) {
                this.state.loading = false;
                this.state.refreshing = false;
                this.state.revision++;
            }
        }
    }

    onApplyFilters = (next) => {
        if (!next) return;
        const merged = { ...this.state.filters, ...next };
        if (next.mode === "units" && (!merged.date_from || !merged.date_to)) {
            merged.date_from = this.state.options?.default_date_from || `${merged.year}-01-01`;
            merged.date_to = this.state.options?.default_date_to || `${merged.year}-12-31`;
        }
        this.state.filters = merged;
        this.state.revision++;
        void this.fetchMatrixData({ initial: false });
    };

    onRefresh = () => {
        if (!this.state.options) {
            void this.initialize();
            return;
        }
        void this.fetchMatrixData({ initial: false });
    };

    onDrilldown = async (payload) => {
        if (!payload || this.state.drilling) return;
        this.state.drilling = true;
        this.state.revision++;
        try {
            const act = await this.orm.call("somot.pnl.report", "action_pnl_cell_drilldown", [payload]);
            if (this._unmounted) return;
            if (act && typeof act === "object") {
                if (act.type === "ir.actions.act_window") {
                    if (!Array.isArray(act.views) && typeof act.view_mode === "string") {
                        act.views = act.view_mode
                            .split(",")
                            .map((m) => m.trim())
                            .filter(Boolean)
                            .map((m) => [false, m]);
                    }
                    if (typeof act.search_view_id === "number") {
                        act.search_view_id = [act.search_view_id, "search"];
                    }
                }
                await this.action.doAction(act);
            } else {
                this.notification.add("No underlying source entries found for this cell.", {
                    type: "info",
                });
            }
        } catch (err) {
            if (!this._unmounted) {
                this.notification.add(errorMessage(err, "Could not open source drilldown."), {
                    type: "warning",
                });
            }
        } finally {
            if (!this._unmounted) {
                this.state.drilling = false;
                this.state.revision++;
            }
        }
    };

    _runHeaderDrillAction(actionType, fallbackMsg) {
        const d = this.state.data;
        const f = this.state.filters;
        return this.onDrilldown({
            row_code: "",
            col_key: "total",
            date_from: d?.date_from || f.date_from,
            date_to: d?.date_to || f.date_to,
            company_ids: d?.company_ids || f.company_ids,
            consolidate: d ? Boolean(d.consolidate) : Boolean(f.consolidate),
            unit_id: null,
            child_type: null,
            child_id: null,
            action_type: actionType,
        }).catch(() => {
            this.notification.add(fallbackMsg, { type: "warning" });
        });
    }

    onOpenReviewSales = () => {
        void this._runHeaderDrillAction("review_sales", "Could not open Sales Source Review.");
    };

    onOpenSourceDetail = () => {
        void this._runHeaderDrillAction("source_detail", "Could not open P&L Source Detail.");
    };
}

registry.category("actions").add("somot_pnl_matrix", PnlMatrixAction);

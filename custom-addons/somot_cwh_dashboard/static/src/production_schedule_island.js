/** @odoo-module **/
import { Component, useEffect, useRef, useState, onWillUnmount, xml } from "@odoo/owl";
import { loadJS } from "@web/core/assets";

let runtimePromise;
function scheduleRuntime() {
    if (!runtimePromise) {
        runtimePromise = loadJS("/somot_cwh_dashboard/static/lib/production-schedule/production-schedule.js?v=c76d739f30cd")
            .then(() => {
                if (!window.SomotProductionSchedule) {
                    throw new Error("Production schedule runtime unavailable");
                }
                return window.SomotProductionSchedule;
            })
            .catch((err) => {
                runtimePromise = null;
                throw err;
            });
    }
    return runtimePromise;
}

export class ProductionScheduleIsland extends Component {
    static props = {
        viewMode: String,
        activeDay: String,
        dateFrom: String,
        dateTo: String,
        companyName: String,
        rows: Array,
        boms: Array,
        owners: Array,
        selectedId: { optional: true },
        busy: Boolean,
        demo: Boolean,
        uiDemoAllowed: Boolean,
        revision: Number,
        onViewModeChange: Function,
        onNavigateDay: Function,
        onSelectBatch: Function,
        onReschedule: Function,
        onMoveStage: Function,
        onCreateBatchPlan: Function,
        onCopyPeriod: Function,
        onConfirmRange: Function,
        onNewProduction: Function,
        onRefresh: Function,
        onToggleDemo: Function,
        previousPageName: { type: String, optional: true },
        onToggleSidebar: { type: Function, optional: true },
        onBack: { type: Function, optional: true },
    };

    static template = xml`
        <div class="sm-ps-island-shell" t-att-aria-busy="state.loading">
            <div t-ref="host" class="sm-ps-island-host"/>
            <p t-if="state.loading" class="pp-empty" role="status">Loading interactive schedule…</p>
            <p t-if="state.failed" class="alert alert-danger" role="alert">Could not load production schedule workspace. Reload the page to retry.</p>
        </div>
    `;

    setup() {
        this.hostRef = useRef("host");
        this.state = useState({ loading: true, failed: false });
        this.runtime = null;
        this.renderSeq = 0;

        useEffect(
            () => {
                const seq = ++this.renderSeq;
                const host = this.hostRef.el;
                if (!host) return;
                scheduleRuntime()
                    .then((runtime) => {
                        if (seq !== this.renderSeq || !host.isConnected) return;
                        this.runtime = runtime;
                        runtime.render(host, {
                            viewMode: this.props.viewMode,
                            activeDay: this.props.activeDay,
                            dateFrom: this.props.dateFrom,
                            dateTo: this.props.dateTo,
                            companyName: this.props.companyName,
                            rows: this.props.rows,
                            boms: this.props.boms,
                            owners: this.props.owners,
                            selectedId: this.props.selectedId,
                            busy: this.props.busy,
                            demo: this.props.demo,
                            uiDemoAllowed: this.props.uiDemoAllowed,
                            onViewModeChange: this.props.onViewModeChange,
                            onNavigateDay: this.props.onNavigateDay,
                            onSelectBatch: this.props.onSelectBatch,
                            onReschedule: this.props.onReschedule,
                            onMoveStage: this.props.onMoveStage,
                            onCreateBatchPlan: this.props.onCreateBatchPlan,
                            onCopyPeriod: this.props.onCopyPeriod,
                            onConfirmRange: this.props.onConfirmRange,
                            onNewProduction: this.props.onNewProduction,
                            onRefresh: this.props.onRefresh,
                            onToggleDemo: this.props.onToggleDemo,
                            previousPageName: this.props.previousPageName || "",
                            onToggleSidebar: this.props.onToggleSidebar,
                            onBack: this.props.onBack,
                        });
                        this.state.loading = false;
                        this.state.failed = false;
                    })
                    .catch((err) => {
                        console.error("Production schedule island error:", err);
                        if (seq === this.renderSeq) {
                            this.state.loading = false;
                            this.state.failed = true;
                        }
                    });
            },
            () => [
                this.props.viewMode,
                this.props.activeDay,
                this.props.dateFrom,
                this.props.dateTo,
                this.props.selectedId,
                this.props.busy,
                this.props.demo,
                this.props.revision,
            ]
        );

        onWillUnmount(() => {
            ++this.renderSeq;
            if (this.runtime && this.hostRef.el) {
                this.runtime.unmount(this.hostRef.el);
            }
        });
    }
}

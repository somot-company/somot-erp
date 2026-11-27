/** @odoo-module **/
import { whenChartVisible } from "@somot_revenue_control/chart_visibility";
import { Component, useRef, useEffect, useState, onWillUnmount, xml } from "@odoo/owl";
import { loadJS } from "@web/core/assets";
let runtimePromise;
function chartRuntime() {
    if (!runtimePromise) runtimePromise = loadJS("/somot_cash_dashboard/static/lib/movement-chart/movement-chart.js?v=7a8d2b382e7c").then(() => {
        if (!window.SomotMovementChart) throw new Error("Movement chart runtime unavailable");
        return window.SomotMovementChart;
    }).catch(error => { runtimePromise = null; throw error; });
    return runtimePromise;
}
export class MovementChart extends Component {
    static props = { days: Array, currency: String, net: String, currencies: Array, onCurrencyChange: Function };
    static template = xml`<div class="somot-recharts-island" t-att-aria-busy="state.loading"><div t-ref="chart" class="somot-recharts-host" style="min-height:300px"/><p t-if="state.failed" class="sc-empty" role="status">Chart could not load. Reload the dashboard to retry.</p></div>`;
    setup() {
        this.chart = useRef("chart");
        this.state = useState({ loading: true, failed: false });
        this.revision = 0;
        this.runtime = null;
        useEffect(() => {
            const revision = ++this.revision;
            const host = this.chart.el;
            this.state.loading = true;
            this.state.failed = false;
            const stop=whenChartVisible(host,()=>chartRuntime().then(runtime => {
                if (revision !== this.revision || !host.isConnected) return;
                this.runtime = runtime;
                runtime.render(host, {
                    currency: this.props.currency,
                    net: this.props.net,
                    currencies: this.props.currencies.map(item => ({id: String(item.id), currency: item.currency})),
                    onCurrencyChange: this.props.onCurrencyChange,
                    days: this.props.days.map(day => ({ date: day.date, in_amount: Number(day.in_amount) || 0, out_amount: Number(day.out_amount) || 0 })),
                });
                this.state.loading = false;
            }).catch(() => {
                if (revision === this.revision) { this.state.failed = true; this.state.loading = false; }
            }));
            return stop;
        }, () => [this.props.currency, this.props.net, JSON.stringify(this.props.days), JSON.stringify(this.props.currencies)]);
        onWillUnmount(() => {
            ++this.revision;
            if (this.runtime && this.chart.el) this.runtime.unmount(this.chart.el);
        });
    }
}

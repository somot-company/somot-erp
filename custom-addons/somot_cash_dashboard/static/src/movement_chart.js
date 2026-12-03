/** @odoo-module **/
import { whenChartVisible } from "@somot_revenue_control/chart_visibility";
import { Component, useRef, useEffect, useState, onWillUnmount, xml } from "@odoo/owl";
import { loadJS } from "@web/core/assets";

let runtimePromise;
function chartRuntime() {
    if (!runtimePromise) runtimePromise = loadJS("/somot_cash_dashboard/static/lib/movement-chart/movement-chart.js?v=f8f4bec53df8").then(() => {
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
            const stop = whenChartVisible(host, () => chartRuntime().then(runtime => {
                if (revision !== this.revision || !host.isConnected) return;
                this.runtime = runtime;
                runtime.render(host, {
                    currency: this.props.currency,
                    net: this.props.net,
                    currencies: this.props.currencies.map(item => ({ id: String(item.id), currency: item.currency })),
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

export class CashFlowHeroChart extends Component {
    static props = {
        days: { type: Array, optional: true },
        currency: { type: String, optional: true },
        dateFrom: { type: String, optional: true },
        dateTo: { type: String, optional: true },
    };
    static template = xml`
        <div class="sf-v3-hero-chart" t-on-mouseleave="() => this.state.hovered = null">
            <div class="sf-v3-chart-head">
                <div class="sf-v3-chart-legend">
                    <span><i class="is-in"/>Money In</span>
                    <span><i class="is-out"/>Money Out</span>
                </div>
                <div t-if="activeTip" class="sf-v3-chart-tip">
                    <b t-esc="activeTip.shortDate"/>
                    <span class="is-in">In <t t-esc="activeTip.inLabel"/></span>
                    <span class="is-out">Out <t t-esc="activeTip.outLabel"/></span>
                    <span class="is-net">Net <t t-esc="activeTip.netLabel"/></span>
                </div>
            </div>
            <svg class="sf-v3-chart-svg" viewBox="0 0 600 212" preserveAspectRatio="none" role="img" aria-label="Daily cash inflow and outflow chart">
                <g class="sf-v3-grid">
                    <line x1="0" y1="22" x2="548" y2="22" stroke="rgba(255,255,255,0.14)" stroke-dasharray="3 4"/>
                    <line x1="0" y1="100" x2="548" y2="100" stroke="rgba(255,255,255,0.14)" stroke-dasharray="3 4"/>
                    <line x1="0" y1="178" x2="548" y2="178" stroke="rgba(255,255,255,0.24)"/>
                </g>
                <g class="sf-v3-yaxis">
                    <text x="596" y="26" text-anchor="end" t-esc="yTop"/>
                    <text x="596" y="104" text-anchor="end" t-esc="yMid"/>
                    <text x="596" y="182" text-anchor="end">0</text>
                </g>
                <g class="sf-v3-bars">
                    <g t-foreach="bars" t-as="b" t-key="b.date" class="sf-v3-bar-slot" t-on-mouseenter="() => this.state.hovered = b.date">
                        <rect t-att-x="b.slotX" y="16" t-att-width="b.slotW" height="162" rx="6" t-att-fill="state.hovered === b.date ? 'rgba(255,255,255,0.10)' : 'transparent'"/>
                        <g class="cwh-bar-stack">
                            <rect t-if="b.inH > 0" t-att-x="b.inX" t-att-y="178 - b.inH" t-att-width="b.barW" t-att-height="b.inH" rx="3.5" t-att-fill="state.hovered === b.date ? '#FFFFFF' : 'rgba(255,255,255,0.95)'"/>
                            <rect t-if="b.outH > 0" t-att-x="b.outX" t-att-y="178 - b.outH" t-att-width="b.barW" t-att-height="b.outH" rx="3.5" t-att-fill="state.hovered === b.date ? '#FFC7B8' : 'rgba(255,170,150,0.92)'"/>
                            <rect t-if="b.inH === 0 and b.outH === 0" t-att-x="b.zeroX" y="174" t-att-width="b.zeroW" height="4" rx="2" fill="rgba(255,255,255,0.24)"/>
                        </g>
                    </g>
                </g>
                <g class="sf-v3-xaxis">
                    <text t-foreach="xTicks" t-as="tick" t-key="tick.date" t-att-x="tick.x" y="200" t-att-text-anchor="tick.anchor" t-esc="tick.label"/>
                </g>
            </svg>
        </div>
    `;

    setup() {
        this.state = useState({ hovered: null });
    }

    get currencySymbol() {
        const cur = this.props.currency || "PHP";
        return cur === "VND" ? "₫" : cur === "PHP" ? "₱" : cur + " ";
    }

    fmtCompact(value) {
        const sym = this.currencySymbol;
        const abs = Math.abs(value || 0);
        if (abs >= 1e9) return sym + (value / 1e9).toFixed(1) + "B";
        if (abs >= 1e6) return sym + (value / 1e6).toFixed(1) + "M";
        if (abs >= 1e3) return sym + (value / 1e3).toFixed(0) + "K";
        return sym + Math.round(value || 0);
    }

    fmtMoney(value) {
        const cur = this.props.currency || "PHP";
        const abs = Math.abs(value || 0);
        const formatted = new Intl.NumberFormat(cur === "VND" ? "vi-VN" : "en-PH", {
            minimumFractionDigits: cur === "VND" ? 0 : 0,
            maximumFractionDigits: cur === "VND" ? 0 : 0,
        }).format(abs);
        return (value < 0 ? "−" : "") + this.currencySymbol + formatted;
    }

    shortDate(iso) {
        if (!iso) return "";
        const d = new Date(iso + "T00:00:00Z");
        return new Intl.DateTimeFormat("en", { day: "2-digit", month: "short", timeZone: "UTC" }).format(d);
    }

    get series() {
        const raw = this.props.days || [];
        const byDate = new Map(raw.map(d => [d.date, { date: d.date, in_amount: Number(d.in_amount) || 0, out_amount: Number(d.out_amount) || 0 }]));
        if (this.props.dateFrom && this.props.dateTo) {
            const start = new Date(this.props.dateFrom + "T00:00:00Z");
            const end = new Date(this.props.dateTo + "T00:00:00Z");
            const diffDays = Math.round((end - start) / 86400000) + 1;
            if (diffDays > 0 && diffDays <= 35) {
                const full = [];
                const cursor = new Date(start);
                while (cursor <= end) {
                    const key = cursor.toISOString().slice(0, 10);
                    full.push(byDate.get(key) || { date: key, in_amount: 0, out_amount: 0 });
                    cursor.setUTCDate(cursor.getUTCDate() + 1);
                }
                return full;
            }
        }
        return raw.slice(-30).map(d => ({ date: d.date, in_amount: Number(d.in_amount) || 0, out_amount: Number(d.out_amount) || 0 }));
    }

    get maxVal() {
        const vals = this.series.flatMap(d => [d.in_amount, d.out_amount]);
        return Math.max(...vals, 1);
    }

    get yTop() { return this.fmtCompact(this.maxVal); }
    get yMid() { return this.fmtCompact(this.maxVal / 2); }

    get bars() {
        const list = this.series;
        if (!list.length) return [];
        const plotW = 544;
        const maxH = 152;
        const maxV = this.maxVal;
        const slotW = plotW / list.length;
        const pairGap = Math.max(1.5, Math.min(3, slotW * 0.10));
        const barW = Math.max(3, Math.min(11, (slotW * 0.72 - pairGap) / 2));
        const groupW = barW * 2 + pairGap;
        return list.map((d, i) => {
            const slotX = i * slotW;
            const center = slotX + slotW / 2;
            const inH = d.in_amount > 0 ? Math.max(5, Math.round((d.in_amount / maxV) * maxH)) : 0;
            const outH = d.out_amount > 0 ? Math.max(5, Math.round((d.out_amount / maxV) * maxH)) : 0;
            return {
                ...d,
                slotX: slotX.toFixed(2),
                slotW: slotW.toFixed(2),
                barW: barW.toFixed(2),
                inX: (center - groupW / 2).toFixed(2),
                outX: (center - groupW / 2 + barW + pairGap).toFixed(2),
                zeroX: (center - Math.min(10, groupW) / 2).toFixed(2),
                zeroW: Math.min(10, groupW).toFixed(2),
                inH,
                outH,
                shortDate: this.shortDate(d.date),
                inLabel: this.fmtMoney(d.in_amount),
                outLabel: this.fmtMoney(d.out_amount),
                netLabel: (d.in_amount - d.out_amount >= 0 ? "+" : "") + this.fmtMoney(d.in_amount - d.out_amount),
            };
        });
    }

    get xTicks() {
        const list = this.bars;
        if (!list.length) return [];
        const idxs = list.length <= 5
            ? list.map((_, i) => i)
            : [...new Set([0, Math.floor((list.length - 1) * 0.25), Math.floor((list.length - 1) * 0.5), Math.floor((list.length - 1) * 0.75), list.length - 1])];
        return idxs.map((idx, pos) => {
            const b = list[idx];
            const x = Number(b.slotX) + Number(b.slotW) / 2;
            return {
                date: b.date,
                x: pos === 0 ? Math.max(2, x) : pos === idxs.length - 1 ? Math.min(544, x) : x,
                anchor: pos === 0 ? "start" : pos === idxs.length - 1 ? "end" : "middle",
                label: b.shortDate,
            };
        });
    }

    get activeTip() {
        if (!this.state.hovered) return null;
        return this.bars.find(b => b.date === this.state.hovered) || null;
    }
}

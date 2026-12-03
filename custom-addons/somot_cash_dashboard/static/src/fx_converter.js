/** @odoo-module **/
import { Component, useState, onMounted, onWillUnmount } from "@odoo/owl";
import { Dropdown } from "@web/core/dropdown/dropdown";

const CACHE_KEY = "somot.fx.php-vnd.v1";
const ENDPOINT = "https://open.er-api.com/v6/latest/PHP";
const DAY = 86400000;
export function validFx(data) {
    return data?.result === "success" && data.base_code === "PHP"
        && Number.isFinite(data.rates?.VND) && data.rates.VND > 0
        && Number.isFinite(data.time_last_update_unix)
        && data.time_last_update_unix > 0;
}

export class FxConverter extends Component {
    static template = "somot_cash_dashboard.FxConverter";
    static components = { Dropdown };
    static props = {};
    setup() {
        this.state = useState({ data: null, loading: false, failed: false, amount: "1000", reverse: false });
        this.controller = null;
        onMounted(() => this.load());
        onWillUnmount(() => this.controller?.abort());
    }
    async load() {
        if (this.state.loading) return;
        let cached;
        try { cached = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { /* Storage is optional. */ }
        if (validFx(cached?.data)) {
            this.state.data = cached.data;
            if (cached.fetchedAt <= Date.now() && Date.now() - cached.fetchedAt < DAY && !this.stale) return;
        }
        this.state.loading = true;
        this.state.failed = false;
        this.controller = new AbortController();
        const timeout = setTimeout(() => this.controller.abort(), 6000);
        try {
            const response = await fetch(ENDPOINT, { signal: this.controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
            if (!response.ok) throw new Error("FX unavailable");
            const data = await response.json();
            if (!validFx(data) || data.time_last_update_unix * 1000 > Date.now() + DAY) throw new Error("Invalid FX response");
            this.state.data = data;
            try { localStorage.setItem(CACHE_KEY, JSON.stringify({ data, fetchedAt: Date.now() })); } catch { /* Private browsing may disable storage. */ }
        } catch { this.state.failed = true; }
        finally { clearTimeout(timeout); this.state.loading = false; }
    }
    get stale() { return this.state.data && Date.now() - this.state.data.time_last_update_unix * 1000 > DAY * 2; }
    get from() { return this.state.reverse ? "VND" : "PHP"; }
    get to() { return this.state.reverse ? "PHP" : "VND"; }
    get rate() { return this.state.data ? (this.state.reverse ? 1 / this.state.data.rates.VND : this.state.data.rates.VND) : null; }
    get pillLabel() {
        if (!this.rate) return this.state.loading ? "PHP / VND · Loading…" : "PHP / VND";
        return this.stale || this.state.failed ? "PHP / VND · Saved rate" : "1 PHP ≈ " + this.number(this.state.data.rates.VND, 2) + " ₫";
    }
    number(value, digits = 2) { return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value); }
    get result() {
        if (!this.rate) return "—";
        if (this.state.amount.trim() === "") return "—";
        const amount = Number(this.state.amount);
        return Number.isFinite(amount) && amount >= 0 && Number.isFinite(amount * this.rate)
            ? this.number(amount * this.rate, this.state.reverse ? 2 : 0) + " " + this.to : "—";
    }
    get updated() {
        return this.state.data ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(this.state.data.time_last_update_unix * 1000)) : "";
    }
    swap() { this.state.reverse = !this.state.reverse; }
}

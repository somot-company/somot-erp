import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
/** @odoo-module **/
import { Component, onWillStart, onMounted, onWillUnmount, useRef, useState, useExternalListener } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { DateTimePicker } from "@web/core/datetime/datetime_picker";
import { getCurrency } from "@web/core/currency";
import { formatMonetary } from "@web/views/fields/formatters";
import { ReconcileRenderer } from "@account_reconcile_oca/views/reconcile_kanban/reconcile_renderer.esm";

export class BankSidebar extends Component {
    static template = "somot_revenue_control.BankSidebar";
    static props = { controller: Object };
    static components = { DateTimePicker, Dropdown, DropdownItem };
    setup() {
        this.sidebarRef=useRef("bankFilters");
        useExternalListener(document,'click',ev=>{
            if(this.state.calendar&&!ev.target.closest?.('.somot-range-control,.somot-range-popover,.o_datetime_picker,.o_popover'))this.state.calendar=false;
        });
        useExternalListener(document,'keydown',ev=>{if(ev.key==='Escape')this.state.calendar=false;});

        onMounted(()=>{
            this.syncScrollHeader=()=>{
                const header=this.sidebarRef.el;
                const list=header?.closest('.o_account_reconcile_oca_selector');
                if(!header||!list)return;
                list.style.scrollPaddingTop=Math.ceil(header.getBoundingClientRect().height)+'px';
            };
            this.scrollHeaderObserver=new ResizeObserver(this.syncScrollHeader);
            this.scrollHeaderObserver.observe(this.sidebarRef.el);
            this.syncScrollHeader();
        });
        onWillUnmount(()=>this.scrollHeaderObserver?.disconnect());
        this.orm = useService("orm");
        this.action = useService("action");
        this.state = useState({ journals: [], journalId: 0, range: [false, false], draftRange: [false, false], calendar: false, rangeIndex: 0, busy: false });
        onWillStart(async () => {
            this.state.journals = await this.orm.searchRead("account.journal", [["type", "in", this.props.controller.props.context.somot_bank_entry ? ["bank"] : ["bank", "cash"]]], ["display_name", "current_statement_balance", "currency_id", "company_currency_id"], {order: "name"});
            const context = this.props.controller.props.context || {};
            const domain = this.props.controller.env.searchModel.domain;
            const bankTerm = domain.find(term => Array.isArray(term) && term[0] === "journal_id" && term[1] === "=");
            const id = bankTerm?.[2] || context.default_journal_id || (context.active_model === "account.journal" && context.active_id);
            this.state.journalId = this.state.journals.some(j => j.id === Number(id)) ? Number(id) : 0;
        });
    }
    get balance() {
        const banks = this.state.journalId ? this.state.journals.filter(j => j.id === this.state.journalId) : this.state.journals;
        const currencies = new Set(banks.map(j => (j.currency_id || j.company_currency_id)[0]));
        if (currencies.size !== 1) return banks.length ? "Multiple currencies" : "—";
        return formatMonetary(banks.reduce((total, j) => total + j.current_statement_balance, 0), {currencyId: [...currencies][0]});
    }
    get balanceLeading() {
        const banks = this.state.journalId ? this.state.journals.filter(j => j.id === this.state.journalId) : this.state.journals;
        const currencyIds = new Set(banks.map(j => (j.currency_id || j.company_currency_id)[0]));
        if (currencyIds.size !== 1) return this.balance;
        const currencyId = [...currencyIds][0];
        const symbol = getCurrency(currencyId)?.symbol || "";
        const value = banks.reduce((sum, j) => sum + j.current_statement_balance, 0);
        const amount = formatMonetary(Math.abs(value), {currencyId, noSymbol:true});
        return (value < 0 ? "−" : "") + symbol + "\u00a0" + amount;
    }
    get bankLabel(){return this.state.journals.find(j=>j.id===this.state.journalId)?.display_name || "All Available Banks";}
    get balanceCaption() {
        const journal = this.state.journals.find(j => j.id === this.state.journalId);
        return (journal?.display_name || "Available Journals") + " · Current Statement Balance";
    }
    get periodLabel() {
        const [start, end] = this.state.range;
        return start && end ? start.toFormat("MMM d") + " – " + end.toFormat("MMM d, yyyy") : "All dates";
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
        this.props.controller.somotSetPeriod({preventDefault() {}, target: {elements: {namedItem: name => ({value: (name === "periodStart" ? range[0] : range[1])?.toISODate?.() || "", setCustomValidity() {}})}, reportValidity() {}}});
        this.state.range = [...range];
        this.state.calendar = false;
    }
    async switchBank(event) {
        const id = Number(event.target.value);
        if (!id || id === this.state.journalId || this.state.busy) return;
        this.state.busy = true;
        try {
            const action = await this.orm.call("account.bank.statement.line", "action_somot_switch_bank", [id]);
            const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            // Never wrap an asynchronous Odoo action in a View Transition:
            // browser DOM-update deadlines can expire while RPC/assets load.
            await this.action.doAction(action);
            if (!reduceMotion) {
                document.querySelector(".o_account_reconcile_oca")?.animate(
                    [{opacity: 0.85}, {opacity: 1}], {duration: 140, easing: "ease-out"}
                );
            }
        } finally { this.state.busy = false; }
    }
}
ReconcileRenderer.components = {...ReconcileRenderer.components, BankSidebar};

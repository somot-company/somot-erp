const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const base = path.resolve(__dirname, "../../custom-addons/somot_purchase_workspace/static/src");
const source = fs.readFileSync(path.join(base, "purchase_workspace.js"), "utf8")
    .replace(/^import .*;$/gm, "").replace("export class", "class");
const ui = { isSmall: true };
const classes = new Set();
const observers = [];
const effects = [];
const listeners = new Map();
const refs = {};
const scroller = { overflowY: "auto" };
const nav = { inert: false };
let start, focus;
const sandbox = {
    Component: class {}, Dropdown: class {}, DropdownItem: class {}, SomotCalendarPicker: class {},
    SomotSelect: class {}, AnimatedAmount: class {}, user: { activeCompanies: [] },
    registry: { category: () => ({ add() {} }) },
    useService: name => name === "ui" ? ui : {},
    useState: value => value, useDateTimePicker() {},
    useRef: key => refs[key] = { el: null },
    useEffect: (run, deps) => effects.push({ run, deps }),
    onWillStart: fn => start = fn,
    dashboardMoney: value => value,
    getComputedStyle: node => node,
    window: {
        addEventListener: (name, fn) => listeners.set(name, fn),
        removeEventListener: name => listeners.delete(name),
        IntersectionObserver: class {
            constructor(callback, { root }) {
                assert.equal(root, scroller);
                this.emit = entry => callback([entry]);
                observers.push(this);
            }
            observe(target) { this.target = target; }
            disconnect() { this.disconnected = true; }
        },
    },
    document: {
        querySelectorAll: () => [nav],
        getElementById: id => ({ focus() { focus = id; } }),
        body: { classList: {
            add: name => classes.add(name),
            remove: (...names) => names.forEach(name => classes.delete(name)),
            toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
        } },
    },
};
const Workspace = vm.runInNewContext(source + "\nPurchaseWorkspace", sandbox);
const app = new Workspace();
app.setup();
const state = app.state;
function patch() {
    for (const effect of effects) {
        const next = effect.deps();
        if (effect.prev && next.every((v, i) => v === effect.prev[i])) continue;
        effect.cleanup?.();
        effect.prev = next;
        effect.cleanup = effect.run();
    }
}

async function test() {
    let finish;
    app.orm.call = () => new Promise(resolve => finish = resolve);
    assert.equal(start(), undefined);
    assert.equal(state.busy, true);
    const orders = Array.from({ length: 34 }, (_, id) => ({ id, name: "PO" + id, partnerName: "Vendor" }));
    finish({ orders });
    await new Promise(setImmediate);
    assert.equal(app.filteredTable.displayItems.length, 15);
    const main = refs.workspace.el = { parentElement: scroller, inert: false };
    refs["mobile-title"].el = refs["mobile-more"].el = { parentElement: main };
    patch();
    assert(classes.has("sm-ios-large-title"));
    observers[0].emit({ isIntersecting: false, boundingClientRect: { bottom: 8 }, rootBounds: { top: 9 } });
    assert(classes.has("sm-ios-title-collapsed"));
    observers[1].emit({ isIntersecting: true });
    assert.equal(app.filteredTable.displayItems.length, 30);
    assert.equal(app.filteredTable.firstRow, 1);
    app.showMore();
    assert.equal(app.filteredTable.displayItems.length, 34);
    app.setQuery("Vendor");
    assert.equal(app.filteredTable.displayItems.length, 15);
    app.toggleGroupBy("partnerName");
    app.expandAllGroups();
    assert.equal(app.filteredTable.displayItems[0].count, 34);
    app.clearGroupBy();

    const row = { state: "draft", stateLabel: "RFQ", isOverdue: true, receiptStatus: "partial",
        receiptLabel: "Partial", invoiceLabel: "Billed" };
    const label = changes => app.mobileStatus(app._decorateRow({ ...row, ...changes })).label;
    const tone = changes => app.mobileStatus(app._decorateRow({ ...row, ...changes })).tone;
    assert.equal(tone({}), "is-warn");
    assert.equal(tone({ state: "cancel" }), "is-danger");
    assert.equal(tone({ state: "purchase", isOverdue: false, receiptStatus: "pending" }), "is-info");
    assert.equal(app.mobileStatus({ state: "purchase", invoiceLabel: "Billed", invoiceTone: "is-brand" }).tone, "is-success");
    assert.equal(app.mobileStatus({ state: "purchase", invoiceLabel: "Nothing to bill" }).tone, "is-neutral");
    assert.equal(label({}), "RFQ");
    assert.equal(label({ state: "cancel", stateLabel: "Cancelled" }), "Cancelled");
    row.state = "purchase";
    assert.equal(label({}), "Overdue");
    row.isOverdue = false;
    assert.equal(label({}), "Partial");
    assert.equal(label({ receiptStatus: "pending", receiptLabel: "Waiting" }), "Waiting");
    row.receiptStatus = "full";
    assert.equal(label({}), "Billed");
    assert.equal(label({ invoiceLabel: "", stateLabel: "Purchased" }), "Purchased");
    const year = new Date().getFullYear();
    assert.equal(app.shortDate(year + "-12-31"), "31 Dec");
    assert.equal(app.shortDate((year - 1) + "-12-31"), "31 Dec " + (year - 1));
    for (const [index, key] of ["all", "rfq", "to_receive", "done", "to_bill", "cancel"].entries()) {
        app.setStatusTab(key);
        assert.equal(app.segmentIndex, index < 4 ? index : -1);
        assert.equal(app.mobileChips.length, index < 4 ? 0 : 1);
    }
    app.togglePreset("starred");
    app.addRuleForAttr("name");
    app.toggleGroupBy("partnerName");
    assert.equal(app.mobileChips.length, 4);
    for (const chip of app.mobileChips) chip.remove();
    assert.equal(app.mobileChips.length, 0);
    app.orm.call = async () => { throw Error("Refresh failed"); };
    await app.load();
    assert.equal(state.error, "Refresh failed");
    assert.equal(state.orders, orders);

    const event = { currentTarget: { isConnected: true, focus() { focus = "opener"; } } };
    app.openMobileSheet("filters", event);
    patch();
    assert(main.inert && nav.inert && classes.has("sm-ios-sheet-open"));
    assert.equal(focus, "sm-po-sheet-heading");
    listeners.get("keydown")({ key: "Escape" });
    patch();
    assert.equal(focus, "opener");
    assert(!main.inert && !nav.inert);
    state.selecting = true;
    app.showMore();
    patch();
    assert(classes.has("sm-ios-selecting"));
    ui.isSmall = false;
    patch();
    assert.equal(state.page, 1);
    assert.equal(state.query, "Vendor");
    assert.equal(classes.size, 0);
    assert(observers.every(o => o.disconnected));
    app.setPage(2);
    assert.equal(app.filteredTable.firstRow, 16);
    assert.equal(app.filteredTable.displayItems.length, 15);
    let blurred = false;
    refs["mobile-search"].el = { blur() { blurred = true; } };
    app.cancelSearch();
    assert(blurred && !state.query && !state.searching);
    const pending = Promise.resolve();
    app.load = () => pending;
    assert.equal(start(), pending);
    ui.isSmall = true;
    patch();
    app.openMobileSheet("overview", event);
    patch();
    effects.forEach(effect => effect.cleanup?.());
    assert(!main.inert && !nav.inert);
    assert.equal(classes.size, 0);
    assert.equal(listeners.size, 0);
    assert(observers.every(o => o.disconnected));
    console.log("Purchase mobile behaviour passed");
}
test().catch(error => { console.error(error); process.exitCode = 1; });

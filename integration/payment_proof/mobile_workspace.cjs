const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

module.exports = async function testMobile({ name, tabs, heading, checkStatus }) {
    const base = path.resolve(__dirname, "../../custom-addons");
    const stem = "somot_" + name + "_workspace/static/src/" + name + "_workspace";
    const theme = "somot_theme/static/src/mobile_workspace";
    const read = file => fs.readFileSync(path.join(base, file), "utf8");
    const source = [theme, stem].map(file => read(file + ".js")
        .replace(/^import .*;$/gm, "").replace("export class", "class")).join("\n");
    const markup = read(theme + ".xml");
    assert.match(markup, /t-if="!state.selecting" class="sm-ios-swipe-actions"/);
    const actions = markup.split('class="sm-ios-swipe-actions"')[1].split("</div>")[0];
    assert.doesNotMatch(actions, /confirm|runBulkAction/);
    assert.match(actions, /swipeAction\(ev, row.id, 'star'\)/);
    assert.match(actions, /swipeAction\(ev, row.id, 'select'\)/);
    assert.match(read(stem + ".xml"), /t-if="ui.isSmall" t-call="[^"]+"\/>\s*<t t-else="">/);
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
    const Workspace = vm.runInNewContext(source + "\n" + name[0].toUpperCase() + name.slice(1) + "Workspace", sandbox);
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


    assert.equal(app.mobileLabels.title.toLowerCase(), name);
    assert.equal(app.segments.map(s => s.key).join(), tabs.slice(0, 4).join());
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
    const first = { scrollLeft: 40 }, second = { scrollLeft: 80 };
    app.onSwipeScroll({ currentTarget: first });
    app.onSwipeScroll({ currentTarget: second });
    assert.equal(first.scrollLeft, 0);
    const swipe = { currentTarget: { closest: () => second } };
    const calls = [];
    app.orm.call = async (_, method) => { calls.push(method); return { starred: true }; };
    app.runBulkAction = () => assert.fail("Swipe must never run a bulk action");
    await app.swipeAction(swipe, 1, "star");
    assert.equal(second.scrollLeft, 0);
    assert.equal(orders[1].starred, true);
    assert.equal(state.page, 3);
    second.scrollLeft = 55;
    app.swipeAction(swipe, 1, "select");
    assert.equal(second.scrollLeft, 0);
    assert(state.selecting && app.isRowSelected(1));
    assert.equal(calls.length, 1);
    assert.match(calls[0], /toggle_star$/);
    app.finishSelection();
    app.setQuery("Vendor");
    assert.equal(app.filteredTable.displayItems.length, 15);
    app.toggleGroupBy("partnerName");
    app.expandAllGroups();
    assert.equal(app.filteredTable.displayItems[0].count, 34);
    app.clearGroupBy();

    checkStatus(app);
    const year = new Date().getFullYear();
    assert.equal(app.shortDate(year + "-12-31"), "31 Dec");
    assert.equal(app.shortDate((year - 1) + "-12-31"), "31 Dec " + (year - 1));
    for (const [index, key] of tabs.entries()) {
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
    state.customRules = [{ id: "rule-" + app.ruleSeq }];
    app.addRuleForAttr("name");
    assert.notEqual(state.customRules[0].id, state.customRules[1].id);
    state.customRules = [];
    app.addRuleForAttr("state");
    const rule = state.customRules[0];
    assert.equal(state.editingRuleId, null);
    app.togglePillValueMenu(rule.id);
    assert.equal(state.editingRuleId, rule.id);
    const options = app.getOptionsForField("state");
    app.toggleRuleValue(rule.id, options[1].value);
    assert.equal(state.customRules[0].values.length, 2);
    app.closeAllPopovers();
    state.customRules = [];
    const ranges = [];
    app.orm.call = async (_, method, ids, params) => {
        ranges.push(params.date_from);
        return { orders };
    };
    const loading = app.load();
    state.from = "2026-01-01";
    await loading;
    assert.deepEqual(ranges, [null, state.from]);
    state.from = "";
    app.orm.call = async () => { throw Error("Refresh failed"); };
    await app.load();
    assert.equal(state.error, "Refresh failed");
    assert.equal(state.orders, orders);

    const event = { currentTarget: { isConnected: true, focus() { focus = "opener"; } } };
    app.openMobileSheet("filters", event);
    patch();
    assert(main.inert && nav.inert && classes.has("sm-ios-sheet-open"));
    assert.equal(focus, heading);
    listeners.get("keydown")({ key: "Escape" });
    patch();
    assert.equal(focus, "opener");
    assert(!main.inert && !nav.inert);
    refs["mobile-search"].el = { focus() { focus = "search"; }, scrollIntoView() {} };
    listeners.get("keydown")({ key: "/", preventDefault() {} });
    assert.equal(focus, "search");
    app.openMobileSheet("overview", event);
    patch();
    app.setStatusTab(tabs[1]);
    patch();
    assert(!state.mobileSheet && !main.inert && !nav.inert);
    app.setStatusTab("all");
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
    console.log(name + " mobile behaviour passed");
};

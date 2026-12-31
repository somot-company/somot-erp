/** @odoo-module **/
import { Component, onWillStart, useEffect, useRef, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";

export class MobileWorkspace extends Component {
    setupMobileWorkspace() {
        this.ui = useState(useService("ui"));
        this.workspace = useRef("workspace");
        this.mobileSearch = useRef("mobile-search");
        this.mobileTitle = useRef("mobile-title");
        this.more = useRef("mobile-more");
        this.ruleSeq = 1;
        Object.assign(this.state, { mobileSheet: "", selecting: false, searching: false });

        useEffect(
            () => {
                const onKey = (ev) => {
                    if (this.state.mobileSheet) {
                        if (ev.key === "Escape") this.closeMobileSheet();
                        return;
                    }
                    if (ev.key === "Escape") {
                        if (this.state.editingRuleId || this.state.filterPopoverOpen) {
                            this.closeAllPopovers();
                            return;
                        }
                    }
                    if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey || this.state.selectedId) return;
                    const t = ev.target;
                    if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
                    const el = this.ui.isSmall ? this.mobileSearch.el : this.searchInputRef.el;
                    if (!el) return;
                    ev.preventDefault();
                    el.focus();
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                };
                window.addEventListener("keydown", onKey);
                return () => window.removeEventListener("keydown", onKey);
            },
            () => [],
        );

        useEffect(() => {
            if (!this.ui.isSmall) return;
            const classes = document.body.classList;
            classes.add("sm-ios-large-title");
            this.closeAllPopovers();
            this.state.selecting = this.state.selectedIds.length > 0;
            const stop = this.observeMobile(this.mobileTitle.el, (entry) => {
                classes.toggle("sm-ios-title-collapsed", !entry.isIntersecting &&
                    entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0));
            });
            return () => {
                stop();
                classes.remove("sm-ios-large-title", "sm-ios-title-collapsed", "sm-ios-selecting", "sm-ios-sheet-open");
                if (!this.ui.isSmall) {
                    this.state.page = 1;
                    this.state.searching = this.state.selecting = false;
                    this.closeMobileSheet();
                }
            };
        }, () => [this.ui.isSmall]);

        useEffect(() => {
            if (this.ui.isSmall) document.body.classList.toggle("sm-ios-selecting", this.state.selecting);
        }, () => [this.ui.isSmall, this.state.selecting]);

        useEffect(() => {
            if (!this.ui.isSmall || this.state.mobileSheet) return;
            return this.observeMobile(this.more.el, (entry) => {
                if (entry.isIntersecting) this.showMore();
            });
        }, () => [this.ui.isSmall, this.more.el, this.state.page, this.state.mobileSheet]);

        useEffect(() => {
            if (!this.ui.isSmall || !this.state.mobileSheet) return;
            const opener = this.mobileOpener;
            const body = document.body;
            // Keep Odoo's overlay container interactive for calendars and dropdowns.
            const background = [this.workspace.el, ...document.querySelectorAll(".o_main_navbar, .sm-mobile-dock, .sm-ios-bulk")]
                .filter((node) => node && !node.inert);
            body.classList.add("sm-ios-sheet-open");
            background.forEach((node) => node.inert = true);
            document.getElementById(this.mobileLabels.headingId)?.focus({ preventScroll: true });
            return () => {
                background.forEach((node) => node.inert = false);
                body.classList.remove("sm-ios-sheet-open");
                if (opener?.isConnected) opener.focus({ preventScroll: true });
                this.mobileOpener = null;
            };
        }, () => [this.ui.isSmall, this.state.mobileSheet]);

        onWillStart(() => {
            if (this.ui.isSmall) void this.load();
            else return this.load();
        });
    }

    observeMobile(target, callback) {
        if (!target || !window.IntersectionObserver) return () => {};
        let root = target.parentElement;
        while (root && root !== document.body && !/^(auto|scroll|overlay)$/.test(getComputedStyle(root).overflowY)) {
            root = root.parentElement;
        }
        let active = true;
        const observer = new window.IntersectionObserver((entries) => {
            if (active && this.ui.isSmall) callback(entries[entries.length - 1]);
        }, {
            root: root === document.body ? null : root,
            // The page runs under the top bar, so content is hidden once it passes this padding.
            rootMargin: `-${(root && parseFloat(getComputedStyle(root).paddingTop)) || 0}px 0px 0px`,
        });
        observer.observe(target);
        return () => {
            active = false;
            observer.disconnect();
        };
    }

    showMore() {
        const { page, pageCount } = this.filteredTable;
        if (page < pageCount) this.setPage(page + 1);
    }

    openMobileSheet(name, event) {
        this.mobileOpener = event.currentTarget;
        this.state.mobileSheet = name;
    }

    closeMobileSheet() {
        this.state.mobileSheet = "";
        this.closeAllPopovers();
    }

    mobileAction(action) {
        this.closeMobileSheet();
        if (action === "select") this.state.selecting = true;
        if (action === "refresh") return this.load();
        if (action === "export") return this.exportCsv();
        if (action === "list") return this.openNativeList();
    }

    finishSelection() {
        this.clearSelection();
        this.state.selecting = false;
    }

    cancelSearch() {
        this.setQuery("");
        this.mobileSearch.el?.blur();
        this.state.searching = false;
    }

    clearMobileFilters() {
        this.clearFilters();
        return this.clearDateRange();
    }

    get segmentIndex() {
        return this.segments.findIndex((item) => item.key === this.state.statusTab);
    }

    get mobileChips() {
        const chips = [];
        if (this.segmentIndex < 0) {
            chips.push({ key: "status", label: this.statusTabs.find((tab) => tab.key === this.state.statusTab)?.label,
                remove: () => this.setStatusTab("all") });
        }
        if (this.state.from || this.state.to) {
            chips.push({ key: "dates", label: this.rangeLabel, remove: () => this.clearDateRange() });
        }
        for (const preset of this.activePresetPills) {
            chips.push({ ...preset, remove: () => this.togglePreset(preset.key) });
        }
        for (const rule of this.decoratedRules) {
            const value = rule.valuePills.map((item) => item.label).join(", ") || rule.scalarDisplay;
            chips.push({ key: "rule-" + rule.id, label: [rule.fieldLabel, rule.opDisplay, value].join(" "),
                remove: () => this.removeCustomRule(rule.id) });
        }
        for (const key of this.state.groupBy) {
            chips.push({ key: "group-" + key, label: "By " + this.groupOptions.find((g) => g.key === key)?.label,
                remove: () => this.toggleGroupBy(key) });
        }
        return chips;
    }

    shortDate(iso) {
        if (!iso) return "—";
        const date = new Date(iso.slice(0, 10) + "T00:00:00");
        if (Number.isNaN(date.getTime())) return iso;
        return date.toLocaleDateString("en-GB", {
            day: "numeric", month: "short", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
        });
    }

    setStatusTab(tab) {
        if (this.state.mobileSheet === "overview") this.closeMobileSheet();
        this.state.statusTab = this.state.statusTab === tab && tab !== "all" ? "all" : tab;
        this.state.activeViewId = null;
        this.state.activeViewEdited = false;
        this.state.page = 1;
    }

    setQuery(val) {
        this.state.query = val;
        this.state.page = 1;
    }

    onSwipeScroll(event) {
        const row = event.currentTarget;
        if (!row.scrollLeft) return;
        if (this.openSwipe && this.openSwipe !== row) this.openSwipe.scrollLeft = 0;
        this.openSwipe = row;
    }

    swipeAction(event, id, action) {
        event.currentTarget.closest(".sm-ios-swipe").scrollLeft = 0;
        this.openSwipe = null;
        if (action === "star") return this.toggleStar(id);
        if (action === "select") {
            this.state.selecting = true;
            if (!this.isRowSelected(id)) this.toggleRowSelection(id);
        }
    }

    addRuleForAttr(fieldKey) {
        const def = this.getAttrDef(fieldKey);
        const ops = this.getOperatorsForField(fieldKey);
        const id = this.nextRuleId();
        const opts = def.type === "multiselect" ? this.getOptionsForField(fieldKey) : [];
        const newRule = {
            id,
            field: def.key,
            type: def.type,
            op: ops[0].key,
            values: opts.length ? [opts[0].value] : [],
            value: "",
        };
        this.state.customRules = [...this.state.customRules, newRule];
        this.state.attrPickerOpen = false;
        this.state.attrQuery = "";
        this._markEdited();
        this.state.page = 1;
        if (def.type === "multiselect" && !this.state.filterPopoverOpen && !this.ui.isSmall) {
            this.state.editingRuleId = id;
            this.state.pillValQuery = "";
        }
    }

    get selectionSummary() {
        const ids = new Set(this.state.selectedIds);
        if (!ids.size) return null;
        const selected = (this.state.orders || []).filter((o) => ids.has(o.id));
        const total = selected.reduce((s, o) => s + Number(o.amountTotal || 0), 0);
        const confirmable = selected.filter((o) => ["draft", "sent"].includes(o.state)).length;
        return {
            count: selected.length,
            confirmable,
            totalDisplay: this.fmtMoney(total, this.state.currency),
            orders: selected,
        };
    }

    toggleRowSelection(id) {
        const cur = this.state.selectedIds;
        this.state.selectedIds = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    }

    toggleSelectAllVisible() {
        const vis = this.filteredTable.visibleRowIds;
        if (!vis.length) return;
        if (this.filteredTable.allVisibleSelected) {
            const visSet = new Set(vis);
            this.state.selectedIds = this.state.selectedIds.filter((id) => !visSet.has(id));
        } else {
            const merged = new Set([...this.state.selectedIds, ...vis]);
            this.state.selectedIds = [...merged];
        }
    }

    clearSelection() {
        this.state.selectedIds = [];
    }

    isRowSelected(id) {
        return this.state.selectedIds.includes(id);
    }

    nextRuleId() {
        let id;
        do {
            id = `rule-${this.ruleSeq++}`;
        } while (this.state.customRules.some((rule) => rule.id === id));
        return id;
    }

    async load() {
        if (this.state.busy) return;
        const { from, to } = this.state;
        const phone = this.ui.isSmall;
        await this.loadOverview();
        if (phone && (from !== this.state.from || to !== this.state.to)) return this.load();
    }

    tablePage(sorted, isGrouped) {
        let displayItems = [];
        let visibleRowIds = [];
        let page = 1;
        let pageCount = 1;
        let firstRow = sorted.length ? 1 : 0;
        let lastRow = sorted.length;

        if (isGrouped) {
            const decorated = sorted.map((o) => this._decorateRow(o));
            displayItems = this._buildGroupedItems(decorated, this.state.groupBy);
            if (this.ui.isSmall) {
                pageCount = Math.max(1, Math.ceil(displayItems.length / 15));
                page = Math.min(this.state.page, pageCount);
                displayItems = displayItems.slice(0, page * 15);
            }
            visibleRowIds = displayItems.filter((it) => !it.isGroup).map((it) => it.id);
        } else {
            const pageSize = 15;
            pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
            page = Math.min(Math.max(1, this.state.page || 1), pageCount);
            const start = this.ui.isSmall ? 0 : (page - 1) * pageSize;
            const pageSlice = sorted.slice(start, page * pageSize).map((o) => this._decorateRow(o));
            displayItems = pageSlice;
            visibleRowIds = pageSlice.map((it) => it.id);
            firstRow = sorted.length ? start + 1 : 0;
            lastRow = Math.min(start + pageSlice.length, sorted.length);
        }

        return { displayItems, visibleRowIds, page, pageCount, firstRow, lastRow };
    }
}

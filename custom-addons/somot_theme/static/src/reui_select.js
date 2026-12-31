/** @odoo-module **/

import { hasTouch } from "@web/core/browser/feature_detection";
import { Component, useRef, useState } from "@odoo/owl";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";

/**
 * Unified ReUI Luma Select Component (replaces raw browser <select> inside popups,
 * modals, filter builders & workspace headers).
 * Automatically uses the Step 1 Master Popup CSS (.sm-luma-menu.sm-sel-menu)
 * and teleports above parent modals/popovers via Odoo's Dropdown service.
 */
export class SomotSelect extends Component {
    static template = "somot_theme.SomotSelect";
    static components = { Dropdown };
    static props = {
        value: { type: [String, Number, Boolean], optional: true },
        options: { type: Array },
        placeholder: { type: String, optional: true },
        ariaLabel: { type: String, optional: true },
        title: { type: String, optional: true },
        triggerClass: { type: String, optional: true },
        menuClass: { type: String, optional: true },
        position: { type: String, optional: true },
        searchable: { type: Boolean, optional: true },
        searchPlaceholder: { type: String, optional: true },
        disabled: { type: Boolean, optional: true },
        onChange: { type: Function },
    };

    get showPickerHeader() {
        return this.env.isSmall && hasTouch() && document.body.classList.contains("somot-shell-active");
    }

    setup() {
        this.searchRef = useRef("searchInput");
        this.listRef = useRef("optList");
        this.state = useState({ query: "" });
        this.dropdown = useDropdownState({
            onOpen: () => {
                this.state.query = "";
                requestAnimationFrame(() => {
                    if (!(this.env.isSmall && document.body.classList.contains("somot-shell-active")) && this.showSearch && this.searchRef.el) {
                        this.searchRef.el.focus();
                    }
                    const activeEl = this.listRef.el?.querySelector(".sm-sel-opt.is-selected");
                    if (activeEl && activeEl.scrollIntoView) {
                        activeEl.scrollIntoView({ block: "nearest" });
                    }
                });
            },
        });
    }

    get normalizedOptions() {
        const raw = Array.isArray(this.props.options) ? this.props.options : [];
        return raw.map((item, idx) => {
            if (item && typeof item === "object") {
                const val = item.value !== undefined ? item.value : (item.key !== undefined ? item.key : item.id);
                return {
                    key: String(item.key !== undefined ? item.key : (val !== undefined ? val : idx)),
                    value: val,
                    label: String(item.label !== undefined ? item.label : (item.name !== undefined ? item.name : val ?? "")),
                    hint: item.hint ? String(item.hint) : "",
                };
            }
            return { key: `${idx}_${String(item)}`, value: item, label: String(item), hint: "" };
        });
    }

    get showSearch() {
        if (typeof this.props.searchable === "boolean") return this.props.searchable;
        return this.normalizedOptions.length >= 8;
    }

    get filteredOptions() {
        const q = (this.state.query || "").trim().toLowerCase();
        if (!q) return this.normalizedOptions;
        return this.normalizedOptions.filter(
            (o) => o.label.toLowerCase().includes(q) || (o.hint && o.hint.toLowerCase().includes(q))
        );
    }

    get selectedOption() {
        const cur = this.props.value;
        return this.normalizedOptions.find((o) => String(o.value ?? "") === String(cur ?? "")) || null;
    }

    get displayLabel() {
        if (this.selectedOption) return this.selectedOption.label;
        return this.props.placeholder || "Select…";
    }

    get isPlaceholder() {
        return !this.selectedOption;
    }

    get computedMenuClass() {
        return `sm-luma-menu sm-sel-menu ${this.props.menuClass || ""}`.trim();
    }

    isOptionSelected(opt) {
        return String(opt.value ?? "") === String(this.props.value ?? "");
    }

    noop() {}

    onSearchInput(ev) {
        this.state.query = ev.target.value;
    }

    onSearchKeydown(ev) {
        if (ev.key === "Enter") {
            ev.preventDefault();
            const first = this.filteredOptions[0];
            if (first) this.selectOption(first);
        }
    }

    selectOption(opt) {
        this.props.onChange(opt.value);
        this.dropdown.close();
    }
}

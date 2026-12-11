/** @odoo-module **/

import { onMounted, onPatched, onWillUnmount } from "@odoo/owl";
import { localization } from "@web/core/l10n/localization";
import { patch } from "@web/core/utils/patch";
import { registry } from "@web/core/registry";
import { ListRenderer } from "@web/views/list/list_renderer";
import { parseFloat as parseAmount, parseInteger } from "@web/views/fields/parsers";

const redraw = new WeakMap();
const lists = new WeakMap();
const sessions = new WeakMap();
const busy = new WeakSet();
const numeric = ["integer", "float", "monetary"];
const plain = [...numeric, "char", "text"];
const fieldSelector = 'input:not([type]), input[type=text], input[type=number], textarea';
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

patch(ListRenderer.prototype, {
    setup() {
        super.setup(...arguments);
        let table;
        const register = () => {
            if (table !== this.tableRef.el) {
                lists.delete(table);
                table = this.tableRef.el;
                if (table) lists.set(table, this);
            }
        };
        onMounted(register);
        onPatched(() => { register(); redraw.get(this)?.(); });
        onWillUnmount(() => lists.delete(table));
    },
});

function sheet(target) {
    const cell = target.closest?.("td");
    const table = cell?.closest("table");
    if (!table || !cell.offsetWidth || target.closest("[role=combobox],.o-autocomplete,.o_datetime_input,.o_input_dropdown")) return;
    const renderer = lists.get(table);
    const row = cell.parentElement;
    if (!renderer) {
        if (!target.matches("input.somot-entry-qty:enabled:not([readonly])")) return;
        const rows = Array.from(row.parentElement.rows).filter(r => r.querySelector(".somot-entry-qty"));
        return { table, rows, i: rows.indexOf(row), name: cell.cellIndex, input: target };
    }
    const list = renderer.props.list;
    if (!row.matches(".o_data_row") || list.selection?.length || list.model.useSampleModel) return;
    const rows = list.records;
    const i = rows.findIndex(r => String(r.id) === row.dataset.id);
    const name = cell.getAttribute("name");
    if (i < 0 || !name || !plain.includes(rows[i].fields[name]?.type)) return;
    const input = target.matches(fieldSelector) ? target : null;
    if ((!input && target !== cell) || input?.disabled || input?.readOnly) return;
    const grid = { renderer, table, rows, i, name, input, cell };
    if (columns(grid, i).some(c => c.name === name)) return grid;
}

function columns(g, i) {
    const row = g.rows[i];
    if (!row) return [];
    const r = g.renderer;
    if (!r) {
        return Array.from(row.cells).flatMap(cell => {
            const input = cell.querySelector("input.somot-entry-qty:enabled:not([readonly])");
            return input && input.offsetWidth ? [{ name: cell.cellIndex, type: "float", input }] : [];
        });
    }
    if (!r.isInlineEditable(row) || (r.canEditRow && !r.canEditRow(row)) || row.data.display_type &&
        ["line_note", "line_section", "line_subsection"].includes(row.data.display_type)) return [];
    return r.getColumns(row).flatMap(col => {
        const type = row.fields[col.name]?.type;
        if (col.type !== "field" || !(col.name in row.data) || !plain.includes(type) ||
            r.isCellReadonly(col, row) || r.evalInvisible(col.invisible, row) ||
            ["float_time", "percentage", "handle", "html", "url", "email", "phone", "password"].includes(col.widget)) return [];
        return [{ name: col.name, type, col }];
    });
}

function begin(input) {
    sessions.set(input, { original: input.value, caret: false });
    input.select();
}

function replace(input, value) {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
}

function stop(ev) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
}

function neighbour(g, key, shift) {
    const step = shift || key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
    const horizontal = key === "ArrowRight" || key === "ArrowLeft";
    if (horizontal) {
        const cols = columns(g, g.i);
        const col = cols[cols.findIndex(c => c.name === g.name) + step];
        if (col) return [g.i, col];
    } else {
        for (let i = g.i + step; g.rows[i]; i += step) {
            const col = columns(g, i).find(c => c.name === g.name);
            if (col) return [i, col];
        }
    }
}

async function go(g, [i, col], typed) {
    const r = g.renderer;
    if (!r) {
        col.input.focus();
        col.input.scrollIntoView({ block: "nearest", inline: "nearest" });
        return col.input;
    }
    const row = g.rows[i];
    if (r.editedRecord !== row) {
        if (!(await r.props.list.enterEditMode(row))) throw Error("Check this row before continuing.");
        r.cellToFocus = { record: row, column: col.col };
        await frame();
    }
    const selector = 'tr.o_selected_row[data-id="' + CSS.escape(row.id) + '"] td[name="' + CSS.escape(col.name) + '"]';
    for (let n = 0; n < 20 && g.table.isConnected && !g.table.querySelector(selector); n++) await frame();
    if (!g.table.isConnected || r.editedRecord !== row) throw Error("Check the selected row.");
    const cell = g.table.querySelector(selector);
    const input = cell?.querySelector(fieldSelector);
    if (!input || input.disabled || input.readOnly) throw Error("This field needs manual editing.");
    input.focus();
    input.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (typed !== undefined) replace(input, typed);
    return input;
}


// Snapshot field names and row identities before changing anything. In particular,
// filters can remove a count row as soon as its first value changes.
function plan(g, values) {
    const first = columns(g, g.i);
    const start = first.findIndex(c => c.name === g.name);
    const numbers = numeric.includes(first[start]?.type);
    const targets = first.slice(start).filter(c => !numbers || numeric.includes(c.type));
    if (!values.length || values[0].length > targets.length ||
        values.some(row => row.length !== values[0].length)) {
        throw Error("Check the number of columns. Numeric paste skips units and dropdowns.");
    }
    const jobs = [];
    let i = g.i;
    for (const row of values) {
        while (g.rows[i] && (g.renderer ? ["line_note", "line_section", "line_subsection"].includes(g.rows[i].data.display_type) : false)) i++;
        const cols = columns(g, i);
        const items = [];
        for (let j = 0; j < row.length; j++) {
            const raw = row[j];
            if (!raw.trim()) continue; // empty clipboard cells never zero an existing count
            const col = cols.find(c => c.name === targets[j].name);
            if (!col || col.type !== targets[j].type) throw Error("Paste would cross a locked cell or the end of the table.");
            let value = raw;
            if (numeric.includes(col.type)) {
                try {
                    value = col.type === "integer" ? parseInteger(raw.trim()) : parseAmount(raw.trim());
                    if (!Number.isFinite(value) || (col.input && value < 0)) throw Error();
                } catch {
                    throw Error("Invalid number at clipboard row " + (i - g.i + 1) + ", column " + (j + 1));
                }
            }
            items.push({ col, value });
        }
        if (items.length) jobs.push({ row: g.rows[i], items });
        i++;
    }
    return jobs;
}

async function paste(g, jobs) {
    if (!g.renderer) {
        for (const { items } of jobs) {
            for (const { col, value } of items) {
                replace(col.input, value);
                col.input.dispatchEvent(new Event("change", { bubbles: true }));
                if (document.activeElement === col.input) begin(col.input);
            }
        }
        return;
    }
    const r = g.renderer;
    const list = r.props.list;
    let done = 0;
    for (const { row, items } of jobs) {
        if (!g.table.isConnected || !list.records.includes(row) ||
            (r.editedRecord !== row && !(await list.enterEditMode(row)))) {
            throw Error("Paste stopped after " + done + " rows. Check the current row.");
        }
        const cols = columns(g, g.rows.indexOf(row));
        if (items.some(({ col }) => !cols.some(c => c.name === col.name))) {
            throw Error("A field became locked. Paste stopped after " + done + " rows.");
        }
        r.cellToFocus = { record: row, column: items[0].col.col };
        await row.update(Object.fromEntries(items.map(({ col, value }) => [col.name, value])));
        done++;
    }
    await frame();
    if (jobs.length && g.table.isConnected) {
        const last = jobs.at(-1);
        if (r.editedRecord === last.row) r.focusCell(last.items[0].col.col);
    }
}

function above(g) {
    const target = neighbour(g, "ArrowUp", false);
    if (!target) throw Error("No editable cell above.");
    const [i, col] = target;
    return col.input ? col.input.value : g.rows[i].data[col.name];
}

// Keep edits outside Owl's field widgets until the native onchange queue catches up.
// The record identity (not its visible row number) owns each pending value.
function installDeferredEntry(warn, navigate) {
    let grid, editor, idle, deadline, running;
    const pending = new Map();
    const cellFor = (row, name) => grid.table.querySelector(
        'tr[data-id="' + CSS.escape(row.id) + '"] td[name="' + CSS.escape(name) + '"]'
    );
    const numericGrid = g => g?.renderer && numeric.includes(g.rows[g.i].fields[g.name]?.type)
        && !busy.has(g.table);
    const queue = () => {
        clearTimeout(idle);
        idle = setTimeout(background, 1200);
        deadline ??= setTimeout(background, 6000);
    };
    // Preview only simple, untaxed lines. Never write an estimate to a record.
    function preview(row, fields) {
        const d = row.data;
        const qty = ["product_qty", "product_uom_qty", "quantity"].find(k => k in d);
        if (!qty || !("price_unit" in d) || !("price_subtotal" in d) ||
            d.tax_ids?.count || d.tax_id?.count || d.somot_supplier_line_rounding ||
            fields.has("price_subtotal") || fields.has("somot_supplier_line_total")) return;
        const total = get => get(qty) * get("price_unit") * (1 - (get("discount") || 0) / 100);
        if (Math.abs(total(k => d[k]) - d.price_subtotal) > .005) return;
        const td = cellFor(row, "price_subtotal");
        if (!td) return;
        try {
            const amount = total(k => fields.has(k) ? parse(row, k, fields.get(k).raw) : d[k]);
            if (Number.isFinite(amount)) td.setAttribute("data-xl-value", "≈ " + format(amount.toFixed(2)));
        } catch { /* incomplete input */ }
    }
    function paint() {
        if (!grid) return;
        grid.table.querySelectorAll("[data-xl-value]").forEach(td => td.removeAttribute("data-xl-value"));
        for (const [row, fields] of pending) {
            preview(row, fields);
            for (const [name, edit] of fields) cellFor(row, name)?.setAttribute("data-xl-value", edit.raw);
        }
        if (editor) {
            const td = cellFor(editor.row, editor.name);
            if (td && editor.input.parentNode !== td) {
                td.append(editor.input);
                editor.input.focus({ preventScroll: true });
            }
        }
    }
    function stage(row, name, raw) {
        if (!pending.size && grid.renderer.props.list._parent) row.model.bus.trigger("FIELD_IS_DIRTY", true);
        if (!pending.has(row)) pending.set(row, new Map());
        pending.get(row).set(name, { raw });
        if (editor?.row === row) preview(row, pending.get(row));
        queue();
    }
    function parse(row, name, raw) {
        if (!raw.trim()) return 0;
        const value = row.fields[name].type === "integer" ? parseInteger(raw) : parseAmount(raw);
        if (!Number.isFinite(value)) throw Error("Check the number in " + name);
        return value;
    }
    async function send() {
        if (!navigator.onLine) throw Error("Offline. Keep this tab open. Changes will retry when online.");
        const list = grid.renderer.props.list;
        const batch = Array.from(pending, ([row, edits]) => [row, [...edits]]);
        for (const [row, edits] of batch) {
            const changes = {};
            const fields = pending.get(row);
            const i = list.records.indexOf(row);
            if (i < 0 || !grid.table.isConnected) throw Error("Row changed. Check unsaved entries.");
            const cols = columns({ ...grid, rows: list.records }, i);
            for (const [name, edit] of edits) {
                if (fields.get(name) !== edit) continue;
                if (!cols.some(c => c.name === name)) throw Error("Field locked: " + name);
                changes[name] = parse(row, name, edit.raw.trim());
            }
            if (!Object.keys(changes).length) continue;
            // Standalone lists save on leaving a row. Embedded lines belong to
            // their form and must never be posted or saved independently.
            if (!list._parent && !await list.enterEditMode(row)) throw Error("Check the current row.");
            await row.update(changes);
            if (!list._parent && !await list.leaveEditMode()) throw Error("Check this row before saving.");
            for (const [name, edit] of edits) {
                if (fields.get(name) === edit) fields.delete(name);
            }
            if (!fields.size) pending.delete(row);
            if (!pending.size && list._parent) row.model.bus.trigger("FIELD_IS_DIRTY", false);
            paint();
        }
    }
    async function flush() {
        clearTimeout(idle);
        clearTimeout(deadline);
        deadline = null;
        while (pending.size || running) {
            if (!running) running = send().finally(() => { running = null; });
            await running;
        }
    }
    const report = e => warn(e.data?.message || e.message || "Changes pending. Check the connection and retry.");
    function background() {
        flush().catch(report);
    }
    function check() {
        if (editor && pending.get(editor.row)?.has(editor.name)) {
            parse(editor.row, editor.name, editor.input.value.trim());
        }
    }
    function close() {
        if (!editor) return;
        const { input } = editor;
        editor = null;
        input.remove();
        paint();
    }
    function format(value) {
        return String(value).replace(".", localization.decimalPoint);
    }
    function read(row, name) {
        return pending.get(row)?.get(name)?.raw ?? format(row.data[name] ?? "");
    }
    function open(g, i, name) {
        const row = g.rows[i];
        const td = cellFor(row, name);
        if (!td) throw Error("Cell unavailable.");
        close();
        const input = document.createElement("input");
        input.className = "o_input somot_xl_editor";
        input.inputMode = "decimal";
        input.setAttribute("aria-label", row.fields[name].string || name);
        input.value = read(row, name);
        editor = { row, name, input, original: input.value };
        input.addEventListener("input", () => stage(row, name, input.value));
        input.addEventListener("dblclick", () => { editor.caret = true; });
        td.append(input);
        td.scrollIntoView({ block: "nearest", inline: "nearest" });
        input.focus({ preventScroll: true });
        input.select();
    }
    function attach(g) {
        if (grid?.table === g.table) return;
        if (pending.size || running) throw Error("Finish the previous edit first.");
        if (grid) {
            grid.renderer.props.list.model.bus.removeEventListener("NEED_LOCAL_CHANGES", collect);
            redraw.delete(grid.renderer);
        }
        grid = g;
        const list = g.renderer.props.list;
        if (list._parent) list.model.bus.addEventListener("NEED_LOCAL_CHANGES", collect);
        redraw.set(g.renderer, paint);
    }
    function collect(ev) {
        if (pending.size || running) ev.detail.proms.push(flush());
    }
    window.addEventListener("online", background);
    window.addEventListener("beforeunload", ev => {
        if (pending.size || running) {
            ev.preventDefault();
            ev.returnValue = "";
        }
    });
    let leaving = false;
    document.addEventListener("click", ev => {
        if (!editor && !pending.size && !running) return;
        if (ev.target.closest(".o_dialog") && !grid.table.closest(".o_dialog")) return;
        if (ev.target === editor?.input || ev.target.closest(".o_notification_manager")) return;
        const g = sheet(ev.target.closest("td") || ev.target);
        if (numericGrid(g) && g.table === grid.table && !ev.target.closest("button,a")) {
            stop(ev);
            try { open(g, g.i, g.name); } catch (e) { report(e); }
            return;
        }
        if (!pending.size && !running) return close();
        stop(ev);
        if (leaving) return;
        leaving = true;
        const target = ev.target.closest("button,a") || ev.target;
        flush().then(() => {
            close();
            if (target.isConnected) target.click();
            else warn("Entries updated. Please repeat the last action.");
        }).catch(report).finally(() => { leaving = false; });
    }, true);
    document.addEventListener("paste", ev => {
        const g = sheet(ev.target);
        if (!numericGrid(g)) return;
        const text = ev.clipboardData?.getData("text/plain")?.replace(/\r\n?/g, "\n").replace(/\n$/, "");
        if (!text || !/[\n\t]/.test(text)) return;
        stop(ev);
        try {
            const jobs = plan(g, text.split("\n").map(line => line.split("\t")));
            attach(g);
            for (const { row, items } of jobs) {
                for (const { col, value } of items) stage(row, col.name, format(value));
            }
            paint();
            open(g, g.i, g.name);
        } catch (e) { report(e); }
    }, true);
    document.addEventListener("keydown", ev => {
        if (ev.isComposing || ev.altKey || ev.defaultPrevented) return;
        const g = sheet(ev.target);
        if (!numericGrid(g)) return;
        const key = ev.key;
        const command = ev.ctrlKey || ev.metaKey;
        const active = ev.target === editor?.input;
        if (!active) {
            if (command || !g.input || sessions.get(g.input)?.caret ||
                !(key === "Delete" || key === "Backspace" || /^[0-9.,+-]$/.test(key))) return;
            if (sessions.get(g.input)?.original !== g.input.value) return;
            stop(ev);
            try {
                attach(g);
                open(g, g.i, g.name);
                replace(editor.input, key.length === 1 ? key : "");
            } catch (e) { report(e); }
            return;
        }
        const { input, name } = editor;
        if (command && key.toLowerCase() !== "d") return;
        ev.stopImmediatePropagation();
        try {
            if (command) {
                ev.preventDefault();
                const target = neighbour(g, "ArrowUp", false);
                if (target) replace(input, read(g.rows[target[0]], name));
                input.select();
            } else if (key === "Escape") {
                ev.preventDefault();
                replace(input, editor.original);
                editor.caret = false;
                input.select();
            } else if (key === "F2") {
                ev.preventDefault();
                editor.caret = true;
                input.setSelectionRange(input.value.length, input.value.length);
            } else if (key === "Enter" || key === "Tab" || (key.startsWith("Arrow") && !editor.caret && !ev.shiftKey)) {
                ev.preventDefault();
                check();
                const dir = key === "Tab" ? (ev.shiftKey ? "ArrowLeft" : "ArrowRight") : key;
                const target = neighbour(g, dir, key === "Enter" && ev.shiftKey);
                if (target && numeric.includes(target[1].type)) open(g, target[0], target[1].name);
                else if (target) {
                    close();
                    runAfterFlush(g, target);
                } else if (key === "Enter" || key === "Tab") {
                    close();
                    background();
                }
            }
        } catch (e) { report(e); }
    }, true);
    async function runAfterFlush(g, target) {
        try {
            await flush();
            await navigate(g, target);
        } catch (e) { report(e); }
    }
}

registry.category("services").add("somot_excel_entry", {
    dependencies: ["notification"],
    start(env, { notification }) {
        // Odoo can await an onchange before switching rows. Keep rapid keystrokes
        // with the intended destination instead of appending them to the old field.
        let moving;
        function interrupt() {
            if (moving) moving.cancelled = true;
        }
        document.addEventListener("pointerdown", interrupt, true);
        window.addEventListener("blur", interrupt);
        async function navigate(g, target, initial) {
            const pending = { table: g.table, keys: [] };
            moving = pending;
            try {
                let input = await go(g, target, initial);
                while (!pending.cancelled && pending.keys.length) {
                    const next = sheet(input);
                    if (!next || document.activeElement !== input) throw Error("Focus changed. Check the last entry.");
                    const { key, shiftKey } = pending.keys.shift();
                    if (key.length === 1 || key === "Backspace" || key === "Delete") {
                        const session = sessions.get(input);
                        const selected = session && !session.buffering;
                        const value = selected ? "" : input.value;
                        replace(input, key === "Backspace" ? value.slice(0, -1) : key === "Delete" ? "" : value + key);
                        if (session) session.buffering = true;
                    } else {
                        const dest = neighbour(next, key, shiftKey);
                        if (!dest) {
                            if (key === "Enter") input.blur();
                            if (pending.keys.length) warn("End of table. Check the last entry.");
                            break;
                        }
                        input = await go(next, dest);
                    }
                }
            } finally {
                if (moving === pending) moving = null;
            }
        }
        const warn = message => notification.add(message, { type: "warning" });
        installDeferredEntry(warn, navigate);
        async function run(g, task) {
            if (busy.has(g.table)) return;
            busy.add(g.table);
            try {
                await task();
            } catch (error) {
                warn(error.data?.message || error.message || "Check the current row before continuing.");
            } finally {
                busy.delete(g.table);
            }
        }
        document.addEventListener("focusin", ev => {
            const g = sheet(ev.target);
            if (g?.input) begin(g.input);
        }, true);
        document.addEventListener("click", ev => {
            if (!ev.detail) return;
            const g = sheet(ev.target);
            if (!g?.input) return;
            const session = sessions.get(g.input);
            if (!session) return;
            if (ev.detail === 1 && !session.caret) g.input.select();
            if (ev.detail >= 2) session.caret = true;
        }, true);
        document.addEventListener("paste", ev => {
            const text = ev.clipboardData?.getData("text/plain")?.replace(/\r\n?/g, "\n").replace(/\n$/, "");
            if (!text || !/[\n\t]/.test(text)) return;
            const g = sheet(ev.target);
            if (!g || sessions.get(ev.target)?.caret) return;
            if (busy.has(g.table)) {
                stop(ev);
                warn("Wait for the current edit to finish, then paste again.");
                return;
            }
            stop(ev);
            run(g, async () => {
                const jobs = plan(g, text.split("\n").map(line => line.split("\t")));
                if (!jobs.length) return;
                const close = jobs.length > 3 && g.renderer
                    ? notification.add("Pasting " + jobs.length + " rows…", { sticky: true, type: "info" })
                    : null;
                try {
                    await paste(g, jobs);
                } finally {
                    close?.();
                }
            });
        }, true);

        document.addEventListener("keydown", ev => {
            if (ev.isComposing || ev.altKey || ev.defaultPrevented) return;
            if (moving && !moving.cancelled && moving.table.isConnected &&
                (moving.table.contains(ev.target) || ev.target === document.body)) {
                if (!ev.ctrlKey && !ev.metaKey && (ev.key.length === 1 || ev.key.startsWith("Arrow") ||
                        ["Backspace", "Delete", "Enter"].includes(ev.key))) {
                    stop(ev);
                    moving.keys.push({ key: ev.key, shiftKey: ev.shiftKey });
                    return;
                }
                if (ev.key === "Escape") {
                    stop(ev);
                    moving.keys.length = 0;
                    return;
                }
                if (ev.key === "Tab") {
                    stop(ev);
                    moving.keys.push({ key: ev.shiftKey ? "ArrowLeft" : "ArrowRight", shiftKey: false });
                    return;
                }
            }
            if (ev.key === "Tab") return;
            if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey &&
                ev.target.matches?.(fieldSelector) && !busy.has(ev.target.closest("table"))) return;
            const g = sheet(ev.target);
            if (!g) return;
            const input = g.input;
            const state = sessions.get(input);
            const key = ev.key;
            const command = ev.ctrlKey || ev.metaKey;
            if (command && key.toLowerCase() !== "d") return;
            if (!input) {
                if (!command && (key.length === 1 || key === "F2" || key === "Delete")) {
                    stop(ev);
                    const col = columns(g, g.i).find(c => c.name === g.name);
                    run(g, () => navigate(g, [g.i, col], key === "F2" ? undefined : key === "Delete" ? "" : key));
                }
                return;
            }
            if (!state) return;
            if (busy.has(g.table)) {
                if (key.length === 1 || key === "Enter" || key === "Delete" || key === "Backspace") stop(ev);
                return;
            }
            if (command) {
                stop(ev);
                run(g, () => {
                    const value = above(g);
                    replace(input, value === false ? "" : String(value));
                    input.select();
                });
            } else if (key === "Escape") {
                stop(ev);
                replace(input, state.original);
                state.caret = false;
                input.select();
            } else if (key === "F2") {
                stop(ev);
                state.caret = true;
                if (input.type !== "number") input.setSelectionRange(input.value.length, input.value.length);
            } else if (key === "Delete" && !state.caret) {
                stop(ev);
                replace(input, "");
            } else if (key === "Enter" || (key.startsWith("Arrow") && !state.caret && !ev.shiftKey)) {
                if (key === "Enter" && state.caret && input.tagName === "TEXTAREA") return;
                stop(ev);
                if (!input.checkValidity()) return input.reportValidity();
                const target = neighbour(g, key, ev.shiftKey);
                if (target) run(g, () => navigate(g, target));
                else if (key === "Enter") input.blur();
            }
        }, true);
    },
});

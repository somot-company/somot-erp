const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (module, file) => fs.readFileSync(path.resolve(__dirname,
    "../../custom-addons/somot_" + module, "static/src", file), "utf8");
const source = file => read("theme", file).replace(/^import .*;$/gm, "").replace("export class", "class");
const env = { isSmall: true };
let shell = true, touch = true, focused = 0;
class Dropdown {
    get isBottomSheet() { return this.nativeSheet; }
}
const sandbox = {
    Dropdown, Component: class {}, hasTouch: () => touch,
    document: { body: { classList: { contains: name => shell && name === "somot-shell-active" } } },
    patch(proto, extension) {
        const original = Object.create(null, Object.getOwnPropertyDescriptors(proto));
        Object.setPrototypeOf(extension, original);
        Object.defineProperties(proto, Object.getOwnPropertyDescriptors(extension));
    },
    useRef: name => ({ el: name === "searchInput" ? { focus() { focused++; } } : null }),
    useDropdownState: options => options, useState: value => value,
    requestAnimationFrame: callback => callback(),
};
vm.runInNewContext(source("mobile_dropdown.js"), sandbox);
const menu = new Dropdown();
menu.env = env;
menu.nativeSheet = true;
const sheet = menuClass => {
    menu.props = { menuClass };
    return menu.isBottomSheet;
};
const marker = "sm-mobile-action-menu";
for (const value of ["a " + marker, ["a", marker], { [marker]: true }, ["a", { [marker]: 1 }]]) {
    assert.equal(sheet(value), false);
}
for (const value of [undefined, "a", marker + "-other", { [marker]: false }]) {
    assert.equal(sheet(value), true);
}
menu.nativeSheet = false;
assert.equal(sheet("a"), false);
menu.nativeSheet = true;
shell = false;
assert.equal(sheet(marker), true);
shell = true;
env.isSmall = false;
assert.equal(sheet(marker), true);

for (const [mod, file] of [["theme", "reui_select"], ["theme", "reui_calendar"],
    ["revenue_control", "pnl_workspace"], ["branch_inventory_order", "workspace"]]) {
    const xml = read(mod, file + ".xml");
    assert.match(xml, /<t t-set-slot="content">\s*<div t-if="showPickerHeader" class="sm-pick-head">/);
    assert.match(xml, /sm-pick-title" t-esc="props.title \|\| props.ariaLabel \|\| '/);
    assert.match(xml, /sm-pick-close" aria-label="Close"[^>]*=> this\.(dropdown|printCatDropdown)\.close\(\)/);
    assert.doesNotMatch(xml, /\bautofocus\b/);
    const getter = read(mod, file + ".js").match(/get showPickerHeader\(\)\s*\{[^}]*\}/)[0];
    const header = () => vm.runInNewContext("({env, " + getter + "}).showPickerHeader", { ...sandbox, env });
    env.isSmall = false;
    assert.equal(header(), false);
    env.isSmall = true;
    assert.equal(header(), true);
    touch = false;
    assert.equal(header(), false);
    touch = true;
    shell = false;
    assert.equal(header(), false);
    shell = true;
}
const select = vm.runInNewContext(source("reui_select.js") + "\nnew SomotSelect()", sandbox);
select.env = env;
select.props = { searchable: true };
select.setup();
select.dropdown.onOpen();
assert.equal(focused, 0);
env.isSmall = false;
select.dropdown.onOpen();
assert.equal(focused, 1);
console.log("Mobile dropdown, picker headers and search focus passed");

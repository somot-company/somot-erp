/** @odoo-module **/
export function groupPosition(previous, next) {
 return previous ? (next ? "middle" : "last") : (next ? "first" : "single");
}

/** @odoo-module **/
// Display-only currency placement; preserve locale grouping and decimal digits.
export function dashboardMoney(value) {
 return String(value ?? "—")
  .replace(/([−+-]?\d[\d.,\u00a0\u202f ]*)\s*(?:₱|PHP)(?![A-Z])/g, (_, n) => "₱" + n.trim())
  .replace(/(?:₫|VND|đ)\s*([−+-]?\d[\d.,\u00a0\u202f ]*)/g, (_, n) => n.trim() + "\u00a0₫");
}

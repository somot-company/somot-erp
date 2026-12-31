/** @odoo-module **/

function esc(val) {
    return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function fmtNum(val) {
    if (val === false || val === null || val === undefined || val === "") return "—";
    const n = Number(val);
    if (!Number.isFinite(n)) return "—";
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(n);
}

function fmtDisplayDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!m) return iso || "";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${m[3]} ${months[Number(m[2]) - 1]} ${m[1]}`;
}

export function groupLinesByCategory(lines) {
    const map = new Map();
    for (const row of lines || []) {
        const cat = row.category || "Uncategorized";
        if (!map.has(cat)) map.set(cat, []);
        map.get(cat).push(row);
    }
    return [...map.entries()].map(([category, items]) => ({ category, items }));
}

/**
 * Build standalone A4 Portrait HTML document optimized for laser/office B&W printing,
 * clipboard handwriting, and fast re-entry into So Mot Inventory & Order.
 */
export function buildA4CountSheetHtml({
    title,
    subtitle,
    sheetCode,
    branch,
    warehouse,
    date,
    isMonthly,
    showReference,
    blankRows = 5,
    lines = [],
    categoryLabel = "All Categories",
    printedBy = "",
}) {
    const groups = groupLinesByCategory(lines);
    const colCount = (isMonthly ? 5 : 6) + (showReference ? 2 : 0);
    const nowStr = new Date().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });

    let seq = 0;
    const rowsHtml = groups
        .map(({ category, items }) => {
            const headerRow = `
                <tr class="cat-row">
                    <td colspan="${colCount}">
                        <span class="cat-name">${esc(category)}</span>
                        <span class="cat-cnt">${items.length} item${items.length === 1 ? "" : "s"}</span>
                    </td>
                </tr>`;
            const itemRows = items
                .map((item) => {
                    seq += 1;
                    const codeHtml = item.code ? `<span class="sku">${esc(item.code)}</span>` : "";
                    const refCols = showReference
                        ? `<td class="num ref">${fmtNum(item.previous_qty)}</td><td class="num ref">${fmtNum(item.on_hand_qty)}</td>`
                        : "";
                    const orderCol = isMonthly
                        ? ""
                        : `<td class="write-cell order-cell">${item.count_only ? '<span class="na">Count only</span>' : ""}</td>`;
                    return `
                        <tr class="item-row">
                            <td class="seq">${seq}</td>
                            <td class="prod">${codeHtml}<span class="pname">${esc(item.name)}</span></td>
                            <td class="uom">${esc(item.uom)}</td>
                            ${refCols}
                            <td class="write-cell count-cell">${item.count_disabled ? '<span class="na">Order only</span>' : ""}</td>
                            ${orderCol}
                            <td class="write-cell note-cell"></td>
                        </tr>`;
                })
                .join("");
            return headerRow + itemRows;
        })
        .join("");

    const extraCount = Math.max(0, Number(blankRows) || 0);
    let extraHtml = "";
    if (extraCount > 0) {
        const refEmpty = showReference ? `<td class="num ref"></td><td class="num ref"></td>` : "";
        const ordEmpty = isMonthly ? "" : `<td class="write-cell order-cell"></td>`;
        const blankBody = Array.from({ length: extraCount }, (_, i) => `
            <tr class="item-row blank-row">
                <td class="seq">+${i + 1}</td>
                <td class="prod"></td>
                <td class="uom"></td>
                ${refEmpty}
                <td class="write-cell count-cell"></td>
                ${ordEmpty}
                <td class="write-cell note-cell"></td>
            </tr>`).join("");
        extraHtml = `
            <tr class="cat-row">
                <td colspan="${colCount}">
                    <span class="cat-name">Additional / Unlisted Items Found on Shelf</span>
                    <span class="cat-cnt">${extraCount} blank lines</span>
                </td>
            </tr>${blankBody}`;
    }

    const refHeaders = showReference
        ? `<th class="col-ref">Prev</th><th class="col-ref">On Hand</th>`
        : "";
    const orderHeader = isMonthly ? "" : `<th class="col-order">Order Qty</th>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${esc(title)} — ${esc(branch)} (${esc(date)})</title>
<style>
  @page {
    size: A4 portrait;
    margin: 10mm 11mm 13mm 11mm;
    @bottom-left {
      content: "SO MOT ERP · ${esc(sheetCode || "Physical Count Template")} · ${esc(branch)}";
      font-family: "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      font-size: 8pt;
      color: #6F6F6B;
    }
    @bottom-right {
      content: "Page " counter(page) " / " counter(pages);
      font-family: "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      font-size: 8pt;
      font-weight: 700;
      color: #161816;
    }
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #FFFFFF;
    color: #161816;
    font-family: "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
    font-size: 9.5pt;
    line-height: 1.3;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  @media screen {
    body {
      padding: 26px 32px 34px;
    }
  }
  .sheet {
    width: 100%;
  }
  .top-bar {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 8px;
    border-bottom: 2px solid #161816;
    margin-bottom: 8px;
  }
  .brand-col h1 {
    margin: 0;
    font-size: 14pt;
    font-weight: 800;
    letter-spacing: -0.01em;
    color: #161816;
  }
  .brand-col .sub {
    margin-top: 2px;
    font-size: 8.5pt;
    font-weight: 600;
    color: #555551;
  }
  .badge-col {
    text-align: right;
  }
  .purpose-pill {
    display: inline-block;
    padding: 3px 9px;
    border: 1.5px solid #161816;
    border-radius: 999px;
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .ref-code {
    margin-top: 4px;
    font-size: 8.5pt;
    font-weight: 700;
    color: #555551;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px 10px;
    padding: 7px 10px;
    margin-bottom: 10px;
    border: 1px solid #D4D4CE;
    border-radius: 6px;
    background: #F8F8F7;
  }
  .meta-item {
    min-width: 0;
  }
  .meta-item .lbl {
    display: block;
    font-size: 7pt;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #6F6F6B;
  }
  .meta-item .val {
    display: block;
    margin-top: 1px;
    font-size: 9pt;
    font-weight: 700;
    color: #161816;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .write-line {
    display: inline-block;
    width: 100%;
    height: 14px;
    border-bottom: 1px solid #555551;
  }
  table.count-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  table.count-table thead {
    display: table-header-group;
  }
  table.count-table th {
    padding: 5px 6px;
    border: 1px solid #161816;
    background: #161816;
    color: #FFFFFF;
    font-size: 8pt;
    font-weight: 800;
    text-align: left;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  table.count-table th.col-seq { width: 28px; text-align: center; }
  table.count-table th.col-prod { width: auto; }
  table.count-table th.col-uom { width: 56px; text-align: center; }
  table.count-table th.col-ref { width: 52px; text-align: right; }
  table.count-table th.col-count { width: 84px; text-align: center; }
  table.count-table th.col-order { width: 74px; text-align: center; }
  table.count-table th.col-note { width: 104px; }

  table.count-table tr.cat-row {
    break-after: avoid;
    page-break-after: avoid;
  }
  table.count-table tr.cat-row td {
    padding: 4px 7px;
    border: 1px solid #B8B8B2;
    background: #EFEFED;
    font-size: 8.5pt;
    font-weight: 800;
    color: #161816;
  }
  .cat-cnt {
    float: right;
    font-size: 7.5pt;
    font-weight: 700;
    color: #555551;
  }
  table.count-table tr.item-row {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  table.count-table tr.item-row td {
    height: 27px;
    padding: 3px 6px;
    border: 1px solid #C8C8C2;
    vertical-align: middle;
  }
  table.count-table td.seq {
    text-align: center;
    font-size: 8pt;
    font-weight: 700;
    color: #6F6F6B;
    font-variant-numeric: tabular-nums;
  }
  table.count-table td.prod {
    font-size: 9pt;
    font-weight: 600;
    color: #161816;
    word-break: break-word;
  }
  .sku {
    display: inline-block;
    margin-right: 5px;
    padding: 0 4px;
    border-radius: 3px;
    background: #F2F2F0;
    border: 1px solid #D8D8D2;
    font-size: 7.5pt;
    font-weight: 700;
    color: #4A4A46;
    font-variant-numeric: tabular-nums;
  }
  table.count-table td.uom {
    text-align: center;
    font-size: 8.5pt;
    font-weight: 700;
    color: #2E2E2B;
    background: #FAFAFA;
  }
  table.count-table td.num.ref {
    text-align: right;
    font-size: 8.5pt;
    font-weight: 600;
    color: #6F6F6B;
    font-variant-numeric: tabular-nums;
  }
  table.count-table td.count-cell {
    background: #FFFFFF;
    border-left: 1.5px solid #555551;
    border-right: 1.5px solid #555551;
  }
  table.count-table td.order-cell {
    text-align: center;
  }
  .na {
    font-size: 7pt;
    font-weight: 700;
    color: #9A9A94;
    text-transform: uppercase;
  }
  .instructions {
    margin-top: 8px;
    font-size: 8pt;
    color: #555551;
  }
  .sign-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin-top: 12px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .sign-box {
    border: 1px solid #C8C8C2;
    border-radius: 6px;
    padding: 7px 10px 8px;
    min-height: 68px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .sign-box .s-lbl {
    font-size: 7.5pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #555551;
  }
  .sign-box .s-line {
    border-top: 1px dashed #8A8A84;
    padding-top: 3px;
    font-size: 7.5pt;
    color: #6F6F6B;
  }
  .foot-stamp {
    margin-top: 6px;
    display: flex;
    justify-content: space-between;
    font-size: 7.5pt;
    color: #6F6F6B;
  }
</style>
</head>
<body>
  <div class="sheet">
    <header class="top-bar">
      <div class="brand-col">
        <h1>SO MOT · ${esc(title)}</h1>
        <div class="sub">${esc(subtitle)} · ${esc(categoryLabel)}</div>
      </div>
      <div class="badge-col">
        <span class="purpose-pill">${isMonthly ? "Monthly Physical Closing" : "Daily Count &amp; Order"}</span>
        <div class="ref-code">${esc(sheetCode || "Pre-Count Template")}</div>
      </div>
    </header>

    <section class="meta-grid">
      <div class="meta-item"><span class="lbl">Branch</span><span class="val">${esc(branch || "—")}</span></div>
      <div class="meta-item"><span class="lbl">Warehouse</span><span class="val">${esc(warehouse || "—")}</span></div>
      <div class="meta-item"><span class="lbl">Count Date</span><span class="val">${esc(fmtDisplayDate(date))}</span></div>
      <div class="meta-item"><span class="lbl">Items Listed</span><span class="val">${lines.length} items</span></div>
      <div class="meta-item" style="grid-column: span 2;"><span class="lbl">Counted By (Staff Name)</span><span class="write-line"></span></div>
      <div class="meta-item"><span class="lbl">Start Time</span><span class="write-line"></span></div>
      <div class="meta-item"><span class="lbl">Finish Time</span><span class="write-line"></span></div>
    </section>

    <table class="count-table">
      <thead>
        <tr>
          <th class="col-seq">#</th>
          <th class="col-prod">Product / SKU</th>
          <th class="col-uom">Unit</th>
          ${refHeaders}
          <th class="col-count">${isMonthly ? "Physical Count" : "Actual Count"}</th>
          ${orderHeader}
          <th class="col-note">Notes</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="${colCount}" style="text-align:center;padding:18px;color:#6F6F6B;">No items matched the selected filter.</td></tr>`}
        ${extraHtml}
      </tbody>
    </table>

    <div class="instructions">
      <strong>Instructions:</strong> Count every item physically in the stated <strong>Unit</strong> (write <strong>0</strong> if out of stock; do not leave counted items blank). Return this signed sheet to enter values into <strong>Inventory &amp; Order</strong>.
    </div>

    <section class="sign-grid">
      <div class="sign-box">
        <span class="s-lbl">1. Counted By</span>
        <span class="s-line">Name &amp; Signature / Time</span>
      </div>
      <div class="sign-box">
        <span class="s-lbl">2. Checked By (Branch Lead / Chef)</span>
        <span class="s-line">Name &amp; Signature / Time</span>
      </div>
      <div class="sign-box">
        <span class="s-lbl">3. Entered Into ERP By</span>
        <span class="s-line">Name / Worksheet Ref / Date</span>
      </div>
    </section>

    <div class="foot-stamp">
      <span>Printed: ${esc(nowStr)}${printedBy ? ` · ${esc(printedBy)}` : ""}</span>
      <span>Paper: A4 Portrait · ${showReference ? "With Reference" : "Blind Count"}</span>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Trigger instant A4 browser print via an isolated hidden iframe (no popup blocker,
 * zero Odoo chrome, instant Print / Save as PDF on A4 portrait).
 */
export function printA4Html(html) {
    const old = document.getElementById("sm-io-a4-print-frame");
    if (old) old.remove();

    const frame = document.createElement("iframe");
    frame.id = "sm-io-a4-print-frame";
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;pointer-events:none;";
    document.body.appendChild(frame);

    const doc = frame.contentDocument || frame.contentWindow?.document;
    if (!doc || !frame.contentWindow) {
        frame.remove();
        throw new Error("Unable to initialize print frame.");
    }
    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
        try {
            frame.contentWindow.focus();
            frame.contentWindow.print();
        } finally {
            setTimeout(() => frame.remove(), 2500);
        }
    };

    if (doc.readyState === "complete") {
        setTimeout(triggerPrint, 80);
    } else {
        frame.onload = () => setTimeout(triggerPrint, 80);
    }
}

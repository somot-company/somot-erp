/** @odoo-module **/

/**
 * Download tabular data as UTF-8 BOM CSV (Excel-safe for Vietnamese & ₱ / ₫ symbols).
 */
export function downloadLumaCsv(filename, headers, rows) {
    const esc = (v) => {
        const s = v === null || v === undefined ? "" : String(v);
        return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isLightHexColor(hex) {
    const clean = String(hex || "").replace("#", "").trim();
    if (clean.length !== 6 && clean.length !== 3) return false;
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return false;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.72;
}

function buildRoundedWedgePath(cx, cy, r0, r1, a0, a1, halfPad, cornerR) {
    const f = (n) => n.toFixed(2);
    const sweep = a1 - a0;
    const ptOnCircle = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
    const ptOnParallel = (s, a, p) => [
        cx + s * Math.sin(a) + p * Math.cos(a),
        cy - s * Math.cos(a) + p * Math.sin(a),
    ];

    const d1 = Math.asin(Math.min(0.92, halfPad / r1));
    const sa1 = a0 + d1;
    const ea1 = a1 - d1;
    const span1 = ea1 - sa1;

    const minApexR = sweep < Math.PI ? (halfPad + 1.4) / Math.max(0.06, Math.sin(sweep / 2)) : r0;
    const r0Eff = Math.min(r1 - 12, Math.max(r0, minApexR));
    const d0 = Math.asin(Math.min(0.92, halfPad / Math.max(r0Eff, 1)));
    const sa0 = a0 + d0;
    const ea0 = a1 - d0;
    const span0 = ea0 - sa0;

    const sOuter = Math.sqrt(Math.max(1, r1 * r1 - halfPad * halfPad));
    const sInner = Math.sqrt(Math.max(0, r0Eff * r0Eff - halfPad * halfPad));
    const radialLen = Math.max(4, sOuter - sInner);

    const rc1 = Math.max(1.5, Math.min(cornerR, radialLen * 0.42, (r1 * Math.max(0.02, span1)) * 0.36));
    const arcOff1 = rc1 / r1;

    const c1 = ptOnCircle(r1, sa1);
    const pIn1 = ptOnParallel(sOuter - rc1, a0, halfPad);
    const pArc1 = ptOnCircle(r1, sa1 + arcOff1);

    const c2 = ptOnCircle(r1, ea1);
    const pArc2 = ptOnCircle(r1, ea1 - arcOff1);
    const pOut2 = ptOnParallel(sOuter - rc1, a1, -halfPad);

    const outerArcSpan = (ea1 - arcOff1) - (sa1 + arcOff1);
    const largeOuter = outerArcSpan > Math.PI ? 1 : 0;

    if (span0 <= 0.12) {
        const apexR = Math.max(r0, (halfPad + 0.6) / Math.max(0.06, Math.sin(Math.min(sweep, Math.PI * 0.9) / 2)));
        const cApex = ptOnCircle(Math.min(apexR, r1 - 10), (a0 + a1) / 2);
        const rcApex = Math.min(3.2, radialLen * 0.25);
        const pIn3 = ptOnParallel(sInner + rcApex, a1, -halfPad);
        const pOut4 = ptOnParallel(sInner + rcApex, a0, halfPad);
        return [
            `M ${f(pOut4[0])} ${f(pOut4[1])}`,
            `L ${f(pIn1[0])} ${f(pIn1[1])}`,
            `Q ${f(c1[0])} ${f(c1[1])} ${f(pArc1[0])} ${f(pArc1[1])}`,
            `A ${f(r1)} ${f(r1)} 0 ${largeOuter} 1 ${f(pArc2[0])} ${f(pArc2[1])}`,
            `Q ${f(c2[0])} ${f(c2[1])} ${f(pOut2[0])} ${f(pOut2[1])}`,
            `L ${f(pIn3[0])} ${f(pIn3[1])}`,
            `Q ${f(cApex[0])} ${f(cApex[1])} ${f(pOut4[0])} ${f(pOut4[1])}`,
            "Z",
        ].join(" ");
    }

    const rc0 = Math.max(1.2, Math.min(3.5, radialLen * 0.22, (r0Eff * span0) * 0.34));
    const arcOff0 = rc0 / r0Eff;
    const c3 = ptOnCircle(r0Eff, ea0);
    const pIn3 = ptOnParallel(sInner + rc0, a1, -halfPad);
    const pArc3 = ptOnCircle(r0Eff, ea0 - arcOff0);

    const c4 = ptOnCircle(r0Eff, sa0);
    const pArc4 = ptOnCircle(r0Eff, sa0 + arcOff0);
    const pOut4 = ptOnParallel(sInner + rc0, a0, halfPad);

    const innerArcSpan = (ea0 - arcOff0) - (sa0 + arcOff0);
    const largeInner = innerArcSpan > Math.PI ? 1 : 0;

    return [
        `M ${f(pOut4[0])} ${f(pOut4[1])}`,
        `L ${f(pIn1[0])} ${f(pIn1[1])}`,
        `Q ${f(c1[0])} ${f(c1[1])} ${f(pArc1[0])} ${f(pArc1[1])}`,
        `A ${f(r1)} ${f(r1)} 0 ${largeOuter} 1 ${f(pArc2[0])} ${f(pArc2[1])}`,
        `Q ${f(c2[0])} ${f(c2[1])} ${f(pOut2[0])} ${f(pOut2[1])}`,
        `L ${f(pIn3[0])} ${f(pIn3[1])}`,
        `Q ${f(c3[0])} ${f(c3[1])} ${f(pArc3[0])} ${f(pArc3[1])}`,
        `A ${f(r0Eff)} ${f(r0Eff)} 0 ${largeInner} 0 ${f(pArc4[0])} ${f(pArc4[1])}`,
        `Q ${f(c4[0])} ${f(c4[1])} ${f(pOut4[0])} ${f(pOut4[1])}`,
        "Z",
    ].join(" ");
}

/**
 * Build Nightingale / Rose rounded-corner pie SVG slices with parallel white gaps,
 * stepped variable outer radius, legible in-slice percentage labels, and hover pop-out vectors.
 */
export function buildRosePieSlices(items, options = {}) {
    const size = options.size ?? 180;
    const cx = size / 2;
    const cy = size / 2;
    const innerR = options.innerRadius ?? 10;
    const minOuterR = options.minOuterRadius ?? 54;
    const maxOuterR = options.maxOuterRadius ?? 78;
    const cornerR = options.cornerRadius ?? 8;
    const halfPad = (options.padPx ?? 3.6) / 2;
    const minAngleDeg = options.minAngleDeg ?? 18;
    const popDist = options.popDist ?? 4.5;

    const active = (items || []).filter((it) => Number(it.amount || 0) > 0);
    if (!active.length) return [];

    const total = active.reduce((s, it) => s + Number(it.amount || 0), 0);
    const maxAmt = Math.max(...active.map((it) => Number(it.amount || 0)), 1);

    if (active.length === 1) {
        const it = active[0];
        const R = maxOuterR - 2;
        const r = innerR;
        const d = [
            `M ${cx} ${(cy - R).toFixed(2)}`,
            `A ${R} ${R} 0 1 1 ${cx} ${(cy + R).toFixed(2)}`,
            `A ${R} ${R} 0 1 1 ${cx} ${(cy - R).toFixed(2)} Z`,
            `M ${cx} ${(cy - r).toFixed(2)}`,
            `A ${r} ${r} 0 1 0 ${cx} ${(cy + r).toFixed(2)}`,
            `A ${r} ${r} 0 1 0 ${cx} ${(cy - r).toFixed(2)} Z`,
        ].join(" ");
        const light = isLightHexColor(it.color);
        return [{
            ...it,
            rosePath: d,
            roseFillRule: "evenodd",
            roseLabel: "100%",
            roseShowLabel: true,
            roseLabelX: cx.toFixed(1),
            roseLabelY: (cy - (R + r) * 0.5).toFixed(1),
            roseLabelFill: light ? "#161816" : "#FFFFFF",
            roseLabelLight: light,
            rosePopStyle: "--pop-x:0px;--pop-y:0px",
        }];
    }

    const minRad = Math.min((minAngleDeg * Math.PI) / 180, (2 * Math.PI) / (active.length * 1.45));
    const freeRad = Math.max(0, 2 * Math.PI - active.length * minRad);
    let cursor = -0.15;

    return active.map((it) => {
        const amt = Number(it.amount || 0);
        const frac = total > 0 ? amt / total : 1 / active.length;
        const sweep = minRad + freeRad * frac;
        const a0 = cursor;
        const a1 = cursor + sweep;
        cursor = a1;

        const ratio = Math.max(0, Math.min(1, amt / maxAmt));
        const r1 = minOuterR + (maxOuterR - minOuterR) * Math.pow(ratio, 0.42);
        const d = buildRoundedWedgePath(cx, cy, innerR, r1, a0, a1, halfPad, cornerR);

        const midA = (a0 + a1) / 2;
        const rLab = innerR + (r1 - innerR) * (sweep > 3.2 ? 0.56 : 0.62);
        const lx = cx + rLab * Math.sin(midA);
        const ly = cy - rLab * Math.cos(midA);
        const popX = popDist * Math.sin(midA);
        const popY = -popDist * Math.cos(midA);
        const share = it.share !== undefined && it.share !== null ? Number(it.share) : (it.sharePct !== undefined ? Number(it.sharePct) : Math.round(frac * 1000) / 10);
        const labelStr = share >= 10 ? `${Math.round(share)}%` : `${share.toFixed(1)}%`;
        const light = isLightHexColor(it.color);

        return {
            ...it,
            rosePath: d,
            roseFillRule: "nonzero",
            roseLabel: labelStr,
            roseShowLabel: sweep >= 0.40,
            roseLabelX: lx.toFixed(1),
            roseLabelY: ly.toFixed(1),
            roseLabelFill: light ? "#161816" : "#FFFFFF",
            roseLabelLight: light,
            rosePopStyle: `--pop-x:${popX.toFixed(2)}px;--pop-y:${popY.toFixed(2)}px`,
        };
    });
}

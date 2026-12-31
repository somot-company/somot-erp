/** @odoo-module **/
import { dashboardMoney } from "./dashboard_money";
import { Component, useRef, useEffect, xml } from "@odoo/owl";

const ODO_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

// Presentation only: retain currency signs, grouping, decimals and multi-currency strings.
export function countupFormatter(value) {
    const tokens = [];
    const skeleton = value.replace(/\d(?:[\d.,\u00a0\u202f ]*\d)?/g, (raw) => {
        const last = Math.max(raw.lastIndexOf("."), raw.lastIndexOf(","));
        const fraction = last >= 0 ? raw.slice(last + 1) : "";
        const decimals = /^\d{1,2}$/.test(fraction) ? fraction.length : 0;
        const decimalMark = decimals ? raw[last] : "";
        const integer = decimals ? raw.slice(0, last) : raw;
        const group = (integer.match(/[^\d]/) || [])[0] || "";
        const amount = Number(raw.replace(/[^\d]/g, "")) / 10 ** decimals;
        if (!Number.isFinite(amount)) return raw;
        const index = tokens.length;
        tokens.push({ amount, decimals, decimalMark, group });
        return `{{amount-${index}}}`;
    });
    return (progress) => {
        if (progress >= 1) return value;
        return skeleton.replace(/\{\{amount-(\d+)\}\}/g, (_, index) => {
            const item = tokens[Number(index)];
            const number = (item.amount * Math.max(0, progress)).toFixed(item.decimals);
            const [integer, fraction] = number.split(".");
            const grouped = item.group ? integer.replace(/\B(?=(\d{3})+(?!\d))/g, item.group) : integer;
            return grouped + (item.decimals ? item.decimalMark + fraction : "");
        });
    };
}

function tokenizeAmount(str) {
    const chars = [...String(str || "")];
    let digitCount = 0;
    for (const ch of chars) {
        if (ch >= "0" && ch <= "9") digitCount++;
    }
    let seen = 0;
    return chars.map((ch) => {
        const isDigit = ch >= "0" && ch <= "9";
        if (!isDigit) return { ch, isDigit: false, digit: -1, rightIdx: -1 };
        const rightIdx = digitCount - 1 - seen;
        seen++;
        return { ch, isDigit: true, digit: Number(ch), rightIdx };
    });
}

function buildDigitSlot(targetDigit, cellH) {
    const slot = document.createElement("span");
    slot.className = "sm-odo-slot";
    const strip = document.createElement("span");
    strip.className = "sm-odo-strip";
    for (let d = 0; d <= 9; d++) {
        const cell = document.createElement("span");
        cell.className = "sm-odo-cell";
        cell.textContent = String(d);
        strip.append(cell);
    }
    strip.style.transform = `translate3d(0, -${targetDigit * cellH}px, 0)`;
    slot.append(strip);
    return { slot, strip };
}

export class AnimatedAmount extends Component {
    static props = { value: String };
    static template = xml`<span class="sf-countup-value" t-att-aria-label="formattedValue" t-att-title="formattedValue"><span t-ref="amount" aria-hidden="true"/></span>`;

    get formattedValue() {
        return dashboardMoney(this.props.value);
    }

    setup() {
        this.amount = useRef("amount");
        let prevValue = null;
        let prevDigits = null; // Map<rightIdx, digit>
        const activeAnims = new Set();

        const stopAnims = () => {
            for (const a of activeAnims) {
                try {
                    a.cancel();
                } catch {
                    // Ignore finished animations
                }
            }
            activeAnims.clear();
        };

        useEffect(
            () => {
                const element = this.amount.el;
                const value = this.formattedValue;
                if (!element) return;

                stopAnims();
                const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                const appleOdo = document.documentElement?.classList.contains("sm-motion-on");

                if (reduced || !/\d/.test(value)) {
                    element.classList.remove("sm-odo-root");
                    element.textContent = value;
                    prevValue = value;
                    prevDigits = null;
                    return;
                }

                // Apple Stocks / Wallet Per-Digit Odometer Mode (when Motion is ON)
                if (appleOdo) {
                    const tokens = tokenizeAmount(value);
                    const nextDigits = new Map();
                    for (const t of tokens) {
                        if (t.isDigit) nextDigits.set(t.rightIdx, t.digit);
                    }

                    const isUpdate = prevDigits !== null && prevValue !== value;
                    const isSame = prevValue === value;

                    // Pre-compute which digits actually need to roll before mutating DOM
                    const plannedRolls = [];
                    if (!isSame) {
                        for (let i = 0; i < tokens.length; i++) {
                            const t = tokens[i];
                            if (!t.isDigit) continue;
                            if (isUpdate) {
                                const oldDigit = prevDigits.get(t.rightIdx);
                                if (oldDigit === t.digit) continue;
                                plannedRolls.push({
                                    tokenIdx: i,
                                    fromDigit: oldDigit !== undefined ? oldDigit : 0,
                                    toDigit: t.digit,
                                    fadeIn: oldDigit === undefined,
                                });
                            } else {
                                const fromDigit = t.digit >= 3 ? t.digit - 3 : 0;
                                if (fromDigit !== t.digit) {
                                    plannedRolls.push({
                                        tokenIdx: i,
                                        fromDigit,
                                        toDigit: t.digit,
                                        fadeIn: false,
                                    });
                                }
                            }
                        }
                    }

                    prevValue = value;
                    prevDigits = nextDigits;

                    // If nothing needs to roll, render razor-sharp native text immediately
                    if (!plannedRolls.length) {
                        element.classList.remove("sm-odo-root");
                        element.style.removeProperty("--sm-odo-h");
                        element.textContent = value;
                        return stopAnims;
                    }

                    // Lock every digit slot to an exact integer pixel height so 0..9 never drift by subpixels
                    const computedFs = parseFloat(getComputedStyle(element).fontSize) || 24;
                    const cellH = Math.max(14, Math.round(computedFs * 1.2));

                    element.classList.add("sm-odo-root");
                    element.style.setProperty("--sm-odo-h", `${cellH}px`);
                    element.textContent = "";

                    const frag = document.createDocumentFragment();
                    const rollMap = new Map(plannedRolls.map((r) => [r.tokenIdx, r]));
                    const rollQueue = [];

                    for (let i = 0; i < tokens.length; i++) {
                        const t = tokens[i];
                        if (!t.isDigit) {
                            const sep = document.createElement("span");
                            sep.className = "sm-odo-sep";
                            sep.textContent = t.ch;
                            frag.append(sep);
                            continue;
                        }
                        const { slot, strip } = buildDigitSlot(t.digit, cellH);
                        frag.append(slot);
                        const roll = rollMap.get(i);
                        if (roll) {
                            rollQueue.push({ slot, strip, ...roll });
                        }
                    }

                    element.append(frag);

                    const duration = isUpdate ? 560 : 660;
                    const stepDelay = isUpdate ? 18 : 24;
                    let cancelled = false;
                    const waitList = [];

                    rollQueue.forEach(({ slot, strip, fromDigit, toDigit, fadeIn }, idx) => {
                        if (!strip.animate) return;
                        slot.classList.add("is-rolling");
                        const anim = strip.animate(
                            [
                                { transform: `translate3d(0, -${fromDigit * cellH}px, 0)` },
                                { transform: `translate3d(0, -${toDigit * cellH}px, 0)` },
                            ],
                            {
                                duration,
                                delay: Math.min(idx * stepDelay, 160),
                                easing: ODO_EASE,
                                fill: "backwards",
                            }
                        );
                        activeAnims.add(anim);
                        const done = () => {
                            activeAnims.delete(anim);
                            slot.classList.remove("is-rolling");
                        };
                        waitList.push(anim.finished.then(done, done));

                        if (fadeIn && slot.animate) {
                            const fa = slot.animate([{ opacity: 0 }, { opacity: 1 }], {
                                duration: 320,
                                easing: ODO_EASE,
                            });
                            activeAnims.add(fa);
                            waitList.push(
                                fa.finished.then(() => activeAnims.delete(fa), () => activeAnims.delete(fa))
                            );
                        }
                    });

                    // Once all reels finish settling, collapse back to pure native text (0px drift, crisp copy/ellipsis)
                    Promise.all(waitList).then(() => {
                        if (cancelled || !element.isConnected || prevValue !== value) return;
                        element.classList.remove("sm-odo-root");
                        element.style.removeProperty("--sm-odo-h");
                        element.textContent = value;
                    });

                    return () => {
                        cancelled = true;
                        stopAnims();
                    };
                }

                // Baseline fallback when Motion toggle is OFF
                element.classList.remove("sm-odo-root");
                prevValue = value;
                prevDigits = null;
                const render = countupFormatter(value);
                let frame = 0;
                const start = () => {
                    cancelAnimationFrame(frame);
                    const began = performance.now();
                    element.textContent = render(0);
                    const tick = (now) => {
                        const progress = Math.min(1, (now - began) / 700);
                        element.textContent = render(1 - (1 - progress) ** 3);
                        if (progress < 1) frame = requestAnimationFrame(tick);
                    };
                    frame = requestAnimationFrame(tick);
                };
                const card = element.closest(".sf-bank-hero,.sf-metric,.cwh-kpi,.sm-revenue-kpi,.cwh-sales-trend");
                const dashboard = element.closest(".sf-consolidated-finance,.sm-cwh-dashboard,.sm-revenue-workspace");
                if (dashboard && card && !card.dataset.smKpiRevealed) {
                    element.textContent = render(0);
                    card.addEventListener("somot:kpi-revealed", start, { once: true });
                } else {
                    start();
                }
                return () => {
                    cancelAnimationFrame(frame);
                    card?.removeEventListener("somot:kpi-revealed", start);
                };
            },
            () => [this.props.value]
        );
    }
}

/** @odoo-module **/
const ROOTS = '.somot-cash-overview.sf-v3-dashboard,.somot-cash-overview.sf-consolidated-finance,.sm-cwh-dashboard,.sm-revenue-workspace';
export function dashboardRoot(root) {
    return root?.matches?.(ROOTS) ? root : root?.querySelector(ROOTS);
}

export function createDashboardMotion(root) {
    const registered = new WeakSet();
    const revealed = new WeakSet();
    const nodes = new Set();
    const animations = new Set();
    const tweens = new Set();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gsap = window.gsap || null;

    root.classList.add('sm-dashboard-motion');

    function trackTween(t) {
        if (!t) return;
        tweens.add(t);
        t.eventCallback('onComplete', () => {
            tweens.delete(t);
        });
    }

    function animateBarsFallback(element) {
        for (const [index, bar] of [...element.querySelectorAll('.cwh-bar-stack')].slice(0, 24).entries()) {
            if (reduced) continue;
            bar.style.transformBox = 'view-box';
            bar.style.transformOrigin = '0px 250px';
            const a = bar.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
                duration: 650,
                delay: Math.min(index * 25, 240),
                easing: 'cubic-bezier(.22,.75,.25,1)',
                fill: 'backwards',
            });
            animations.add(a);
            a.onfinish = () => {
                animations.delete(a);
                a.cancel();
            };
        }
    }

    function triggerKpiReveal(element) {
        if (element.dataset.smKpiRevealed === '1') return;
        if (element.matches('.sf-bank-hero,.sf-metric,.cwh-kpi,.sm-revenue-kpi,.cwh-sales-trend,.cwh-profit-hero')) {
            element.dataset.smKpiRevealed = '1';
            element.dispatchEvent(new CustomEvent('somot:kpi-revealed'));
        }
    }

    function complete(element) {
        element.dataset.smPanelRevealed = '1';
        element.dispatchEvent(new CustomEvent('somot:panel-revealed'));
        triggerKpiReveal(element);
        if (!gsap) {
            animateBarsFallback(element);
        }
    }

    function animateHeroNetSales(element) {
        const tl = gsap.timeline({
            onComplete: () => {
                tweens.delete(tl);
                complete(element);
            },
        });
        tweens.add(tl);

        const headerEl = element.querySelector(':scope > header');
        const valueEls = element.querySelectorAll('.cwh-sales-hero-value, .cwh-sales-hero-growth');
        const kpiPills = element.querySelectorAll('.cwh-trend-kpis > div');
        const kpiTexts = element.querySelectorAll('.cwh-trend-kpis .cwh-hero-kpi-icon, .cwh-trend-kpis .cwh-hero-kpi-copy > strong, .cwh-trend-kpis .cwh-hero-kpi-copy > small, .cwh-trend-kpis > div > strong, .cwh-trend-kpis > div > small');
        const bars = [...element.querySelectorAll('.cwh-bar-stack')].slice(0, 32);
        const chartEl = element.querySelector(':scope > .sm-revenue-chart, :scope > .sf-v3-hero-chart');

        // Hide inner content while the hero card surface enters first
        const preHide = [...(headerEl ? [headerEl] : []), ...valueEls, ...kpiPills, ...kpiTexts, ...(chartEl ? [chartEl] : [])];
        if (preHide.length) gsap.set(preHide, { opacity: 0 });
        if (bars.length) {
            const originY = element.classList.contains('sf-v3-hero-cash') ? '0px 178px' : '0px 250px';
            bars.forEach((b) => {
                b.style.transformBox = 'view-box';
                b.style.transformOrigin = originY;
            });
            gsap.set(bars, { scaleY: 0 });
        }

        // Stage 1: Hero card surface pops in cleanly
        tl.fromTo(
            element,
            { opacity: 0, y: 44, scale: 0.93 },
            { opacity: 1, y: 0, scale: 1, duration: 0.82, ease: 'back.out(1.25)', clearProps: 'transform,opacity' }
        );

        // Stage 2: Text & metrics reveal after the card lands
        if (headerEl) {
            tl.fromTo(
                headerEl,
                { opacity: 0, y: 14 },
                { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' },
                0.56
            );
        }
        if (valueEls.length) {
            tl.call(() => triggerKpiReveal(element), null, 0.64);
            tl.fromTo(
                valueEls,
                { opacity: 0, y: 18 },
                { opacity: 1, y: 0, duration: 0.62, stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' },
                0.64
            );
        }
        if (kpiPills.length) {
            tl.fromTo(
                kpiPills,
                { opacity: 0, y: 18, scale: 0.92 },
                { opacity: 1, y: 0, scale: 1, duration: 0.58, stagger: 0.08, ease: 'back.out(1.5)', clearProps: 'transform,opacity' },
                0.72
            );
        }
        if (kpiTexts.length) {
            tl.fromTo(
                kpiTexts,
                { opacity: 0, y: 8 },
                { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power2.out', clearProps: 'transform,opacity' },
                0.84
            );
        }
        if (chartEl) {
            tl.fromTo(
                chartEl,
                { opacity: 0 },
                { opacity: 1, duration: 0.45, ease: 'power2.out', clearProps: 'opacity' },
                0.82
            );
        }
        if (bars.length) {
            tl.to(
                bars,
                { scaleY: 1, duration: 0.9, stagger: { each: 0.036, from: 'start' }, ease: 'back.out(1.15)', clearProps: 'transform' },
                0.88
            );
        }
    }

    function animateHeroDistribution(element) {
        const tl = gsap.timeline({
            delay: 0.14,
            onComplete: () => {
                tweens.delete(tl);
                complete(element);
            },
        });
        tweens.add(tl);

        const leftIsland = [
            element.querySelector(':scope > header'),
            element.querySelector('.cwh-distribution-list'),
        ].filter(Boolean);
        const capsule = element.querySelector('.cwh-distribution-kpis');
        const rows = element.querySelectorAll('.cwh-distribution-row');

        // Hide floating islands & rows while the full-bleed Positron map lands first
        if (leftIsland.length) gsap.set(leftIsland, { opacity: 0 });
        if (capsule) gsap.set(capsule, { opacity: 0 });
        if (rows.length) gsap.set(rows, { opacity: 0 });

        // Stage 1: Full-bleed map hero card pops in cleanly
        tl.fromTo(
            element,
            { opacity: 0, y: 48, scale: 0.93 },
            { opacity: 1, y: 0, scale: 1, duration: 0.85, ease: 'back.out(1.25)', clearProps: 'transform,opacity' }
        );

        // Stage 2: Left liquid-glass island glides in + bottom-right status capsule floats up
        if (leftIsland.length) {
            tl.fromTo(
                leftIsland,
                { opacity: 0, x: -20 },
                { opacity: 1, x: 0, duration: 0.62, ease: 'power3.out', clearProps: 'transform,opacity' },
                0.56
            );
        }
        if (rows.length) {
            tl.fromTo(
                rows,
                { opacity: 0, y: 8 },
                { opacity: 1, y: 0, duration: 0.46, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' },
                0.74
            );
        }
        if (capsule) {
            tl.fromTo(
                capsule,
                { opacity: 0, y: 14 },
                { opacity: 1, y: 0, duration: 0.56, ease: 'back.out(1.4)', clearProps: 'transform,opacity' },
                0.72
            );
        }
    }

    function animateHeroProfit(element) {
        const tl = gsap.timeline({
            delay: 0.1,
            onComplete: () => {
                tweens.delete(tl);
                complete(element);
            },
        });
        tweens.add(tl);

        const headerEl = element.querySelector(':scope > header');
        const valueEls = element.querySelectorAll('.cwh-profit-hero-value, .cwh-profit-hero-growth');
        const kpis = element.querySelectorAll('.cwh-profit-kpi');
        const donut = element.querySelector('.cwh-cost-donut-wrap');
        const legendRows = element.querySelectorAll('.cwh-cost-legend-row');

        const preHide = [...(headerEl ? [headerEl] : []), ...valueEls, ...kpis, ...(donut ? [donut] : []), ...legendRows];
        if (preHide.length) gsap.set(preHide, { opacity: 0 });

        tl.fromTo(
            element,
            { opacity: 0, y: 36, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, duration: 0.72, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
        if (headerEl) {
            tl.fromTo(headerEl, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.48, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.28);
        }
        if (valueEls.length) {
            tl.call(() => triggerKpiReveal(element), null, 0.36);
            tl.fromTo(valueEls, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.56, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.36);
        }
        if (kpis.length) {
            tl.fromTo(kpis, { opacity: 0, y: 16, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.52, stagger: 0.07, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.48);
        }
        if (donut) {
            tl.fromTo(donut, { opacity: 0, scale: 0.84, rotation: -18 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.72, ease: 'back.out(1.3)', clearProps: 'transform,opacity' }, 0.56);
        }
        if (legendRows.length) {
            tl.fromTo(legendRows, { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.44, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.62);
        }
    }

    function animateTopSales(element) {
        const tl = gsap.timeline({
            onComplete: () => {
                tweens.delete(tl);
                complete(element);
            },
        });
        tweens.add(tl);

        const headerEl = element.querySelector(':scope > header');
        const leaderRows = element.querySelectorAll('.cwh-leader-row');
        const catMix = element.querySelector('.cwh-category-mix');
        const stackSegs = element.querySelectorAll('.cwh-category-stacked > i');
        const catRows = element.querySelectorAll('.cwh-category-row');

        const preHide = [...(headerEl ? [headerEl] : []), ...leaderRows, ...(catMix ? [catMix] : []), ...catRows];
        if (preHide.length) gsap.set(preHide, { opacity: 0 });
        if (stackSegs.length) gsap.set(stackSegs, { scaleX: 0, transformOrigin: 'left center' });

        tl.fromTo(element, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.52, ease: 'power3.out', clearProps: 'transform,opacity' });
        if (headerEl) {
            tl.fromTo(headerEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.08);
        }
        if (leaderRows.length) {
            tl.fromTo(leaderRows, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.44, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.16);
        }
        if (catMix) {
            tl.fromTo(catMix, { opacity: 0, y: 16, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.54, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.22);
        }
        if (stackSegs.length) {
            tl.to(stackSegs, { scaleX: 1, duration: 0.68, stagger: 0.06, ease: 'power3.out', clearProps: 'transform' }, 0.36);
        }
        if (catRows.length) {
            tl.fromTo(catRows, { opacity: 0, x: 12 }, { opacity: 1, x: 0, duration: 0.4, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.42);
        }
    }

    function animateCostStructure(element) {
        const tl = gsap.timeline({
            onComplete: () => {
                tweens.delete(tl);
                complete(element);
            },
        });
        tweens.add(tl);

        const headerEl = element.querySelector(':scope > header');
        const subHeads = element.querySelectorAll('.cwh-subblock-head');
        const cogsTiles = element.querySelectorAll('.cwh-cogs-tile');
        const opexCards = element.querySelectorAll('.cwh-opex-card');

        const preHide = [...(headerEl ? [headerEl] : []), ...subHeads, ...cogsTiles, ...opexCards];
        if (preHide.length) gsap.set(preHide, { opacity: 0 });

        tl.fromTo(element, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.52, ease: 'power3.out', clearProps: 'transform,opacity' });
        if (headerEl) {
            tl.fromTo(headerEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.08);
        }
        if (subHeads.length) {
            tl.fromTo(subHeads, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.42, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.14);
        }
        if (cogsTiles.length) {
            tl.fromTo(cogsTiles, { opacity: 0, y: 18, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, stagger: 0.05, ease: 'back.out(1.35)', clearProps: 'transform,opacity' }, 0.22);
        }
        if (opexCards.length) {
            tl.fromTo(opexCards, { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.48, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.28);
        }
    }

    function animatePanelWithBars(element) {
        const tl = gsap.timeline({
            onComplete: () => {
                tweens.delete(tl);
                complete(element);
            },
        });
        tweens.add(tl);

        tl.fromTo(
            element,
            { opacity: 0, y: 34, scale: 0.97 },
            { opacity: 1, y: 0, scale: 1, duration: 0.78, ease: 'power3.out', clearProps: 'transform,opacity' }
        );

        const trackBars = element.querySelectorAll('.cwh-rank-track > i, .cwh-business-bar > i, .cwh-completion > i');
        if (trackBars.length) {
            tl.fromTo(
                trackBars,
                { scaleX: 0, transformOrigin: 'left center' },
                { scaleX: 1, duration: 0.9, stagger: 0.06, ease: 'power3.out', clearProps: 'transform' },
                0.22
            );
        }
    }

    const motionOn = () => document.documentElement?.classList.contains('sm-motion-on');
    const EDITORIAL_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
    const kpiPrev = new WeakMap();
    const animatedViz = new WeakSet();
    const safetyTimers = new Set();
    const mountedAt = performance.now();

    function parseMetricNum(text) {
        const cleaned = String(text || '').replace(/[^0-9.\-]/g, '');
        if (!cleaned || cleaned === '-' || cleaned === '.') return null;
        const n = Number(cleaned);
        return Number.isFinite(n) ? n : null;
    }

    function playAnim(el, frames, timing, onDone) {
        if (!el || !el.animate) {
            onDone?.();
            return null;
        }
        const a = el.animate(frames, timing);
        animations.add(a);
        const finish = () => {
            animations.delete(a);
            onDone?.();
        };
        a.finished.then(finish, finish);
        return a;
    }

    function animateCashSvg(svg, force = false) {
        if (!svg || reduced || !motionOn()) return;
        if (!force && animatedViz.has(svg)) return;
        animatedViz.add(svg);
        const dataGroups = [...svg.querySelectorAll(':scope > g:not(.sf-cash-grid):not(.sf-cash-hits):not(.sf-cash-xaxis)')];
        const lineGroup = dataGroups.find((g) => g.querySelector('path'));
        if (lineGroup) {
            // Balance mode line/area chart -> Apple Stocks left-to-right draw (grid & axes stay crisp!)
            playAnim(
                lineGroup,
                [
                    { clipPath: 'inset(0 100% 0 0)', opacity: 0.65 },
                    { clipPath: 'inset(0 0 0 0)', opacity: 1 },
                ],
                { duration: 680, delay: 40, easing: EDITORIAL_EASE, fill: 'backwards' }
            );
            return;
        }
        const barRects = dataGroups.flatMap((g) => [...g.querySelectorAll('rect')]).slice(0, 64);
        if (barRects.length) {
            barRects.forEach((rect, i) => {
                rect.style.transformBox = 'fill-box';
                rect.style.transformOrigin = 'center bottom';
                playAnim(
                    rect,
                    [
                        { transform: 'scaleY(0)', opacity: 0.35 },
                        { transform: 'scaleY(1)', opacity: 1 },
                    ],
                    { duration: 520, delay: Math.min(40 + i * 14, 340), easing: EDITORIAL_EASE, fill: 'backwards' }
                );
            });
        }
    }

    function animateRoseDonut(wrap, force = false) {
        if (!wrap || reduced || !motionOn()) return;
        const slices = [...wrap.querySelectorAll('.sm-rose-slice-g')];
        if (!slices.length) return;
        if (!force && animatedViz.has(wrap)) return;
        animatedViz.add(wrap);
        slices.forEach((slice, i) => {
            slice.style.transformBox = 'view-box';
            slice.style.transformOrigin = '50% 50%';
            playAnim(
                slice,
                [
                    { opacity: 0, transform: 'scale(0.52) rotate(-14deg)' },
                    { opacity: 1, transform: 'scale(1) rotate(0deg)' },
                ],
                { duration: 560, delay: 50 + i * 48, easing: EDITORIAL_EASE, fill: 'backwards' }
            );
        });
    }

    function animateSparkline(viz, force = false) {
        if (!viz || reduced || !motionOn()) return;
        const svg = viz.querySelector('svg');
        if (!svg) return;
        if (!force && animatedViz.has(svg)) return;
        animatedViz.add(svg);
        playAnim(
            svg,
            [
                { clipPath: 'inset(0 100% 0 0)', opacity: 0.7 },
                { clipPath: 'inset(0 0 0 0)', opacity: 1 },
            ],
            { duration: 680, delay: 80, easing: EDITORIAL_EASE, fill: 'backwards' }
        );
        const dot = svg.querySelector('circle');
        if (dot) {
            dot.style.transformBox = 'fill-box';
            dot.style.transformOrigin = 'center center';
            playAnim(
                dot,
                [
                    { opacity: 0, transform: 'scale(0)' },
                    { opacity: 1, transform: 'scale(1)' },
                ],
                { duration: 300, delay: 560, easing: EDITORIAL_EASE, fill: 'backwards' }
            );
        }
    }

    function animateSegmentedBars(container, force = false) {
        if (!container || reduced || !motionOn()) return;
        const bars = [...container.querySelectorAll('.sf-op-seg-bar, .sf-v3-ratio-bar, .sf-v3-health-track')];
        for (const bar of bars) {
            if (!force && animatedViz.has(bar)) continue;
            const pieces = [...bar.querySelectorAll(':scope > .sf-op-seg-piece, :scope > span')];
            if (!pieces.length) continue;
            animatedViz.add(bar);
            pieces.forEach((piece, i) => {
                playAnim(
                    piece,
                    [
                        { transformOrigin: 'left center', transform: 'scaleX(0)' },
                        { transformOrigin: 'left center', transform: 'scaleX(1)' },
                    ],
                    { duration: 520, delay: 70 + i * 42, easing: EDITORIAL_EASE, fill: 'backwards' }
                );
            });
        }
    }

    function animateInnerViz(element, force = false) {
        if (reduced || !motionOn()) return;

        // 1. KPI Hero Sparkline (.sf-op-kpi-viz svg)
        for (const viz of element.querySelectorAll('.sf-op-kpi-viz')) {
            animateSparkline(viz, force);
        }

        // 2. Segmented Allocation & Ratio Bars (KPI cards 2-4, Cash Bank Bar, Working Capital, Reconciliation)
        animateSegmentedBars(element, force);

        // 3. Revenue sources & Cost breakdown Rose/Donut Petals (.sf-op-donut-wrap)
        for (const wrap of element.querySelectorAll('.sf-op-donut-wrap')) {
            animateRoseDonut(wrap, force);
        }

        // 4. Other horizontal/vertical bars across CWH & Revenue Overview
        const hBars = [...element.querySelectorAll('.sf-bm-share-track > i, .sf-op-rank-bar > span, .sm-luma-bar-fill, .sm-luma-mini-seg, .sm-luma-alloc-seg')].slice(0, 24);
        hBars.forEach((bar, i) => {
            if (!force && animatedViz.has(bar)) return;
            animatedViz.add(bar);
            playAnim(
                bar,
                [
                    { transformOrigin: 'left center', transform: 'scaleX(0)' },
                    { transformOrigin: 'left center', transform: 'scaleX(1)' },
                ],
                { duration: 480, delay: Math.min(70 + i * 28, 280), easing: EDITORIAL_EASE, fill: 'backwards' }
            );
        });
        const vBars = [...element.querySelectorAll('.cwh-bar-stack, .sm-luma-col-bar-fill, .cwh-cat-bar, .recharts-bar-rectangle')].slice(0, 32);
        vBars.forEach((bar, i) => {
            if (!force && animatedViz.has(bar)) return;
            animatedViz.add(bar);
            playAnim(
                bar,
                [
                    { transformOrigin: 'bottom center', transform: 'scaleY(0)', opacity: 0.35 },
                    { transformOrigin: 'bottom center', transform: 'scaleY(1)', opacity: 1 },
                ],
                { duration: 480, delay: Math.min(80 + i * 16, 300), easing: EDITORIAL_EASE, fill: 'backwards' }
            );
        });

        // 5. Cash Position SVG Chart (36 rising bars in In/Out & Net modes, stroke draw in Balance mode)
        const cashSvg = element.matches?.('.sf-cash-frame') ? element.querySelector('.sf-cash-svg') : null;
        if (cashSvg) {
            animateCashSvg(cashSvg, force);
        }

        // 6. Apple Watch Activity Ring sequential 32-capsule illumination on Financial Health Gauge
        if (element.matches?.('.sf-v3-health-card')) {
            const gauge = element.querySelector('.sf-v3-gauge-svg');
            if (gauge && (force || !animatedViz.has(gauge))) {
                const notches = [...gauge.querySelectorAll('.sf-v3-gauge-notch rect')];
                if (notches.length) {
                    animatedViz.add(gauge);
                    notches.forEach((rect, i) => {
                        const targetOp = Number(rect.getAttribute('opacity') || 1);
                        rect.style.transformBox = 'fill-box';
                        rect.style.transformOrigin = 'center bottom';
                        playAnim(
                            rect,
                            [
                                { opacity: Math.min(0.14, targetOp), transform: 'scaleY(0.65)' },
                                { opacity: targetOp, transform: 'scaleY(1)' },
                            ],
                            { duration: 360, delay: 40 + i * 14, easing: EDITORIAL_EASE, fill: 'backwards' }
                        );
                    });
                }
            }
            const pills = [...element.querySelectorAll('.sf-v3-health-pill')];
            pills.forEach((pill, i) => {
                if (!force && animatedViz.has(pill)) return;
                animatedViz.add(pill);
                playAnim(
                    pill,
                    [
                        { opacity: 0.45, translate: '0 6px' },
                        { opacity: 1, translate: '0 0' },
                    ],
                    { duration: 340, delay: 160 + i * 40, easing: EDITORIAL_EASE, fill: 'backwards' }
                );
            });
        }

        // 7. Subtle diagonal wave across Branch Performance Heatmap cells (row + col)
        if (element.matches?.('.sf-v3-heatmap-card')) {
            const matrix = element.querySelector('.sf-v3-heatmap-matrix');
            if (matrix && (force || !animatedViz.has(matrix))) {
                const rows = [...matrix.querySelectorAll('.sf-v3-hm-row')];
                if (rows.length) {
                    animatedViz.add(matrix);
                    rows.forEach((row, rIdx) => {
                        const cells = [...row.querySelectorAll('.sf-v3-hm-cell')];
                        cells.forEach((cell, cIdx) => {
                            playAnim(
                                cell,
                                [
                                    { opacity: 0.25, transform: 'scale(0.92)' },
                                    { opacity: 1, transform: 'scale(1)' },
                                ],
                                { duration: 340, delay: 40 + (rIdx + cIdx) * 22, easing: EDITORIAL_EASE, fill: 'backwards' }
                            );
                        });
                    });
                }
            }
        }
    }

    function revealLumaEditorial(element) {
        const kind = element.dataset.smMotionKind;
        const index = Number(element.dataset.smMotionIndex || 0);
        const isKpi = kind === 'luma-kpi' || kind === 'card';
        const isIntel = kind === 'luma-intel';
        triggerKpiReveal(element);
        const delay = isKpi ? Math.min(index * 45, 160) : isIntel ? Math.min(index * 60, 120) : 0;
        const duration = isKpi ? 380 : 360;
        const startOpacity = isKpi ? 0.45 : isIntel ? 0.78 : 0.65;
        const startY = isKpi ? '0 10px' : '0 8px';
        playAnim(
            element,
            [
                { opacity: startOpacity, translate: startY },
                { opacity: 1, translate: '0 0' },
            ],
            { duration, delay, easing: EDITORIAL_EASE, fill: 'backwards' },
            () => complete(element)
        );
        animateInnerViz(element);
    }

    function snapshotKpiNodes() {
        const now = performance.now();
        const initialQuiet = now - mountedAt < 850;
        for (const el of root.querySelectorAll('.sf-op-kpi-val, .sm-luma-kpi-val, .sf-op-kpi-tag, .sm-luma-kpi-tag')) {
            // Skip KPI values already driven by Apple Per-Digit Odometer (<AnimatedAmount>)
            if (el.querySelector('.sm-odo-root')) continue;
            const text = el.textContent?.trim() || '';
            if (!text) continue;
            const prev = kpiPrev.get(el);
            const num = parseMetricNum(text);
            if (!prev) {
                kpiPrev.set(el, { text, num, lastRollAt: 0, anim: null });
                continue;
            }
            if (prev.text === text) continue;
            const dir = prev.num !== null && num !== null ? (num >= prev.num ? 1 : -1) : 1;
            const withinCooldown = initialQuiet || now - prev.lastRollAt < 750;
            prev.text = text;
            prev.num = num;
            if (withinCooldown || reduced || !motionOn()) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > window.innerHeight) continue;
            prev.lastRollAt = now;
            if (prev.anim) {
                try { prev.anim.cancel(); } catch (_) {}
            }
            prev.anim = playAnim(
                el,
                [
                    { opacity: 0.55, translate: `0 ${dir * 5}px` },
                    { opacity: 1, translate: '0 0' },
                ],
                { duration: 320, easing: EDITORIAL_EASE },
                () => { prev.anim = null; }
            );
        }
    }

    // Re-animate Cash SVG chart & Rose Donut petals smoothly when switching chart tabs
    // (In vs Out <-> Net <-> Balance, Branch <-> Channel, Branch <-> Category).
    const onChartTabClick = (ev) => {
        if (reduced || !motionOn()) return;
        const cashTab = ev.target?.closest?.('.sf-cash-mode-seg button');
        if (cashTab) {
            const frame = cashTab.closest('.sf-cash-frame');
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    const svg = frame?.querySelector('.sf-cash-svg');
                    if (svg) animateCashSvg(svg, true);
                });
            });
            return;
        }
        const rankTab = ev.target?.closest?.('.sf-op-rank-card .sf-v3-seg button');
        if (rankTab) {
            const card = rankTab.closest('.sf-op-rank-card');
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    const wrap = card?.querySelector('.sf-op-donut-wrap');
                    if (wrap) animateRoseDonut(wrap, true);
                });
            });
        }
    };
    root.addEventListener('click', onChartTabClick);

    let watchRaf = 0;
    const kpiWatcher =
        !reduced && typeof MutationObserver !== 'undefined'
            ? new MutationObserver(() => {
                  if (watchRaf) return;
                  watchRaf = requestAnimationFrame(() => {
                      watchRaf = 0;
                      snapshotKpiNodes();
                      refresh();
                      // Catch async chart/bar SVGs that populated AFTER their card first registered!
                      if (motionOn()) {
                          for (const el of nodes) {
                              if (!revealed.has(el) || !el.isConnected) continue;
                              const r = el.getBoundingClientRect();
                              if (r.top < window.innerHeight && r.bottom > 0) {
                                  animateInnerViz(el, false);
                              }
                          }
                      }
                  });
              })
            : null;
    kpiWatcher?.observe(root, { childList: true, subtree: true, characterData: true });

    function reveal(element) {
        if (!element || revealed.has(element)) return;
        revealed.add(element);
        observer?.unobserve(element);
        element.classList.remove('sm-dashboard-pending');

        if (reduced) {
            complete(element);
            return;
        }

        // Batch 3 + Apple Financial Overview Editorial Mode when sidebar Motion switch is ON:
        // crisp zero-bounce reveals across all 3 ReUI Luma Dashboards.
        if (motionOn() && (element.dataset.smMotionKind === 'luma-kpi' || element.dataset.smMotionKind === 'luma-frame' || element.dataset.smMotionKind === 'luma-intel')) {
            revealLumaEditorial(element);
            return;
        }

        if (gsap) {
            const kind = element.dataset.smMotionKind;
            const index = Number(element.dataset.smMotionIndex || 0);

            if (kind === 'hero-sales') {
                animateHeroNetSales(element);
                return;
            }
            if (kind === 'hero-profit') {
                animateHeroProfit(element);
                return;
            }
            if (kind === 'hero-distribution') {
                animateHeroDistribution(element);
                return;
            }
            if (kind === 'top-sales') {
                animateTopSales(element);
                return;
            }
            if (kind === 'cost-structure') {
                animateCostStructure(element);
                return;
            }
            if (kind === 'header') {
                const t = gsap.fromTo(
                    element,
                    { opacity: 0, y: -14 },
                    {
                        opacity: 1,
                        y: 0,
                        duration: 0.65,
                        ease: 'power3.out',
                        clearProps: 'transform,opacity',
                        onComplete: () => complete(element),
                    }
                );
                trackTween(t);
                return;
            }
            if (kind === 'card') {
                const t = gsap.fromTo(
                    element,
                    { opacity: 0, y: 36, scale: 0.92 },
                    {
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        duration: 0.82,
                        delay: Math.min(0.28 + index * 0.11, 0.85),
                        ease: 'back.out(1.5)',
                        clearProps: 'transform,opacity',
                        onStart: () => triggerKpiReveal(element),
                        onComplete: () => complete(element),
                    }
                );
                trackTween(t);
                return;
            }

            animatePanelWithBars(element);
            return;
        }

        // Fallback if GSAP is unavailable
        if (!element.animate) {
            complete(element);
            return;
        }
        const card = element.dataset.smMotionKind === 'card';
        const a = element.animate(
            [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
            {
                duration: card ? 320 : 400,
                delay: card ? Number(element.dataset.smMotionIndex) * 60 : 0,
                easing: 'cubic-bezier(.22,.75,.25,1)',
                fill: 'backwards',
            }
        );
        animations.add(a);
        a.onfinish = () => {
            animations.delete(a);
            a.cancel();
            complete(element);
        };
    }

    const observer =
        !reduced && typeof IntersectionObserver !== 'undefined'
            ? new IntersectionObserver(
                  (entries) => {
                      for (const entry of entries) {
                          if (entry.isIntersecting) reveal(entry.target);
                      }
                  },
                  { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
              )
            : null;

    function register(element, kind, index = 0) {
        if (!element || registered.has(element)) return;
        registered.add(element);
        nodes.add(element);
        element.dataset.smMotionKind = kind;
        element.dataset.smMotionIndex = String(index);
        if (element.offsetWidth === 0 && element.offsetHeight === 0) {
            complete(element);
            return;
        }
        // In Motion mode, never blank cards/frames to opacity: 0.
        // Above-the-fold cards animate immediately; below-the-fold visual sections
        // (Cash Chart, Financial Health 32-notch Gauge, Branch Heatmap) stay visible
        // and fire their signature inner reveal ONCE when scrolled into view!
        if (motionOn() && (kind === 'luma-kpi' || kind === 'luma-frame' || kind === 'luma-intel')) {
            const rect = element.getBoundingClientRect();
            const inViewNow = rect.top < window.innerHeight * 0.96 && rect.bottom > 0;
            if (inViewNow || !observer) {
                reveal(element);
            } else {
                observer.observe(element);
            }
            return;
        }
        if (observer) {
            element.classList.add('sm-dashboard-pending');
            observer.observe(element);
            // Safety guard: if already in viewport and observer didn't fire, reveal smoothly.
            const t = setTimeout(() => {
                safetyTimers.delete(t);
                if (!revealed.has(element) && element.isConnected) {
                    const r = element.getBoundingClientRect();
                    if (r.top < window.innerHeight + 80 && r.bottom > 0) {
                        reveal(element);
                    }
                }
            }, 900);
            safetyTimers.add(t);
        } else {
            reveal(element);
        }
    }

    function refresh() {
        register(root.querySelector('.sf-v3-header,.sf-heading,.sf-space-header,.cwh-toolbar,.cwh-space-header,.sm-revenue-toolbar,.sm-revenue-space-header'), 'header');

        // Batch 3: Modern ReUI Luma KPI Cards & Frames across all 3 Dashboards
        // (Financial Overview, Central Warehouse, So Mot Revenue Overview)
        if (motionOn()) {
            const lumaKpis = [...root.querySelectorAll('.sf-op-kpi-card:not(.is-skeleton), .sm-luma-kpi-card:not(.is-skeleton)')];
            lumaKpis.forEach((el, index) => register(el, 'luma-kpi', index));

            const lumaFrames = [
                ...root.querySelectorAll(
                    '.sf-op-luma-frame:not(.is-skeleton):not(.sf-op-kpi-card), .sm-luma-frame:not(.is-skeleton)'
                ),
            ];
            for (const frame of lumaFrames) {
                if (!lumaFrames.some((parent) => parent !== frame && parent.contains(frame))) {
                    register(frame, 'luma-frame');
                }
            }

            // Financial Overview lower signature visual cards (scroll-triggered once, zero blanking):
            // 32-capsule Financial Health Gauge, Branch Performance Heatmap, Control Cards
            const intelCards = [
                ...root.querySelectorAll('.sf-v3-health-card, .sf-v3-heatmap-card, .sf-v3-control-card'),
            ];
            intelCards.forEach((el, index) => register(el, 'luma-intel', index));

            snapshotKpiNodes();
            return;
        }

        const heroSales = root.querySelector('.cwh-sales-insights > .cwh-sales-trend, .sm-rev-hero-sales, .sf-v3-hero-cash');
        const heroProfit = root.querySelector('.cwh-profit-hero, .sm-rev-hero-profit, .sf-v3-hero-treasury');
        const heroDist = root.querySelector('.cwh-sales-insights > .cwh-distribution');
        const topSales = root.querySelector('.cwh-top-sales');
        const costStructure = root.querySelector('.cwh-cost-structure');
        if (heroSales) register(heroSales, 'hero-sales', 0);
        if (heroProfit) register(heroProfit, 'hero-profit', 1);
        if (heroDist) register(heroDist, 'hero-distribution', 2);
        if (topSales) register(topSales, 'top-sales', 3);
        if (costStructure) register(costStructure, 'cost-structure', 4);

        [...root.querySelectorAll('.sf-v3-control-card,.sf-top-financials>.sf-bank-hero,.sf-financial-stack>.sf-metric,.cwh-kpi,.sm-revenue-kpi')].forEach(
            (el, index) => register(el, 'card', index + 1)
        );

        const panels = [
            ...root.querySelectorAll(
                '.sf-v3-section,.sc-opening-warning,.sf-movement-attention-row,.sf-recent-section,.sc-grid-recent,.sc-grid-movement,.sf-cash-panel,.sf-needs-panel,.sf-expense-workspace,.sc-grid-banks,.cwh-panel,.sm-revenue-chart-panel,.sm-revenue-comparison'
            ),
        ];
        for (const panel of panels) {
            if (!panels.some((parent) => parent !== panel && parent.contains(panel))) {
                register(panel, 'panel');
            }
        }
    }

    refresh();

    return {
        root,
        refresh,
        destroy() {
            cancelAnimationFrame(watchRaf);
            root.removeEventListener('click', onChartTabClick);
            observer?.disconnect();
            kpiWatcher?.disconnect();
            for (const t of safetyTimers) clearTimeout(t);
            safetyTimers.clear();
            for (const t of tweens) t.kill();
            tweens.clear();
            for (const a of animations) a.cancel();
            animations.clear();
            for (const el of nodes) el.classList.remove('sm-dashboard-pending');
            root.classList.remove('sm-dashboard-motion');
        },
    };
}

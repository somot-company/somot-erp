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

    function reveal(element) {
        if (revealed.has(element)) return;
        revealed.add(element);
        observer?.unobserve(element);
        element.classList.remove('sm-dashboard-pending');

        if (reduced) {
            complete(element);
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
                  { threshold: 0.06 }
              )
            : null;

    function register(element, kind, index = 0) {
        if (!element || registered.has(element)) return;
        registered.add(element);
        nodes.add(element);
        element.dataset.smMotionKind = kind;
        element.dataset.smMotionIndex = String(index);
        if (observer) {
            element.classList.add('sm-dashboard-pending');
            observer.observe(element);
        } else {
            reveal(element);
        }
    }

    function refresh() {
        register(root.querySelector('.sf-v3-header,.sf-heading,.sf-space-header,.cwh-toolbar,.cwh-space-header,.sm-revenue-toolbar,.sm-revenue-space-header'), 'header');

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
            observer?.disconnect();
            for (const t of tweens) t.kill();
            tweens.clear();
            for (const a of animations) a.cancel();
            animations.clear();
            for (const el of nodes) el.classList.remove('sm-dashboard-pending');
            root.classList.remove('sm-dashboard-motion');
        },
    };
}

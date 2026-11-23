# So Mot digital brand palette
Approved reference supplied by Jimmy on 18 November 2026.

| Token | HEX | Usage |
|---|---|---|
| Brand dark | #163917 | Sidebar, important headings, gradient endpoint |
| Brand green | #3B7D3B | Primary actions, selected controls, income chart, result |
| Brand white | #FFFFFF | Cards, tables, readable content surfaces |
| Brand yellow | #FED350 | Small brand accents and attention indicators |
| Brand red | #AD1F25 | Destructive actions, overdue amounts, negative result |
| Derived pale green | #EDF3EF | Dropdowns, switch rails, table headers |
| Neutral subtle | #F7F7F7 | Quiet KPI surfaces |
| Neutral backing | #F5F5F5 | Neutral layers when explicitly used |
| Neutral border | #E6E6E6 | Borders where needed |

## Reference interpretation
The first reference labels RGB(22,57,23) and RGB(59,125,59), which convert to #163917 and #3B7D3B and match its upper gradient labels. Its lower HEX labels #04AE9B/#14C2F3 conflict with these RGB values and are NOT used. Secondary colors match both RGB and HEX: #FED350 and #AD1F25.

## UI rules
- Keep current neutral page backgrounds and white cards. Brand alignment is not approval for a full green workspace.
- Use one pale-green role for controls and table headers; active segmented item stays white.
- Never use yellow text on white. Use dark brand text on yellow.
- Keep functional state/data distinctions. Rose outflow and blue sales data are semantic series, not additional primary brand colors. Do not recolor bank logos, uploaded images or source documents.
- Chart income follows brand green to derived lighter green; outflow remains contrasting rose/lilac.
- Preserve current Nunito typography, layout, dimensions and financial calculations.

## Source of truth
somot_theme/static/src/scss/brand_tokens.scss defines shared CSS tokens.
brand_system.scss applies backend roles; brand_login.scss applies login roles.
variables.scss sets native Odoo primary/action colors at build time.
The 18 November migration normalizes only exact legacy brand literals in 17 custom SCSS files; source backups and changed-files manifest: backups/brand_system_20261118.

## Verification
Asset compilation, contrast and existing chart integration checks are performed separately; visual acceptance by Jimmy is still required.

## Current UI trial — 18 November
Jimmy requested an emerald alternative to official leaf green. Sampled image flat green: RGB(1,97,59) = #01613B; derived dark #034B30; control tint #EDF5F1. These replace green UI roles for evaluation, without changing official brand reference above. Yellow/red and neutral page/card surfaces retained. Chart income uses #01613B to #4BAF88. Backup emerald_trial_20261118.

## Finance refinement — 18 November
Reviewed UI roles: totals #18352C, financial icons #147451, page #F3F6F4, panels #FFFFFF, KPI fill #F6F8F7, control/header mint #E6F1EB. Status details retain semantic red/green. Active controls have emerald text and visible border; enabled bank actions have stronger icon contrast while disabled demo actions remain disabled. Movement uses fixed #147451 Money In and #765D94 Money Out strokes; only fill opacity fades vertically. These are two cash-flow series, not period comparison. Bank balance dark surface/white amount retained.

## Shared three-level CSS hierarchy
- Level 1 #01613B: sidebar, primary buttons and Bank Balances hero (same solid color). Hover #034B30.
- Level 2 #E6F1EB: secondary controls, switches, dropdowns, table headers.
- Level 3 #F3F6F4: alternating table rows and secondary surfaces/KPI fills.
- Main panels/active switch items stay white; body totals #18352C, dashboard line icons #3B7D3B.
- Semantic errors/warnings and chart series retain their meaning.
Source: brand_tokens.scss + color_hierarchy.scss. React chart consumes inherited CSS tokens through Shadow DOM. Native selected/hover table states preserved.

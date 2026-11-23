# Financial Overview — phase 1

The finance hero is part of the existing Invoicing dashboard renderer. The large
bank card displays recorded statement balances by original currency; no PHP/VND
sums or live-bank claims. Bank/currency filters affect only treasury figures.
The business-unit selector is limited to currently selected, authorized units.

Net Sales, Recognized Costs and Operating Result are derived from the native
So Mot Company P&L snapshot (including source policy, inventory hooks, analytic
allocation and matched internal elimination). Costs = -(Total COGS + Total Opex);
Operating Result = EBIT. Other income, interest and income tax are excluded.
No invented comparison percentages. No activity or insufficient data is shown
as a dash. Incomplete periods are provisional; draft bills are review items,
not recognized costs. Full accounting access is required for this summary.

Loading makes only a transient native P&L report and its transient detail rows;
it never creates revenue, bills, bank transactions or financial journal entries.
Card links open the current report or revenue sources. Existing Demo mode adds
fictional client-only hero values, clearly labeled and financially inert; Exit
Demo restores server data. Phase 2 expense workboard is not part of this change.

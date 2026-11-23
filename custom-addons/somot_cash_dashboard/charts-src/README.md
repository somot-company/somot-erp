# So Mot Movement Chart

React/Recharts island mounted and unmounted by an OWL component. Built locally; no CDN or external data calls at runtime. Styling lives in a Shadow DOM to prevent Tailwind/Bootstrap conflicts.

Build: `npm ci && npm run build`. Commit package-lock.json and the generated static/lib/movement-chart/movement-chart.js. Do not commit node_modules.

chart.tsx: adapted from shadcn/ui new-york-v4 Chart primitives (MIT, license included); uses clsx instead of cn. Area interactive composition follows shadcn chart-area-interactive, with So Mot labels, currency, accessible legend toggles and unstacked series. No global Tailwind installation.

Date presets filter the received selected-period data relative to its latest statement date. They cannot fetch dates outside the global dashboard range. All is default; no currency conversion or financial writes.

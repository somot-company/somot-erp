import {build} from "esbuild";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const output="../static/lib/movement-chart/movement-chart.js";
await build({entryPoints:["index.tsx"],bundle:true,minify:true,format:"iife",globalName:"SomotMovementChart",target:"es2020",define:{"process.env.NODE_ENV":'"production"'},loader:{".css":"text"},legalComments:"eof",outfile:output});
const hash=createHash("sha256").update(readFileSync(output)).digest("hex").slice(0,12);
const adapter="../static/src/movement_chart.js";
const text=readFileSync(adapter,"utf8").replace(/movement-chart\.js(?:\?v=[a-f0-9]+)?"/,`movement-chart.js?v=${hash}"`);
writeFileSync(adapter,text);
console.log(`Built chart with cache fingerprint ${hash}`);

const revenueAdapter="../../somot_revenue_control/static/src/revenue_chart.js";
writeFileSync(revenueAdapter,readFileSync(revenueAdapter,"utf8").replace(/movement-chart\.js(?:\?v=[a-f0-9]+)?"/,`movement-chart.js?v=${hash}"`));

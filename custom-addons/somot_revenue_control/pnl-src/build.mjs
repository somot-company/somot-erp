import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname } from "node:path";

const output = "../static/lib/pnl-matrix/pnl-matrix.js";
mkdirSync(dirname(output), { recursive: true });

await build({
  entryPoints: ["index.tsx"],
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "SomotPnlMatrix",
  target: "es2020",
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".css": "text" },
  legalComments: "eof",
  outfile: output,
});

const hash = createHash("sha256").update(readFileSync(output)).digest("hex").slice(0, 12);
const adapter = "../static/src/pnl_matrix_action.js";
if (existsSync(adapter)) {
  const text = readFileSync(adapter, "utf8").replace(
    /pnl-matrix\.js(?:\?v=[a-zA-Z0-9]+)?"/,
    `pnl-matrix.js?v=${hash}"`
  );
  writeFileSync(adapter, text);
}
console.log(`Built pnl-matrix island with cache fingerprint ${hash}`);

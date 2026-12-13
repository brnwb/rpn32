// The vendored copy isn't represented in pnpm's dependency graph.
import { readFileSync } from "node:fs";

const vendor = new URL("../packages/core/src/vendor/decimal.js/", import.meta.url);
const source = readFileSync(new URL("decimal.mjs", vendor), "utf8");
const version = source.match(/decimal\.js v(\d+\.\d+\.\d+)/)?.[1];
if (!version) throw new Error("Cannot identify the vendored decimal.js version");

const response = await fetch("https://registry.npmjs.org/-/npm/v1/security/advisories/bulk", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ "decimal.js": [version] }),
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) throw new Error(`npm advisory lookup failed: HTTP ${response.status}`);
const advisories = await response.json();
if (Object.keys(advisories).length) {
  console.error(advisories);
  throw new Error(`Review advisories for vendored decimal.js ${version}`);
}
console.log(`No known advisories for vendored decimal.js ${version}`);

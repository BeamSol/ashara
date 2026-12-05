// Run: cd web && npm run test:extract   (same cases as tests/test_extract.py)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extract } from "../lib/extract.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = fs.readFileSync(path.join(here, "..", "..", "server", "seed", "posts.csv"), "utf8").trim().split("\n");
function parse(line) { // minimal CSV: fields may be "quoted"
  const out = []; let cur = "", q = false;
  for (const ch of line) { if (ch === '"') q = !q; else if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch; }
  out.push(cur); return out;
}
let ok = 0; const misses = [];
for (const line of raw.slice(1)) {
  const [id, , text, accts, price] = parse(line);
  const got = extract(text);
  const want = accts ? accts.split(";") : [];
  const a = got.accounts.map((x) => x.value);
  const priceOk = price ? got.prices[0] === Number(price) : got.prices.length === 0;
  if (JSON.stringify(a) === JSON.stringify(want) && priceOk) ok++; else misses.push([id, a, got.prices]);
}
console.log(`${ok} of ${raw.length - 1} correct`, misses.length ? JSON.stringify(misses) : "");
process.exit(ok === raw.length - 1 ? 0 : 1);

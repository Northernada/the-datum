// Lets the AI curator look at art that didn't come from the paper. Its facts and
// picture come from Preprod, where a piece is made before it is moved to Midgard.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { staff } from "../lib/claude.mjs";
import { refresh } from "../lib/gallery.mjs";

const at = (p) => new URL(`../${p}`, import.meta.url), json = (p, or) => readFile(at(p), "utf8").then(JSON.parse, () => or);
const config = await json("config.json");
globalThis.window = {}; await import(at("site/config.js").href);
const mint = window.PAPER.mint;
if (!/^https:/.test(mint)) { console.log("The gallery is not open yet."); process.exit(0); }
if (!process.env.ANTHROPIC_API_KEY) { console.log("No ANTHROPIC_API_KEY yet, so nobody can look at new pieces."); process.exit(0); }
const r = await fetch(new URL("api/gallery", mint.replace(/\/?$/, "/")), { signal: AbortSignal.timeout(30_000) });
if (!r.ok) throw new Error(`the mint answered ${r.status}`);
const units = (await r.json()).items.filter((i) => !i.datum).map((i) => i.unit);
const info = async (unit) => {
  const q = await fetch("https://preprod.koios.rest/api/v1/asset_info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ _asset_list: [[unit.slice(0, 56), unit.slice(56)]] }), signal: AbortSignal.timeout(60_000) });
  if (!q.ok) throw new Error(`Koios answered ${q.status}`);
  return (await q.json())[0] ?? {};
};
const picture = async (cid) => {
  const p = await fetch(`https://ipfs.io/ipfs/${cid}`, { signal: AbortSignal.timeout(90_000) });
  if (!p.ok) throw new Error(`the picture could not be fetched (${p.status})`);
  const parts = []; let n = 0;
  for await (const c of p.body) { n += c.length; if (n > 6_000_000) throw new Error("the picture is over 6 MB"); parts.push(c); }
  return Buffer.concat(parts);
};
await mkdir(at("site/gallery"), { recursive: true });
const { approved, seen } = await refresh({ units, info, picture, look: staff({ model: config.model, budgets: config.budgets }).look, seen: await json("gallery/checked.json", {}), save: (f, d) => writeFile(at(`site/gallery/${f}`), d), limit: config.gallery.checksPerRun, log: console.log });
await writeFile(at("gallery/checked.json"), `${JSON.stringify(seen, null, 1)}\n`);
await writeFile(at("site/gallery/approved.json"), `${JSON.stringify(approved)}\n`);

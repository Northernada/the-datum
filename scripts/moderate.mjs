import { readFile } from "node:fs/promises";
import { github } from "../lib/github.mjs";
import { moderate } from "../lib/moderate.mjs";
import { staff } from "../lib/claude.mjs";
import { deskStaff } from "../lib/desk.mjs";

const at = (p) => new URL(`../${p}`, import.meta.url), config = JSON.parse(await readFile(at("config.json"), "utf8"));
globalThis.window = {}; await import(at("site/config.js").href);
// Adverts are paid to the adverts wallet on Midgard, so they open when the mint does.
const [owner, repo] = process.env.GITHUB_REPOSITORY.split("/"), { mint } = window.PAPER;
let desk = null;
if (config.ads.open && /^https:/.test(mint)) {
  const r = await fetch(new URL("api/money", mint.replace(/\/?$/, "/")), { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (r?.ok) desk = await r.json(); else console.log("The mint could not be reached, so adverts wait."); // payments are looked for again next time
}
config.ads.address = desk?.adverts?.address ?? ""; config.ads.page = `${process.env.PAPER_URL || `https://${owner}.github.io/${repo}/`}pay.html`;
await moderate({ config, payments: async () => desk.payments, gh: github({ repo: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN }), 
  // With an API key they are read at once. Without one, a scheduled Claude task reads them once a day: see lib/desk.mjs.
  staff: process.env.ANTHROPIC_API_KEY ? staff({ model: config.model, budgets: config.budgets }) : deskStaff(JSON.parse(await readFile(at("desk/verdicts.json"), "utf8"))) });

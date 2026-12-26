import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { connect } from "./connect.mjs";
import { demoChain, demoWallets } from "./lib/demo-chain.mjs";
import { Market } from "./lib/market.mjs";
import { Mint } from "./lib/mint.mjs";
import { loadSet, Sets } from "./lib/sets.mjs";
import { Till } from "./lib/till.mjs";
import { Wire } from "./lib/wire.mjs";
import { readWallets } from "./lib/wallets.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const env = process.env, demo = process.argv.includes("--demo");
const port = Number(env.PORT ?? 4180), host = env.HOST ?? "127.0.0.1", site = env.PAPER_URL?.replace(/\/?$/, "/");
const reason = (e) => (e.code === "ERR_MODULE_NOT_FOUND" ? "Midgard's kit is not built yet. Run: npm run mint:setup" : e.message);
if (process.argv.includes("--address")) {
  try { const c = await connect(); console.log(`The mint's Midgard address:\n  ${c.address}\nBalance: ${Number(await c.balance()) / 1e6} test ADA`); process.exit(0); }
  catch (e) { console.error(reason(e)); process.exit(1); }
}
if (!demo && !/^https:\/\//.test(site ?? "")) { console.error("Set PAPER_URL to the paper's web address, such as https://you.github.io/the-datum/"); process.exit(1); }
const web = async (path) => { const r = await fetch(new URL(path, site), { cache: "no-store", signal: AbortSignal.timeout(20_000) }); if (!r.ok) throw new Error(`the paper answered ${r.status}`); return r.json(); };
const disk = async (path) => JSON.parse(await readFile(here(`../site/${path}`), "utf8"));
const from = demo ? disk : web;
const wallets = demo ? demoWallets : await readWallets().catch((e) => { console.error(e.message); process.exit(1); });
const mint = new Mint({ wallet: wallets.minting, stateFile: demo ? null : env.STATE_FILE ?? here("./state.json"), chain: demo ? demoChain() : null,
  paper: { list: () => from("issues/list.json"), issue: (d) => from(`issues/${d}.json`) },
  hours: Number(env.MINT_HOURS ?? 72), price: Number(env.MINT_PRICE ?? 10), log: (m) => console.log(`${new Date().toISOString().slice(0, 16)} ${m}`) });
if (!Number.isInteger(mint.price) || mint.price < 2) { console.error("MINT_PRICE must be a whole number of test ADA, 2 or more."); process.exit(1); }
await mint.load();
const till = new Till({ mint, wallets, stateFile: demo ? null : here("./payments.json") });
await till.load();
const sets = new Sets({ mint, sets: [await loadSet("eras")], seller: wallets.minting, price: Number(env.SET_PRICE ?? 100), stateFile: demo ? null : here("./sets.json"), log: mint.log });
await sets.load();
const wire = new Wire({ mint, stateFile: demo ? null : here("./wire.json"), log: mint.log, ...(demo && { sources: [] }) });
await wire.load();
const sold = ({ datum, price, tx }) => { if (datum?.set) wire.sale({ tx, key: `sold-${datum.set}-${datum.n}-${new Date().toISOString().slice(0, 10)}`, kind: "arts", text: `${datum.title}, a print from The Arts, has found a new home for ${(price / 1e6).toLocaleString("en-GB")} test ADA.` }); };
const market = new Market({ mint, till, sets, onSale: sold, stateFile: demo ? null : here("./starters.json"), starter: Number(env.STARTER_ADA ?? 30), perDay: Number(env.STARTERS_PER_DAY ?? 40) });
await market.load();
const follow = () => mint.follow().catch((e) => mint.log(`Could not read the paper: ${e.message}`));
await follow();
setInterval(follow, 10 * 60_000);
if (!demo) {
  const dial = async (first) => {
    try { mint.chain = await connect(); mint.log(`Connected to Midgard. Wallet: ${mint.chain.address}`); mint.resume(); await mint.sweep(); }
    catch (e) { if (first) mint.log(`Not connected to Midgard: ${reason(e)}`); setTimeout(dial, 5 * 60_000); }
  };
  void dial(true);
}
setInterval(() => till.sweep().catch((e) => mint.log(`Adverts: ${e.message}`)), demo ? 1000 : 30_000);
setInterval(() => mint.sweep().catch((e) => mint.log(e.message)), demo ? 1000 : 30_000);

if (env.WIRE !== "off") setInterval(() => wire.sweep().catch((e) => mint.log(`The Wire: ${e.message}`)), demo ? 1000 : 10_000);
setInterval(() => sets.sweep().catch((e) => mint.log(`Sets: ${e.message}`)), demo ? 1000 : 30_000);

const TYPES = { svg: "image/svg+xml", css: "text/css", html: "text/html", js: "text/javascript", json: "application/json", woff: "font/woff" };
const ipHeader = env.CLIENT_IP_HEADER?.toLowerCase();
const visitorOf = (req) => (ipHeader && req.headers[ipHeader]?.split(",").at(-1).trim()) || req.socket.remoteAddress;
const hits = new Map();
setInterval(() => hits.clear(), 10_000);
const body = async (req) => { let n = 0; const parts = []; for await (const c of req) { n += c.length; if (n > 2048) throw new Error("too large"); parts.push(c); } return JSON.parse(Buffer.concat(parts)) ?? {}; };

const server = createServer(async (req, res) => {
  const { pathname: path, searchParams: q } = new URL(req.url, "http://x");
  const reply = (code, type, v) => { res.writeHead(code, { "content-type": type, "cache-control": "no-cache" }); res.end(v); };
  const json = (code, v) => reply(code, "application/json", JSON.stringify(v));
  res.setHeader("x-content-type-options", "nosniff");
  // Only the paper's own site may use the mint from a browser.
  if (site && req.headers.origin === new URL(site).origin) { res.setHeader("access-control-allow-origin", req.headers.origin); res.setHeader("access-control-allow-headers", "content-type"); res.setHeader("vary", "origin"); }
  try {
    if (req.method === "OPTIONS") return reply(204, "text/plain", "");
    if (path === "/api/issue" && mint.issues.has(q.get("date"))) return json(200, mint.view(q.get("date")));
    if (path === "/api/copy") return json(200, mint.copyOf(q.get("date"), q.get("address")));
    if (path === "/api/gallery") return json(200, { items: await market.wall(), explorer: mint.chain?.explorer ?? "" });
    if (path === "/api/paper") return json(200, await market.paper({ date: q.get("date"), unit: q.get("unit"), address: q.get("address") }));
    if (path === "/api/wire") return json(200, await wire.view());
    if (path === "/api/art") { await sets.read(); const program = sets.program(q.get("set")); return program ? json(200, { program }) : json(404, { error: "That set is not on Midgard." }); }
    if (path === "/api/money") return json(200, await till.view());
    if (path === "/api/purse") return json(200, await market.purse(q.get("address")));
    const desk = { "/api/start": (b, ip) => market.start(b.address, ip), "/api/prepare": (b) => market.prepare(b), "/api/finish": (b) => market.finish(b) }[path];
    if (req.method === "POST" && desk) {
      if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) return json(415, { error: "json only" });
      const ip = visitorOf(req), n = (hits.get(ip) ?? 0) + 1;
      hits.set(ip, n);
      if (n > 10) return json(429, { error: "Too fast. Wait a few seconds." });
      return json(200, await desk(await body(req), ip));
    }
    if (demo && req.method === "GET") { // practice mode shows the paper too
      if (path === "/config.js") return reply(200, "text/javascript", 'window.PAPER={mint:"/",repo:"",wire:true};');
      const f = path === "/" ? "index.html" : path.slice(1);
      if (/^(issues\/|fonts\/|gallery\/)?[A-Za-z0-9.-]+$/.test(f) && !f.includes("..")) { const v = await readFile(here(`../site/${f}`)).catch(() => null); if (v) return reply(200, `${TYPES[f.split(".").at(-1)] ?? "text/plain"}; charset=utf-8`, v); }
    }
    json(404, { error: "not found" });
  } catch (e) {
    if (!e.plain) mint.log(`${path}: ${e.message}`);
    if (!res.headersSent) json(e.plain ? 400 : 502, { error: e.plain ? e.message : "Midgard did not accept that. Please try again in a minute.", short: Boolean(e.short) });
  }
}).listen(port, host, () => console.log(`The Datum's mint${demo ? " (practice, nothing goes to Midgard)" : `, following ${site}`}: http://${host}:${port}`));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, async () => { server.close(); await mint.saving.catch(() => {}); process.exit(0); });

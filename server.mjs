// Runs the exchange and serves the app:  node server.mjs [--practice | --offline | --address]
// --offline is for tests: the real contracts and Midgard's own validation, in memory.
import { readFile, rename, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { candles } from "./site/core/candles.js";
import { crowd, House } from "./site/core/crowd.js";
import { ADA } from "./site/core/data.js";
import { Exchange } from "./site/core/exchange.js";
import { Pool } from "./site/core/pool.js";
import { DOLLAR, MARKET, PracticeChain } from "./site/core/practice.js";

const env = process.env, here = (p) => fileURLToPath(new URL(p, import.meta.url)), practice = process.argv.includes("--practice"), offline = process.argv.includes("--offline"), port = Number(env.PORT ?? 4190), log = (m) => console.log(`${new Date().toISOString().slice(0, 19)} ${m}`);
const load = async (f, other) => JSON.parse(await readFile(here(f), "utf8").catch(() => JSON.stringify(other))), writing = new Map(), keep = (f, v) => { const text = JSON.stringify(v), next = offline ? null : (writing.get(f) ?? Promise.resolve()).then(async () => { await writeFile(`${here(f)}.new`, text); await rename(`${here(f)}.new`, here(f)); }).catch((e) => log(`Could not save ${f}: ${e.message}`)); writing.set(f, next); return next; };
// Batches come every couple of seconds, so history is written at most twice a minute, and once more on the way out.
const late = new Map(), soon = (f, v) => { if (!late.has(f)) setTimeout(() => { const now = late.get(f); late.delete(f); void keep(f, now); }, 30_000).unref(); late.set(f, v); };
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, async () => { await Promise.all([...late].map(([f, v]) => keep(f, v))); process.exit(0); });
// What the exchange's wallet spends on matching, and how often its trader moves an order, each day.
const LIMIT = Number(env.DAILY_LIMIT ?? 25) * 1e6, MOVES = Number(env.HOUSE_MOVES ?? 1000); let spent = { day: "", matching: 0, moves: 0 };
const today = () => { const day = new Date().toISOString().slice(0, 10); if (spent.day !== day) spent = { day, matching: 0, moves: 0 }; return spent; };
let pool = null, poolDown = "The pool is not open yet.", x = null, chain = null, gifts = null, down = "The exchange is starting.";
const GIFT = { ada: Number(env.GIFT_ADA ?? 60) * 1e6, dollars: 100e6 }, PER_DAY = Number(env.GIFTS_PER_DAY ?? 20);

if (process.argv.includes("--address")) {
  try { const { connect } = await import("./lib/connect.mjs"), c = await connect(); console.log(`The exchange's wallet on Midgard:\n  ${c.address}\nBalance: ${Math.floor(await c.balance() / 1e6)} test ADA`); process.exit(0); } catch (e) { console.log(`Midgard could not be used: ${e.message}`); process.exit(1); }
}
if (practice) {
  chain = new PracticeChain(); x = new Exchange({ chain, market: MARKET, max: 40, log, names: { [DOLLAR]: "practice dollars" } }); await x.refresh(); const c = crowd({ exchange: x, chain, units: { base: ADA, quote: DOLLAR } }); setInterval(c.bot, 3500); setInterval(c.someone, 1100); setInterval(() => x.tick().catch((e) => log(e.message)), 250);
  chain.openPool({ ada: 20_000e6, dollars: 2_540e6 }); pool = new Pool({ chain, names: x.names, log }); await pool.refresh(); setInterval(() => pool.tick().catch((e) => log(e.message)), 250);
} else {
  const start = async () => {
    try {
      let kit; const { connect, secret: kept } = await import("./lib/connect.mjs"), secret = offline ? (_, make) => make() : kept; const { loadKit } = await import("./lib/connect.mjs"); kit = offline ? await (await import("./lib/offline.mjs")).offline() : { chain: await connect(), ...(await loadKit()) }; chain = kit.chain; let m = offline ? null : await load("market.json", null);
      if (!m) { m = { ...(await chain.open({ quote: chain.dollar, lot: 1_000_000, tick: 100, price: Math.round((await fair() ?? 127_000) / 100) * 100, gap: Number(env.GAP ?? 2) * 1000 })), quote: chain.dollar }; await keep("market.json", m); log(`Market opened: ${m.unit}`); }
      const made = new Exchange({ chain, market: m.unit, max: Number(env.MAX_ORDERS ?? 50), log, history: offline ? [] : await load("history.json", []), save: (v) => soon("history.json", v), minutes: offline ? [] : await load("minutes.json", []), keep: (v) => keep("minutes.json", v), names: { [chain.dollar]: "test dollars" }, thrifty: () => today().matching >= LIMIT });
      spent = offline ? spent : await load("spent.json", spent); chain.onBatch = ({ cost }) => { const t = today(), was = t.matching; t.matching += Math.max(0, cost); if (was < LIMIT && t.matching >= LIMIT) log(`Today's limit of ${LIMIT / 1e6} ADA is reached. Until tomorrow, only orders that pay their own way are matched.`); soon("spent.json", t); };
      for (let i = 0; ; i++) { try { await made.refresh(); break; } catch (e) { if (i > 30) throw e; await new Promise((r) => setTimeout(r, 1000)); } }
      x = made; gifts = offline ? {} : await load("gifts.json", {}); down = null; log(`Connected to Midgard. Wallet: ${chain.address}`);
      const beat = async () => { await x.tick().catch((e) => { x.trouble = e.message; log(e.message); }); setTimeout(beat, 400); }; void beat(); setInterval(() => x.follow().catch(() => {}), 20_000);
      if (env.POOL !== "off") void openPool(kit).catch((e) => log(`Pool: ${e.message}`)); if (env.HOUSE !== "off") await house(secret);
    } catch (e) { down = "The exchange cannot reach Midgard. It tries again every minute."; log(`Not connected: ${e.code === "ERR_MODULE_NOT_FOUND" ? "Midgard's kit was not found. Set MIDGARD_SDK to its folder." : e.message}`); setTimeout(start, 60_000); }
  };
  void start();
}
/** A SundaeSwap v3 pool next to the order book. Each step is written down, so a restart carries on and never pays twice. */
async function openPool(kit) {
  const { sundae } = await import("./lib/sundae.mjs"), sun = sundae({ desk: chain.desk, lucid: kit.lucid, options: {} }), size = Number(env.POOL_ADA ?? 400) * 1e6; let d = offline ? {} : await load("pool.json", {}), waited = 60_000;
  for (;;) try {
    const note = async (v) => { d = v; if (!offline) await keep("pool.json", v); };
    if (!d.boot) { if (await chain.balance() < size + 60e6) throw Object.assign(new Error(`the pool needs ${(size + 60e6) / 1e6} test ADA in the exchange's wallet`), { short: true }); await note(await sun.deploy()); }
    if (!d.id) { const price = await fair() ?? 127_000, dollars = Math.round(size * price / 1e6); await chain.gift(chain.address, { ada: 5e6, dollars: dollars + 1e6 }); await note(await sun.create({ ...d, unit: chain.dollar, ada: size, dollars })); log(`SundaeSwap v3 pool opened: ${d.id}`); }
    sun.use(d); const p = new Pool({ chain: sun, max: 20, log, names: x.names }); for (let i = 0; !(await p.refresh()); i++) { if (i > 30) throw new Error("the pool cannot be found"); await new Promise((r) => setTimeout(r, 1000)); } pool = p; break;
  } catch (e) { poolDown = e.short ? "The pool is waiting for test ADA." : "The pool could not open. It tries again shortly."; log(`Pool: ${e.message}`); await new Promise((r) => setTimeout(r, waited)); waited = Math.min(waited * 2, 3_600_000); }
  const beat = async () => { await pool.tick().catch((e) => log(`Pool: ${e.message}`)); setTimeout(beat, pool.trouble ? 5000 : 500); }; void beat();
}
/** The going price of real ADA, so the test market looks sensible. */
async function fair() { try { const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=cardano&vs_currencies=usd", { signal: AbortSignal.timeout(10_000) }), p = (await r.json()).cardano?.usd; return p > .01 && p < 100 ? Math.round(p * 1e6) : null; } catch { return null; } }
/** The exchange's own trader. It has its own wallet and uses the same doors as everyone else. */
async function house(secret) {
  const { entropyFrom, makeWallet, signerFrom } = await import("./site/wallet.js"), words = await secret("house-wallet", async () => (await makeWallet()).words.join(" ")), w = await signerFrom(await entropyFrom(words.split(" ")));
  if (((await chain.purse(w.address))[ADA] ?? 0) < 100e6 && !x.orders.some((o) => o.owner === w.pay)) await chain.gift(w.address, { ada: 400e6, dollars: 1_000e6 });
  let price = null, asked = 0; const send = async (r) => { const t = today(); if (t.moves >= MOVES) return null; t.moves++; soon("spent.json", t); const { id } = await x.prepare(r); return x.finish({ id, ...(await w.sign(id)) }); }, bot = new House({ exchange: x, address: w.address, send, options: { levels: 4, lots: 20, step: .002, close: .001 }, fair: async (last) => { if (Date.now() - asked > 60_000) { asked = Date.now(); price = await fair() ?? price; } return price ?? last; } });
  // Trades against the pool when it drifts more than 1% from the going price, so its price stays sensible.
  const level = async () => {
    const goal = price, v = pool?.view(w.pay), t = today(); if (!goal || !v?.ready || v.mine.length || Math.abs(v.price / goal - 1) < .01 || t.moves >= MOVES) return; const a = Math.sqrt(v.a * v.b / (goal / 1e6)) - v.a, buying = a < 0, amount = Math.floor(Math.min(buying ? -a * goal / 1e6 : a, buying ? 30e6 : 150e6)); if (amount < 1e5) return; t.moves++;
    const { id } = await pool.prepare({ kind: "swap", address: w.address, give: buying ? chain.dollar : ADA, amount, least: 1 }); await chain.finish({ id, ...(await w.sign(id)) });
  };
  const turn = async () => { await bot.turn().catch((e) => log(`House: ${e.message}`)); await level().catch((e) => log(`House: ${e.message}`)); setTimeout(turn, 15_000); }; void turn();
}
const gift = async (address, visitor) => {
  const plain = (m) => Object.assign(new Error(m), { plain: true }); if (!chain.keysOf(address)) throw plain("That is not a test wallet address."); const day = new Date().toISOString().slice(0, 10), today = Object.values(gifts).filter((g) => g.day === day);
  if (gifts[address]) throw plain("This wallet has already had its test money."); if (today.length >= PER_DAY || today.filter((g) => g.visitor === visitor).length >= 2) throw plain("No more test money today. Try again tomorrow."); if (await chain.balance() < GIFT.ada + 30e6) throw plain("The exchange has run out of test ADA to give away.");
  gifts[address] = { day, visitor }; await keep("gifts.json", gifts); try { return { tx: await chain.gift(address, GIFT) }; } catch (e) { delete gifts[address]; await keep("gifts.json", gifts); throw e; }
};

const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff: "font/woff" }, hits = new Map(); setInterval(() => hits.clear(), 10_000);
const body = async (req) => { let n = 0; const p = []; for await (const c of req) { n += c.length; if (n > 2048) throw new Error("too large"); p.push(c); } return JSON.parse(Buffer.concat(p)) ?? {}; };
createServer(async (req, res) => {
  const { pathname: path, searchParams: q } = new URL(req.url, "http://x"), reply = (code, type, v) => { res.writeHead(code, { "content-type": type, "cache-control": "no-cache", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" }); res.end(v); }, json = (code, v) => reply(code, "application/json", JSON.stringify(v));
  try {
    if (path.startsWith("/api/") && !x) return json(path === "/api/state" ? 200 : 503, path === "/api/state" ? { ready: false, trouble: down } : { error: down });
    if (path === "/api/state") { const a = q.get("address"), keys = a ? chain.keysOf(a) : null; return json(200, { ...x.view(keys?.pay), ...(keys && { purse: await chain.purse(a) }), gifts: Boolean(gifts) }); }
    if (path === "/api/candles") return json(200, candles(x.minutes, q.get("range"), x.now()));
    if (path === "/api/pool") { const a = q.get("address"), keys = a ? chain.keysOf(a) : null; return json(200, pool ? { ...pool.view(keys?.pay), dollar: pool.home.b, explorer: chain.explorer, ...(keys && { purse: await chain.purse(a) }) } : { ready: false, trouble: poolDown }); }
    if (path.startsWith("/api/pool/") && !pool) return json(503, { error: poolDown });
    const does = { "/api/prepare": (b) => x.prepare(b), "/api/finish": (b) => x.finish(b), "/api/pool/prepare": (b) => pool.prepare(b), "/api/pool/finish": (b) => chain.finish(b), "/api/gift": (b, ip) => gift(b.address, ip) }[path];
    if (req.method === "POST" && does) {
      if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) return json(415, { error: "json only" }); const ip = (env.CLIENT_IP_HEADER && req.headers[env.CLIENT_IP_HEADER]?.split(",").at(-1).trim()) || req.socket.remoteAddress, n = (hits.get(ip) ?? 0) + 1; hits.set(ip, n); if (n > 30) return json(429, { error: "Too fast. Wait a few seconds." });
      return json(200, await does(await body(req), ip));
    }
    if (req.method !== "GET") return json(405, { error: "not allowed" }); const f = path === "/" ? "index.html" : path.slice(1);
    if (/^(core\/|fonts\/)?[A-Za-z0-9-]+\.(html|js|css|svg|woff)$/.test(f)) { let v = await readFile(here(`site/${f}`)).catch(() => null); if (v && f === "index.html" && practice) v = v.toString().replace("{practice:false}", "{practice:true}"); if (v) return reply(200, `${TYPES[f.split(".").at(-1)]}; charset=utf-8`, v); }
    return json(404, { error: "not found" });
  } catch (e) { if (!e.plain) log(`${path}: ${e.message}`); if (!res.headersSent) json(e.plain ? 400 : 502, { error: e.plain ? e.message : "Midgard did not accept that. Please try again." }); }
}).listen(port, "127.0.0.1", () => log(`Callover${practice ? " (practice)" : ""}: http://127.0.0.1:${port}`));

// Where the app gets its facts: the exchange's server, or a pretend one running right here in the page.
import { crowd } from "./core/crowd.js";
import { candles } from "./core/candles.js";
import { ADA } from "./core/data.js";
import { Exchange } from "./core/exchange.js";
import { Pool } from "./core/pool.js";
import { DOLLAR, MARKET, PracticeChain } from "./core/practice.js";

export const practice = async () => {
  const me = "5e".repeat(28), warm = 360, step = 10_000; let clock = Date.now() - warm * step, live = false; const now = () => (live ? Date.now() : clock), chain = new PracticeChain({ now, takes: 0 }), x = new Exchange({ chain, market: MARKET, max: 40, now, names: { [DOLLAR]: "practice dollars", [ADA]: "ADA" } });
  await x.refresh(); const people = crowd({ exchange: x, chain, units: { base: ADA, quote: DOLLAR } }); chain.give(me, { [ADA]: 2_000e6, [DOLLAR]: 500e6 });
  for (let i = 0; i < warm; i++) { await people.bot(); for (let j = 0; j < 9; j++) await people.someone(); await x.refresh(); clock += step; await x.tick(); }
  // The pool starts at the market's price, and pretend traders keep it near there.
  const price = x.home.last; chain.openPool({ ada: 20_000e6, dollars: Math.round(20_000 * price) }); const pool = new Pool({ chain, names: { [DOLLAR]: "practice dollars" } }); await pool.refresh(); const them = "9a".repeat(28); chain.give(them, { [ADA]: 4e12, [DOLLAR]: 4e11 });
  const dabble = async () => { const v = pool.view(), off = v.price / x.home.last - 1, sell = Math.random() < .5 + off * 40, ada = Math.round((10 + Math.random() * 90) * 1e6); await chain.finish(await pool.prepare({ kind: "swap", address: them, give: sell ? ADA : DOLLAR, amount: sell ? ada : Math.round(ada * v.price / 1e6), least: 1 })).catch(() => {}); };
  live = true; chain.takes = 900; setInterval(() => { if (!document.hidden) void pool.tick().catch(() => {}); }, 250); setInterval(() => { if (!document.hidden) void dabble(); }, 4000); const hum = () => { if (!document.hidden) void people.someone(); setTimeout(hum, 300 + Math.random() * 1400); }; hum(); setInterval(() => { if (!document.hidden) void people.bot(); }, 3500); setInterval(() => { if (!document.hidden) { void x.tick(); void x.follow(); } }, 250);
  const timed = async (made) => { const from = performance.now(), v = await chain.finish(await made); return { ...v, took: performance.now() - from }; };
  return { practice: true, pool: async () => ({ ...pool.view(me), dollar: DOLLAR, explorer: "", purse: await chain.purse(me) }), swap: (r) => timed(pool.prepare({ ...r, address: me })), me: async () => me, state: async () => ({ ...x.view(me), purse: await chain.purse(me) }), candles: async (r) => candles(x.minutes, r, x.now()), act: async (r) => { const from = performance.now(), v = await x.finish(await x.prepare({ ...r, address: me })); return { ...v, took: performance.now() - from }; } };
};
const call = async (path, body) => { let r; try { r = await fetch(path, body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); } catch { throw new Error("The exchange cannot be reached. Trying again."); } const v = await r.json().catch(() => ({ error: "The exchange gave an answer that could not be read." })); if (v.error) throw new Error(v.error); return v; };
export const live = async (wallet) => ({
  practice: false, me: async () => (await wallet.open())?.address ?? null, state: async () => { const w = await wallet.open(); return call(`api/state${w ? `?address=${w.address}` : ""}`); },
  act: async (r) => { const w = await wallet.need(); if (!w) return null; const from = performance.now(), { id } = await call("api/prepare", { ...r, address: w.address }); const v = await call("api/finish", { id, ...(await w.sign(id)) }); return { ...v, took: performance.now() - from }; },
  candles: (r) => call(`api/candles?range=${r}`),
  pool: async () => { const w = await wallet.open(); return call(`api/pool${w ? `?address=${w.address}` : ""}`); },
  swap: async (r) => { const w = await wallet.need(); if (!w) return null; const from = performance.now(), { id } = await call("api/pool/prepare", { ...r, address: w.address }), v = await call("api/pool/finish", { id, ...(await w.sign(id)) }); return { ...v, took: performance.now() - from }; },
  gift: async () => { const w = await wallet.need(); return w && call("api/gift", { address: w.address }); }, wallet,
});

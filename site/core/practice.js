// A pretend chain that follows the contract's rules, for trying the exchange with nothing at stake.
import { ADA, cellData, readCell } from "./data.js";
import { byRef, keyOf, verify } from "./match.js";
import { poolData, readPool } from "./pool.js";
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, "0")).join("");
const add = (v, u, n) => { const t = (v[u] ?? 0) + n; if (t < 0) throw new Error("that box cannot pay for this"); if (t) v[u] = t; else delete v[u]; return v; };
export const MARKET = "ca110e".padEnd(56, "0") + "4d", DOLLAR = "d0".repeat(28) + "74555344";

export class PracticeChain {
  constructor({ price = 127_000, gap = 2_000, now = Date.now, takes = 900 } = {}) {
    Object.assign(this, { practice: true, explorer: "", now, takes }); this.book = new Map(); this.purses = new Map(); this.waiting = new Map(); this.sent = new Map();
    this.put({ kind: "market", base: ADA, quote: DOLLAR, lot: 1_000_000, tick: 100, last: price, batch: 0, notBefore: now(), gap }, { [ADA]: 3_000_000, [MARKET]: 1 });
  }
  /** Midgard usually accepts in about a second. This waits as long, so practice feels like the real thing. */
  pause() { return this.takes ? new Promise((r) => setTimeout(r, this.takes * (.8 + Math.random() * .4))) : null; }
  put(cell, value, tx = hex(32), index = 0) { const ref = { tx, index }; this.book.set(keyOf(ref), { ref, value, datum: cellData(cell) }); return ref; }
  keysOf(a) { return /^[0-9a-f]{56}$/.test(a ?? "") ? { pay: a, stake: null } : null; }
  give(a, assets) { const p = this.purses.get(a) ?? {}; for (const [u, n] of Object.entries(assets)) add(p, u, n); this.purses.set(a, p); }
  async purse(a) { return { ...(this.purses.get(a) ?? {}) }; }
  async boxes() { return [...this.book.values()].map((b) => ({ ...b, value: { ...b.value } })); }
  async stateOf(tx) { const at = this.sent.get(tx); return at === undefined ? "lost" : this.now() - at > 25_000 ? "block" : "accepted"; }
  async place({ address, boxes }) { const id = hex(32); this.waiting.set(id, () => { const p = { ...(this.purses.get(address) ?? {}) }; for (const b of boxes) for (const [u, n] of Object.entries(b.value)) add(p, u, -n); this.purses.set(address, p); boxes.forEach((b, i) => this.put(b.cell, { ...b.value }, id, i)); }); return { id }; }
  async cancel({ address, orders }) { const id = hex(32); this.waiting.set(id, () => { const l = orders.map((o) => this.book.get(keyOf(o.ref))); if (l.some((b) => !b || readCell(b.datum).owner !== address)) throw Object.assign(new Error("That order has just been filled."), { plain: true }); for (const b of l) { this.book.delete(keyOf(b.ref)); this.give(address, b.value); } }); return { id }; }
  async finish({ id }) { const go = this.waiting.get(id); if (!go) throw Object.assign(new Error("That took too long. Try again."), { plain: true }); this.waiting.delete(id); await this.pause(); go(); this.sent.set(id, this.now()); return { tx: id }; }
  /** Moves the money exactly as a batch would, after the contract's own test. */
  async settle({ home, plan, start }) {
    await this.pause();
    const live = this.book.get(keyOf(home.ref)); if (!live) throw new Error("another batch got there first"); const m = readCell(live.datum); if (start < m.notBefore) throw new Error("too early");
    const orders = plan.orders.map((o) => { const b = this.book.get(keyOf(o.ref)); if (!b) throw new Error("an order has gone"); return { ...b, ...readCell(b.datum) }; }).sort(byRef), fee = 8_000, fills = verify({ price: plan.price, fee, buys: plan.shares.buy, sells: plan.shares.sell }, orders, m), tx = hex(32), out = [];
    orders.forEach((o, i) => { const f = fills.get(keyOf(o.ref)), s = o.side === "buy" ? 1 : -1, paid = f > 0 ? fee : 0, v = { ...o.value }; add(v, ADA, -paid); add(v, m.base, s * f * m.lot); add(v, m.quote, -s * f * plan.price); out.push([o, f, v, i + 1, paid]); });
    this.book.delete(keyOf(home.ref)); for (const o of orders) this.book.delete(keyOf(o.ref));
    this.put({ ...m, last: plan.price, batch: m.batch + 1, notBefore: start + m.gap }, live.value, tx, 0);
    for (const [o, f, v, i, paid] of out) if (f === o.lots) this.give(o.payout.pay.hash, v); else this.put({ kind: "order", owner: o.owner, payout: o.payout, market: o.market, side: o.side, limit: o.limit, lots: o.lots - f, feeLeft: o.feeLeft - paid }, v, tx, i);
    this.sent.set(tx, this.now()); return tx;
  }
  // ---- a pretend SundaeSwap v3 pool, following the same sums
  openPool({ ada, dollars, fee = 30, unit = DOLLAR }) { const lp = Math.floor(Math.sqrt(ada * dollars)), id = "5a".repeat(28); this.terms = { base: 170_000, simple: 10_000 }; this.shareUnit = "5d".repeat(28) + "0014df10" + id; this.pool = { ref: { tx: hex(32), index: 0 }, value: { [ADA]: ada + 3_000_000, [unit]: dollars }, datum: poolData({ id, a: ADA, b: unit, lp, fee, opens: 0, fees: 3_000_000 }) }; this.queue = new Map(); }
  async poolBoxes() { return { home: { ...this.pool }, orders: [...this.queue.values()].map((b) => ({ ...b, value: { ...b.value } })) }; }
  async poolPlace({ address, value, datum }) { const id = hex(32); this.waiting.set(id, () => { const p = { ...(this.purses.get(address) ?? {}) }; for (const [u, n] of Object.entries(value)) add(p, u, -n); this.purses.set(address, p); const ref = { tx: id, index: 0 }; this.queue.set(keyOf(ref), { ref, value, datum }); }); return { id }; }
  async poolCancel({ address, order }) { const id = hex(32); this.waiting.set(id, () => { const b = this.queue.get(keyOf(order.ref)); if (!b) throw Object.assign(new Error("That has already gone through."), { plain: true }); this.queue.delete(keyOf(b.ref)); this.give(address, b.value); }); return { id }; }
  async scoop({ pool, done, after, fees }) {
    await this.pause(); if (done.some((d) => !this.queue.has(keyOf(d.order.ref)))) throw new Error("an order has gone"); const tx = hex(32); for (const d of done) { this.queue.delete(keyOf(d.order.ref)); this.give(d.order.to.pay.hash, d.value); }
    this.pool = { ref: { tx, index: 0 }, value: { [ADA]: Number(after.a) + fees, [pool.b]: Number(after.b) }, datum: poolData({ ...readPool(this.pool.datum), lp: after.lp, fees }) }; this.sent.set(tx, this.now()); return tx;
  }
  /** Everything there is, for proving nothing is made or lost. */
  total() { const t = {}; for (const v of [...this.purses.values(), ...[...this.book.values(), ...(this.pool ? [this.pool, ...this.queue.values()] : [])].map((b) => b.value)]) for (const [u, n] of Object.entries(v)) t[u] = (t[u] ?? 0) + n; return t; }
}

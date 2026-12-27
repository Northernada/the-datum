// The exchange itself: reads the book from a chain, settles batches, checks them, and answers the app.
// It holds no money and nothing it knows is secret. Works over the real chain or the practice one.
import { addTrade, summary } from "./candles.js";
import { ADA, readCell } from "./data.js";
import { check, clear, keyOf, plan } from "./match.js";

export const DEPOSIT = 3_000_000, FEE_ALLOWANCE = 500_000, SMALLEST = 5, LARGEST = 1_000_000, RUNGS = 10, FULL_SHARE = 35_000;
const plainly = (m) => Object.assign(new Error(m), { plain: true });

/** One order spread evenly over several prices, as separate orders. */
export const spread = ({ from, to, count, lots, tick }) => Array.from({ length: count }, (_, i) => ({ limit: Math.round((from + (to - from) * i / (count - 1)) / tick) * tick, lots: Math.floor(lots / count) + (i < lots % count ? 1 : 0) }));

export class Exchange {
  constructor({ chain, market, names = {}, max = 30, match = true, thrifty = () => false, perTrader = 20, now = Date.now, log = () => {}, history = [], save = () => {}, minutes = [], keep = () => {} }) {
    Object.assign(this, { chain, market, names, max, match, thrifty, perTrader, now, log, save, minutes, keep }); this.trades = history; this.orders = []; this.home = null; this.pending = new Map(); this.said = new Map(); this.busy = false; this.trouble = null;
  }
  /** Reads every box in the book. Anything malformed or underfunded is left out, as the contract would refuse it. */
  async refresh() {
    const boxes = await this.chain.boxes(), before = this.orders, orders = []; let home = null;
    for (const b of boxes) {
      const c = readCell(b.datum); if (!c) continue;
      if (c.kind === "market") { if (b.value[this.market] === 1) home = { ...b, ...c }; continue; }
      orders.push({ ...b, ...c });
    }
    if (!home) throw new Error("The market is not on the chain yet.");
    const funded = (o) => o.market === this.market && o.limit % home.tick === 0 && o.lots <= LARGEST && (o.side === "buy"
      ? (o.value[home.quote] ?? 0) >= o.limit * o.lots && o.value[ADA] >= DEPOSIT / 2 : (home.base === ADA ? o.value[ADA] >= o.lots * home.lot + DEPOSIT / 2 : (o.value[home.base] ?? 0) >= o.lots * home.lot));
    this.orders = orders.filter(funded); this.home = home; this.trouble = null;
    for (const [k, p] of this.pending) if (p.until < this.now()) this.pending.delete(k);
    return before;
  }
  /** One heartbeat: read, and settle a batch if it is time and something crosses. */
  async tick() {
    if (this.busy) return null; this.busy = true;
    try {
      const was = this.home?.batch, lastBook = this.orders; await this.refresh();
      if (was !== undefined && this.home.batch !== was) this.note(lastBook);
      if (!this.match || this.now() < this.home.notBefore) return null;
      for (let go = 0; go < 3; go++) {
        // Past the day's spending limit, only orders that can still pay their share of the fee are matched.
        const book = this.orders, p = plan(this.thrifty() ? book.filter((o) => o.feeLeft >= FULL_SHARE) : book, this.home.last, { max: this.max }); if (!p) return null;
        const home = this.home, from = this.now();
        try {
          const tx = await this.chain.settle({ home, plan: p, start: Math.max(home.notBefore, this.now() - 1000) });
          this.record({ home, plan: p, tx, book: this.orders, took: this.now() - from }); await this.refresh().catch(() => {}); return p;
        } catch (e) { this.log(`Batch ${home.batch + 1}, try ${go + 1}: ${e.message}`); this.trouble = e.message; await this.refresh(); if (this.home.batch !== home.batch) { this.note(book); return null; } }
      }
      return null;
    } finally { this.busy = false; }
  }
  record({ home, plan: p, tx, book, took }) {
    const c = check(book, p, home.last);
    this.trades.push({ batch: home.batch + 1, price: p.price, lots: p.volume, orders: p.orders.filter((o) => p.fills.get(keyOf(o.ref)) > 0).length, tx, at: this.now(), took, state: "accepted", ok: c.ok, passed: c.passed.length, fair: c.fair,
      fills: p.orders.map((o) => ({ owner: o.owner, side: o.side, lots: p.fills.get(keyOf(o.ref)) ?? 0, limit: o.limit })).filter((f) => f.lots > 0) });
    this.price(p.price, p.volume); this.trades = this.trades.slice(-2000); this.save(this.trades); this.log(`Batch ${home.batch + 1}: ${p.volume} lots at ${p.price}`);
  }
  price(p, lots) { if (addTrade(this.minutes, this.now(), p, lots)) this.keep(this.minutes); }
  /** Someone else settled a batch. Hold it up against the book as it stood. */
  note(book) {
    const { batch, last } = this.home; if (this.trades.some((t) => t.batch === batch)) return;
    const left = new Set(this.orders.map((o) => keyOf(o.ref))), gone = book.filter((o) => !left.has(keyOf(o.ref))), fair = clear(book, this.trades.at(-1)?.price ?? last), passed = book.filter((o) => left.has(keyOf(o.ref)) && (o.side === "buy" ? o.limit > last : o.limit < last));
    this.trades.push({ batch, price: last, lots: null, orders: gone.length, tx: this.home.ref.tx, at: this.now(), state: "accepted", ok: passed.length === 0 && (!fair || fair.price === last), passed: passed.length, fair: fair?.price ?? null, by: "another matcher", fills: [] }); this.price(last, 0); this.save(this.trades);
  }
  /** Follows accepted batches until they are in a block. */
  async follow() { for (const t of this.trades.filter((x) => x.state === "accepted").slice(0, 20)) { const s = await this.chain.stateOf(t.tx).catch(() => null); if (s && s !== t.state) { t.state = s; this.save(this.trades); } } }

  view(owner) {
    const h = this.home; if (!h) return { ready: false, trouble: this.trouble };
    const levels = (side) => { const m = new Map(); for (const o of this.orders) if (o.side === side) { const l = m.get(o.limit) ?? { price: o.limit, lots: 0, orders: 0, mine: 0 }; l.lots += o.lots; l.orders++; if (o.owner === owner) l.mine += o.lots; m.set(o.limit, l); } return [...m.values()].sort((a, b) => (side === "buy" ? b.price - a.price : a.price - b.price)).slice(0, 60); };
    const next = clear(this.orders, h.last);
    return { ready: true, practice: Boolean(this.chain.practice), names: this.names, explorer: this.chain.explorer ?? "", now: this.now(), matching: this.match, trouble: this.trouble,
      market: { base: h.base, quote: h.quote, lot: h.lot, tick: h.tick, last: h.last, batch: h.batch, notBefore: h.notBefore, gap: h.gap }, day: summary(this.minutes, this.now()), next: next && { price: next.price, lots: next.volume },
      buys: levels("buy"), sells: levels("sell"), trades: this.trades.slice(-90).map(({ fills, ...t }) => t).reverse(),
      mine: owner ? this.orders.filter((o) => o.owner === owner).map((o) => ({ ref: o.ref, side: o.side, limit: o.limit, lots: o.lots, leaving: this.pending.has(keyOf(o.ref)), got: o.side === "buy" ? (h.base === ADA ? Math.max(0, o.value[ADA] - DEPOSIT - o.feeLeft) / h.lot : (o.value[h.base] ?? 0) / h.lot) : (o.value[h.quote] ?? 0) })) : [],
      filled: owner ? this.trades.flatMap((t) => t.fills.filter((f) => f.owner === owner).map((f) => ({ batch: t.batch, at: t.at, side: f.side, lots: f.lots, price: t.price, limit: f.limit, state: t.state, tx: t.tx }))).slice(-40).reverse() : [] };
  }
  /** Checks what a trader asked for, then has the chain build it for them to sign. */
  async prepare({ kind, address, side, limit, lots, ref, orders, refs }) {
    if (!this.home) throw plainly("The exchange is starting. Try again in a moment."); const h = this.home, keys = this.chain.keysOf(address); if (!keys) throw plainly("That is not a test wallet address.");
    if (kind === "cancel") {
const want = refs ?? [ref]; if (!Array.isArray(want) || !want.length || want.length > this.perTrader) throw plainly("Choose an order to cancel.");
      const mine = want.map((r) => { const o = this.orders.find((x) => x.ref.tx === r?.tx && x.ref.index === r?.index); if (!o) throw plainly("That order has already been filled or cancelled."); if (o.owner !== keys.pay) throw plainly("That order belongs to another wallet."); return o; });
      if (new Set(mine.map((o) => keyOf(o.ref))).size !== mine.length) throw plainly("The same order was chosen twice.");
      const made = await this.chain.cancel({ address, orders: mine }); this.said.set(made.id, () => { for (const o of mine) this.pending.set(keyOf(o.ref), { until: this.now() + 60_000 }); }); return made;
    }
    if (kind !== "place" || !["buy", "sell"].includes(side)) throw plainly("Choose buy or sell.");
    const list = orders ?? [{ limit, lots }]; if (!Array.isArray(list) || !list.length || list.length > RUNGS) throw plainly(`An order can be spread over ${RUNGS} prices at most.`);
    for (const o of list) {
      if (!Number.isSafeInteger(o?.limit) || o.limit <= 0 || o.limit % h.tick) throw plainly("That price is between two price steps.");
      if (!Number.isSafeInteger(o.lots) || o.lots < SMALLEST) throw plainly(list.length > 1 ? `Each of the ${list.length} orders must be at least ${SMALLEST} ADA.` : `The smallest order is ${SMALLEST} ADA.`); if (o.lots > LARGEST) throw plainly("That order is too big.");
    }
    if (this.orders.filter((o) => o.owner === keys.pay).length + list.length > this.perTrader) throw plainly(`You can have ${this.perTrader} open orders. Cancel some first.`);
    const box = DEPOSIT + FEE_ALLOWANCE, boxes = list.map((o) => ({ value: side === "buy" ? { [ADA]: box, [h.quote]: o.limit * o.lots } : { [ADA]: box + (h.base === ADA ? o.lots * h.lot : 0), ...(h.base !== ADA && { [h.base]: o.lots * h.lot }) },
      cell: { kind: "order", owner: keys.pay, payout: { pay: { hash: keys.pay, script: false }, stake: keys.stake ? { hash: keys.stake, script: false } : null }, market: this.market, side, limit: o.limit, lots: o.lots, feeLeft: FEE_ALLOWANCE } }));
    const total = {}, purse = await this.chain.purse(address); for (const b of boxes) for (const [u, n] of Object.entries(b.value)) total[u] = (total[u] ?? 0) + n;
    for (const [u, n] of Object.entries(total)) if ((purse[u] ?? 0) < n + (u === ADA ? 1_000_000 : 0)) throw Object.assign(plainly(u === ADA ? `You need ${((n + 1e6) / 1e6).toLocaleString("en-GB")} ADA, including ${list.length > 1 ? "3 ADA deposits" : "a 3 ADA deposit"} you get back.` : `You need $${(n / 1e6).toFixed(2)} in ${this.names[u] ?? "dollars"}.`), { short: true });
    return this.chain.place({ address, boxes });
  }
  async finish({ id, key, signature }) { const r = await this.chain.finish({ id, key, signature }); this.said.get(id)?.(); this.said.delete(id); await this.refresh().catch(() => {}); return r; }
}

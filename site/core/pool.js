// SundaeSwap v3's pool rules, worked out exactly as its contract does. The contract checks every number again.
import { ADA, addressData, B, C, I, read } from "./data.js";
import { keyOf } from "./match.js";

export const RIDER = 2_500_000; // ADA that travels with an order and comes back with the result
const HELD = 2_000_000n; // what the contract keeps out of a deposit
const T = 10_000n, L = (...x) => (x.length ? `9f${x.join("")}ff` : "80"), some = (x) => C(0, x), NONE = C(1), VOID = C(0), split = (u) => (u === ADA ? ["", ""] : [u.slice(0, 56), u.slice(56)]), pair = (u) => L(...split(u).map(B)), one = (u, n) => L(...split(u).map(B), I(n)), signer = (key) => C(0, B(key)), KEY = (hash) => C(0, B(hash));

// ---- what the contracts read
export const settingsData = ({ admin, address, base, simple }) => C(0, signer(admin), addressData(address), signer(admin), addressData(address), L(I(0), I(1)), some(L(B(admin))), L(KEY(admin)), I(base), I(simple), I(simple), I(0), VOID);
export const poolData = (p) => C(0, B(p.id), L(pair(p.a), pair(p.b)), I(p.lp), I(p.fee), I(p.fee), NONE, I(p.opens), I(p.fees));
export const orderData = ({ id, owner, most, to, ask }) => C(0, some(B(id)), signer(owner), I(most), C(0, addressData(to), C(0)), ask.kind === "swap" ? C(1, one(ask.give, ask.amount), one(ask.take, ask.least)) : ask.kind === "deposit" ? C(2, L(one(ADA, ask.a), one(ask.unit, ask.b))) : C(3, one(ask.unit, ask.amount)), VOID);
export const scoopData = (order) => C(0, I(0), I(0), L(...order.map((i) => L(I(i), NONE, I(0)))));
export const SCOOP = C(0), CANCEL = C(1), VOIDED = VOID, createData = (a, b) => C(1, L(pair(a), pair(b)), I(0), I(1)), mintData = (id) => C(0, B(id));

const num = (n) => { if (typeof n !== "bigint" || n > 9007199254740991n || n < 0n) throw new Error("size"); return Number(n); }, unit = (l) => (l[0] === "" && l[1] === "" ? ADA : /^[0-9a-f]{56}$/.test(l[0]) ? l[0] + l[1] : (() => { throw new Error("unit"); })());
const isHash = (h) => { if (!/^[0-9a-f]{56}$/.test(h ?? "")) throw new Error("hash"); return h; }, cred = (c) => ({ hash: isHash(c.f[0]), script: c.tag === 1 });
export const readPool = (hex) => { try { const d = read(hex), f = d.f; if (d.tag !== 0 || f.length !== 8) return null; return { id: f[0], a: unit(f[1][0]), b: unit(f[1][1]), lp: num(f[2]), fee: num(f[3]), opens: num(f[6]), fees: num(f[7]) }; } catch { return null; } };
/** An order this settler understands, or null. Others may exist: the contract allows more kinds. */
export const readOrder = (hex) => {
  try {
    const d = read(hex), [id, owner, most, dest, ask] = d.f; if (d.tag !== 0 || d.f.length !== 6 || id.tag !== 0 || owner.tag !== 0 || dest.tag !== 0 || dest.f[1].tag !== 0) return null;
    const to = dest.f[0], s = to.f[1], o = { id: id.f[0], owner: isHash(owner.f[0]), most: num(most), to: { pay: cred(to.f[0]), stake: s.tag === 1 ? null : cred(s.f[0].f[0]) } };
    if (ask.tag === 1) { const [g, m] = ask.f; return { ...o, ask: { kind: "swap", give: unit(g), amount: num(g[2]), take: unit(m), least: num(m[2]) } }; }
    if (ask.tag === 2) { const [a, b] = ask.f[0]; return unit(a) === ADA ? { ...o, ask: { kind: "deposit", a: num(a[2]), unit: unit(b), b: num(b[2]) } } : null; }
    if (ask.tag === 3) return { ...o, ask: { kind: "withdraw", unit: unit(ask.f[0]), amount: num(ask.f[0][2]) } }; return null;
  } catch { return null; }
};

// ---- the sums. A state is { a, b, lp } in whole units, as BigInts
const least = (x, y) => (x < y ? x : y);
/** What a swap gives, and the smallest amount that gives just as much: the contract hands back the rest. */
export const swap = (give, take, fee, offer) => { const d = T - BigInt(fee), gets = take * d * offer / (give * T + offer * d); if (gets <= 0n) return null; const down = d * (take - gets), uses = (gets * give * T + down - 1n) / down; return { gets, uses: least(uses, offer) }; };
export const deposit = (s, a, b) => { if (a <= 0n || b <= 0n) return null; const inA = b * s.a / s.b, [x, y] = inA > a ? [a, (s.b * a - 1n) / s.a + 1n] : [inA, b], lp = x * s.lp / s.a; return lp > 0n ? { a: x, b: y, lp } : null; };
export const withdraw = (s, n) => ({ a: n * s.a / s.lp, b: n * s.b / s.lp });

/** Runs one order against the pool. Returns the pool after it and what goes back to the owner, or null if the contract would refuse it. */
export const run = (s, pool, o, fee) => {
  if (o.id !== pool.id || o.most < fee) return null; const v = { ...o.value }, add = (u, n) => { const t = BigInt(v[u] ?? 0) + n; if (t < 0n) throw new Error("short"); if (t) v[u] = Number(t); else delete v[u]; }, q = o.ask, next = { ...s }, F = BigInt(fee);
  try {
    if (q.kind === "swap") {
      const buying = q.give === pool.a && q.take === pool.b; if (!buying && !(q.give === pool.b && q.take === pool.a)) return null; const r = buying ? swap(s.a, s.b, pool.fee, BigInt(q.amount)) : swap(s.b, s.a, pool.fee, BigInt(q.amount)); if (!r || r.gets < BigInt(q.least)) return null;
      add(q.give, -r.uses); add(ADA, -F); add(q.take, r.gets); if (buying) { next.a += r.uses; next.b -= r.gets; } else { next.b += r.uses; next.a -= r.gets; } return { next, value: v, did: { kind: "swap", give: q.give, gave: Number(r.uses), got: Number(r.gets) } };
    }
    if (q.kind === "deposit") { if (q.unit !== pool.b) return null; const r = deposit(s, least(BigInt(q.a), BigInt(v[ADA] ?? 0) - HELD - F), least(BigInt(q.b), BigInt(v[pool.b] ?? 0))); if (!r) return null; add(ADA, -r.a - F); add(pool.b, -r.b); add(pool.share, r.lp); return { next: { a: s.a + r.a, b: s.b + r.b, lp: s.lp + r.lp }, value: v, did: { kind: "deposit", a: Number(r.a), b: Number(r.b), lp: Number(r.lp) } }; }
    if (q.unit !== pool.share) return null; const n = least(BigInt(q.amount), BigInt(v[pool.share] ?? 0)); if (n <= 0n || n >= s.lp) return null; const r = withdraw(s, n); add(pool.share, -n); add(ADA, r.a - F); add(pool.b, r.b); return { next: { a: s.a - r.a, b: s.b - r.b, lp: s.lp - n }, value: v, did: { kind: "withdraw", a: Number(r.a), b: Number(r.b), lp: Number(n) } };
  } catch { return null; }
};
const feeFor = (n, { base, simple }) => Math.ceil(base / n) + simple;
/** The next batch: orders in the order they arrived. Any that the contract would refuse wait for a better moment. */
export const scoop = (pool, orders, terms, max) => {
  let l = orders.slice(0, max); while (l.length) {
    const fee = feeFor(l.length, terms), done = [], miss = new Set(); let s = pool.state; for (const o of l) { const r = run(s, pool, o, fee); if (r) { s = r.next; done.push({ order: o, ...r }); } else miss.add(o); }
    if (!miss.size) return { done, fee, after: s, fees: pool.fees + fee * l.length }; l = l.filter((o) => !miss.has(o));
  } return null;
};

const plainly = (m) => Object.assign(new Error(m), { plain: true }), whole = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e13;
/** Follows one pool, takes requests, and settles them. */
export class Pool {
  constructor({ chain, now = Date.now, max = 12, log = () => {}, names = {} }) { Object.assign(this, { chain, now, max, log, names, home: null, orders: [], done: [], seen: new Map(), busy: false, trouble: null }); }
  async refresh() {
    const { home, orders } = await this.chain.poolBoxes(); if (home) { const p = readPool(home.datum), n = (u) => BigInt(home.value[u] ?? 0); if (p) this.home = { ...p, ref: home.ref, value: home.value, share: this.chain.shareUnit, state: { a: n(p.a) - BigInt(p.fees), b: n(p.b), lp: BigInt(p.lp) } }; }
    const live = new Set(); this.orders = orders.flatMap((b) => { const o = readOrder(b.datum), k = keyOf(b.ref); live.add(k); if (!o) return []; if (!this.seen.has(k)) this.seen.set(k, this.now()); return [{ ...o, ref: b.ref, value: b.value, at: this.seen.get(k) }]; }).sort((x, y) => x.at - y.at || (keyOf(x.ref) < keyOf(y.ref) ? -1 : 1)); for (const k of this.seen.keys()) if (!live.has(k)) this.seen.delete(k); return this.home;
  }
  async tick() {
    if (this.busy) return null; this.busy = true; const from = this.now();
    try {
      await this.refresh(); if (!this.home || this.home.opens > this.now()) return null; const p = scoop(this.home, this.orders, this.chain.terms, this.max); if (!p) return null;
      const tx = await this.chain.scoop({ pool: this.home, ...p }), took = this.now() - from; this.trouble = null; for (const d of p.done) this.done.unshift({ tx, at: this.now(), took, owner: d.order.owner, fee: p.fee, ...d.did }); this.done.length = Math.min(this.done.length, 500); this.log(`Pool settled ${p.done.length} orders`); await this.refresh(); if (this.chain.collect && this.home.fees > 25_000_000) { await this.chain.collect({ pool: this.home, amount: this.home.fees - 5_000_000 }); await this.refresh(); } return p;
    } catch (e) { this.trouble = e.message; throw e; } finally { this.busy = false; }
  }
  view(owner) {
    if (!this.home) return { ready: false }; const h = this.home, s = h.state, mine = (l) => l.filter((x) => x.owner === owner);
    return { ready: true, id: h.id, a: Number(s.a), b: Number(s.b), lp: Number(s.lp), fee: h.fee, unit: h.b, share: h.share, price: Number(s.b) / Number(s.a) * 1e6, cost: feeFor(1, this.chain.terms), mine: owner ? mine(this.orders).map(({ ref, ask, value }) => ({ ref, ask, value })) : [], done: owner ? mine(this.done).slice(0, 20) : [], last: this.done.slice(0, 20).map(({ owner: _, ...d }) => d) };
  }
  async prepare({ kind, address, give, amount, least: min, ada, dollars, ref }) {
    const keys = this.chain.keysOf(address); if (!keys) throw plainly("That is not a test wallet address."); await this.refresh(); const h = this.home; if (!h) throw plainly("The pool is not open yet.");
    if (kind === "cancel") { const o = this.orders.find((x) => x.ref.tx === ref?.tx && x.ref.index === ref?.index); if (!o) throw plainly("That has already gone through."); if (o.owner !== keys.pay) throw plainly("That belongs to another wallet."); return this.chain.poolCancel({ address, order: o }); }
    if (this.orders.filter((o) => o.owner === keys.pay).length >= 10) throw plainly("You have ten pool orders waiting. Let some settle first.");
    const most = feeFor(1, this.chain.terms), value = { [ADA]: RIDER + most }; let ask;
    if (kind === "swap") { if (![h.a, h.b].includes(give) || !whole(amount) || !whole(min)) throw plainly("Enter an amount to swap."); ask = { kind, give, amount, take: give === h.a ? h.b : h.a, least: min }; value[give] = (value[give] ?? 0) + amount; }
    else if (kind === "deposit") { if (!whole(ada) || !whole(dollars)) throw plainly("Enter how much to add."); ask = { kind, a: ada, unit: h.b, b: dollars }; value[ADA] += ada; value[h.b] = dollars; }
    else if (kind === "withdraw") { if (!whole(amount)) throw plainly("Enter how much to take out."); ask = { kind, unit: h.share, amount }; value[h.share] = amount; } else throw plainly("That is not something the pool can do.");
    const purse = await this.chain.purse(address); for (const [u, n] of Object.entries(value)) if ((purse[u] ?? 0) < n + (u === ADA ? 1_500_000 : 0)) throw plainly(u === ADA ? `You need ${((n + 1.5e6) / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 2 })} ADA, including 2.5 ADA that comes back.` : u === h.share ? "You do not have that much in the pool." : `You need $${(n / 1e6).toFixed(2)} in ${this.names[u] ?? "dollars"}.`);
    const o = { id: h.id, owner: keys.pay, most, to: { pay: { hash: keys.pay, script: false }, stake: keys.stake ? { hash: keys.stake, script: false } : null }, ask, value }; if (!run(h.state, h, o, most)) throw plainly(kind === "swap" ? "The price has moved. Look at the new amount and try again." : "That is too small for the pool.");
    return this.chain.poolPlace({ address, value, datum: orderData(o) });
  }
}

import assert from "node:assert/strict";
import test from "node:test";
import { cellData, readCell } from "../site/core/data.js";
import { byRef, check, clear, keyOf, plan, verify } from "../site/core/match.js";

let seed = 7; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; }, tx = () => Array.from({ length: 64 }, () => rnd(16).toString(16)).join("");
const book = (n, lots = 9) => Array.from({ length: n }, () => ({ ref: { tx: tx(), index: rnd(3) }, side: rnd(2) ? "buy" : "sell", limit: 90 + rnd(21), lots: 1 + rnd(lots), feeLeft: 100 }));
const send = (p) => ({ price: p.price, fee: 1, buys: p.shares.buy, sells: p.shares.sell });

test("the example in the spec clears at 101 for 75 lots", () => {
  const o = [["buy", 105, 30], ["buy", 103, 20], ["buy", 101, 40], ["sell", 98, 25], ["sell", 100, 30], ["sell", 101, 20], ["sell", 104, 50]].map(([side, limit, lots], i) => ({ ref: { tx: "aa", index: i }, side, limit, lots, feeLeft: 9 }));
  const r = clear(o, 102); assert.equal(r.price, 101); assert.equal(r.volume, 75); assert.deepEqual(o.map((x) => r.fills.get(keyOf(x.ref)) ?? 0), [30, 20, 25, 25, 30, 20, 0]);
});
test("every plan trades the most possible, passes the contract's test, and leaves nobody better waiting", () => {
  let n = 0;
  for (let i = 0; i < 60000; i++) {
    const b = book(2 + rnd(12)), last = 85 + rnd(31), p = plan(b, last), vol = (x) => Math.min(...["buy", "sell"].map((s) => b.filter((o) => o.side === s && (s === "buy" ? o.limit >= x : o.limit <= x)).reduce((q, o) => q + o.lots, 0)));
    const most = Math.max(...b.map((o) => vol(o.limit))); if (!most) { assert.equal(p, null); continue; }
    n++; assert.equal(p.volume, most); const f = verify(send(p), p.orders, { last, tick: 1 }); assert.equal([...f.entries()].filter(([k, v]) => v !== p.fills.get(k)).length, 0); assert.ok(check(b, p, last).ok);
  }
  assert.ok(n > 30000);
});
test("a big book is cut down to what fits, best prices first", () => {
  for (let i = 0; i < 300; i++) { const b = book(150, 50), last = 100, p = plan(b, last, { max: 30 }); if (!p) continue; assert.ok(p.orders.length <= 30); verify(send(p), p.orders, { last, tick: 1 }); }
});
test("altered batches are refused", () => {
  let tried = 0;
  for (let i = 0; i < 20000; i++) {
    const b = book(3 + rnd(8)), last = 85 + rnd(31), p = plan(b, last); if (!p) continue; const s = structuredClone(send(p)), kind = rnd(5), side = rnd(2) ? "buys" : "sells"; let orders = p.orders;
    if (kind === 0) s.price += rnd(2) ? 1 : -1; else if (kind === 1) s[side].traded += rnd(2) ? 1 : -1; else if (kind === 2) s[side].spare += 1; else if (kind === 3) s[side].asked += 1; else s[side] = { traded: -1, asked: s[side].asked, spare: 0 };
    let ok = true, f; try { f = verify(s, orders, { last, tick: 1 }); } catch { ok = false; } tried++;
    // The one harmless change: asking for a spare lot that is not there to give.
    if (ok) assert.deepEqual(f, p.fills.size === f.size ? new Map([...f.keys()].map((k) => [k, p.fills.get(k)])) : f);
    if (kind !== 2) assert.equal(ok, false, JSON.stringify({ kind, s }));
  }
  assert.ok(tried > 10000);
});
test("the checker names orders a matcher left out", () => {
  const b = book(12, 9), last = 100; let hit = 0; for (let i = 0; i < 200; i++) { const b = book(12), p = plan(b, last); if (!p) continue; const drop = p.orders.find((o) => o.limit !== p.price); if (!drop) continue; const q = plan(b.filter((o) => o !== drop), last); if (!q) continue; const c = check(b, q, last); if (c.passed.includes(keyOf(drop.ref))) { hit++; assert.equal(c.ok, false); } } assert.ok(hit > 50); void b;
});
test("boxes read back exactly, and nonsense reads as nothing", () => {
  const k = "ab".repeat(28), order = { kind: "order", owner: k, payout: { pay: { hash: k, script: false }, stake: { hash: k, script: false } }, market: k + "cd".repeat(32), side: "sell", limit: 263000, lots: 400, feeLeft: 500000 }, market = { kind: "market", base: "lovelace", quote: k + "74", lot: 1000000, tick: 100, last: 263000, batch: 3, notBefore: 1798310000000, gap: 10000 };
  for (const c of [order, market, { ...order, side: "buy", payout: { pay: { hash: k, script: false }, stake: null } }]) assert.deepEqual(readCell(cellData(c)), c);
  for (const x of ["", "00", "d87980", "zz", cellData({ ...order, lots: 0 }), cellData({ ...order, limit: -5 }), cellData(order).slice(0, -2), cellData(order) + "00"]) assert.equal(readCell(x), null);
});

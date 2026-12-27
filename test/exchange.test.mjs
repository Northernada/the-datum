import assert from "node:assert/strict";
import test from "node:test";
import { crowd, ladder, steer } from "../site/core/crowd.js";
import { ADA } from "../site/core/data.js";
import { addTrade, candles, summary } from "../site/core/candles.js";
import { Exchange, spread } from "../site/core/exchange.js";
import { DOLLAR, MARKET, PracticeChain } from "../site/core/practice.js";

const A = "a1".repeat(28), B = "b2".repeat(28), C = "c3".repeat(28);
const setup = async (o = {}) => { let clock = 1e12; const now = () => clock, chain = new PracticeChain({ now, takes: 0, price: 100_000, gap: 10_000 }), x = new Exchange({ chain, market: MARKET, now, names: { [DOLLAR]: "tUSD" }, ...o }); for (const w of [A, B, C]) chain.give(w, { [ADA]: 1e10, [DOLLAR]: 1e10 }); await x.refresh(); return { chain, x, go: (ms = 11_000) => { clock += ms; }, send: async (r) => x.finish(await x.prepare(r)) }; };

test("an order rests, part fills, finishes, and pays out to the last unit", async () => {
  const { chain, x, go, send } = await setup(), start = chain.total();
  await send({ kind: "place", address: A, side: "sell", limit: 100_000, lots: 100 }); await x.tick(); assert.equal(x.home.batch, 0);
  await send({ kind: "place", address: B, side: "buy", limit: 100_500, lots: 40 }); go(); await x.tick(); assert.equal(x.home.batch, 1); assert.equal(x.trades[0].price, 100_000); assert.equal(x.trades[0].lots, 40);
  assert.equal(x.view(A).mine[0].lots, 60); assert.equal(x.view(A).mine[0].got, 40 * 100_000);
  const b = await chain.purse(B); assert.equal(b[DOLLAR], 1e10 - 40 * 100_000); assert.equal(b[ADA], 1e10 + 40e6 - 8_000); // pays 100,000, not the 100,500 it offered
  await send({ kind: "place", address: C, side: "buy", limit: 100_000, lots: 60 }); go(); await x.tick(); assert.equal(x.view(A).mine.length, 0);
  assert.equal((await chain.purse(A))[DOLLAR], 1e10 + 100 * 100_000); assert.deepEqual(Object.keys(chain.total()).sort(), Object.keys(start).sort()); assert.equal(chain.total()[DOLLAR], start[DOLLAR]); assert.equal(start[ADA] - chain.total()[ADA], 4 * 8_000);
});
test("cancelling returns everything, earnings included, and only to the owner", async () => {
  const { chain, x, go, send } = await setup(); await send({ kind: "place", address: A, side: "sell", limit: 100_000, lots: 100 }); await send({ kind: "place", address: B, side: "buy", limit: 100_000, lots: 30 }); go(); await x.tick();
  const [o] = x.view(A).mine; await assert.rejects(x.prepare({ kind: "cancel", address: B, ref: o.ref }), /another wallet/); await send({ kind: "cancel", address: A, ref: o.ref });
  const a = await chain.purse(A); assert.equal(a[ADA], 1e10 - 30e6 - 8_000); assert.equal(a[DOLLAR], 1e10 + 30 * 100_000); await assert.rejects(x.prepare({ kind: "cancel", address: A, ref: o.ref }), /already/);
});
test("a cancellation that gets in first makes the matcher start again without it", async () => {
  const { chain, x, go, send } = await setup(); for (const w of [A, C]) await send({ kind: "place", address: w, side: "sell", limit: 100_000, lots: 10 }); await send({ kind: "place", address: B, side: "buy", limit: 100_000, lots: 20 }); go();
  const real = chain.settle.bind(chain); let first = true; chain.settle = async (b) => { if (first) { first = false; const { id } = await chain.cancel({ address: A, orders: x.orders.filter((o) => o.owner === A) }); await chain.finish({ id }); } return real(b); };
  await x.tick(); assert.equal(x.trades.length, 1); assert.equal(x.trades[0].lots, 10); assert.ok(x.trades[0].ok);
});
test("silly orders are turned away in plain words", async () => {
  const { x } = await setup(), p = (o) => x.prepare({ kind: "place", address: A, side: "buy", limit: 100_000, lots: 10, ...o });
  await assert.rejects(p({ limit: 100_050 }), /price steps/); await assert.rejects(p({ lots: 4 }), /smallest/); await assert.rejects(p({ lots: 1.5 }), /smallest/); await assert.rejects(p({ side: "x" }), /buy or sell/); await assert.rejects(p({ lots: 900_000 }), /You need \$/); await assert.rejects(p({ side: "sell", lots: 90_000 }), /including a 3 ADA deposit/); await assert.rejects(p({ address: "nope" }), /not a test wallet/);
});
test("no batch can come early, and another matcher's batch is still noticed", async () => {
  const { chain, x, go, send } = await setup(); const y = new Exchange({ chain, market: MARKET, now: x.now, match: false }); await y.refresh();
  await send({ kind: "place", address: A, side: "sell", limit: 99_000, lots: 10 }); await send({ kind: "place", address: B, side: "buy", limit: 101_000, lots: 10 }); await y.refresh(); await x.tick(); await y.tick(); assert.equal(y.trades[0].by, "another matcher"); assert.ok(y.trades[0].ok);
  await send({ kind: "place", address: A, side: "sell", limit: 99_000, lots: 10 }); await send({ kind: "place", address: B, side: "buy", limit: 101_000, lots: 10 }); go(5_000); assert.equal(await x.tick(), null); go(6_000); assert.ok(await x.tick());
});
test("a long busy session neither makes nor loses a unit, and passes over nobody", async () => {
  const { chain, x, go } = await setup({ max: 24 }), c = crowd({ exchange: x, chain, units: { base: ADA, quote: DOLLAR } }), start = chain.total();
  for (let i = 0; i < 1500; i++) { if (i % 3 === 0) await c.bot(); for (let j = 0; j < 3; j++) await c.someone(); await x.refresh(); go(); await x.tick(); }
  assert.ok(x.home.batch > 1000, `${x.home.batch} batches`); const end = chain.total(); assert.equal(end[DOLLAR], start[DOLLAR]); assert.equal(end[MARKET], 1); assert.ok(start[ADA] - end[ADA] < 1e9);
  const odd = x.trades.filter((t) => !t.ok); assert.ok(odd.every((t) => t.orders >= 15), "only full batches leave anyone waiting"); assert.equal(x.trouble, null);
});
test("the house bot keeps what is right and replaces what is not", () => {
  const want = ladder({ fair: 263_000, tick: 100 }); assert.equal(want.length, 10); assert.ok(want.every((o) => o.limit % 100 === 0 && (o.side === "buy" ? o.limit < 263_000 : o.limit > 263_000)));
  assert.deepEqual(steer(want, want), { stale: [], fresh: [] }); const r = steer([want[0], { side: "buy", limit: 1, lots: 5 }], want); assert.equal(r.stale.length, 1); assert.equal(r.fresh.length, 9);
  const moved = ladder({ fair: 263_100, tick: 100 }); assert.ok(steer(want, moved).stale.length > 0); assert.equal(steer(want, moved, 300).stale.length, 0);
});
test("a scale order covers its range, adds up, and is placed and cancelled in one go", async () => {
  const { chain, x, send } = await setup(), before = await chain.purse(A), orders = spread({ from: 99_000, to: 95_000, count: 5, lots: 103, tick: 100 });
  assert.deepEqual(orders.map((o) => o.limit), [99_000, 98_000, 97_000, 96_000, 95_000]); assert.deepEqual(orders.map((o) => o.lots), [21, 21, 21, 20, 20]);
  await send({ kind: "place", address: A, side: "buy", orders }); assert.equal(x.view(A).mine.length, 5); assert.equal((await chain.purse(A))[DOLLAR], before[DOLLAR] - orders.reduce((n, o) => n + o.limit * o.lots, 0));
  await assert.rejects(x.prepare({ kind: "cancel", address: B, refs: x.view(A).mine.map((o) => o.ref) }), /another wallet/); const r = x.view(A).mine[0].ref; await assert.rejects(x.prepare({ kind: "cancel", address: A, refs: [r, r] }), /twice/);
  await send({ kind: "cancel", address: A, refs: x.view(A).mine.map((o) => o.ref) }); assert.equal(x.view(A).mine.length, 0); assert.deepEqual(await chain.purse(A), before);
});
test("a bad rung stops the whole scale order", async () => {
  const { x, send } = await setup(), p = (orders) => x.prepare({ kind: "place", address: A, side: "buy", orders }), ok = { limit: 90_000, lots: 5 };
  await assert.rejects(p([ok, { limit: 90_050, lots: 5 }]), /price steps/); await assert.rejects(p([ok, { limit: 90_100, lots: 4 }]), /Each of the 2/); await assert.rejects(p([]), /at most/); await assert.rejects(p(Array(11).fill(ok)), /at most/); await assert.rejects(p([ok, null]), /price steps/); await assert.rejects(p("no"), /at most/);
  for (let i = 0; i < 2; i++) await send({ kind: "place", address: A, side: "buy", orders: Array(9).fill(ok) }); await assert.rejects(p([ok, ok, ok]), /20 open orders/); assert.equal(x.view(A).mine.length, 18);
});
test("candles hold the open, high, low, close and amount of each stretch", () => {
  const l = [], t = 1_000_000 * 60_000; for (const [s, p, n] of [[0, 10, 1], [10, 14, 2], [50, 8, 3], [59, 9, 4], [60, 20, 5], [16 * 60, 7, 6]]) addTrade(l, t + s * 1000, p, n);
  assert.deepEqual(l[0], [1_000_000, 10, 14, 8, 9, 10]); assert.equal(l.length, 3); const d = candles(l, "day", t + 17 * 60_000); assert.equal(d.rows.reduce((n, r) => n + r[5], 0), 21); assert.equal(d.rows.length, 2);
  assert.deepEqual(summary(l, t + 17 * 60_000), { from: 10, high: 20, low: 7, lots: 21, whole: false }); assert.equal(summary(l, t + 1e9), null);
});
test("past the spending limit, orders that cannot pay their share wait and the rest still trade", async () => {
  let tight = false; const { chain, x, go, send } = await setup({ thrifty: () => tight }); await send({ kind: "place", address: A, side: "sell", limit: 99_000, lots: 10 }); await send({ kind: "place", address: C, side: "sell", limit: 100_000, lots: 10 }); await send({ kind: "place", address: B, side: "buy", limit: 101_000, lots: 10 });
  const poor = x.orders.find((o) => o.owner === A), read = x.refresh.bind(x); x.refresh = async () => { const v = await read(); for (const o of x.orders) if (o.owner === A) o.feeLeft = 0; return v; }; assert.ok(poor);
  tight = true; go(); assert.ok(await x.tick()); assert.equal(x.view(A).mine.length, 1); assert.equal(x.view(B).mine.length, 0); assert.equal(x.view(C).mine.length, 0);
});

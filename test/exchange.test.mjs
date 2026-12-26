import assert from "node:assert/strict";
import test from "node:test";
import { crowd, ladder, steer } from "../site/core/crowd.js";
import { ADA } from "../site/core/data.js";
import { Exchange } from "../site/core/exchange.js";
import { DOLLAR, MARKET, PracticeChain } from "../site/core/practice.js";

const A = "a1".repeat(28), B = "b2".repeat(28), C = "c3".repeat(28);
const setup = async (o = {}) => { let clock = 1e12; const now = () => clock, chain = new PracticeChain({ now, takes: 0, price: 100_000 }), x = new Exchange({ chain, market: MARKET, now, names: { [DOLLAR]: "tUSD" }, ...o }); for (const w of [A, B, C]) chain.give(w, { [ADA]: 1e10, [DOLLAR]: 1e10 }); await x.refresh(); return { chain, x, go: (ms = 11_000) => { clock += ms; }, send: async (r) => x.finish(await x.prepare(r)) }; };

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
  const real = chain.settle.bind(chain); let first = true; chain.settle = async (b) => { if (first) { first = false; const { id } = await chain.cancel({ address: A, order: x.orders.find((o) => o.owner === A) }); await chain.finish({ id }); } return real(b); };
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
});

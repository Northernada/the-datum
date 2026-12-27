import assert from "node:assert/strict";
import test from "node:test";
import { ADA } from "../site/core/data.js";
import { deposit, orderData, Pool, poolData, readOrder, readPool, swap, withdraw } from "../site/core/pool.js";
import { DOLLAR, PracticeChain } from "../site/core/practice.js";

const M = 1e6, A = "aa".repeat(28), B = "bb".repeat(28), R = (n) => Math.floor(Math.random() * n);
test("a swap gives the most the rule allows, for the least it can cost", () => {
  for (let i = 0; i < 20_000; i++) {
    const g = BigInt(1 + R(1e12)), t = BigInt(1 + R(1e12)), fee = R(500), o = BigInt(1 + R(1e11)), f = (n) => t * BigInt(10_000 - fee) * n / (g * 10_000n + n * BigInt(10_000 - fee)), r = swap(g, t, fee, o); if (!r) { assert.equal(f(o), 0n); continue; }
    assert.equal(r.gets, f(o)); assert.equal(f(r.uses), r.gets); assert.ok(f(r.uses - 1n) < r.gets); assert.ok(r.uses <= o); assert.ok((g + r.uses) * (t - r.gets) >= g * t);
  }
});
test("nobody gains by adding money and taking it straight out", () => { for (let i = 0; i < 20_000; i++) { const s = { a: BigInt(1e6 + R(1e12)), b: BigInt(1e6 + R(1e12)), lp: BigInt(1e6 + R(1e12)) }, d = deposit(s, BigInt(1 + R(1e10)), BigInt(1 + R(1e10))); if (!d) continue; const w = withdraw({ a: s.a + d.a, b: s.b + d.b, lp: s.lp + d.lp }, d.lp); assert.ok(w.a <= d.a && w.b <= d.b); } });
test("pool data survives being written and read", () => {
  const p = { id: "5a".repeat(28), a: ADA, b: DOLLAR, lp: 5000, fee: 30, opens: 0, fees: 3 }; assert.deepEqual(readPool(poolData(p)), p); const to = { pay: { hash: A, script: false }, stake: { hash: B, script: false } };
  for (const ask of [{ kind: "swap", give: ADA, amount: 5, take: DOLLAR, least: 2 }, { kind: "deposit", a: 4, unit: DOLLAR, b: 3 }, { kind: "withdraw", unit: DOLLAR, amount: 9 }]) assert.deepEqual(readOrder(orderData({ id: p.id, owner: A, most: 7, to, ask })), { id: p.id, owner: A, most: 7, to, ask }); for (const x of ["", "00", "d87980", poolData(p)]) assert.equal(readOrder(x), null);
});
test("a long session makes and loses nothing", async () => {
  const chain = new PracticeChain({ takes: 0 }); chain.openPool({ ada: 5000 * M, dollars: 635 * M }); for (const w of [A, B]) chain.give(w, { [ADA]: 9000 * M, [DOLLAR]: 2000 * M }); const pool = new Pool({ chain }), start = chain.total(), k = () => pool.home.state.a * pool.home.state.b; await pool.refresh(); let did = 0;
  for (let i = 0; i < 600; i++) {
    for (let j = 0; j < 1 + R(5); j++) { const address = R(2) ? A : B, held = (await chain.purse(address))[chain.shareUnit] ?? 0, r = [{ kind: "swap", give: ADA, amount: 1 + R(200 * M), least: 1 }, { kind: "swap", give: DOLLAR, amount: 1 + R(30 * M), least: 1 + R(100 * M) }, { kind: "deposit", ada: 1 + R(100 * M), dollars: 1 + R(20 * M) }, { kind: "withdraw", amount: 1 + R(held || 1) }][R(4)]; try { await chain.finish(await pool.prepare({ ...r, address })); did++; } catch (e) { assert.ok(e.plain, e.stack); } }
    if (!R(6) && pool.orders[0]) { const o = pool.orders[0]; await chain.finish(await pool.prepare({ kind: "cancel", address: o.owner, ref: o.ref })); }
    const lp = pool.home.state.lp, was = k(); await pool.tick(); if (pool.home.state.lp === lp) assert.ok(k() >= was); const now = chain.total(); assert.equal(now[ADA], start[ADA]); assert.equal(now[DOLLAR], start[DOLLAR]); assert.equal(BigInt(now[chain.shareUnit] ?? 0) + BigInt(Math.floor(Math.sqrt(5000 * M * 635 * M))), pool.home.state.lp);
  } assert.ok(did > 500);
});
test("only the owner can cancel, and a poor price waits", async () => { const chain = new PracticeChain({ takes: 0 }); chain.openPool({ ada: 1000 * M, dollars: 127 * M }); chain.give(A, { [ADA]: 100 * M }); const pool = new Pool({ chain }); await assert.rejects(pool.prepare({ kind: "swap", address: A, give: ADA, amount: 10 * M, least: 2 * M }), /price has moved/); await chain.finish(await pool.prepare({ kind: "swap", address: A, give: ADA, amount: 10 * M, least: M })); await pool.refresh(); await assert.rejects(pool.prepare({ kind: "cancel", address: B, ref: pool.orders[0].ref }), /another wallet/); assert.equal((await pool.tick()).done.length, 1); await assert.rejects(pool.prepare({ kind: "swap", address: A, give: ADA, amount: 500 * M, least: 1 }), /You need/); });

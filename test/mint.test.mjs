import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { copyDatum, copyNames, frontOf, issueDatum, readPaper, TOKEN, TOKEN_RECORD } from "../midgard/lib/datum.mjs";
import { demoChain, demoWallets } from "../midgard/lib/demo-chain.mjs";
import { makeWallet, signerFrom } from "../site/wallet.js";
import { Market } from "../midgard/lib/market.mjs";
import { Mint } from "../midgard/lib/mint.mjs";

const issue = JSON.parse(await readFile(new URL("../site/issues/2026-12-26.json", import.meta.url)));
const setup = async () => {
  const t = { at: Date.parse("2026-12-28T08:00Z") }, press = new Map([["2026-12-21", { ...issue, date: "2026-12-21" }], [issue.date, issue]]);
  const mint = new Mint({ paper: { list: async () => [...press.keys()], issue: async (d) => structuredClone(press.get(d)) }, chain: demoChain(), wallet: demoWallets.minting, now: () => t.at, log: () => {} });
  await mint.load(); await mint.follow(); return { mint, t, press };
};
const settle = async (m) => { for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 30)); await m.line; if (!m.sweeping) break; } await m.sweep(); };
test("follows the paper from the newest issue, and records each one", async () => {
  const { mint, press } = await setup(); await settle(mint);
  assert.deepEqual([...mint.issues.keys()], [issue.date]); assert.equal(mint.view(issue.date).record.tx.length, 64);
  press.set("2026-12-31", { ...issue, date: "2026-12-31", number: 2 }); await mint.follow(); await settle(mint); assert.equal(mint.view("2026-12-31").record.tx.length, 64);
});
test("an issue that changes after it was first seen is refused", async () => {
  const { mint, press } = await setup(); mint.issues.clear(); press.set(issue.date, { ...issue, number: 9 }); await mint.follow(); assert.equal(mint.issues.size, 0);
});
const reader = async (mint, ada = 60n) => { const w = await signerFrom((await makeWallet()).entropy); await mint.chain.fund(w.address, ada * 1_000_000n); return w; };
const buy = async (mint, w) => { const p = await mint.prepare({ date: issue.date, address: w.address }), s = await w.sign(p.id); await p.finish(s.key, s.signature); return p; };
test("a copy costs the price, once a wallet, until it closes", async () => {
  const { mint, t } = await setup(); await settle(mint); const w = await reader(mint), poor = await reader(mint, 12n); await assert.rejects(mint.prepare({ date: issue.date, address: poor.address }), /You need about/); assert.equal(mint.state[issue.date].copies.length, 0);
  await buy(mint, w); await mint.sweep(); assert.equal(mint.copyOf(issue.date, w.address).status, "minted"); assert.equal(mint.view(issue.date).minted, 1); assert.equal(mint.view(issue.date).price, 10);
  const purse = await mint.chain.purse(w.address); assert.equal(purse.lovelace, 50_000_000n - mint.chain.stays(copyDatum(issue, 99999))); assert.equal((await mint.chain.purse(demoWallets.minting)).lovelace, 10_000_000n); assert.equal(new Set(purse.units).size, 3); assert.equal(await mint.chain.held(w.address, mint.chain.policy + TOKEN.toString("hex")), 1n); assert.equal(mint.issued(), 1); assert.equal(await mint.chain.held("", mint.chain.policy + TOKEN_RECORD.toString("hex")), 1n); await assert.rejects(buy(mint, w), /already has/);
  t.at += 72 * 3_600_000; await assert.rejects(mint.prepare({ date: issue.date, address: poor.address }), /closed/);
});
test("nobody can mint without their own signature, or twice from two tabs", async () => {
  const { mint } = await setup(); await settle(mint); const w = await reader(mint, 120n), x = await reader(mint), one = await mint.prepare({ date: issue.date, address: w.address }), two = await mint.prepare({ date: issue.date, address: w.address });
  const bad = await x.sign(one.id); await assert.rejects(one.finish(bad.key, bad.signature), /signature/); const a = await w.sign(one.id), b = await w.sign(two.id); await one.finish(a.key, a.signature); await assert.rejects(two.finish(b.key, b.signature), /already has/);
  assert.equal((await mint.chain.purse(w.address)).units.length, 3); assert.equal((await mint.prepare({ date: issue.date, address: x.address })) && mint.state[issue.date].copies.at(-1).n, 2);
});
test("an uncertain mint is never offered again until it is settled", async () => {
  const { mint } = await setup(); await settle(mint); const w = await reader(mint); let answer = null; const real = mint.chain;
  mint.chain = { ...real, mintPaid: async (o) => { const p = await real.mintPaid(o); return { ...p, finish: async () => { throw new Error("lost"); } }; }, outcome: async () => answer };
  await assert.rejects(buy(mint, w), /lost/); await assert.rejects(buy(mint, w), /already has/); answer = "failed"; await mint.sweep(); assert.equal(mint.copyOf(issue.date, w.address).status, "failed"); mint.chain = real; await buy(mint, w); assert.equal(mint.state[issue.date].copies.length, 1);
});
test("names fit Midgard's limit", () => assert.ok(copyNames("2026-12-26", 99999, "cabal").every((n) => Buffer.byteLength(n) <= 32)));
test("records fit in a Midgard output", () => { assert.ok(issueDatum(issue).length / 2 < 15500); assert.ok(copyDatum(issue, 12).length / 2 < 2600); });
test("anything Midgard takes and later drops is done again, not counted", async () => {
  const { mint } = await setup(); await settle(mint); const s = mint.state[issue.date], w = await reader(mint, 120n), first = s.record.tx, blockOf = mint.chain.blockOf;
  s.record.block = undefined; mint.chain.blockOf = async () => null; await buy(mint, w); assert.equal(mint.view(issue.date).minted, 1); assert.equal(mint.view(issue.date).record.block, null);
  const copy = s.copies[0], n = copy.n; mint.chain.drop(first); mint.chain.drop(copy.tx); mint.chain.blockOf = blockOf; await mint.sweep();
  assert.equal(mint.view(issue.date).minted, 0); assert.equal(mint.copyOf(issue.date, w.address).status, "failed"); assert.notEqual(s.record.tx, first); assert.equal(s.record.status, "minted");
  await buy(mint, w); assert.equal(mint.copyOf(issue.date, w.address).number, n); assert.equal(mint.view(issue.date).minted, 1);
});
test("a copy holds the whole front page, and an issue's record the whole paper", () => {
  const c = readPaper(copyDatum(issue, 7)); assert.equal(c.copy, 7); assert.deepEqual(c.front.lead, issue.lead); assert.deepEqual(c.front.cover, issue.cover); assert.equal(c.front.stories, undefined);
  assert.deepEqual(readPaper(issueDatum(issue)).issue, issue); assert.equal(readPaper("d87980"), null); assert.equal(readPaper(issueDatum(issue).replace(/5820[0-9a-f]{64}/, `5820${"00".repeat(32)}`)), null);
});
test("a front page is read from the reader's copy, or the paper's record if the copy has moved on or been altered", async () => {
  const { mint } = await setup(); await settle(mint); const market = new Market({ mint }), w = await reader(mint); await buy(mint, w); const front = frontOf(issue);
  const unit = mint.chain.policy + Buffer.from(copyNames(issue.date, 1, "gov")[0]).toString("hex"), own = await market.paper({ unit, address: w.address }); assert.equal(own.copy, 1); assert.deepEqual(own.front, front); assert.equal(own.issue, undefined);
  const moved = await market.paper({ unit, address: (await reader(mint)).address }); assert.equal(moved.copy, null); assert.deepEqual(moved.front, front); assert.deepEqual((await market.paper({ date: issue.date })).issue, issue);
  (await mint.chain.records(w.address))[0].datum = copyDatum({ ...issue, lead: { ...issue.lead, headline: "Something else" } }, 1); const altered = await market.paper({ unit, address: w.address }); assert.equal(altered.copy, null); assert.deepEqual(altered.front, front);
  for (const q of [{}, { date: "2020-01-01" }, { unit: "ff" }, { unit: mint.chain.policy }]) await assert.rejects(market.paper(q), /not on Midgard/);
});
test("each copy comes with one section picture, picked at random and never picked again", async () => {
  const { mint } = await setup(); await settle(mint); const seen = {}; mint.price = 10;
  for (let i = 0; i < 90; i++) { const w = await reader(mint); await mint.prepare({ date: issue.date, address: w.address }); const c = mint.state[issue.date].copies.at(-1), first = c.pick; await mint.prepare({ date: issue.date, address: w.address }); assert.equal(c.pick, first); await buy(mint, w); const parts = (await mint.chain.purse(w.address)).units.map((u) => new Market({ mint }).piece(u)?.part).filter(Boolean); assert.equal(parts.length, 2); assert.equal(parts[0], "cover"); seen[parts[1]] = (seen[parts[1]] ?? 0) + 1; }
  assert.equal(Object.keys(seen).length, 6);
});

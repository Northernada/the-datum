import assert from "node:assert/strict";
import { test } from "node:test";
import { demoChain, demoWallets } from "../midgard/lib/demo-chain.mjs";
import { Market } from "../midgard/lib/market.mjs";
import { loadSet, readSet, setDatum, Sets } from "../midgard/lib/sets.mjs";
import { makeWallet, signerFrom } from "../site/wallet.js";

const world = async () => {
  let t = 1e12; const chain = demoChain(), mint = { chain, issues: new Map(), queue: (f) => f() }, now = () => (t += 40_000), sets = new Sets({ mint, sets: [await loadSet("eras")], seller: demoWallets.minting, price: 20, now, log() {} });
  return { chain, sets, market: new Market({ mint, sets, now, log() {} }), sent: (n = 0) => { const send = chain.send; chain.send = (...a) => { n++; return send(...a); }; return () => n; } };
};
test("a set's record holds its titles, dates and the program that draws it", async () => {
  const set = await loadSet("eras"), back = readSet(setDatum(set)); assert.equal(back.program, set.program.toString());
  assert.deepEqual(back.pieces.map((p) => p.title), ["Byron", "Shelley", "Goguen", "Basho", "Voltaire"]); assert.ok(set.pieces.every((p) => p.name.length <= 32));
  for (const bad of ["", "d87980", "d8799f00ff", setDatum(set).slice(0, -2)]) assert.equal(readSet(bad), null);
});
test("one of each is minted into the gallery, once, and what they show comes from the chain", async () => {
  const { chain, sets, market, sent } = await world(), count = sent(); await sets.sweep(); await sets.sweep(); await sets.sweep(); assert.equal(count(), 1);
  sets.state = {}; await sets.sweep(); assert.equal(count(), 1, "a lost file does not mint them twice");
  sets.sets = []; const wall = await market.wall(); assert.equal(wall.length, 5); assert.equal(wall[0].datum.title, "Byron"); assert.equal(wall[0].price, 20e6); assert.equal(wall[0].seller, demoWallets.minting); assert.match(sets.program("Eras"), /DRAW=/);
  const bob = await signerFrom((await makeWallet()).entropy); await chain.fund(bob.address, 60_000_000n);
  const { id } = await market.prepare({ kind: "buy", ref: wall[2].ref, price: wall[2].price, address: bob.address }); await market.finish({ id, ...(await bob.sign(id)) });
  assert.equal((await market.purse(bob.address)).units[0].datum.title, "Goguen"); assert.equal((await market.wall()).length, 4);
});
test("a set Midgard drops before a block is minted again", async () => {
  const { chain, sets, sent } = await world(), count = sent(), block = chain.blockOf, records = chain.records; chain.blockOf = async () => null; await sets.sweep(); const { tx } = sets.state.Eras;
  chain.drop(tx); chain.records = async () => []; await sets.sweep(); assert.equal(count(), 2); assert.notEqual(sets.state.Eras.tx, tx); chain.blockOf = block; chain.records = records; await sets.sweep(); assert.ok(sets.state.Eras.block);
});

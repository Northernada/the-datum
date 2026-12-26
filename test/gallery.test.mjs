import assert from "node:assert/strict";
import test from "node:test";
import { BUY, CANCEL, describe, keysOf, kindOf, listingData, paymentData, readData, readListing, refresh, scriptAddress, sellerAddress } from "../lib/gallery.mjs";
import { demoChain } from "../midgard/lib/demo-chain.mjs";
import { Market } from "../midgard/lib/market.mjs";
import { entropyFrom, makeWallet, signerFrom } from "../site/wallet.js";
import "../site/art-1.js";

const S = "11".repeat(28), K = "22".repeat(28), P = "44".repeat(28), png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(20)]);
const key = (h, c = 0) => ({ constructor: c, fields: [{ bytes: h }] }), some = (x) => ({ constructor: 0, fields: [{ constructor: 0, fields: [x] }] });
const datum = (o = {}) => ({ constructor: 0, fields: [{ constructor: 0, fields: [o.pay ?? key(S), o.stake ?? some(key(K))] }, { bytes: o.owner ?? S }, { int: o.price ?? 50_000_000 }] });
test("the data matches what the contract's own tests pin", () => {
  assert.equal(listingData({ pay: S, stake: K }, 50_000_000n), "d8799fd8799fd8799f581c11111111111111111111111111111111111111111111111111111111ffd8799fd8799fd8799f581c22222222222222222222222222222222222222222222222222222222ffffffff581c111111111111111111111111111111111111111111111111111111111a02faf080ff");
  assert.equal(paymentData(`aa${"00".repeat(31)}`, 1), "d8799f5820aa0000000000000000000000000000000000000000000000000000000000000001ff"); assert.equal(BUY, "d8799f00ff"); assert.equal(CANCEL, "d87a80");
  for (const price of [1n, 200n, 60_000n, 1_000_000n, 10_000_000_000n]) assert.equal(readData(listingData({ pay: S, stake: null }, price)).fields[2].int, price);
  for (const bad of ["", "ff", "9f", "d8799f", "5f", "d8799f00ff00", "zz"]) assert.equal(readData(bad), null);
});
test("listings are read strictly", () => {
  assert.deepEqual(readListing(datum()), { seller: S, stake: K, owner: S, price: 50_000_000 });
  for (const bad of [null, {}, datum({ pay: key(S, 1) }), datum({ price: 0 }), datum({ price: -5 }), datum({ price: 2e12 }), datum({ owner: "zz" }), datum({ stake: some(key(K, 1)) })]) assert.equal(readListing(bad), null);
});
test("addresses match the published examples and can be read back", () => {
  assert.equal(scriptAddress("c37b1b5dc0669f1d3c61a6fddb2e8fde96be87b881c60bce8e8d542f", "mainnet"), "addr1w8phkx6acpnf78fuvxn0mkew3l0fd058hzquvz7w36x4gtcyjy7wx"); // CIP-19
  const a = sellerAddress(readListing(datum()), "preprod"); assert.deepEqual(keysOf(a), { pay: S, stake: K }); assert.equal(keysOf(a.slice(0, -1) + (a.endsWith("q") ? "p" : "q")), null); assert.equal(keysOf(scriptAddress(S, "preprod")), null);
});
test("a wallet can be restored from its words, and only from real ones", async () => {
  const w = await makeWallet(), e = await entropyFrom(w.words); assert.deepEqual(e, w.entropy); assert.equal((await signerFrom(e)).address, w.address);
  assert.equal(await entropyFrom([...w.words].reverse()), null); assert.equal(await entropyFrom(w.words.slice(1)), null);
});
const person = async () => signerFrom((await makeWallet()).entropy);
const shop = (o = {}) => { const chain = demoChain(), issue = { number: 1, art: { seed: "00ff" }, cover: { shapes: [] } }, mint = { chain, issues: new Map([["2026-12-26", issue]]), queue: (f) => f() }; let t = 0; return { chain, market: new Market({ mint, now: () => (t += 5000), log: () => {}, ...o }) }; };
const does = async (m, w, r) => { const { id } = await m.prepare({ ...r, address: w.address }); return m.finish({ id, ...(await w.sign(id)) }); };
test("a piece is listed, bought and taken back, and only by the right person", async () => {
  const { chain, market } = shop(), ann = await person(), bob = await person(); await market.start(ann.address, "a"); await market.start(bob.address, "b");
  await chain.send({ to: ann.address, names: ["TheDatum-2026-12-26-1-cabal", "TheDatum-2026-12-26-1-gov"] }, async () => {}); const units = (await market.purse(ann.address)).units; assert.equal(units[0].datum.part, "cabal");
  await does(market, ann, { kind: "list", unit: units[0].unit, price: 10_000_000 }); await does(market, ann, { kind: "list", unit: units[1].unit, price: 5_000_000 }); const wall = await market.wall(); assert.equal(wall.length, 2); assert.equal(wall[0].seller, ann.address);
  await assert.rejects(market.prepare({ kind: "cancel", ref: wall[0].ref, address: bob.address }), /Only the seller/); await assert.rejects(market.prepare({ kind: "buy", ref: wall[0].ref, price: 1, address: bob.address }), /changed/);
  const p = await market.prepare({ kind: "buy", ref: wall[0].ref, price: 10_000_000, address: bob.address }); await assert.rejects(market.finish({ id: p.id, ...(await ann.sign(p.id)) }), /signature/);
  await does(market, bob, { kind: "buy", ref: wall[0].ref, price: 10_000_000 }); assert.equal((await market.purse(bob.address)).units[0].unit, wall[0].unit); assert.ok((await market.purse(ann.address)).ada > 25);
  await assert.rejects(market.prepare({ kind: "buy", ref: wall[0].ref, price: 10_000_000, address: bob.address }), /sold/); await does(market, ann, { kind: "cancel", ref: wall[1].ref }); assert.equal((await market.wall()).length, 0);
});
test("starter ADA is given once and within the daily limits", async () => {
  const { market } = shop({ perDay: 3 }), w = await Promise.all([1, 2, 3, 4, 5].map(person)); await market.start(w[0].address, "a"); await assert.rejects(market.start(w[0].address, "z"), /already/);
  await market.start(w[1].address, "a"); await assert.rejects(market.start(w[2].address, "a"), /tomorrow/); await market.start(w[3].address, "b"); await assert.rejects(market.start(w[4].address, "c"), /tomorrow/);
});
test("a buyer without enough ADA is told so", async () => {
  const { chain, market } = shop(), a = await person(), b = await person(); await market.start(a.address, "a"); await chain.send({ to: a.address, names: ["TheDatum-2026-12-26-1"] }, async () => {}); await does(market, a, { kind: "list", unit: (await market.purse(a.address)).units[0].unit, price: 90_000_000 });
  const [x] = await market.wall(); assert.equal(x.datum.part, "cover"); await assert.rejects(market.prepare({ kind: "buy", ref: x.ref, price: x.price, address: b.address }), /You need about 95/);
});
const unit = (n) => `${P}4${n}`, run = (units, o = {}) => { const saved = [], looks = []; return refresh({ units, seen: o.seen, limit: o.limit, info: async () => ({ policy_id: P, asset_name_ascii: "A", total_supply: o.supply ?? "1", minting_tx_metadata: { 721: { [P]: { A: { name: "Sea <b>", artist: "Ann", image: ["ipfs://Qm", "a".repeat(46)] } } } } }), picture: async () => o.data ?? png, look: async (d) => { looks.push(d); return o.verdict ?? { verdict: "show", alt: "The sea." }; }, save: async (f) => saved.push(f) }).then((r) => ({ ...r, saved, looks, n: Object.keys(r.approved).length })); };
test("only checked, one-of-a-kind pictures are approved", async () => {
  const good = await run([unit(1), unit(2)]); assert.equal(good.n, 2); assert.equal(good.approved[unit(1)].name, "Sea b"); assert.equal((await run([unit(1)], { supply: "500" })).n, 0); assert.equal((await run([unit(1)], { verdict: { verdict: "hide", alt: "" } })).n, 0);
  const svg = await run([unit(1)], { data: Buffer.from("<svg onload=alert(1)>") }); assert.equal(svg.n, 0); assert.equal(svg.looks.length, 0); const odd = await run([unit(1)], { verdict: {} }); assert.deepEqual(odd.seen, {});
  const fake = await run([P + Buffer.from("TheDatum-2026-12-26-1").toString("hex")]); assert.equal(fake.looks.length, 0); assert.equal(fake.n, 0);
  const first = await run([unit(1), unit(2), unit(3)], { limit: 2 }); assert.equal(first.looks.length, 2); const again = await run([unit(1), unit(2), unit(3)], { seen: first.seen }); assert.equal(again.looks.length, 1); assert.equal(again.n, 3);
});
test("both kinds of NFT metadata are understood", () => {
  const hex = (t) => Buffer.from(t).toString("hex");
  assert.equal(describe({ policy_id: P, asset_name_ascii: "x", cip68_metadata: { 222: { fields: [{ map: [{ k: { bytes: hex("name") }, v: { bytes: hex("Tide") } }] }] } } }).name, "Tide");
  assert.equal(describe({ policy_id: P, asset_name_ascii: "x", minting_tx_metadata: { 721: { [P]: { x: { image: "https://evil.example/x.png" } } } } }).cid, null); assert.equal(kindOf(png), "png");
});
test("section art is random by issue and repeatable by seed", () => {
  const trace = (seed) => DATUM_ART.sections.map((id) => { const calls = []; DATUM_ART.draw(new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a]), set: () => true }), id, seed); return JSON.stringify(calls); });
  assert.deepEqual(trace("a1b2c3d4e5f60718"), trace("a1b2c3d4e5f60718")); trace("a1b2c3d4e5f60718").forEach((x, i) => assert.notEqual(x, trace("ffffffffffffffff")[i])); for (let i = 0; i < 400; i++) trace(String(i));
});
test("starter ADA that Midgard drops can be asked for again", async () => {
  const chain = demoChain(), mint = { chain, issues: new Map(), issued: () => 0, queue: (f) => f() }, market = new Market({ mint, starter: 30, log() {} }), w = await signerFrom((await makeWallet()).entropy);
  const { tx } = await market.start(w.address, "v"); await assert.rejects(market.start(w.address, "v"), /already/);
  chain.drop(tx); assert.equal((await market.purse(w.address)).starter, 30); await market.start(w.address, "v"); assert.equal((await market.purse(w.address)).starter, 0);
});
test("a flood of junk listings cannot push out the paper's own pieces", async () => {
  const { chain, market } = shop(), ann = await person(), k = keysOf(ann.address), real = await chain.listings(), own = chain.policy + Buffer.from("TheDatum-2026-12-26-1").toString("hex"), at = (i, unit) => ({ ref: `${i}#0`, assets: { lovelace: 3_000_000n, [unit]: 1n }, datum: listingData(k, 5_000_000) });
  chain.listings = async () => [...real, at("own", own), ...Array.from({ length: 5000 }, (_, i) => at(i, P + i.toString(16).padStart(8, "0")))]; const wall = await market.wall(); assert.equal(wall.length, 501); assert.equal(wall[0].datum.part, "cover");
});
test("a wallet that had the old starter ADA can have the difference, once", async () => {
  const { chain, market } = shop({ starter: 60 }), w = await person(); market.given[w.address] = { day: "2026-12-26", visitor: "a", block: "b" };
  assert.equal((await market.purse(w.address)).starter, 30); await market.start(w.address, "a"); assert.equal((await chain.purse(w.address)).lovelace, 30_000_000n); await assert.rejects(market.start(w.address, "b"), /already/); assert.equal((await market.purse(w.address)).starter, 0);
});

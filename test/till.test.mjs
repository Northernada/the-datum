import assert from "node:assert/strict";
import test from "node:test";
import { TOKEN, TOKEN_RECORD, tokenDatum } from "../midgard/lib/datum.mjs";
import { demoChain, demoWallets } from "../midgard/lib/demo-chain.mjs";
import { Market } from "../midgard/lib/market.mjs";
import { Till } from "../midgard/lib/till.mjs";
import { makeWallet, signerFrom } from "../site/wallet.js";

test("an advert is paid into its own wallet and noted once", async () => {
  const chain = demoChain(), mint = { chain, issues: new Map(), issued: () => 0, queue: (f) => f() }; let t = 0; const now = () => (t += 6000), till = new Till({ mint, wallets: demoWallets, now }), market = new Market({ mint, till, now, log: () => {} }), w = await signerFrom((await makeWallet()).entropy);
  await chain.fund(w.address, 40_000_000n); await assert.rejects(market.prepare({ kind: "pay", amount: 1, address: w.address }), /at least 2/); const { id } = await market.prepare({ kind: "pay", amount: 20_000_010, address: w.address }); await market.finish({ id, ...(await w.sign(id)) });
  await till.sweep(); await till.sweep(); const v = await till.view(); assert.equal(v.adverts.balance, 20_000_010); assert.equal(v.minting.balance, 0); assert.deepEqual(v.payments.map((p) => p.value), ["20000010"]);
});
test("the Datum token carries its name and logo the standard way", () => {
  assert.equal(TOKEN.toString("hex"), "0014df10446174756d"); assert.equal(TOKEN_RECORD.toString("hex"), "000643b0446174756d");
  const d = tokenDatum(); assert.match(d, /^d8799fa5/); assert.ok(d.includes(Buffer.from("ticker").toString("hex"))); assert.ok(d.length / 2 < 2000);
});

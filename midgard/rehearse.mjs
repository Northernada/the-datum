// A dress rehearsal on the live Midgard test network. It uses the mint's own test
// wallet and two throwaway ones, and runs every step a reader can take.
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { makeWallet, signerFrom } from "../site/wallet.js";
import { connect } from "./connect.mjs";
import { copyDatum, issueDatum, TOKEN, tokenDatum } from "./lib/datum.mjs";
import { Till } from "./lib/till.mjs";
import { Market } from "./lib/market.mjs";

const step = async (name, run) => { process.stdout.write(`${name}… `); const t = Date.now(), r = await run(); console.log(`done in ${((Date.now() - t) / 1000).toFixed(1)}s`); return r; };
const until = async (what, ok) => { for (let i = 0; i < 60; i++) { if (await ok()) return; await new Promise((r) => setTimeout(r, 2000)); } throw new Error(`Midgard did not show ${what} within two minutes.`); };
try {
  const chain = await step("Connecting to Midgard", connect), have = Number(await chain.balance()) / 1e6;
  if (have < 250) throw new Error(`The mint's wallet has ${have} test ADA and the rehearsal needs 250. Send some to ${chain.address}`);
  const mint = { chain, issues: new Map(), issued: () => 0, queue: (f) => f() };
  // Its own money wallets, so the real ones are never touched.
  const [minting, adverts] = await Promise.all([1, 2].map(async () => (await makeWallet()).address)), till = new Till({ mint, wallets: { minting, adverts } }), market = new Market({ mint, till, starter: 60, perDay: 9 }); let tick = 0; market.now = () => Date.now() + (tick += 5000);
  const [ann, bob] = await Promise.all([1, 2].map(async () => signerFrom((await makeWallet()).entropy)));
  const does = async (w, r) => { const { id } = await market.prepare({ ...r, address: w.address }); return market.finish({ id, ...(await w.sign(id)) }); };
  await step("Giving two readers starter ADA", async () => { await market.start(ann.address, "a"); await market.start(bob.address, "b"); });
  const names = ["one", "two"].map((n) => `Rehearsal-${randomBytes(5).toString("hex")}-${n}`), [one, two] = names.map((n) => chain.policy + Buffer.from(n).toString("hex"));
  const site = new URL("../site/issues/", import.meta.url), [latest] = JSON.parse(await readFile(new URL("list.json", site))), issue = JSON.parse(await readFile(new URL(`${latest}.json`, site)));
  const on = async (unit) => (await market.wall()).find((i) => i.unit === unit), holds = async (w, unit) => (await market.purse(w.address)).units.some((u) => u.unit === unit);
  await step("Recording a full issue", () => chain.send({ names: [`Rehearsal-${randomBytes(5).toString("hex")}`], datum: issueDatum(issue) }, async () => {}));
  await step("Describing the Datum token", () => chain.send({ names: [`Rehearsal-${randomBytes(5).toString("hex")}`], datum: tokenDatum() }, async () => {}));
  await step("A reader paying 10 test ADA to mint", async () => {
    const datum = copyDatum(issue, 1), p = await chain.mintPaid({ address: ann.address, to: minting, price: 10_000_000n, size: datum, make: () => ({ names: [...names, TOKEN], datum }) }), s = await ann.sign(p.id);
    await p.finish(s.key, s.signature); await until("the NFTs", async () => await holds(ann, one) && await holds(ann, two) && (await market.purse(ann.address)).tokens === 1); await until("the money", async () => (await till.view()).minting.balance === 10_000_000);
  });
  await step("Listing the first in the gallery", async () => { await does(ann, { kind: "list", unit: one, price: 10_000_000 }); await until("the listing", () => on(one)); });
  await step("Listing the second", async () => { await does(ann, { kind: "list", unit: two, price: 5_000_000 }); await until("the listing", () => on(two)); });
  const before = (await market.purse(ann.address)).ada;
  await step("The second reader buying the first", async () => { const i = await on(one); await does(bob, { kind: "buy", ref: i.ref, price: i.price }); await until("the sale", async () => !(await on(one)) && await holds(bob, one)); });
  await step("Checking the seller was paid", () => until("the payment", async () => (await market.purse(ann.address)).ada >= before + 10));
  await step("Taking the second back", async () => { const i = await on(two); await does(ann, { kind: "cancel", ref: i.ref }); await until("the return", async () => !(await on(two)) && await holds(ann, two)); });
  await step("Paying for an advert", async () => { await does(bob, { kind: "pay", amount: 12_000_007 }); await until("the payment", async () => (await till.view()).adverts.balance === 12_000_007); });
  // Midgard's quick yes is not the end of it: everything has to reach a block.
  console.log("\nMidgard has taken every step. Now waiting for its next block, up to 40 minutes…");
  for (let left = new Set(chain.sent), end = Date.now() + 40 * 60_000; left.size;) {
    for (const tx of left) { if (await chain.refused({ tx }).catch(() => false)) throw new Error(`Midgard dropped a transaction before it reached a block: ${tx}`); if (await chain.blockOf(tx).catch(() => null)) left.delete(tx); }
    if (left.size && Date.now() > end) throw new Error(`${left.size} transactions are still waiting for a block.`);
    if (left.size) await new Promise((r) => setTimeout(r, 15_000));
  }
  console.log("\nEverything works on Midgard, and it is all in a block.");
} catch (e) { console.log("\n\nStopped:", e.code === "ERR_MODULE_NOT_FOUND" ? "Midgard's kit is not built yet. Run: npm run mint:setup" : e.stack); process.exit(1); }
process.exit(0);

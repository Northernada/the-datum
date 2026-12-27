// Goes through everything the exchange does, for real:  node scripts/rehearse.mjs [--offline]
import { connect } from "../lib/connect.mjs";
import { Exchange, spread } from "../site/core/exchange.js";
import { plan } from "../site/core/match.js";
import { makeWallet, signerFrom } from "../site/wallet.js";

const off = process.argv.includes("--offline"), big = off ? [30, 40, 50] : [12]; let spent = [], last = null;
const step = async (name, run) => { process.stdout.write(`${name}… `); const t = Date.now(), r = await run(); console.log(`done in ${((Date.now() - t) / 1000).toFixed(1)}s${typeof r === "string" ? ` (${r})` : ""}`); return r; };
const must = (ok, why) => { if (!ok) throw new Error(why); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let chain; await step(off ? "Starting Midgard's own validation offline" : "Connecting to Midgard", async () => { if (off) { const o = await (await import("../lib/offline.mjs")).offline(); chain = o.chain; spent = o.spent; } else chain = await connect(); });
  chain.onBatch = (b) => { last = b; }; const cost = () => `${(last.network / 1e6).toFixed(3)} ADA in fees, ${(last.share / 1e6).toFixed(3)} from each trader, ${(last.cost / 1e6).toFixed(3)} from the exchange`;
  const people = await Promise.all([1, 2].map(async () => signerFrom((await makeWallet()).entropy))), [ann, bob] = people, dollar = chain.dollar;
  await step("Giving two traders test money", async () => { for (const p of people) await chain.gift(p.address, { ada: off ? 900e6 : 90e6, dollars: 500e6 }); });
  const m = await step("Opening a market", () => chain.open({ quote: dollar, lot: 1_000_000, tick: 100, price: 263_000, gap: 1_000 }));
  const x = new Exchange({ chain, market: m.unit, max: 60, perTrader: 60, names: { [dollar]: "tUSD" } }); await x.refresh();
  const send = async (who, r) => { const { id } = await x.prepare({ ...r, address: who.address }); return x.finish({ id, ...(await who.sign(id)) }); }, has = async (who, u) => (await chain.purse(who.address))[u] ?? 0;
  await step("Ann offers 20 ADA for sale at $0.2630", () => send(ann, { kind: "place", side: "sell", limit: 263_000, lots: 20 })); must(x.orders.length === 1, "the order is not in the book");
  await step("Bob bids for 8 ADA at $0.2650", () => send(bob, { kind: "place", side: "buy", limit: 265_000, lots: 8 })); const before = await has(bob, dollar);
  await step("Settling a batch", async () => { const p = await x.tick(); must(p, x.trouble ?? "nothing settled"); must(p.price === 263_000 && p.volume === 8, "wrong price or size"); return `8 ADA at $0.2630, checked: ${x.trades.at(-1).ok}, ${cost()}`; });
  await step("Checking who got what", async () => { must(x.view(chain.keysOf(ann.address).pay).mine[0].lots === 12, "Ann's order should have 12 left"); const back = await has(bob, dollar) - before; must(back === 8 * 2_000, `Bob should get back the $0.016 he did not need, got ${back}`); });
  await step("A dishonest batch at a better price for one side", async () => {
    await send(bob, { kind: "place", side: "buy", limit: 265_000, lots: 5 }); await wait(1_200); const p = plan(x.orders, x.home.last), bent = { ...p, price: p.price + 200, shares: { buy: p.shares.buy, sell: { traded: 0, asked: 0, spare: 0 } } }; let refused = "";
    try { await chain.settle({ home: x.home, plan: bent, start: Date.now() - 1000, unchecked: true }); } catch (e) { refused = `${e.message} ${JSON.stringify(e.toJSON?.() ?? "")}`.replace(/\s+/g, " "); } must(refused, "Midgard accepted a dishonest batch"); return `refused: ${refused.slice(0, 260)}`;
  });
  await step("Ann cancels while a trade is waiting", async () => { await send(ann, { kind: "cancel", ref: x.orders.find((o) => o.side === "sell").ref }); must((await has(ann, dollar)) === 500e6 + 8 * 263_000, "Ann's earnings did not come back"); must(!x.orders.some((o) => o.side === "sell"), "still in the book"); });
  await step("Bob cancels too", () => send(bob, { kind: "cancel", ref: x.orders[0].ref })); must(x.orders.length === 0, "the book should be empty");
  await step("Ann spreads 50 ADA over 5 prices, then cancels them together", async () => { const had = await chain.purse(ann.address); await send(ann, { kind: "place", side: "sell", orders: spread({ from: 264_000, to: 268_000, count: 5, lots: 50, tick: 100 }) }); must(x.orders.length === 5, "there should be five orders"); await send(ann, { kind: "cancel", refs: x.orders.map((o) => o.ref) }); must(x.orders.length === 0, "still in the book"); const now = await chain.purse(ann.address), cost = (had.lovelace ?? had[""] ?? 0) - (now.lovelace ?? now[""] ?? 0); must(now[dollar] === had[dollar] && cost < 1e6, "not everything came back"); return `one signature each, ${(cost / 1e6).toFixed(2)} ADA in network fees`; });
  if (off) await step("Ten prices at once, twice, and all twenty cancelled", async () => { for (let i = 0; i < 2; i++) await send(bob, { kind: "place", side: "buy", orders: spread({ from: 250_000, to: 241_000, count: 10, lots: 60, tick: 100 }) }); must(x.orders.length === 20, "there should be twenty orders"); await x.prepare({ kind: "cancel", address: bob.address, refs: x.orders.map((o) => o.ref) }).then(async ({ id }) => x.finish({ id, ...(await bob.sign(id)) })); must(x.orders.length === 0, "still in the book"); const c = spent.at(-1); return `${(c.memory / 165_000).toFixed(0)}% of the memory`; });
  await step("Timing ten trades, one after another", async () => {
    const placed = [], settled = [], from = Date.now(); for (let i = 0; i < 10; i++) { for (const [who, side, limit] of [[ann, "sell", 263_000], [bob, "buy", 264_000]]) { const t = Date.now(); await send(who, { kind: "place", side, limit, lots: 5 }); placed.push(Date.now() - t); } for (let j = 0, had = x.home.batch; x.home.batch === had; j++) { must(j < 200, x.trouble ?? "nothing settled"); await x.tick(); if (x.home.batch === had) await wait(100); } settled.push(x.trades.at(-1).took); }
    const mid = (l) => (l.sort((a, b) => a - b)[Math.floor(l.length / 2)] / 1000).toFixed(2); return `an order takes ${mid(placed)}s to be accepted, a batch ${mid(settled)}s, all ten in ${((Date.now() - from) / 1000).toFixed(0)}s`;
  });
  for (const n of big) await step(`A full batch of ${n} orders`, async () => {
    for (let i = 0; i < n; i++) { const side = i % 2 ? "buy" : "sell"; x.home && await send(i % 2 ? bob : ann, { kind: "place", side, limit: side === "buy" ? 263_000 : 262_500, lots: 5 + (i === 1 ? 3 : 0) }).catch((e) => { if (!/20 open/.test(e.message)) throw e; }); }
    await wait(1_100); const had = x.orders.length, p = await x.tick(); must(p, x.trouble ?? "nothing settled"); const c = spent.at(-1); for (const o of [...x.orders]) await send(o.owner === chain.keysOf(ann.address).pay ? ann : bob, { kind: "cancel", ref: o.ref });
    return `${p.orders.length} of ${had} settled, ${cost()}${c ? `, using ${(c.memory / 165_000).toFixed(0)}% of the memory, ${(c.steps / 1e8).toFixed(0)}% of the CPU and ${c.bytes.toLocaleString("en-GB")} of 32,768 bytes` : ""}`;
  });
  console.log(`\nEverything works${off ? " under Midgard's own rules" : " on Midgard"}.`); process.exit(0);
} catch (e) { console.log(`\n\nStopped: ${e.stack ?? e}`); if (e.cause) console.log("Because:", e.cause); if (e.toJSON) console.log(JSON.stringify(e.toJSON()).slice(0, 1500)); process.exit(1); }

// The exchange's connection to Midgard. Builds orders, cancellations and batches; the contract decides what is allowed.
import { readFileSync } from "node:fs";
import { ADA, batchData, CANCEL, cellData, refData, SETTLE } from "../site/core/data.js";
import { DEPOSIT } from "../site/core/exchange.js";
import { keyOf, verify } from "../site/core/match.js";
import { blake } from "../site/wallet.js";
import { bech32, keysOf, scriptAddress } from "./address.mjs";

const parts = JSON.parse(readFileSync(new URL("../contracts/plutus.json", import.meta.url))).validators, part = (n) => { const v = parts.find((x) => x.title.startsWith(`book.${n}.`)); return { hash: v.hash, script: { language: "PlutusV3", script: v.compiledCode } }; };
export const SETTLER = part("settle"), BOOK = part("order"), OPENER = part("market"), HOME = scriptAddress(BOOK.hash);
// Preprod's clock: slot 86,400 began at this moment, and slots are a second long.
export const slotAt = (ms) => Math.floor((ms - 1_655_769_600_000) / 1000) + 86_400, msAt = (slot) => (slot - 86_400) * 1000 + 1_655_769_600_000;
const DAY = 86_400, SPARE = 1_500_000n, plainly = (m, more) => Object.assign(new Error(m), { plain: true, ...more });
const big = (v) => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, BigInt(n)])), small = (v) => Object.fromEntries(Object.entries(v).filter(([, n]) => n > 0n).map(([k, n]) => [k, Number(n)]));

/** The least a batch of n orders can cost the network: 10 lovelace a byte, for the scripts and for each order. The traders split this. The contract stops them being charged more than the real fee. */
export const batchCost = (n) => 10 * (5_700 + 185 * n);
const addressOf = (p) => bech32("addr_test", Buffer.from(`${(p.stake ? (p.stake.script ? 2 : 0) : 6) + (p.pay.script ? 1 : 0)}0${p.pay.hash}${p.stake?.hash ?? ""}`, "hex"));
const hash32 = (hex) => Buffer.from(blake(Buffer.from(hex, "hex"), 32)).toString("hex");

/** `fresh()` gives a new kit session without a wallet; `midgard` is the exchange's own session. */
export const midgardChain = async ({ midgard, fresh, native, explorer, options = {} }) => {
  const address = await midgard.wallet().address(), key = await midgard.wallet().keyHash(), policyScript = `8200581c${key}`, policy = native(policyScript), waiting = new Map(), spend = { last: 0 }; let turn = Promise.resolve();
  const refOf = (u) => ({ tx: u.txHash, index: u.outputIndex }), plain = (u, ok = []) => Object.entries(u.output.assets).every(([k, n]) => k === "lovelace" || n === 0n || ok.includes(k)), wants = (u, first) => Number(first.some((k) => k !== "lovelace" && u.output.assets[k] > 0n)), own = async (a, ok, first = []) => (await midgard.utxosAt(a)).filter((u) => !ok || plain(u, ok)).sort((x, y) => (ok ? 0 : wants(y, first) - wants(x, first)) || Number(y.output.assets.lovelace - x.output.assets.lovelace)).slice(0, 60);
  const now = async () => Number(await midgard.currentSlot());
  // The exchange's own transactions go one at a time, so they never fight over the same coins.
  const alone = (run) => { const r = turn.then(run); turn = r.catch(() => {}); return r; };
  const outcome = async (tx) => { for (let i = 0; i < 80; i++) { const s = await midgard.txStatus(tx); if (s.kind === "accepted" || s.kind === "committed") return true; if (s.kind === "rejected") throw new Error(`Midgard refused it: ${s.code ?? ""} ${s.detail ?? ""}`.trim()); await new Promise((r) => setTimeout(r, i < 40 ? 150 : 1000)); } throw new Error("Midgard has not answered about a transaction yet"); };
  const finishOwn = async (built) => { const signed = await built.sign.withWallet().complete(); await signed.submit(); await outcome(signed.txIdHex); spend.last = Number(signed.metadata.fee); return signed.txIdHex; };
  /** Builds with a trader's address but no key: they sign in their own browser. */
  const forTrader = async (a, need, make) => {
    const desk = await fresh(), purse = await own(a, null, Object.keys(need)); if (!purse.length) throw plainly("This wallet has no test ADA yet.", { short: true }); desk.selectWallet.fromAddress(a);
    // Spend enough coins that the change is never too small for Midgard to accept.
    const coins = [], have = {}, short = () => Object.entries({ ...need, lovelace: (need.lovelace ?? 0) + 3_000_000 }).some(([u, n]) => (have[u] ?? 0) < n); for (const u of purse) { if (!short()) break; coins.push(u); for (const [k, n] of Object.entries(u.output.assets)) have[k] = (have[k] ?? 0) + Number(n); }
    const built = await make(desk.newTx().collectFrom(coins)).validTo((await now()) + DAY).complete({ presetWalletInputs: [], changeAddress: a, ...options }), id = built.txIdHex;
    waiting.set(id, { until: Date.now() + 10 * 60_000, send: async (k, signature) => { await built.assemble([await built.sign.withWitness(`825820${k}5840${signature}`).partial()]).submit(); await outcome(id); return id; } });
    for (const [k, w] of waiting) if (w.until < Date.now()) waiting.delete(k); return { id };
  };
  const found = async (refs) => { const all = new Map((await midgard.utxosAt(HOME)).map((u) => [keyOf(refOf(u)), u])); return refs.map((r) => { const u = all.get(keyOf(r)); if (!u) throw plainly("That order has just been filled or cancelled."); return u; }); };

  const this_ = {
    onBatch: null, practice: false, explorer, address, policy, home: HOME, keysOf,
    boxes: async () => (await midgard.utxosAt(HOME)).filter((u) => u.output.datum).map((u) => ({ ref: refOf(u), value: small(u.output.assets), datum: u.output.datum.cbor })),
    purse: async (a) => (await midgard.utxosAt(a)).reduce((t, u) => { for (const [k, n] of Object.entries(u.output.assets)) t[k] = (t[k] ?? 0) + Number(n); return t; }, {}),
    stateOf: async (tx) => { const { kind } = await midgard.txStatus(tx); return kind === "committed" ? "block" : kind === "rejected" ? "lost" : "accepted"; },
    /** One transaction and one signature, however many orders. */
    place: ({ address: a, boxes }) => forTrader(a, boxes.reduce((t, b) => { for (const [u, n] of Object.entries(b.value)) t[u] = (t[u] ?? 0) + n; return t; }, {}), (tx) => boxes.reduce((t, b) => t.pay.ToContract(HOME, cellData(b.cell), big(b.value)), tx)),
    cancel: async ({ address: a, orders }) => { const l = await found(orders.map((o) => o.ref)), all = {}; for (const u of l) for (const [k, n] of Object.entries(u.output.assets)) all[k] = (all[k] ?? 0n) + n; return forTrader(a, {}, (tx) => tx.collectFrom(l, { data: CANCEL }).attach.SpendingValidator(BOOK.script).addSignerKey(orders[0].owner).pay.ToAddress(a, all)); },
    finish: async ({ id, key: k, signature }) => { const w = waiting.get(id); if (!w) throw plainly("That took too long. Try again."); if (!/^[0-9a-f]{64}$/.test(k ?? "") || !/^[0-9a-f]{128}$/.test(signature ?? "")) throw plainly("That was not signed properly."); waiting.delete(id); return { tx: await w.send(k, signature) }; },
    /** One batch, as the contract wants it: the market first, then every order in the chain's own order. */
    settle: ({ home, plan, start, unchecked }) => alone(async () => {
      const orders = plan.orders, [market, ...boxes] = await found([home.ref, ...orders.map((o) => o.ref)]), traded = orders.filter((o) => plan.fills.get(keyOf(o.ref)) > 0), least = batchCost(orders.length), fee = Math.min(Math.floor(least / traded.length), ...orders.map((o) => o.feeLeft));
      const shares = { buys: plan.shares.buy, sells: plan.shares.sell }, fills = unchecked ? plan.fills : verify({ price: plan.price, fee, ...shares }, orders, home), coin = (await own(address, []))[0]; if (!coin || coin.output.assets.lovelace < 5_000_000n) throw new Error("The matcher's wallet needs more test ADA.");
      let from = slotAt(start); if (msAt(from) < home.notBefore) from++; const inputs = [market, ...boxes, coin].map(refOf).sort((a, b) => (a.tx < b.tx ? -1 : a.tx > b.tx ? 1 : a.index - b.index));
      let tx = midgard.newTx().collectFrom([market, ...boxes], { data: SETTLE }).collectFrom([coin]).attach.SpendingValidator(BOOK.script).attach.ObserverValidator(SETTLER.script)
        .observe(SETTLER.hash, { data: batchData({ price: plan.price, fee, market: inputs.findIndex((r) => keyOf(r) === keyOf(home.ref)), ...shares }) }).setMinFee(BigInt(least)).validFrom(from).validTo(from + DAY)
        .pay.ToContract(HOME, cellData({ ...home, kind: "market", last: plan.price, batch: home.batch + 1, notBefore: msAt(from) + home.gap }), { ...market.output.assets });
      orders.forEach((o, i) => {
        const f = fills.get(keyOf(o.ref)), s = o.side === "buy" ? 1n : -1n, v = { ...boxes[i].output.assets }, add = (u, n) => { v[u] = (v[u] ?? 0n) + n; if (v[u] === 0n) delete v[u]; }, paid = f > 0 ? fee : 0;
        add(ADA, BigInt(-paid)); add(home.base, s * BigInt(f * home.lot)); add(home.quote, -s * BigInt(f * plan.price));
        tx = f === o.lots ? tx.pay.ToAddress(addressOf(o.payout), v, { datum: refData(o.ref) }) : tx.pay.ToContract(HOME, cellData({ kind: "order", owner: o.owner, payout: o.payout, market: o.market, side: o.side, limit: o.limit, lots: o.lots - f, feeLeft: o.feeLeft - paid }), v);
      });
      const id = await finishOwn(await tx.complete({ presetWalletInputs: [], changeAddress: address, ...options })); this_.onBatch?.({ orders: orders.length, network: spend.last, share: fee, cost: spend.last - fee * traded.length }); return id;
    }),
    /** Opens a market, once. Its name is fixed by the coin that is spent to make it. */
    open: ({ base = ADA, quote, lot, tick, price, gap }) => alone(async () => {
      const coin = (await own(address, []))[0], seed = refData(refOf(coin)), name = hash32(seed), unit = OPENER.hash + name;
      const built = await midgard.newTx().collectFrom([coin]).attach.MintingPolicy(OPENER.script).mintAssets(OPENER.hash, { [name]: 1n }, { data: seed })
        .pay.ToContract(HOME, cellData({ kind: "market", base, quote, lot, tick, last: price, batch: 0, notBefore: 0, gap }), { lovelace: BigInt(DEPOSIT) + 1_000_000n, [unit]: 1n }).validTo((await now()) + DAY).complete({ presetWalletInputs: [], changeAddress: address, ...options });
      return { unit, tx: await finishOwn(built) };
    }),
    dollar: policy + Buffer.from("tUSD").toString("hex"),
    /** Test money for a new trader. The dollars are made here and are worth nothing. */
    gift: (to, { ada, dollars }) => alone(async () => { const name = Buffer.from("tUSD").toString("hex"), purse = await own(address, []); return finishOwn(await midgard.newTx().attach.NativeScript(policyScript).mintAssets(policy, { [name]: BigInt(dollars) }).pay.ToAddress(to, { lovelace: BigInt(ada) + SPARE, [policy + name]: BigInt(dollars) }).validTo((await now()) + DAY).complete({ presetWalletInputs: purse, changeAddress: address, ...options })); }),
    balance: async () => Number((await own(address, [])).reduce((n, u) => n + u.output.assets.lovelace, 0n)),
  };
  // What the pool needs, so that both share one wallet and one queue.
  Object.defineProperty(this_, "desk", { value: { midgard, address, key, alone, own, finishOwn, forTrader, refOf, now, addressOf, spend, purse: this_.purse, finish: this_.finish } }); return this_;
};

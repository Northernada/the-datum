// Runs SundaeSwap v3's contracts, unmodified, on Midgard. See sundae/NOTICE.md.
import { readFileSync } from "node:fs";
import { ADA, C, I } from "../site/core/data.js";
import { keyOf } from "../site/core/match.js";
import { CANCEL, createData, mintData, poolData, readPool, SCOOP, scoopData, settingsData, VOIDED } from "../site/core/pool.js";
import { blake } from "../site/wallet.js";
import { bech32, keysOf, scriptAddress } from "./address.mjs";

const parts = JSON.parse(readFileSync(new URL("../sundae/plutus.json", import.meta.url))).validators, code = (t) => parts.find((v) => v.title.startsWith(t)).compiledCode, bytes = (h) => Buffer.from(h, "hex"), hash = (hex, n) => Buffer.from(blake(bytes(hex), n)).toString("hex");
const inner = (cbor) => { const b = bytes(cbor), n = b[0] === 0x59 ? 3 : b[0] === 0x58 ? 2 : b[0] === 0x5a ? 5 : 1; return b.subarray(n).toString("hex"); }, DAY = 86_400, big = (v) => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, BigInt(n)]));
const small = (v) => Object.fromEntries(Object.entries(v).filter(([, n]) => n > 0n).map(([k, n]) => [k, Number(n)])), hex = (s) => Buffer.from(s).toString("hex");

/** The five scripts of one deployment. All of them follow from the coin that was spent to start it. */
export const scriptsFrom = (lucid, boot) => {
  const make = (title, ...params) => { const once = inner(lucid.applyParamsToScript(code(title), params)), script = /^(58|59|5a)/.test(once) ? once : lucid.applySingleCborEncoding(once); return { hash: lucid.validatorToScriptHash({ type: "PlutusV3", script }), script: { language: "PlutusV3", script } }; };
  const settings = make("settings.settings.", new lucid.Constr(0, [boot.tx, BigInt(boot.index)])), manage = make("pool.manage.", settings.hash), pool = make("pool.pool.", manage.hash, settings.hash), stake = make("stake.stake.", pool.hash), order = make("order.order.", stake.hash); return { settings, manage, pool, stake, order };
};

/** `desk` is the exchange's side of midgardChain; `start` is what deploy() gave back. */
export const sundae = ({ desk, lucid, options, terms = { base: 170_000, simple: 10_000 } }) => {
  const { midgard, address, key, alone, own, finishOwn, forTrader, refOf, now, addressOf } = desk, me = keysOf(address), mine = { pay: { hash: key, script: false }, stake: me.stake ? { hash: me.stake, script: false } : null }, all = async (a) => (await midgard.utxosAt(a)).filter((u) => u.output.datum), box = (u) => ({ ref: refOf(u), value: small(u.output.assets), datum: u.output.datum.cbor });
  let s = null, settingsHome, poolHome, orderHome, id = null; const it = { terms, shareUnit: null, keysOf, purse: desk.purse, finish: desk.finish };
  const use = (d) => { s = scriptsFrom(lucid, d.boot); settingsHome = scriptAddress(s.settings.hash); orderHome = scriptAddress(s.order.hash); poolHome = bech32("addr_test", bytes(`10${s.pool.hash}${key}`)); id = d.id ?? null; it.shareUnit = id && `${s.pool.hash}0014df10${id}`; it.hashes = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.hash])); };
  const settingsBox = async () => (await all(settingsHome)).find((u) => u.output.assets[s.settings.hash + hex("settings")] === 1n), nft = () => `${s.pool.hash}000de140${id}`, poolBox = async () => (await all(poolHome)).find((u) => u.output.assets[nft()] === 1n);
  const send = async (tx, inputs = []) => finishOwn(await tx.complete({ presetWalletInputs: inputs, changeAddress: address, ...options }));
  Object.assign(it, {
    use, address: () => poolHome,
    /** Makes the settings, once. Keep what it returns: everything else follows from it. */
    deploy: () => alone(async () => {
      const coin = (await own(address, []))[0], boot = refOf(coin); use({ boot }); const name = hex("settings"), unit = s.settings.hash + name;
      await send(midgard.newTx().collectFrom([coin]).attach.MintingPolicy(s.settings.script).mintAssets(s.settings.hash, { [name]: 1n }, { data: VOIDED }).pay.ToContract(settingsHome, settingsData({ admin: key, address: mine, ...terms }), { lovelace: 6_000_000n, [unit]: 1n }).validTo((await now()) + DAY)); return { boot };
    }),
    /** Opens a pool with the exchange's own money. */
    create: ({ boot, unit, ada, dollars, fee = 30 }) => alone(async () => {
      use({ boot }); const held = (await midgard.utxosAt(address)).filter((u) => Object.keys(u.output.assets).every((k) => k === ADA || k === unit)), coins = [], got = () => coins.reduce((t, u) => [t[0] + (u.output.assets.lovelace ?? 0n), t[1] + (u.output.assets[unit] ?? 0n)], [0n, 0n]);
      for (const u of held.sort((x, y) => Number((y.output.assets[unit] ?? 0n) - (x.output.assets[unit] ?? 0n)) || Number(y.output.assets.lovelace - x.output.assets.lovelace))) { const [a, b] = got(); if (b < BigInt(dollars) ? u.output.assets[unit] : a < BigInt(ada) + 16_000_000n) coins.push(u); }
      const [a, b] = got(); if (a < BigInt(ada) + 16_000_000n || b < BigInt(dollars)) throw new Error("The exchange does not have enough test money to open the pool.");
      const first = coins.map(refOf).sort((x, y) => (x.tx < y.tx ? -1 : x.tx > y.tx ? 1 : x.index - y.index))[0], ident = hash(`${first.tx}23${first.index.toString(16).padStart(2, "0")}`, 32).slice(8), lp = root(BigInt(ada) * BigInt(dollars)), P = s.pool.hash, ref = `000643b0${ident}`, token = `000de140${ident}`, share = `0014df10${ident}`, start = 3_000_000;
      let tx = midgard.newTx().collectFrom(coins).readFrom([await settingsBox()]).attach.MintingPolicy(s.pool.script).mintAssets(P, { [ref]: 1n, [token]: 1n, [share]: lp }, { data: createData(ADA, unit) })
        .pay.ToContract(poolHome, poolData({ id: ident, a: ADA, b: unit, lp, fee, opens: 0, fees: start }), { lovelace: BigInt(ada + start), [unit]: BigInt(dollars), [P + token]: 1n }).pay.ToAddress(address, { lovelace: 2_000_000n, [P + ref]: 1n }, { datum: VOIDED }).pay.ToAddress(address, { lovelace: 2_000_000n, [P + share]: lp }).validTo((await now()) + DAY);
      if (b > BigInt(dollars)) tx = tx.pay.ToAddress(address, { lovelace: 2_000_000n, [unit]: b - BigInt(dollars) }); await send(tx); // so that what is left over is plain ADA, ready to pay for batches
      use({ boot, id: ident }); return { boot, id: ident };
    }),
    poolBoxes: async () => { const p = await poolBox(); return { home: p ? box(p) : null, orders: (await all(orderHome)).map(box) }; },
    poolPlace: ({ address: a, value, datum }) => forTrader(a, value, (tx) => tx.pay.ToContract(orderHome, datum, big(value))),
    poolCancel: async ({ address: a, order }) => { const u = (await all(orderHome)).find((x) => keyOf(refOf(x)) === keyOf(order.ref)); if (!u) throw Object.assign(new Error("That has already gone through."), { plain: true }); return forTrader(a, {}, (tx) => tx.collectFrom([u], { data: CANCEL }).attach.SpendingValidator(s.order.script).addSignerKey(order.owner).pay.ToAddress(a, { ...u.output.assets })); },
    /** Moves the fees the pool has collected to the exchange's wallet, which pays for the batches. */
    collect: ({ pool, amount }) => alone(async () => {
      const home = await poolBox(), coin = (await own(address, []))[0], was = readPool(home.output.datum.cbor), at = [home, coin].map(refOf).sort((x, y) => (x.tx < y.tx ? -1 : x.tx > y.tx ? 1 : x.index - y.index)).findIndex((r) => keyOf(r) === keyOf(refOf(home))), from = await now();
      return send(midgard.newTx().collectFrom([home], { data: C(1) }).collectFrom([coin]).readFrom([await settingsBox()]).attach.SpendingValidator(s.pool.script).attach.ObserverValidator(s.manage.script).observe(s.manage.hash, { data: C(0, I(amount), I(1), I(at)) }).addSignerKey(key).validFrom(from - 1).validTo(from + DAY)
        .pay.ToContract(poolHome, poolData({ ...was, fees: was.fees - amount }), { ...home.output.assets, lovelace: home.output.assets.lovelace - BigInt(amount) }).pay.ToAddress(address, { lovelace: BigInt(amount) }, { datum: VOIDED }));
    }),
    /** One batch: the pool first, then what each order gets, in the order they were run. */
    scoop: ({ pool, done, after, fees }) => alone(async () => {
      const home = await poolBox(), boxes = new Map((await all(orderHome)).map((u) => [keyOf(refOf(u)), u])), orders = done.map((d) => { const u = boxes.get(keyOf(d.order.ref)); if (!u) throw new Error("an order has gone"); return u; }), coin = (await own(address, []))[0]; if (!home || keyOf(refOf(home)) !== keyOf(pool.ref)) throw new Error("the pool has moved"); if (!coin || coin.output.assets.lovelace < 3_000_000n) throw new Error("The settler's wallet needs more test ADA.");
      const inputs = [home, ...orders, coin].map(refOf).sort((x, y) => (x.tx < y.tx ? -1 : x.tx > y.tx ? 1 : x.index - y.index)).map(keyOf), was = readPool(home.output.datum.cbor), from = await now(), minted = after.lp - pool.state.lp;
      let tx = midgard.newTx().collectFrom([home], { data: scoopData(done.map((d) => inputs.indexOf(keyOf(d.order.ref)))) }).collectFrom(orders, { data: SCOOP }).collectFrom([coin]).readFrom([await settingsBox()]).attach.SpendingValidator(s.pool.script).attach.SpendingValidator(s.order.script).attach.ObserverValidator(s.stake.script).observe(s.stake.hash, { data: VOIDED }).addSignerKey(key).validFrom(from - 1).validTo(from + DAY)
        .pay.ToContract(poolHome, poolData({ ...was, lp: after.lp, fees }), { lovelace: after.a + BigInt(fees), [pool.b]: after.b, [nft()]: 1n });
      if (minted) tx = tx.mintAssets(s.pool.hash, { [`0014df10${id}`]: minted }, { data: mintData(id) }); for (const d of done) tx = tx.pay.ToAddress(addressOf(d.order.to), big(d.value)); const sent = await send(tx); it.onScoop?.({ orders: done.length, network: desk.spend.last }); return sent;
    }),
  });
  return it;
};
const root = (n) => { let x = BigInt(Math.floor(Math.sqrt(Number(n)))); while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; };

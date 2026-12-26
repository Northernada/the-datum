// Stands in for Midgard so the paper can be tried with no wallet and no network.
// It keeps its own small ledger, checks real signatures and follows the contract's rules.
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { keysOf, listingData, sellerAddress } from "../../lib/gallery.mjs";
import { hash28 } from "../../site/wallet.js";

const own = (c) => sellerAddress({ seller: c.repeat(56), stake: null }, "preprod");
export const demoWallets = { minting: own("a"), adverts: own("b") };
export const demoChain = () => {
  const policy = "d0".repeat(28), dropped = new Set(), sent = new Map(), purses = new Map(), wall = new Map(), records = [], coins = [], at = (a) => purses.get(a) ?? purses.set(a, { lovelace: 0n, units: [] }).get(a);
  const fail = (m) => { throw Object.assign(new Error(m), { plain: true, short: true }); };
  const signed = (address, needs, run) => {
    if (at(address).lovelace < needs) fail(`You need about ${Number(needs) / 1e6} test ADA for this and have ${Number(at(address).lovelace) / 1e6}.`);
    const id = randomBytes(32).toString("hex");
    return { id, expires: "0", finish: async (key, signature) => {
      const k = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(key, "hex")]), format: "der", type: "spki" });
      if (Buffer.from(hash28(Buffer.from(key, "hex"))).toString("hex") !== keysOf(address).pay || !verify(null, Buffer.from(id, "hex"), k, Buffer.from(signature, "hex"))) fail("That signature is not right.");
      run(id); sent.set(id, createHash("sha256").update(id).digest("hex").slice(0, 56));
    } };
  };
  const pull = (ref) => { const l = wall.get(ref); if (!l) fail("This piece has just been sold or withdrawn."); wall.delete(ref); return l; };
  return {
    demo: true, explorer: "", policy, address: "",
    validAddress: (a) => /^addr_test1[02-9ac-hj-np-z]{40,120}$/.test(a),
    records: async (a) => a ? at(a).records ?? [] : records,
    keep: async ({ name, datum }) => { const began = performance.now(), tx = randomBytes(32).toString("hex"), unit = policy + Buffer.from(name).toString("hex"); await new Promise((r) => setTimeout(r, 40)); const old = records.findIndex((r) => r.units.includes(unit)); if (old >= 0) records.splice(old, 1); records.push({ tx, units: [unit], datum }); sent.set(tx, createHash("sha256").update(tx).digest("hex").slice(0, 56)); return { tx, ms: Math.round(performance.now() - began) }; },
    send: async ({ to, names, datum, listings = [] }, beforeSend) => {
      const tx = randomBytes(32).toString("hex");
      await beforeSend(tx, "0");
      await new Promise((r) => setTimeout(r, 300));
      sent.set(tx, createHash("sha256").update(tx).digest("hex").slice(0, 56));
      const unit = (n) => policy + Buffer.from(n).toString("hex");
      if (!to) records.push({ tx, units: names.map(unit), datum });
      listings.forEach((l, i) => wall.set(`${tx}#${i + 1}`, { ref: `${tx}#${i + 1}`, assets: { lovelace: 3_000_000n, [unit(l.name)]: 1n }, datum: listingData(l.keys, l.price) }));
      at(to ?? "").units.push(...names.map((n) => policy + Buffer.from(n).toString("hex")));
    },
    outcome: async ({ tx }) => (sent.has(tx) ? "minted" : "failed"), refused: async ({ tx }) => dropped.has(tx), drop: (tx) => { sent.delete(tx); dropped.add(tx); },
    blockOf: async (tx) => sent.get(tx) ?? null,
    listings: async () => [...wall.values()], purse: async (a) => at(a),
    stays: (datum) => BigInt(160 + datum.length / 2) * 4310n + 1_000_000n,
    mintPaid: async ({ address, to, price, size, make }) => { let names, datum; const held = BigInt(160 + size.length / 2) * 4310n + 1_000_000n, s = signed(address, price + held + 2_000_000n, (id) => { at(address).lovelace -= price + held; (at(address).records ??= []).push({ tx: id, units: names.map((n) => policy + Buffer.from(n).toString("hex")), datum }); at(to).lovelace += price; at(address).units.push(...names.map((n) => policy + Buffer.from(n).toString("hex"))); }); ({ names, datum } = make()); return s; },
    held: async (a, unit) => BigInt(at(a).units.filter((u) => u === unit).length),
    payTo: async ({ address, to, amount }) => signed(address, amount + 2_000_000n, (id) => { at(address).lovelace -= amount; at(to).lovelace += amount; coins.push({ ref: `${id}#0`, lovelace: amount, to }); }),
    coinsAt: async (a) => coins.filter((c) => c.to === a),
    fund: async (a, n) => { at(a).lovelace += n; const tx = randomBytes(32).toString("hex"); sent.set(tx, tx.slice(0, 56)); return { tx, expires: "0" }; },
    list: async ({ address, keys, unit, price }) => { if (!at(address).units.includes(unit)) fail("That NFT is not in this wallet."); return signed(address, 5_000_000n, (id) => { const p = at(address); p.units.splice(p.units.indexOf(unit), 1); p.lovelace -= 3_000_000n; wall.set(`${id}#0`, { ref: `${id}#0`, assets: { lovelace: 3_000_000n, [unit]: 1n }, datum: listingData(keys, price) }); }); },
    buy: async ({ address, item }) => signed(address, BigInt(item.price) + 5_000_000n, () => { pull(item.ref); at(address).lovelace -= BigInt(item.price); at(address).units.push(item.unit); at(item.seller).lovelace += BigInt(item.price) + 3_000_000n; }),
    cancel: async ({ address, item }) => signed(address, 2_000_000n, () => { pull(item.ref); at(address).lovelace += 3_000_000n; at(address).units.push(item.unit); }),
  };
};

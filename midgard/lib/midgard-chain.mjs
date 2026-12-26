// Records issues and mints readers' copies on Midgard from the paper's own test wallet.
import { readFileSync } from "node:fs";
import { chmod, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { BUY, CANCEL, listingData, paymentData, scriptAddress } from "../../lib/gallery.mjs";

const blueprint = JSON.parse(readFileSync(new URL("../../gallery/plutus.json", import.meta.url))).validators;
const contract = blueprint.find((v) => v.title === "gallery.gallery.spend");
const MARKET = scriptAddress(contract.hash, "preprod"), SCRIPT = { language: "PlutusV3", script: contract.compiledCode };
const HOLD = 3_000_000n; // sits with an NFT, because Midgard asks for a little ADA beside it; it comes back to whoever sells or buys
const short = (m) => Object.assign(new Error(m), { plain: true, short: true });

const MIN_LOVELACE = 5_000_000n; // goes to the owner with the NFT
// Midgard holds 4310 lovelace for each byte kept; 900 covers the address, the NFTs and its overhead.
const holding = (datum) => { const n = 4310n * BigInt(datum.length / 2 + 900); return n > MIN_LOVELACE ? n : MIN_LOVELACE; };
const KEEP_LOVELACE = 2_000_000n; // left in the wallet so change is never too small
// Midgard takes a transaction at once but only puts it in a block about every 15 minutes, and drops it,
// with everything built on it, if it has expired by then. A day leaves room for a slow network.
const VALID_FOR_SLOTS = 86_400n;
const datumHex = (d) => d.cbor;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The app's own test wallet. Created on first use and never printed. */
const readOrCreateSeed = async (file, lucid) => {
  try {
    const info = await stat(file);
    if (info.mode & 0o077) await chmod(file, 0o600);
    return (await readFile(file, "utf8")).trim();
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const seed = lucid.generateSeedPhrase();
  await writeFile(file, `${seed}\n`, { mode: 0o600, flag: "wx" });
  return seed;
};

export const openMidgard = async ({ endpoint, explorer, deployment, sdkDir, seedFile }) => {
  const dir = resolve(sdkDir);
  const kit = await import(pathToFileURL(resolve(dir, "dist/index.js")).href);
  const lucid = createRequire(resolve(dir, "package.json"))("@lucid-evolution/lucid");
  const provider = await kit.MidgardNodeProvider.create({ endpoint });
  const info = await provider.getProtocolInfo();
  if (info.network !== "Preprod") throw new Error(`Refusing to run on ${info.network}: this app is for Preprod only.`);
  if (deployment && info.hubOraclePolicyId !== deployment)
    throw new Error("This is a different Midgard network from the one in the settings. It may have been reset. Check its About page, then set MIDGARD_DEPLOYMENT.");
  const midgard = await kit.LucidMidgard.new(provider, { network: "Preprod", networkId: 0 });
  midgard.selectWallet.fromSeed(await readOrCreateSeed(seedFile, lucid));
  const address = await midgard.wallet().address();
  // Only this app's key can mint under this policy.
  const paperKey = await midgard.wallet().keyHash(), policyScript = `8200581c${paperKey}`;
  const policy = lucid.CML.NativeScript.from_cbor_hex(policyScript).hash().to_hex();

  const sent = []; // every transaction this run has made
  const coins = async () => (await midgard.utxosAt(address)).filter((u) =>
    !u.output.datum && Object.keys(u.output.assets).every((k) => k === "lovelace"));
  const total = (list) => list.reduce((n, u) => n + u.output.assets.lovelace, 0n);

  const refOf = (u) => `${u.txHash}#${u.outputIndex}`, tokens = (u) => Object.entries(u.output.assets).filter(([k, n]) => k !== "lovelace" && n > 0n);
  // A sale pays the seller with a note attached, so ADA with a note counts as spendable here.
  const isCoin = (u) => tokens(u).length === 0;
  /** Builds with the reader's address but no key: the reader signs in their own browser. */
  const forReader = async (address, needs, make, { cosign = false } = {}) => {
    const desk = await kit.LucidMidgard.new(provider, { network: "Preprod", networkId: 0 });
    const purse = (await midgard.utxosAt(address)).filter(isCoin), have = total(purse);
    if (have < needs) throw short(`You need about ${Number(needs) / 1e6} test ADA for this and have ${Number(have) / 1e6}.`);
    desk.selectWallet.fromAddress(address);
    const expires = (await midgard.currentSlot()) + VALID_FOR_SLOTS, built = await make(desk.newTx()).validTo(expires).complete({ presetWalletInputs: purse, changeAddress: address });
    return { id: built.txIdHex, expires: expires.toString(), finish: async (key, signature) => {
      // Everyone signs on their own; the kit then joins the signatures.
      const parts = [await built.sign.withWitness(`825820${key}5840${signature}`).partial()];
      if (cosign) parts.push(await built.sign.withWallet(midgard.wallet()).partial());
      await built.assemble(parts).submit(); sent.push(built.txIdHex);
    } };
  };
  const listed = async (ref) => { const u = (await midgard.utxosAt(MARKET)).find((x) => refOf(x) === ref); if (!u) throw short("This piece has just been sold or withdrawn."); return u; };

  /** True once Midgard has dropped a transaction, even one it took at first. */
  const refused = async ({ tx, expires }) => {
    const { kind } = await midgard.txStatus(tx);
    return kind === "rejected" || (kind === "not_found" && expires !== undefined && (await midgard.currentSlot()) > BigInt(expires) + 300n);
  };
  /** "minted", "failed", or null while it could still go either way. "minted" is Midgard's early yes: blockOf says when it is safe. */
  const outcome = async ({ tx, expires, address: to }) => {
    if ((await midgard.utxosAt(to)).some((u) => u.txHash === tx)) return "minted";
    const status = await midgard.txStatus(tx);
    if (status.kind === "committed") return "minted";
    if (status.kind === "rejected") return "failed";
    const past = (await midgard.currentSlot()) > BigInt(expires) + 300n;
    return past && status.kind === "not_found" ? "failed" : null;
  };

  return {
    demo: false, explorer, address, outcome, refused, policy, sent, market: MARKET,
    listings: async () => (await midgard.utxosAt(MARKET)).filter((u) => u.output.datum).map((u) => ({ ref: refOf(u), assets: u.output.assets, datum: datumHex(u.output.datum) })),
    purse: async (a) => { const all = await midgard.utxosAt(a); return { lovelace: total(all.filter(isCoin)), units: all.flatMap(tokens).filter(([, n]) => n === 1n).map(([k]) => k) }; },
    list: async ({ address: a, keys, unit, price }) => {
      const from = (await midgard.utxosAt(a)).find((u) => u.output.assets[unit] === 1n); if (!from) throw short("That NFT is not in this wallet.");
      const rest = Object.fromEntries(tokens(from).filter(([k]) => k !== unit));
      return forReader(a, HOLD + KEEP_LOVELACE, (tx) => {
        const next = tx.collectFrom([from]).pay.ToContract(MARKET, listingData(keys, price), { lovelace: HOLD, [unit]: 1n });
        // The other NFTs in the same place go straight back, with their record.
        return Object.keys(rest).length ? next.pay.ToAddress(a, { lovelace: from.output.assets.lovelace, ...rest }, from.output.datum ? { datum: from.output.datum.cbor } : {}) : next;
      });
    },
    buy: async ({ address: a, item }) => {
      const u = await listed(item.ref), held = u.output.assets.lovelace;
      return forReader(a, BigInt(item.price) + HOLD + KEEP_LOVELACE, (tx) => tx.collectFrom([u], { data: BUY }).attach.SpendingValidator(SCRIPT)
        .pay.ToAddress(item.seller, { lovelace: BigInt(item.price) + held }, { datum: paymentData(u.txHash, u.outputIndex) })
        .pay.ToAddress(a, { lovelace: HOLD, [item.unit]: 1n }));
    },
    cancel: async ({ address: a, keys, item }) => {
      const u = await listed(item.ref);
      return forReader(a, KEEP_LOVELACE, (tx) => tx.collectFrom([u], { data: CANCEL }).attach.SpendingValidator(SCRIPT).addSigner(keys.pay).pay.ToAddress(a, { ...u.output.assets }));
    },
    stays: holding,
    /** The reader pays the paper and gets the NFTs in one transaction. Both must sign it. */
    mintPaid: async ({ address: a, to, price, size, make }) => forReader(a, price + holding(size) + KEEP_LOVELACE, (tx) => {
      const { names, datum } = make(), minted = Object.fromEntries(names.map((n) => [Buffer.from(n).toString("hex"), 1n]));
      // The paper pays for nothing here, so the kit has to be told it signs too.
      return tx.attach.NativeScript(policyScript).mintAssets(policy, minted).addSigner(paperKey)
        .pay.ToAddress(to, { lovelace: price })
        .pay.ToAddress(a, { lovelace: holding(datum), ...Object.fromEntries(Object.keys(minted).map((n) => [policy + n, 1n])) }, { datum });
    }, { cosign: true }),
    held: async (a, unit) => (await midgard.utxosAt(a)).reduce((n, u) => n + (u.output.assets[unit] ?? 0n), 0n),
    payTo: async ({ address: a, to, amount }) => forReader(a, amount + KEEP_LOVELACE, (tx) => tx.pay.ToAddress(to, { lovelace: amount })),
    coinsAt: async (a) => (await midgard.utxosAt(a)).filter(isCoin).map((u) => ({ ref: refOf(u), lovelace: u.output.assets.lovelace })),
    /** Sends plain test ADA from the paper's wallet. */
    fund: async (to, lovelace) => {
      const purse = await coins(); if (total(purse) < lovelace + 20_000_000n) throw Object.assign(new Error("The paper's wallet needs more test ADA."), { broke: true });
      const expires = (await midgard.currentSlot()) + VALID_FOR_SLOTS;
      const signed = await (await midgard.newTx().pay.ToAddress(to, { lovelace }).validTo(expires).complete({ presetWalletInputs: purse })).sign.withWallet().complete();
      try { await signed.submit(); sent.push(signed.txIdHex); for (let i = 0; i < 60; i++) { const r = await outcome({ tx: signed.txIdHex, expires, address: to }); if (r === "minted") return { tx: signed.txIdHex, expires: expires.toString() }; if (r === "failed") break; await sleep(1000); } } catch (e) { throw Object.assign(e, { maySettle: true }); }
      throw Object.assign(new Error("Sent, but not in the ledger yet."), { maySettle: true });
    },
    balance: async () => total(await coins()),
    /** The block that carried a transaction, or null while it waits for one. */
    blockOf: async (tx) => {
      const { kind, headerHash } = await midgard.txStatus(tx);
      if (kind !== "committed") return null;
      return /^[0-9a-f]{56}$/.test(headerHash ?? "") ? headerHash : null;
    },
    validAddress: (a) => {
      try { return a.startsWith("addr_test1") && Boolean(kit.paymentKeyHashFromAddress(a, 0)); } catch { return false; }
    },
    /** Tokens kept with a record beside them, by the paper unless told otherwise. */
    records: async (a = address) => (await midgard.utxosAt(a)).filter((u) => u.output.datum && tokens(u).length).map((u) => ({ tx: u.txHash, units: tokens(u).map(([k]) => k), datum: datumHex(u.output.datum) })),
    /** Rewrites the record kept beside one of the paper's own tokens, making the token the first time. Says how long Midgard took to accept it. */
    keep: async ({ name, datum }) => {
      const id = Buffer.from(name).toString("hex"), unit = policy + id, old = (await midgard.utxosAt(address)).find((u) => u.output.assets[unit] === 1n), lovelace = holding(datum), purse = await coins();
      if (total(purse) + (old?.output.assets.lovelace ?? 0n) < lovelace + KEEP_LOVELACE) throw Object.assign(new Error("The paper's wallet needs more test ADA."), { broke: true });
      const expires = (await midgard.currentSlot()) + VALID_FOR_SLOTS, start = midgard.newTx(), from = old ? start.collectFrom([old]) : start.attach.NativeScript(policyScript).mintAssets(policy, { [id]: 1n });
      const signed = await (await from.pay.ToAddress(address, { lovelace, [unit]: 1n }, { datum }).validTo(expires).complete({ presetWalletInputs: purse })).sign.withWallet().complete(), tx = signed.txIdHex, began = performance.now();
      await signed.submit(); sent.push(tx);
      for (let i = 0; i < 120; i++) { const r = await outcome({ tx, expires, address }); if (r === "minted") return { tx, ms: Math.round(performance.now() - began) }; if (r === "failed") break; await sleep(i < 40 ? 100 : 1000); }
      throw new Error("Sent, but not in the ledger yet.");
    },
    /** Mints the NFTs in `names` together, with `datum`, to `to` (or to the paper itself). Any in `listings` are minted straight into the gallery. */
    send: async ({ to = address, names, datum, listings = [] }, beforeSend) => {
      const lovelace = holding(datum), code = (n) => Buffer.from(n).toString("hex");
      const purse = await coins();
      if (total(purse) < lovelace + HOLD * BigInt(listings.length) + KEEP_LOVELACE) throw Object.assign(new Error("The paper's wallet needs more test ADA."), { broke: true });
      const minted = Object.fromEntries([...names, ...listings.map((l) => l.name)].map((n) => [code(n), 1n]));
      const units = Object.fromEntries(names.map((n) => [policy + code(n), 1n]));
      const expires = (await midgard.currentSlot()) + VALID_FOR_SLOTS;
      const start = midgard.newTx()
        .attach.NativeScript(policyScript)
        .mintAssets(policy, minted)
        .pay.ToAddress(to, { lovelace, ...units }, { datum });
      const built = await listings.reduce((t, l) => t.pay.ToContract(MARKET, listingData(l.keys, l.price), { lovelace: HOLD, [policy + code(l.name)]: 1n }), start)
        .validTo(expires)
        .complete({ presetWalletInputs: purse });
      const signed = await built.sign.withWallet().complete();
      const tx = signed.txIdHex;
      await beforeSend(tx, expires.toString());
      try {
        await signed.submit(); sent.push(tx);
        // Only call it minted once the network's own ledger shows it.
        for (let i = 0; i < 60; i++) {
          const result = await outcome({ tx, expires, address: to });
          if (result === "minted") return;
          if (result === "failed") break;
          await sleep(1000);
        }
      } catch (e) {
        throw Object.assign(e, { maySettle: true });
      }
      throw Object.assign(new Error("Sent, but not in the ledger yet."), { maySettle: true });
    },
  };
};

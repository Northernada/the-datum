// The parts of Midgard's kit the paper signs with, as strict as the real one (commit f2021c4).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openMidgard } from "../midgard/lib/midgard-chain.mjs";

const KIT = `
export const log = [];
const PAPER = "aa".repeat(28), READER = "bb".repeat(28), wallet = (k) => ({ address: async () => "addr_" + k, keyHash: async () => k, signs: k });
class Tx {
  constructor(s = { signers: [], outs: [], mints: [] }) { this.s = s; const next = (p) => new Tx({ ...s, ...p }), pay = (a, v) => next({ outs: [...s.outs, { a, v }] });
    this.pay = { ToAddress: pay, ToContract: (a, d, v) => pay(a, v) }; this.attach = { NativeScript: () => this, SpendingValidator: () => this };
    this.mintAssets = (p, a) => next({ mints: [...s.mints, a] }); this.collectFrom = () => this; this.validTo = () => this;
    this.addSigner = (k) => { if (s.signers.includes(k)) throw new Error("Duplicate required signer"); return next({ signers: [...s.signers, k] }); }; }
  async complete() {
    const s = this.s, need = new Set([...s.signers, s.own ?? READER]), part = (k) => ({ partial: async () => ({ k }), complete: async () => ({ ...join([{ k }]), txIdHex: "cd".repeat(32) }) });
    const join = (parts) => { const have = parts.map((p) => p.k); for (const k of have) if (!need.has(k)) throw new Error("Unexpected address witness"); for (const k of need) if (!have.includes(k)) throw new Error("Missing expected address witnesses"); return { submit: async () => { log.push({ ...s, have }); } }; };
    return { txIdHex: "cd".repeat(32), sign: { withWitness: (w) => { if (!/^825820[0-9a-f]{64}5840[0-9a-f]{128}$/.test(w)) throw new Error("not canonical"); return part(READER); }, withWallet: (w) => part(w?.signs ?? s.own) }, assemble: join };
  }
}
export class MidgardNodeProvider { static create = async () => ({ getProtocolInfo: async () => ({ network: "Preprod", hubOraclePolicyId: "" }) }); }
export class LucidMidgard { static new = async () => new LucidMidgard(); w = null; selectWallet = { fromSeed: () => { this.w = wallet(PAPER); }, fromAddress: () => { this.w = wallet(READER); } }; wallet() { return this.w; } newTx() { const t = new Tx({ signers: [], outs: [], mints: [], own: this.w?.signs }); return t; }
  async txStatus() { return { kind: "committed" }; } async currentSlot() { return 1n; } async utxosAt() { return [{ txHash: "ef".repeat(32), outputIndex: 0, output: { assets: { lovelace: 90_000_000n } } }]; } }
`;
test("a paid mint is signed by the reader and the paper, and other payments by the reader alone", async () => {
  const dir = await mkdtemp(join(tmpdir(), "kit-")), lucid = join(dir, "node_modules/@lucid-evolution/lucid");
  await mkdir(join(dir, "dist"), { recursive: true }); await mkdir(lucid, { recursive: true });
  await writeFile(join(dir, "package.json"), '{"type":"module"}'); await writeFile(join(dir, "dist/index.js"), KIT);
  await writeFile(join(lucid, "package.json"), '{"main":"i.js"}'); await writeFile(join(lucid, "i.js"), 'module.exports={generateSeedPhrase:()=>"x",CML:{NativeScript:{from_cbor_hex:()=>({hash:()=>({to_hex:()=>"dd".repeat(28)})})}}}');
  const chain = await openMidgard({ endpoint: "x", explorer: "", sdkDir: dir, seedFile: join(dir, "seed") }), { log } = await import(join(dir, "dist/index.js"));
  const mint = await chain.mintPaid({ address: "addr_reader", to: "addr_money", price: 10_000_000n, size: "00", make: () => ({ names: ["One"], datum: "00" }) });
  await mint.finish("11".repeat(32), "22".repeat(64));
  assert.deepEqual(log[0].have, ["bb".repeat(28), "aa".repeat(28)]); assert.deepEqual(log[0].outs[0], { a: "addr_money", v: { lovelace: 10_000_000n } });
  const pay = await chain.payTo({ address: "addr_reader", to: "addr_ads", amount: 5_000_000n }); await pay.finish("11".repeat(32), "22".repeat(64));
  assert.deepEqual(log[1].have, ["bb".repeat(28)]);
  log.length = 0; const keys = { pay: "11".repeat(28), stake: null }; await chain.send({ names: ["Rec"], datum: "00", listings: [{ name: "A", keys, price: 1_000_000n }, { name: "B", keys, price: 1_000_000n }] }, async () => {}).catch(() => {});
  const [{ mints, outs }] = log, p = "dd".repeat(28); assert.deepEqual(Object.keys(mints[0]).sort(), ["41", "42", "526563"]); assert.equal(outs.length, 3); assert.equal(outs[0].a, chain.address); assert.deepEqual(Object.keys(outs[0].v), ["lovelace", `${p}526563`]);
  assert.deepEqual(outs[1], { a: chain.market, v: { lovelace: 3_000_000n, [`${p}41`]: 1n } }); assert.equal(outs[2].v[`${p}42`], 1n);
  log.length = 0; await chain.keep({ name: "W", datum: "00" }).catch(() => {}); assert.deepEqual(log[0].mints, [{ 57: 1n }]); assert.deepEqual(log[0].outs, [{ a: chain.address, v: { lovelace: 5_000_000n, [`${p}57`]: 1n } }]); assert.deepEqual(log[0].have, ["aa".repeat(28)]);
});

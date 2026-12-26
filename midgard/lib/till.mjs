// The paper's money: the balances of its two wallets, and who has paid for an advert.
import { readFile, rename, writeFile } from "node:fs/promises";

export class Till {
  constructor({ mint, wallets, stateFile = null, now = Date.now }) { Object.assign(this, { mint, wallets, stateFile, now }); this.paid = {}; this.cache = null; }
  async load() { if (this.stateFile) this.paid = await readFile(this.stateFile, "utf8").then(JSON.parse, (e) => { if (e.code === "ENOENT") return {}; throw e; }); }
  async save() { if (this.stateFile) { await writeFile(`${this.stateFile}.tmp`, JSON.stringify(this.paid), { mode: 0o600 }); await rename(`${this.stateFile}.tmp`, this.stateFile); } }
  async view() {
    const chain = this.mint.chain; if (!chain) return { open: false };
    if (!this.cache || this.now() - this.cache.at > 5000) { const [minting, adverts] = await Promise.all([this.wallets.minting, this.wallets.adverts].map(async (address) => ({ address, balance: Number((await chain.purse(address)).lovelace) }))); this.cache = { at: this.now(), v: { minting, adverts } }; }
    return { open: true, ...this.cache.v, issued: this.mint.issued(), payments: Object.values(this.paid) };
  }
  /** Notes new payments for adverts, so one still counts after the money has been spent. Only money in a block counts. */
  async sweep() {
    if (!this.mint.chain) return; let fresh = false;
    for (const m of await this.mint.chain.coinsAt(this.wallets.adverts)) if (!this.paid[m.ref] && await this.mint.chain.blockOf(m.ref.split("#")[0]).catch(() => null)) { this.paid[m.ref] = { value: String(m.lovelace), block_time: Math.floor(this.now() / 1000) }; fresh = true; }
    if (fresh) await this.save();
  }
}

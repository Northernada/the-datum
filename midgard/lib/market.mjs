// The gallery's desk. It reads the wall from Midgard and prepares transactions.
// Only the reader's own signature, made in their browser, can complete one.
import { readFile, rename, writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { frontOf, readPaper, TOKEN } from "./datum.mjs";
import { keysOf, readData, readListing, sellerAddress } from "../../lib/gallery.mjs";

const PARTS = { "": "cover", "-gov": "governance", "-cabal": "cabal", "-art": "gallery", "-figs": "figures", "-guest": "guest", "-back": "back" };
export class Market {
  constructor({ mint, till = null, sets = null, onSale = () => {}, stateFile = null, starter = 25, perDay = 40, now = Date.now, log = console.log }) {
    Object.assign(this, { mint, till, sets, onSale, stateFile, starter, perDay, now, log }); this.ready = new Map(); this.given = {}; this.cache = null;
  }
  async load() { if (this.stateFile) this.given = await readFile(this.stateFile, "utf8").then(JSON.parse, (e) => { if (e.code === "ENOENT") return {}; throw e; }); }
  async save() { if (this.stateFile) { await writeFile(`${this.stateFile}.tmp`, JSON.stringify(this.given), { mode: 0o600 }); await rename(`${this.stateFile}.tmp`, this.stateFile); } }
  get chain() { if (!this.mint.chain) throw Object.assign(new Error("Connecting to Midgard. Try again in a few minutes."), { plain: true }); return this.mint.chain; }

  get token() { return this.chain.policy + TOKEN.toString("hex"); }
  /** What a token shows, if the paper made it. */
  piece(unit) {
    const made = this.sets?.piece(unit); if (made) return made;
    const m = unit.startsWith(this.chain.policy) && /^TheDatum-(\d{4}-\d\d-\d\d)-(\d{1,9})(-[a-z]+)?$/.exec(Buffer.from(unit.slice(56), "hex").toString()), part = m && PARTS[m[3] ?? ""], issue = m && this.mint.issues.get(m[1]);
    return part && issue ? { date: m[1], number: issue.number, copy: Number(m[2]), part, seed: issue.art.seed, ...(part === "cover" && { shapes: issue.cover.shapes, front: frontOf(issue) }) } : null;
  }
  /** The paper as Midgard holds it: a whole issue by date, or the front page an NFT stands for. */
  async paper({ date, unit, address }) {
    const name = unit && unit.startsWith(this.chain.policy) ? Buffer.from(unit.slice(56), "hex").toString() : "", day = unit ? /^TheDatum-(\d{4}-\d\d-\d\d)-\d/.exec(name)?.[1] : date, explorer = this.chain.explorer;
    const look = async (u, a) => { for (const r of await this.chain.records(a)) if (r.units.includes(u)) { const p = readPaper(r.datum); if (p) return { ...p, tx: r.tx, explorer }; } return null; };
    const record = /^\d{4}-\d\d-\d\d$/.test(day ?? "") ? await look(this.chain.policy + Buffer.from(`TheDatum-${day}`).toString("hex")) : null;
    if (record?.issue?.date !== day || !record) throw plainly("That paper is not on Midgard yet.");
    if (!unit) return record;
    // The holder can rewrite what sits beside their NFT, so a copy only counts if it matches the paper's own record.
    const front = frontOf(record.issue), own = keysOf(address ?? "") && await look(unit, address);
    if (own?.front && isDeepStrictEqual(own.front, front)) return { front, copy: own.copy, tx: own.tx, explorer };
    return { front, copy: null, tx: record.tx, explorer };
  }
  /** Starter ADA a wallet can still ask for. Wallets that had less than today's amount can have the difference. */
  owed(address) { const g = this.given[address]; return this.starter ? Math.max(0, this.starter - (g ? g.amount ?? 30 : 0)) : 0; }
  async wall() {
    if (this.cache && this.now() - this.cache.at < 4000) return this.cache.items;
    const items = []; await this.sets?.read();
    for (const u of await this.chain.listings()) {
      const l = readListing(plain(readData(u.datum))), [unit, ...more] = Object.keys(u.assets).filter((k) => k !== "lovelace");
      if (l && unit && !more.length && u.assets[unit] === 1n) items.push({ ref: u.ref, unit, price: l.price, seller: sellerAddress(l, "preprod"), owner: l.owner, datum: this.piece(unit) });
    }
    // Junk is cheap to list, so only so much of it is passed on. The paper's own pieces always are.
    const shown = [...items.filter((i) => i.datum), ...items.filter((i) => !i.datum).slice(-500)];
    this.cache = { at: this.now(), items: shown }; return shown;
  }
  async purse(address) {
    if (!keysOf(address)) throw plainly("That is not a Midgard test address.");
    await this.sets?.read(); const { lovelace, units } = await this.chain.purse(address), g = this.given[address];
    // Starter ADA that never reached a block did not count.
    if (g && !g.block) {
      const block = g.tx && await this.chain.blockOf(g.tx).catch(() => null);
      if (block) { g.block = block; await this.save(); }
      else if (g.tx ? await this.chain.refused(g).catch(() => false) : !lovelace && !units.length) { delete this.given[address]; await this.save(); }
    }
    return { ada: Number(lovelace) / 1e6, starter: this.owed(address), reads: true, tokens: Number(await this.chain.held(address, this.token)), units: units.filter((u) => u !== this.token).slice(0, 300).map((unit) => ({ unit, datum: this.piece(unit) })) };
  }
  /** Test ADA to begin with: once a wallet, with a daily limit for each visitor and for everyone. */
  async start(address, visitor) {
    if (!keysOf(address)) throw plainly("That is not a Midgard test address.");
    const amount = this.owed(address), had = this.given[address]; if (!amount || (had && !had.block)) throw plainly("This wallet has already had its starter ADA.");
    const day = new Date(this.now()).toISOString().slice(0, 10), today = Object.values(this.given).filter((g) => g.day === day);
    if (today.length >= this.perDay || today.filter((g) => g.visitor === visitor).length >= 2) throw plainly("Today's starter ADA has all gone. Try again tomorrow.");
    this.given[address] = { day, visitor, amount: this.starter }; await this.save();
    try { const { tx, expires } = await this.mint.queue(() => this.chain.fund(address, BigInt(amount) * 1_000_000n)); Object.assign(this.given[address], { tx, expires }); await this.save(); return { tx }; }
    catch (e) { if (!e.maySettle) { if (had) this.given[address] = had; else delete this.given[address]; await this.save(); } throw e.broke ? plainly("The paper has run out of test ADA to give away. Try again later.") : e; }
  }
  async prepare(request) {
    const { kind, address, unit, ref, price } = request;
    const keys = keysOf(address); if (!keys) throw plainly("That is not a Midgard test address.");
    for (const [id, p] of this.ready) if (this.now() - p.at > 5 * 60_000) this.ready.delete(id);
    if (this.ready.size > 500) throw plainly("The gallery is busy. Try again in a few minutes.");
    let built;
    if (kind === "mint") built = await this.mint.prepare({ date: request.date, address });
    else if (kind === "list") {
      if (!Number.isSafeInteger(price) || price < 1e6 || price > 1e12) throw plainly("The price must be from 1 to 1,000,000 test ADA.");
      if (!/^[0-9a-f]{56,120}$/.test(unit ?? "") || unit === this.token) throw plainly("That NFT is not in this wallet.");
      built = await this.chain.list({ address, keys, unit, price: BigInt(price) });
    } else if (kind === "buy" || kind === "cancel") {
      this.cache = null; const item = (await this.wall()).find((i) => i.ref === ref);
      if (!item || (kind === "buy" && item.price !== price)) throw plainly("This piece has just been sold, withdrawn or changed.");
      if (kind === "cancel" && item.owner !== keys.pay) throw plainly("Only the seller can take this piece back.");
      built = await this.chain[kind]({ address, keys, item }); if (kind === "buy") built.sold = item;
    } else if (kind === "pay" && this.till) {
      if (!Number.isSafeInteger(request.amount) || request.amount < 2e6 || request.amount > 1e12) throw plainly("Pay at least 2 test ADA.");
      built = await this.chain.payTo({ address, to: this.till.wallets.adverts, amount: BigInt(request.amount) });
    }
    else throw plainly("Unknown request.");
    this.ready.set(built.id, { ...built, at: this.now() }); return { id: built.id };
  }
  async finish({ id, key, signature }) {
    const p = this.ready.get(id); if (!p || this.now() - p.at > 5 * 60_000) throw plainly("That took too long. Please try again.");
    if (!/^[0-9a-f]{64}$/.test(key ?? "") || !/^[0-9a-f]{128}$/.test(signature ?? "")) throw plainly("That signature is not right.");
    this.ready.delete(id); await p.finish(key, signature); this.cache = null; if (p.sold) this.onSale({ ...p.sold, tx: id }); return { tx: id };
  }
}
const plainly = (m) => Object.assign(new Error(m), { plain: true });
const plain = (v) => v && (v.fields ? { constructor: v.constructor, fields: v.fields.map(plain) } : v.int !== undefined ? { int: Number(v.int) } : v);

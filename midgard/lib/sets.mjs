// Pictures The Datum makes for the gallery, one of each. A set is one transaction: its record,
// which stays with the paper, and its NFTs, which go straight into the gallery.
//   The record: Constr 0 [ "the-datum-set-v1", title, [ Constr 0 [ NFT name, title, date,
//               description ] ... ], the program that draws them (gzipped JavaScript) ]
// Once a set is minted, the gallery reads all of it from Midgard and nothing from these files.
import { readFile, rename, writeFile } from "node:fs/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import { keysOf, readData } from "../../lib/gallery.mjs";
import { bytes, constr, listOf } from "./datum.mjs";

const TAG = "the-datum-set-v1", hex = (t) => Buffer.from(t).toString("hex"), text = (d) => Buffer.from(d.bytes, "hex").toString();
export const recordName = (id) => `TheDatum-Set-${id}`;
export const loadSet = async (id) => {
  const at = (f) => new URL(`../../gallery/sets/${id}.${f}`, import.meta.url), about = JSON.parse(await readFile(at("json"), "utf8"));
  return { ...about, program: await readFile(at("js")), pieces: about.pieces.map((p) => ({ ...p, name: `TheDatum-${about.id}-${p.id}` })) };
};
export const setDatum = ({ title, pieces, program }) => constr(bytes(TAG), bytes(title),
  listOf(...pieces.map((p) => Buffer.from(constr(...[p.name, p.title, p.when, p.alt].map((x) => bytes(x))), "hex"))), bytes(gzipSync(program, { level: 9 })));
/** A set as Midgard has it, or null if the record is not one of the paper's. */
export const readSet = (datum) => {
  try {
    const d = readData(datum); if (d?.constructor !== 0 || d.fields.length !== 4 || text(d.fields[0]) !== TAG) return null;
    return { title: text(d.fields[1]), pieces: d.fields[2].list.map(({ fields: [name, title, when, alt] }) => ({ name: text(name), title: text(title), when: text(when), alt: text(alt) })),
      program: gunzipSync(Buffer.from(d.fields[3].bytes, "hex"), { maxOutputLength: 200_000 }).toString() };
  } catch { return null; }
};

export class Sets {
  constructor({ mint, sets, seller, price = 100, stateFile = null, now = Date.now, log = console.log }) { Object.assign(this, { mint, sets, seller, price, stateFile, now, log }); this.state = {}; this.shown = new Map(); this.at = -Infinity; this.busy = false; }
  async load() { if (this.stateFile) this.state = await readFile(this.stateFile, "utf8").then(JSON.parse, (e) => { if (e.code === "ENOENT") return {}; throw e; }); }
  async save() { if (this.stateFile) { await writeFile(`${this.stateFile}.tmp`, JSON.stringify(this.state, null, 1), { mode: 0o600 }); await rename(`${this.stateFile}.tmp`, this.stateFile); } }
  /** Reads every set the paper has on Midgard. Only the paper can make its tokens, so only its own records count. */
  async read(fresh = false) {
    const chain = this.mint.chain; if (!chain || (!fresh && this.now() - this.at < 30_000)) return this.shown;
    const found = new Map(), start = chain.policy + hex("TheDatum-Set-");
    for (const r of await chain.records()) { const unit = r.units.find((u) => u.startsWith(start)), set = unit && readSet(r.datum); if (set) found.set(Buffer.from(unit.slice(start.length), "hex").toString(), { ...set, tx: r.tx }); }
    this.at = this.now(); return this.shown = found;
  }
  /** What one of these NFTs shows. */
  piece(unit) {
    const chain = this.mint.chain; if (!unit.startsWith(chain.policy)) return null;
    const name = Buffer.from(unit.slice(56), "hex").toString();
    for (const [set, s] of this.shown) { const n = s.pieces.findIndex((p) => p.name === name); if (n >= 0) { const { title, when, alt } = s.pieces[n]; return { set, n, title, when, alt, tx: s.tx }; } }
    return null;
  }
  program(id) { return this.shown.get(id)?.program ?? null; }
  /** Mints any set that is not on Midgard yet, and again if Midgard drops it before it reaches a block. */
  async sweep() {
    const chain = this.mint.chain; if (!chain || this.busy) return; this.busy = true;
    try {
      for (const set of this.sets) {
        let s = this.state[set.id];
        if (s?.block) continue;
        if (s?.status === "checking") { const r = await chain.outcome({ tx: s.tx, expires: s.expires, address: chain.address }); if (!r) continue; s.status = r; await this.save(); }
        if (s?.status === "minted") {
          const block = await chain.blockOf(s.tx);
          if (block) { s.block = block; await this.save(); this.log(`${set.title}: in a block on Midgard`); }
          else if (await chain.refused(s)) { Object.assign(s, { status: "failed", at: 0 }); await this.save(); this.log(`Midgard dropped ${set.title} before it reached a block. Trying again.`); }
          if (s.status === "minted") continue;
        }
        if (s && this.now() < s.at + 10 * 60_000) continue;
        const there = (await this.read(true)).get(set.id);
        if (there) { this.state[set.id] = { status: "minted", tx: there.tx, at: this.now() }; await this.save(); continue; }
        s = this.state[set.id] = { status: "failed", at: this.now() };
        const listings = set.pieces.map((p) => ({ name: p.name, keys: keysOf(this.seller), price: BigInt(this.price) * 1_000_000n }));
        await this.mint.queue(async () => {
          try { await chain.send({ names: [recordName(set.id)], datum: setDatum(set), listings }, async (tx, expires) => { Object.assign(s, { tx, expires, status: "checking" }); await this.save(); }); s.status = "minted"; this.log(`${set.title}: ${listings.length} pieces minted and in the gallery`); }
          catch (e) { if (!e.maySettle) s.status = "failed"; this.log(`${set.title}: ${e.message}`); }
          await this.save();
        });
        this.at = -Infinity;
      }
    } finally { this.busy = false; }
  }
}

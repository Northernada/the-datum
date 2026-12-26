// The Wire: short updates between issues, recorded on Midgard as they happen.
// One token, kept by the paper, carries the latest twelve updates. Each new one spends the last
// record and writes the next, so the same few ADA are used again and every version stays in the chain's history.
//   Constr 0 [ "the-datum-wire-v1", [ Constr 0 [ number, Unix time, kind, text, link ] ... ] ], newest first
// Every sentence is a fixed one with facts filled in. No AI writes them, and nothing a stranger wrote gets in.
import { readFile, rename, writeFile } from "node:fs/promises";
import { fetchJson } from "../../lib/stats.mjs";
import { readData } from "../../lib/gallery.mjs";
import { bytes, constr, listOf, whole } from "./datum.mjs";

export const WIRE = "TheDatum-Wire", KEPT = 12, KINDS = ["governance", "software", "network", "paper", "arts"];
const TAG = "the-datum-wire-v1", hex = (t) => Buffer.from(t).toString("hex"), text = (d) => Buffer.from(d.bytes, "hex").toString();
export const wireDatum = (items) => constr(bytes(TAG), listOf(...items.map((i) => Buffer.from(constr(whole(i.n), whole(i.at), bytes(i.kind), bytes(i.text), bytes(i.link ?? "")), "hex"))));
export const readWire = (datum) => {
  try {
    const d = readData(datum); if (d?.constructor !== 0 || d.fields.length !== 2 || text(d.fields[0]) !== TAG) return null;
    return d.fields[1].list.map(({ fields: [n, at, kind, words, link] }) => ({ n: Number(n.int), at: Number(at.int), kind: text(kind), text: text(words), link: text(link) || null }));
  } catch { return null; }
};

const KOIOS = "https://api.koios.rest/api/v1", EPOCH = 432_000, NEEDS = { TreasuryWithdrawals: 67, NewConstitution: 75 };
const NAMES = { InfoAction: "a question put to the community", NewConstitution: "a change to the constitution", HardForkInitiation: "a network upgrade", ParameterChange: "a change to the network's settings", NoConfidence: "a vote of no confidence in the committee", NewCommittee: "a change to the committee" };
const big = (ada) => (ada >= 1e9 ? `${(ada / 1e9).toFixed(2)}bn` : ada >= 1e6 ? `${(ada / 1e6).toFixed(1)}m` : Math.round(ada).toLocaleString("en-GB")), cap = (t) => t[0].toUpperCase() + t.slice(1);
const day = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const nameOf = (g) => { const ada = [g.withdrawal ?? []].flat().reduce((n, w) => n + Number(w?.amount ?? 0), 0) / 1e6; return g.proposal_type === "TreasuryWithdrawals" ? `a treasury request${ada > 0 ? ` for ${big(ada)} ADA` : ""}` : NAMES[g.proposal_type] ?? "a proposal"; };
const linkOf = (id) => `https://explorer.cardano.org/governance-action/${id}`, isId = (id) => /^gov_action1[02-9ac-hj-np-z]{20,120}$/.test(id ?? "");

/** Cardano's epochs and votes, from the chain itself. */
export const chainNews = async ({ get = fetchJson } = {}) => {
  const out = [], epochs = await get(`${KOIOS}/epoch_info?select=epoch_no,tx_count,end_time&order=epoch_no.desc&limit=2`), [now, last] = epochs;
  if (Number.isInteger(now?.epoch_no) && Number(last?.tx_count) > 0) out.push({ key: `epoch-${now.epoch_no}`, kind: "network", text: `Epoch ${now.epoch_no} has begun. The five days before it carried ${Number(last.tx_count).toLocaleString("en-GB")} transactions.` });
  const open = (await get(`${KOIOS}/proposal_list?select=proposal_id,proposal_type,ratified_epoch,expiration,withdrawal&enacted_epoch=is.null&dropped_epoch=is.null&expired_epoch=is.null&order=block_time.asc`)).filter((g) => isId(g.proposal_id));
  for (const g of open) {
    const closes = Number.isInteger(g.expiration) && now?.end_time ? now.end_time + (g.expiration - now.epoch_no - 1) * EPOCH : null, link = linkOf(g.proposal_id), what = nameOf(g);
    out.push({ key: `open-${g.proposal_id}`, kind: "governance", text: `A new vote has opened: ${what}.${closes ? ` It closes on ${day(closes)}.` : ""}`, link });
    if (g.ratified_epoch) { out.push({ key: `passed-${g.proposal_id}`, kind: "governance", text: `${cap(what)} has passed. It takes effect in the next epoch.`, link }); continue; }
    if (!NEEDS[g.proposal_type]) continue;
    const v = [await get(`${KOIOS}/proposal_voting_summary?_proposal_id=${encodeURIComponent(g.proposal_id)}`)].flat()[0];
    if (typeof v?.drep_yes_pct === "number" && v.drep_yes_pct >= NEEDS[g.proposal_type]) out.push({ key: `enough-${g.proposal_id}`, kind: "governance", text: `${cap(what)} has reached the ${NEEDS[g.proposal_type]}% it needs from delegates. The committee also has to agree.`, link });
  }
  return out;
};
const REPOS = { "IntersectMBO/cardano-node": "the Cardano node", "aiken-lang/aiken": "Aiken, a language for smart contracts,", "blinklabs-io/dingo": "Dingo, a Cardano node written in Go,", "pragma-org/amaru": "Amaru, a Cardano node written in Rust,", "txpipe/dolos": "Dolos, a lightweight Cardano data node,", "cardano-scaling/hydra": "Hydra, a scaling system,", "IntersectMBO/plutus": "Plutus, the smart contract platform,", "Anastasia-Labs/midgard": "Midgard, a scaling system," };
/** Finished releases of projects the paper follows. GitHub leaves test versions out of "latest". */
export const softwareNews = async ({ call = fetch, tags = new Map() } = {}) => {
  const out = [];
  for (const [repo, name] of Object.entries(REPOS)) {
    const old = tags.get(repo), r = await call(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { accept: "application/vnd.github+json", ...(old && { "if-none-match": old.etag }) }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    let tag = old?.tag; if (r?.ok) { tag = (await r.json()).tag_name; tags.set(repo, { etag: r.headers.get("etag") ?? "", tag }); }
    const version = /(?:^|[^\d])(\d+(?:\.\d+){1,3})$/.exec(tag ?? "")?.[1]; if (version) out.push({ key: `release-${repo}-${version}`, kind: "software", text: `A new version of ${name} is out: ${version}.`, link: `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}` });
  }
  return out;
};

export class Wire {
  constructor({ mint, sources = [{ every: 60_000, read: chainNews }, { every: 20 * 60_000, read: ((tags) => () => softwareNews({ tags }))(new Map()) }], stateFile = null, perDay = 40, now = Date.now, log = console.log }) {
    Object.assign(this, { mint, sources: sources.map((s) => ({ ...s, next: 0 })), stateFile, perDay, now, log }); this.state = { seen: {}, items: [] }; this.shown = []; this.at = -Infinity; this.busy = false;
  }
  async load() { if (this.stateFile) this.state = await readFile(this.stateFile, "utf8").then(JSON.parse, (e) => { if (e.code === "ENOENT") return { seen: {}, items: [] }; throw e; }); }
  async save() { if (this.stateFile) { await writeFile(`${this.stateFile}.tmp`, JSON.stringify(this.state, null, 1), { mode: 0o600 }); await rename(`${this.stateFile}.tmp`, this.stateFile); } }
  /** Adds an update, once. */
  add({ key, kind, text: words, link = null }) {
    if (this.state.seen[key] || !KINDS.includes(kind) || !words || words.length > 220) return false;
    this.state.seen[key] = this.now(); const today = this.state.items.filter((i) => i.at * 1000 > this.now() - 86_400_000).length;
    if (today >= this.perDay) { this.log(`The Wire has had ${this.perDay} updates today, so this one was left out: ${words}`); return false; }
    this.state.items.unshift({ n: (this.state.items[0]?.n ?? 0) + 1, at: Math.floor(this.now() / 1000), kind, text: words, link }); this.state.items.length = Math.min(this.state.items.length, 60); return true;
  }
  /** A sale is only news once it is in a block, because Midgard can still drop it before then. The key allows
   *  one update a day for each piece, so nobody can fill the feed by selling a piece to themselves. */
  sale(news) { (this.state.sales ??= []).push(news); this.state.sales = this.state.sales.slice(-50); }
  async settle() {
    const chain = this.mint.chain, left = [];
    for (const s of this.state.sales ?? []) { if (await chain.blockOf(s.tx).catch(() => null)) this.add(s); else if (!await chain.refused({ tx: s.tx }).catch(() => false)) left.push(s); }
    this.state.sales = left;
  }
  /** Reads the feed back from Midgard. */
  async read(fresh = false) {
    const chain = this.mint.chain; if (!chain || (!fresh && this.now() - this.at < 1500)) return this.shown;
    const unit = chain.policy + hex(WIRE), r = (await chain.records()).find((x) => x.units.includes(unit)); this.at = this.now(); return this.shown = (r && readWire(r.datum)) ?? [];
  }
  async view() {
    const items = await this.read(), mine = new Map(this.state.items.map((i) => [i.n, i]));
    return { items: items.map((i) => { const m = mine.get(i.n), same = m?.text === i.text; return { ...i, tx: same ? m.tx ?? null : null, ms: same ? m.ms ?? null : null, block: same ? m.block ?? null : null }; }), explorer: this.mint.chain?.explorer ?? "" };
  }
  async gather() {
    await this.settle();
    for (const [i, s] of this.sources.entries()) {
      if (this.now() < s.next) continue; s.next = this.now() + s.every;
      const news = await s.read().catch((e) => { this.log(`The Wire could not read a source: ${e.message}`); return null; }); if (!news) continue;
      // The first look only learns what is already known, so old news is never sent as new.
      this.state.begun ??= {}; if (!this.state.begun[i] && !s.live) { for (const x of news) this.state.seen[x.key] = this.now(); this.state.begun[i] = true; } else for (const x of news) this.add(x);
    }
    for (const [date, issue] of this.mint.issues) { const s = this.mint.state?.[date]; if (s && this.now() - s.opened < 86_400_000) this.add({ key: `issue-${date}`, kind: "paper", text: `Issue ${issue.number} of The Datum is out: ${issue.lead.headline}.`.replace(/([.!?])\.$/, "$1") }); }
  }
  /** Gathers news, records anything Midgard does not have, and follows it into a block. */
  async sweep() {
    const chain = this.mint.chain; if (!chain || this.busy) return; this.busy = true;
    try {
      const there = await this.read(true); if (!this.state.items.length && there.length) this.state.items = there; // the file was lost: carry on from the chain
      this.add({ key: "open", kind: "paper", text: "The Wire is open. Short updates will appear here between issues." });
      await this.gather(); const latest = this.state.items.slice(0, KEPT), has = new Set(there.map((i) => `${i.n} ${i.text}`)), missing = latest.filter((i) => !has.has(`${i.n} ${i.text}`));
      if (missing.length) await this.mint.queue(async () => {
        try { const { tx, ms } = await chain.keep({ name: WIRE, datum: wireDatum(latest) }); for (const i of missing) Object.assign(i, { tx, ms, block: null }); this.at = -Infinity; }
        catch (e) { this.log(`The Wire: ${e.message}`); }
      });
      for (const tx of new Set(this.state.items.filter((i) => i.tx && !i.block).map((i) => i.tx))) { const block = await chain.blockOf(tx).catch(() => null); if (block) for (const i of this.state.items) if (i.tx === tx) i.block = block; }
      await this.save();
    } finally { this.busy = false; }
  }
}

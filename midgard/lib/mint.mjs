// Follows the published paper: records each new issue on Midgard and lets readers mint it.
import { randomInt } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import "../../site/rules.js";
import { copyDatum, copyNames, fingerprint, issueDatum, PICKS, TOKEN, TOKEN_RECORD, tokenDatum } from "./datum.mjs";

const HOUR = 3_600_000;

export class Mint {
  constructor({ stateFile, paper, chain = null, hours = 72, price = 10, wallet = "", random = randomInt, now = Date.now, log = console.log }) {
    Object.assign(this, { stateFile, paper, chain, hours, price, wallet, random, now, log });
    this.issues = new Map(); this.state = {};
    this.line = Promise.resolve(); this.saving = Promise.resolve(); this.sweeping = false;
  }
  async load() {
    if (this.stateFile) this.state = await readFile(this.stateFile, "utf8").then(JSON.parse, (e) => { if (e.code === "ENOENT") return {}; throw e; });
  }
  /** Looks for new issues. The first time, only the newest one is taken. */
  async follow() {
    const dates = (await this.paper.list()).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort();
    const begun = Object.keys(this.state).sort()[0] ?? dates.at(-1);
    for (const date of dates.filter((d) => d >= begun && !this.issues.has(d))) {
      const issue = await this.paper.issue(date), print = fingerprint(issue), known = this.state[date];
      if (issue.date !== date || checkIssue(issue).length || !issue.art) { this.log(`Issue ${date} does not pass the house rules, so it was left alone.`); continue; }
      if (known && known.sha256 !== print) { this.log(`Issue ${date} has changed since it was first seen, so it was left alone.`); continue; }
      this.issues.set(date, issue);
      if (!known) { this.state[date] = { opened: this.now(), sha256: print, copies: [] }; await this.save(); this.log(`Issue ${issue.number} is open for minting`); }
    }
    void this.sweep();
  }
  save() {
    if (!this.stateFile) return Promise.resolve();
    const text = JSON.stringify(this.state, null, 1);
    return this.saving = this.saving.catch(() => {}).then(async () => { await writeFile(`${this.stateFile}.tmp`, text, { mode: 0o600 }); await rename(`${this.stateFile}.tmp`, this.stateFile); });
  }

  open(date) { const s = this.state[date]; return Boolean(s?.opened && !s.pulled && this.now() < s.opened + this.hours * HOUR); }
  view(date) {
    const s = this.state[date], done = s?.copies?.filter((c) => c.status === "minted").length ?? 0;
    return { ready: Boolean(this.chain), front: true, open: this.open(date), price: this.price, stays: this.chain && this.issues.has(date) ? Math.ceil(Number(this.chain.stays(copyDatum(this.issues.get(date), 99999))) / 1e6) : null, closes: s?.opened ? s.opened + this.hours * HOUR : null, minted: done,
      record: s?.record?.status === "minted" ? { tx: s.record.tx, block: s.record.block ?? null } : null, explorer: this.chain?.explorer ?? "", demo: Boolean(this.chain?.demo) };
  }
  copyOf(date, address) {
    const c = this.state[date]?.copies?.find((x) => x.address === address);
    return c ? { number: c.n, status: c.status, tx: c.tx, block: c.block ?? null } : { error: "No copy for that address yet." };
  }
  /** One wallet pays for everything, so transactions go one at a time. */
  queue(job) { const p = this.line.then(job); this.line = p.catch(() => {}); return p; }
  async deliver(entry, make) {
    try {
      await this.chain.send(make(), async (tx, expires) => { Object.assign(entry, { tx, expires, status: "checking" }); await this.save(); });
      entry.status = "minted"; delete entry.why;
    } catch (e) {
      entry.why = e.broke ? "broke" : "error";
      entry.status = e.maySettle ? "checking" : "failed";
      this.log(`Midgard: ${e.message}`);
    }
    await this.save();
  }
  /** Prepares a paid mint. The payment, the two NFTs and one Datum token are one transaction, so neither can happen alone. */
  async prepare({ date, address }) {
    const issue = this.issues.get(date), stop = (m) => { throw Object.assign(new Error(m), { plain: true }); }, copies = this.state[date]?.copies;
    if (!issue || !this.open(date)) stop("Minting has closed for this issue.");
    const taken = () => { if (copies.some((c) => c.address === address && c.status !== "failed" && c.status !== "asked")) stop("This wallet already has a copy of this issue."); };
    taken(); let entry;
    const built = await this.chain.mintPaid({ address, to: this.wallet, price: BigInt(this.price) * 1_000_000n, size: copyDatum(issue, 99999), make: () => {
      // The same wallet keeps the same number and picture, however often it asks, so nobody can try again for another.
      entry = copies.find((c) => c.address === address);
      if (!entry) copies.push(entry = { n: this.state[date].last = (this.state[date].last ?? 0) + 1, address, status: "asked" });
      entry.pick ??= PICKS[this.random(PICKS.length)];
      return { names: [...copyNames(date, entry.n, entry.pick), TOKEN], datum: copyDatum(issue, entry.n) };
    } });
    await this.save();
    return { id: built.id, finish: async (key, signature) => {
      taken(); if (!this.open(date)) stop("Minting has closed for this issue.");
      const was = entry.status; Object.assign(entry, { status: "checking", tx: built.id, expires: built.expires }); await this.save();
      try { await built.finish(key, signature); } catch (e) { if (e.plain) { entry.status = was; await this.save(); } throw e; }
      void this.settle(entry);
    } };
  }
  /** Watches one mint until the ledger has it. The sweep picks up anything this misses. */
  async settle(c) { for (let i = 0; i < 60 && c.status === "checking"; i++) { const r = await this.chain.outcome({ tx: c.tx, expires: c.expires, address: c.address }).catch(() => null); if (r) { c.status = r; await this.save(); return; } await new Promise((r) => setTimeout(r, 1000)); } }
  /** How many Datum tokens there are: one for every copy minted. */
  issued() { return Object.values(this.state).reduce((n, s) => n + s.copies.filter((c) => c.status === "minted").length, 0); }
  /** Puts the token's name and logo on Midgard, once. */
  async describeToken() {
    if (this.now() < (this.described ?? 0) || await this.chain.held(this.chain.address, this.chain.policy + TOKEN_RECORD.toString("hex")) > 0n) return;
    this.described = this.now() + 20 * 60_000; // long enough for a lost one to expire
    await this.queue(() => this.chain.send({ names: [TOKEN_RECORD], datum: tokenDatum() }, async () => {})); this.log("The Datum token is described on Midgard");
  }
  /** Records issues not yet on Midgard, settles anything uncertain and finds block numbers. */
  async sweep() {
    if (!this.chain || this.sweeping) return;
    this.sweeping = true;
    try {
      for (const [date, s] of Object.entries(this.state)) {
        const issue = this.issues.get(date);
        if (!issue || s.pulled) continue;
        for (const c of [s.record, ...s.copies].filter(Boolean)) {
          if (c.status === "checking") {
            const r = await this.chain.outcome({ tx: c.tx, expires: c.expires, address: c.address ?? this.chain.address }).catch(() => null);
            if (r) { c.status = r; await this.save(); }
          }
          if (c.status === "minted" && !c.block) {
            const b = await this.chain.blockOf(c.tx).catch(() => null);
            if (b) { c.block = b; await this.save(); }
            else if (await this.chain.refused({ tx: c.tx, expires: c.expires }).catch(() => false)) {
              // Midgard took it, then dropped it before it reached a block. The paper tries its own again; a reader can mint again.
              c.status = "failed"; if (c === s.record) c.at = 0; await this.save();
              this.log(`Midgard dropped ${c === s.record ? "the record" : `copy ${c.n}`} of ${date} before it reached a block: ${c.tx}`);
            }
          }
        }
        if (!s.record || (s.record.status === "failed" && this.now() > s.record.at + 10 * 60_000)) {
          s.record = { status: "waiting", at: this.now() };
          await this.queue(() => this.deliver(s.record, () => ({ names: [`TheDatum-${date}`], datum: issueDatum(issue) })));
          if (s.record.status === "minted") this.log(`Issue ${issue.number} recorded on Midgard: ${s.record.tx}`);
        }
      }
      await this.describeToken().catch((e) => this.log(`Token: ${e.message}`));
    } finally { this.sweeping = false; }
  }
  /** After a restart, a record that never left the queue goes back in it. */
  resume() {
    for (const [date, s] of Object.entries(this.state)) {
      if (s.record?.status === "waiting") s.record = undefined;
    }
  }
}

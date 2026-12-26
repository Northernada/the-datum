import assert from "node:assert/strict";
import { test } from "node:test";
import { demoChain } from "../midgard/lib/demo-chain.mjs";
import { chainNews, readWire, softwareNews, Wire, wireDatum } from "../midgard/lib/wire.mjs";

const G = `gov_action1${"q".repeat(40)}`, H = `gov_action1${"p".repeat(40)}`;
const world = (news) => { let t = Date.parse("2026-12-28T12:00Z"); const chain = demoChain(), mint = { chain, issues: new Map(), state: {}, queue: (f) => f() }, wire = new Wire({ mint, sources: [{ every: 1000, read: async () => news }], now: () => t, log() {} }); return { chain, mint, wire, go: async (ms = 5000) => { t += ms; await wire.sweep(); return (await wire.read(true)).map((i) => i.text); } }; };
const item = (key, text = key) => ({ key, kind: "network", text });
test("the feed survives the trip to Midgard and back", () => { const items = [{ n: 300, at: 1798300000, kind: "governance", text: "A vote. ".repeat(20).trim(), link: "https://x.example/a" }, { n: 1, at: 1, kind: "paper", text: "Hello.", link: null }]; assert.deepEqual(readWire(wireDatum(items)), items); for (const bad of ["", "d87980", "d8799f00ff"]) assert.equal(readWire(bad), null); });
test("old news is never sent as new, and each update is sent once", async () => {
  const news = [item("a")], { wire, go } = world(news); assert.deepEqual((await go()).length, 1); news.push(item("b", "B happened.")); assert.equal((await go())[0], "B happened."); assert.equal((await go()).length, 2);
  const v = await wire.view(); assert.match(v.items[0].tx, /^[0-9a-f]{64}$/); assert.ok(v.items[0].ms >= 0); await go(); assert.ok((await wire.view()).items[0].block);
});
test("one record holds the latest twelve, and is reused", async () => { const news = [], { chain, go } = world(news); await go(); for (let i = 0; i < 20; i++) { news.push(item(`k${i}`, `Update ${i}.`)); await go(); } const all = await go(); assert.equal(all.length, 12); assert.equal(all[0], "Update 19."); assert.equal((await chain.records()).length, 1); });
test("updates Midgard drops are recorded again", async () => { const news = [], { chain, wire, go } = world(news); await go(); const before = (await chain.records())[0]; news.push(item("b", "B happened.")); await go(); const lost = (await wire.view()).items[0].tx; const list = await chain.records(); list.splice(0, 1, before); assert.equal((await go())[0], "B happened."); assert.notEqual((await wire.view()).items[0].tx, lost); });
test("a lost file carries on from the chain, and a busy day is capped", async () => { const news = [], { wire, go } = world(news); await go(); wire.state = { seen: { open: 1 }, items: [] }; await go(); assert.equal(wire.state.items.length, 1); for (let i = 0; i < 60; i++) news.push(item(`k${i}`)); wire.state.begun = { 0: true }; await go(); assert.equal(wire.state.items.length, 40); });
test("votes and epochs become fixed sentences with nothing from strangers in them", async () => {
  const get = async (u) => (u.includes("epoch_info") ? [{ epoch_no: 676, end_time: 1798667091 }, { epoch_no: 675, tx_count: 142463 }] : u.includes("voting_summary") ? [{ drep_yes_pct: u.includes(G) ? 67.2 : 10 }] : [{ proposal_id: G, proposal_type: "TreasuryWithdrawals", expiration: 682, withdrawal: [{ amount: "1917224000000" }], meta_json: { body: { title: "BUY NOW" } } }, { proposal_id: H, proposal_type: "InfoAction", expiration: 679, withdrawal: [], ratified_epoch: null }, { proposal_id: "evil", proposal_type: "InfoAction" }]);
  const t = (await chainNews({ get })).map((x) => x.text); assert.deepEqual(t, ["Epoch 676 has begun. The five days before it carried 142,463 transactions.", "A new vote has opened: a treasury request for 1.9m ADA. It closes on 24 January.", "A treasury request for 1.9m ADA has reached the 67% it needs from delegates. The committee also has to agree.", "A new vote has opened: a question put to the community. It closes on 9 January."]);
});
test("releases are read politely, and test versions are ignored", async () => {
  const tags = new Map(); let asked = 0; const call = async (u, o) => { asked++; if (o.headers["if-none-match"]) return { ok: false, status: 304 }; return { ok: true, headers: new Map([["etag", '"x"']]), json: async () => ({ tag_name: u.includes("aiken") ? "v1.1.24" : u.includes("node") ? "11.0.1-rc2" : "latest<b>" }) }; };
  const a = await softwareNews({ call, tags }), b = await softwareNews({ call, tags }); assert.deepEqual(a.map((x) => x.text), ["A new version of Aiken, a language for smart contracts, is out: 1.1.24."]); assert.deepEqual(a, b); assert.equal(asked, 16);
});
test("a sale is news only once it is in a block, and once a day for each piece", async () => {
  const { chain, wire, go } = world([]), block = chain.blockOf; await go(); chain.blockOf = async () => null; wire.sale({ tx: "a", ...item("sold-Eras-1-day", "Sold.") }); assert.equal((await go()).length, 1);
  chain.blockOf = block; await chain.keep({ name: "x", datum: "d87980" }); chain.blockOf = async () => "b"; wire.sale({ tx: "b", ...item("sold-Eras-1-day", "Sold again.") }); assert.deepEqual((await go()).slice(0, 2), ["Sold.", "The Wire is open. Short updates will appear here between issues."]);
  chain.blockOf = async () => null; chain.refused = async () => true; wire.sale({ tx: "c", ...item("sold-Eras-2-day", "Never happened.") }); await go(); assert.equal((await go()).length, 2); assert.equal(wire.state.sales.length, 0);
});

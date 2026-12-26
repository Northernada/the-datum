import assert from "node:assert/strict";
import { test } from "node:test";
import { deskStaff, moves, pullKey, record, shaOf } from "../lib/desk.mjs";
import { addGuests } from "../lib/edition.mjs";
import { refresh } from "../lib/gallery.mjs";
import { moderate } from "../lib/moderate.mjs";

const feat = "---\ntitle: My pool\nauthor: Sam\ninterest: I run a pool.\n---\nFirst paragraph.\n\nSecond paragraph.\n", png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(20)]);
const world = () => {
  const pr = { number: 7, user: { login: "sam" }, head: { sha: "aaa" } }, done = [];
  const gh = { open: async () => (done.some(([k]) => k !== "say") ? [] : [pr]), files: async () => [{ filename: "features/pool.md", status: "added", sha: "b" }], comments: async () => [], commentsSince: async () => [], exists: async () => false, text: async () => feat, say: async (n, t) => done.push(["say", t]), merge: async (n, sha) => done.push(["merge", sha]), close: async () => done.push(["close"]) };
  const go = async (verdicts, waiting = []) => { await moderate({ gh, now: 1e12, log() {}, payments: async () => [], staff: deskStaff(verdicts, (w) => waiting.push(w)), config: { reviewsPerDay: 20, reviewsPerPullRequest: 3, ads: { address: "" } } }); return waiting; };
  return { pr, done, go };
};
test("a submission waits in silence until it has been read, and a verdict fits only that version", async () => {
  const { pr, done, go } = world(), [w] = await go({}); assert.deepEqual(done, []); assert.equal(w.item.title, "My pool"); assert.equal(w.key, pullKey({ number: 7, sha: "aaa" }));
  const verdicts = record({}, { [w.key]: { verdict: "approve", reason: "Clear and first-hand." } }, [w]); pr.head.sha = "bbb"; assert.equal((await go(verdicts)).length, 1); assert.deepEqual(done, []);
  pr.head.sha = "aaa"; await go(verdicts); assert.deepEqual(done[0], ["merge", "aaa"]);
});
test("only real answers to waiting things are kept", () => {
  const w = [{ key: "pull-1-a", kind: "features" }, { key: "art-x", kind: "art" }];
  assert.throws(() => record({}, { "pull-2-b": { verdict: "approve", reason: "x" } }, w), /not waiting/); assert.throws(() => record({}, { "pull-1-a": { verdict: "show", reason: "x" } }, w), /must be one of/); assert.throws(() => record({}, { "pull-1-a": { verdict: "reject" } }, w), /say why/);
  assert.deepEqual(record({ old: 1 }, { "art-x": { verdict: "show", alt: "A sea.", extra: "no" } }, w), { old: 1, "art-x": { verdict: "show", alt: "A sea." } });
});
test("a picture is shown only if the very same file was looked at, and never if it moves", async () => {
  const unit = `${"44".repeat(28)}41`, look = async (data, verdicts, waiting = []) => { const r = await refresh({ units: [unit], info: async () => ({ policy_id: "44".repeat(28), asset_name_ascii: "A", total_supply: "1", minting_tx_metadata: { 721: { ["44".repeat(28)]: { A: { name: "Sea", image: `ipfs://${"a".repeat(46)}` } } } } }), picture: async () => data, look: deskStaff(verdicts, (w) => waiting.push(w)).look, save: async () => {} }); return { waiting, shown: Object.keys(r.approved).length, seen: Object.keys(r.seen).length }; };
  const first = await look(png, {}); assert.equal(first.shown, 0); assert.equal(first.seen, 0); assert.equal(first.waiting[0].key, `art-${unit}-${shaOf(png)}`);
  const yes = { [first.waiting[0].key]: { verdict: "show", alt: "A sea." } }; assert.equal((await look(png, yes)).shown, 1); assert.equal((await look(Buffer.concat([png, Buffer.from("x")]), yes)).shown, 0);
  const gif = Buffer.from("GIF89a..."); assert.ok(moves(gif)); assert.deepEqual(await look(gif, {}), { waiting: [], shown: 0, seen: 1 });
});
test("an accepted feature and projects join an issue that is already written", async () => {
  const issue = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("../site/issues/2026-12-26.json", import.meta.url), "utf8")); await import("../site/rules.js");
  const out = addGuests(issue, { features: [{ title: "My pool", author: "Sam", interest: "I run a pool.", body: ["One.", "Two."], file: "features/pool.md" }] }); assert.equal(out.feature?.title, "My pool", checkIssue({ ...issue, feature: { title: "My pool", author: "Sam", interest: "I run a pool.", body: ["One.", "Two."], file: "features/pool.md" } }).join()); assert.deepEqual(out.ads, []);
});

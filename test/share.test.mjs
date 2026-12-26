import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { feed, headFor } from "../scripts/share.mjs";
import { judge } from "../scripts/watch.mjs";

const issue = JSON.parse(await readFile(new URL("../site/issues/2026-12-26.json", import.meta.url))), at = "https://a.example/the-datum/";
test("the feed and the share card carry the headline, and nothing in it can break out", async () => {
  assert.match(feed([issue], at), /<title>No\. 1: Mesh misses out/); assert.match(headFor(issue, at, "share.png"), /og:image" content="https:\/\/a\.example\/the-datum\/share\.png"/);
  const bad = { ...issue, lead: { ...issue.lead, headline: '"><script>x</script>' } }; assert.doesNotMatch(feed([bad], at) + headFor(bad, at, "x.png"), /<script/);
  assert.match(await readFile(new URL("../site/index.html", import.meta.url), "utf8"), /<!-- share -->/);
});
test("the watch only speaks up when something is wrong", () => {
  const good = { ready: true, closes: Date.parse("2026-12-31T07:00Z"), record: { block: "b" } }, on = (time, dates, mint = good) => Object.keys(judge({ now: Date.parse(time), dates, mint }));
  assert.deepEqual(on("2026-12-27T12:00Z", ["2026-12-26"]), []); assert.deepEqual(on("2026-12-28T09:30Z", ["2026-12-26"]), []); assert.deepEqual(on("2026-12-28T10:17Z", ["2026-12-26"]), ["issue"]); assert.deepEqual(on("2026-12-28T10:17Z", ["2026-12-28"]), []);
  assert.deepEqual(on("2027-06-28T09:17Z", ["2027-06-24"]), ["issue"]); // summer time
  assert.deepEqual(on("2026-12-27T12:00Z", ["2026-12-26"], null), ["mint"]); assert.deepEqual(on("2026-12-27T12:00Z", ["2026-12-26"], { ready: false }), ["mint"]); assert.deepEqual(on("2026-12-27T12:00Z", null, null), ["site"]);
  assert.deepEqual(on("2026-12-28T08:00Z", ["2026-12-28"], { ...good, record: null }), []); assert.deepEqual(on("2026-12-28T10:30Z", ["2026-12-28"], { ...good, record: null }), ["record"]);
});

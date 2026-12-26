import assert from "node:assert/strict";
import test from "node:test";
import { citedPosts, readX, unknownPosts } from "../lib/x.mjs";

const reply = (status, data) => ({ ok: status < 300, status, json: async () => ({ data }) });
test("posts are read account by account, within the limits", async () => {
  const asked = [], get = async (u, o) => { asked.push([u.searchParams.get("query"), u.searchParams.get("max_results"), o.headers.authorization]); return u.searchParams.get("query").includes("gone") ? reply(404) : reply(200, [{ id: "12", text: "Node\u202e 12 is out\n\nnow", created_at: "2026-12-24T10:00:00.000Z" }, { id: "../x", text: "bad" }]); };
  const p = await readX({ token: "t", accounts: ["Cardano", "Cardano", "gone", "bad name!"], perAccount: 3, get }); assert.equal(asked.length, 2); assert.deepEqual(asked[0], ["from:Cardano -is:retweet -is:reply", "10", "Bearer t"]);
  assert.deepEqual(p, [{ account: "Cardano", at: "2026-12-24T10:00", text: "Node 12 is out now", url: "https://x.com/Cardano/status/12" }]);
});
test("no key means no posts, and running out of credit stops at once", async () => {
  assert.deepEqual(await readX({ accounts: ["a"], get: () => assert.fail() }), []); let n = 0; assert.deepEqual(await readX({ token: "t", accounts: ["a", "b", "c"], get: async () => { n++; return reply(402); } }), []); assert.equal(n, 1);
});
test("either name for the fields setting works", async () => {
  const p = await readX({ token: "t", accounts: ["a", "b"], get: async (u) => (u.searchParams.has("post.fields") ? reply(200, [{ id: "1", text: "hi" }]) : reply(400)) }); assert.equal(p.length, 2);
});
test("only posts the paper was given can be linked", () => {
  const posts = [{ url: "https://x.com/Cardano/status/12" }, { url: "https://x.com/Cardano/status/13" }], issue = (...u) => ({ lead: { sources: u.map((url) => ({ url })) }, stories: [] });
  assert.deepEqual(unknownPosts(issue("https://x.com/Cardano/status/12", "https://a.example"), posts), []); assert.equal(unknownPosts(issue("https://x.com/Cardano/status/99"), posts).length, 1); assert.equal(unknownPosts(issue("https://twitter.com/Cardano"), posts).length, 1); assert.equal(citedPosts(issue("https://twitter.com/i/status/12"), posts).length, 1);
});

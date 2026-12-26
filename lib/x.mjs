// Reads recent posts from a chosen list of public accounts through X's official API.
// X charges about half a US cent for each post it returns, so the list and the
// number of posts for each account set the most an issue can cost.
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const tidy = (t) => String(t ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, 1200);
export const POST = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d{1,20})/i;

export const readX = async ({ token, accounts = [], perAccount = 10, days = 4, now = Date.now(), get = fetch, log = () => {} }) => {
  if (!token) return [];
  const names = [...new Set(accounts.filter((a) => HANDLE.test(a)))].slice(0, 40), n = Math.min(100, Math.max(10, perAccount)), since = new Date(now - Math.min(6.9, days) * 86_400_000).toISOString().replace(/\.\d+Z/, "Z"), posts = [];
  let fields = "tweet.fields";
  for (const name of names) {
    const ask = () => { const u = new URL("https://api.x.com/2/tweets/search/recent"); for (const [k, v] of Object.entries({ query: `from:${name} -is:retweet -is:reply`, start_time: since, max_results: n, sort_order: "recency", [fields]: "created_at" })) u.searchParams.set(k, v); return get(u, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) }); };
    try {
      let r = await ask();
      if (r.status === 400 && fields === "tweet.fields") { fields = "post.fields"; r = await ask(); if (!r.ok) fields = "tweet.fields"; }
      // Out of credit, a bad key or too many requests: stop, and write the issue without the rest.
      if ([401, 402, 403, 429].includes(r.status)) { log(`X stopped answering (${r.status}), so this issue uses ${posts.length} posts.`); break; }
      if (!r.ok) { log(`X: nothing from @${name} (${r.status}). Check the name in config.json.`); continue; }
      for (const p of (await r.json()).data ?? []) if (/^\d{1,20}$/.test(p.id) && tidy(p.text)) posts.push({ account: name, at: String(p.created_at ?? "").slice(0, 16), text: tidy(p.text), url: `https://x.com/${name}/status/${p.id}` });
    } catch (e) { log(`X: @${name}: ${e.message}`); }
  }
  log(`X: ${posts.length} posts from ${names.length} accounts, about $${(posts.length * .005).toFixed(2)}`);
  return posts;
};
const idOf = (url) => POST.exec(url)?.[2];
const linked = (issue) => [issue.lead, ...issue.stories, issue.governance?.report, ...(issue.cabal?.stories ?? [])].filter(Boolean).flatMap((s) => s.sources).concat(issue.dateSources ?? []).map((s) => s.url);
/** Links to X that the paper was never given. A made-up post can't get through. */
export const unknownPosts = (issue, posts) => { const known = new Set(posts.map((p) => idOf(p.url))); return linked(issue).filter((u) => /^https?:\/\/([\w-]+\.)*(x|twitter)\.com\//i.test(u) && !known.has(idOf(u))); };
export const citedPosts = (issue, posts) => { const used = new Set(linked(issue).map(idOf).filter(Boolean)); return posts.filter((p) => used.has(idOf(p.url))); };

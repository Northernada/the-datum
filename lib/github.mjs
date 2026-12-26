// The few GitHub calls the moderator needs.
export const github = ({ repo, token, call = fetch }) => {
  const ask = async (method, path, body) => {
    const r = await call(`https://api.github.com${path}`, { method, headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(body && { "content-type": "application/json" }) }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw Object.assign(new Error(`GitHub answered ${r.status} to ${method} ${path}`), { status: r.status });
    return r.status === 204 ? null : r.json();
  };
  const all = async (path) => { const out = []; for (let p = 1; p <= 5; p++) { const page = await ask("GET", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${p}`); out.push(...page); if (page.length < 100) break; } return out; };
  const at = `/repos/${repo}`;
  return {
    open: () => all(`${at}/pulls?state=open&sort=created&direction=asc`),
    files: (n) => all(`${at}/pulls/${n}/files`),
    comments: (n) => all(`${at}/issues/${n}/comments`),
    commentsSince: (iso) => all(`${at}/issues/comments?since=${encodeURIComponent(iso)}`),
    exists: (path) => ask("GET", `${at}/contents/${path}`).then(() => true, (e) => { if (e.status === 404) return false; throw e; }),
    text: async (sha) => { const b = await ask("GET", `${at}/git/blobs/${sha}`); if (b.size > 32_000) throw new Error("file too large"); return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(b.content, "base64")); },
    say: (n, body) => ask("POST", `${at}/issues/${n}/comments`, { body }),
    // GitHub refuses this if the pull request has changed since `sha` was reviewed.
    merge: (n, sha, title) => ask("PUT", `${at}/pulls/${n}/merge`, { sha, merge_method: "squash", commit_title: title }),
    close: (n) => ask("PATCH", `${at}/pulls/${n}`, { state: "closed" }),
  };
};

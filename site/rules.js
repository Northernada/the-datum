// The house rules every issue must pass, for the page, the publisher and the mint.
globalThis.checkIssue = (issue) => {
  const bad = [], text = (v, max, what, min = 1) => {
    if (typeof v !== "string" || v.trim().length < min) bad.push(`${what} is missing`);
    else if (v.length > max) bad.push(`${what} is over ${max} characters`);
    else if (/[<>\u0000-\u0008\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(v)) bad.push(`${what} has characters that are not allowed`);
  };
  const list = (v, min, max, what) => {
    if (!Array.isArray(v) || v.length < min || v.length > max) { bad.push(`${what} needs ${min} to ${max} entries`); return []; }
    return v;
  };
  const host = (u) => { try { const x = new URL(u); return x.protocol === "https:" && !x.username && u.length <= 400 ? x.hostname.replace(/^www\./, "") : null; } catch { return null; } };
  const sources = (v, min, what) => {
    const hosts = new Set();
    for (const s of list(v, 1, 5, `${what} sources`)) {
      text(s?.name, 40, `${what} source name`);
      const h = host(s?.url);
      if (!h) bad.push(`${what} has a source link that is not https`); else hosts.add(h);
    }
    if (hosts.size < min) bad.push(`${what} needs sources from ${min} different sites`);
  };
  const story = (s, what, { two = false, most = 3 } = {}) => {
    text(s?.headline, 80, `${what} headline`);
    for (const p of list(s?.body, 1, most, `${what} paragraphs`)) text(p, 520, `${what} paragraph`);
    // A dispute or a claim about a named person needs two separate outlets.
    sources(s?.sources, two || s?.contested ? 2 : 1, what);
  };
  const picture = (c, what) => {
    text(c?.alt, 220, `${what}'s description`); text(c?.caption, 110, `${what}'s caption`);
    for (const s of list(c?.shapes, 1, 60, what)) {
      const k = { rect: 5, disc: 4, line: 5 }[s?.[0]];
      if (!k || s.length !== k + 1 || !s.slice(1).every((v) => Number.isInteger(v) && v >= -32 && v <= 64) || s.at(-1) < 0 || s.at(-1) > 15) { bad.push(`${what} has a shape that cannot be drawn`); break; }
    }
  };
  if (!issue || typeof issue !== "object") return ["there is no issue"];
  if (!/^\d{4}-\d\d-\d\d$/.test(issue.date) || new Date(`${issue.date}T12:00Z`).toISOString().slice(0, 10) !== issue.date) bad.push("the date is wrong");
  if (!Number.isInteger(issue.number) || issue.number < 1) bad.push("the issue number is wrong");
  story(issue.lead, "the lead story", { two: true, most: 6 });
  text(issue.lead?.standfirst ?? "-", 220, "the standfirst");
  if (issue.lead?.views) for (const v of list(issue.lead.views, 2, 2, "the two views")) { text(v?.title, 40, "a view title"); text(v?.text, 300, "a view"); }
  list(issue.stories, 0, 7, "the other stories").forEach((s, i) => story(s, `story ${i + 1}`));
  if (issue.art && !(issue.art.version === 1 && /^[0-9a-f]{16}$/.test(issue.art.seed))) bad.push("the art's seed is wrong");
  const g = issue.governance;
  if (g) {
    if (g.report) story(g.report, "the governance report", { most: 5 });
    for (const a of list(g.actions, 0, 10, "the ballot")) {
      text(a?.title, 100, "a ballot title");
      if (a.ask) text(a.ask, 24, "a ballot amount");
      if (a.closes) text(a.closes, 12, "a ballot date");
      if (a.by) text(a.by, 60, "a ballot sponsor");
      if (a.about) text(a.about, 380, "a ballot summary");
      for (const k of ["for", "against"]) if (a[k]) text(a[k], 200, `the case ${k} on the ballot`);
      for (const k of ["yes", "needs"]) if (a[k] != null && !(a[k] >= 0 && a[k] <= 100)) bad.push("a ballot percentage is wrong");
      if (a.committee != null && !(Number.isInteger(a.committee) && a.committee >= 0 && a.committee <= 7)) bad.push("a committee count is wrong");
      if (a.link && !host(a.link)) bad.push("a ballot link is not https");
    }
    if (g.sources) sources(g.sources, 1, "the ballot");
    if (g.asOf) text(g.asOf, 60, "the ballot's date");
  }
  // Each issue is printed in its own two inks, so a caption can't rely on a colour.
  if (/\b(red|orange|yellow|green|blue|purple|pink|brown|tan)\b/i.test(`${issue.cover?.alt} ${issue.cover?.caption}`)) bad.push("the cover's alt and caption must not name colours, because each issue is printed in two random inks");
  // Projects doing the same job are alternatives, not enemies. Guests may use their own words.
  const ours = [issue.lead, ...(issue.stories ?? []), issue.governance?.report, ...(issue.governance?.actions ?? []), ...(issue.cabal?.stories ?? []), ...(issue.dates ?? [])].filter(Boolean).map((x) => JSON.stringify({ ...x, sources: undefined, link: undefined })).join(" ");
  const fight = /\brival\w*/i.exec(ours) ?? /\b(feud(s|ing)?|showdown|battl(e|es|ing)|slam(s|med)?|versus|civil war|losers?)\b/.exec(ours);
  if (fight) bad.push(`"${fight[0]}": the paper is written for one community, so it never calls projects or people rivals or tells news as a fight; say what each one does and what happened`);
  const n = issue.numbers;
  if (n) {
    text(n.asOf, 20, "the figures' date");
    for (const r of list(n.rows, 1, 12, "the figures")) {
      text(r?.label, 48, "a figure's name"); text(r?.value, 24, "a figure"); text(r?.note, 48, "a figure's note");
      if (r.change !== null && !Number.isFinite(r.change)) bad.push("a figure's change is wrong");
    }
    for (const c of list(n.charts, 0, 4, "the charts")) {
      text(c?.title, 40, "a chart title"); text(c?.unit, 16, "a chart unit");
      if (c?.before != null && !Number.isFinite(c.before)) bad.push("a chart's starting value is wrong");
      for (const q of list(c?.points, 1, 12, "a chart")) if (typeof q?.[0] !== "string" || q[0].length > 16 || !Number.isFinite(q[1])) bad.push("a chart point is wrong");
    }
    sources(n.sources, 1, "the figures");
  }
  const k = issue.cabal;
  if (k) {
    list(k.stories, 0, 4, "The Cabal's stories").forEach((s, i) => story(s, `Cabal story ${i + 1}`));
    for (const x of list(k.projects ?? [], 0, 3, "The Cabal's projects")) {
      text(x?.name, 40, "a project's name"); text(x?.who, 60, "a project's maker"); text(x?.text, 420, "a project's description", 40);
      if (!/^(github\.com|gitlab\.com|codeberg\.org)$/.test(host(x?.repo) ?? "")) bad.push("a project's code must be on GitHub, GitLab or Codeberg");
    }
  }
  const f = issue.feature;
  if (f) {
    text(f.title, 80, "the guest feature title"); text(f.author, 50, "the guest author"); text(f.interest, 200, "the guest author's interest");
    const words = list(f.body, 2, 14, "the guest feature paragraphs");
    words.forEach((p) => text(p, 900, "a guest feature paragraph"));
    if (words.join("").length > 4500) bad.push("the guest feature is over 4,500 characters");
    if (f.link && !host(f.link)) bad.push("the guest feature link is not https");
  }
  for (const a of list(issue.ads ?? [], 0, 2, "the adverts")) { text(a?.name, 40, "an advertiser"); text(a?.text, 180, "an advert"); if (!host(a?.link)) bad.push("an advert link is not https"); }
  const dates = list(issue.dates ?? [], 0, 6, "the dates");
  for (const d of dates) { text(d?.when, 12, "a date"); text(d?.what, 140, "a date's text"); }
  if (dates.length) sources(issue.dateSources, 1, "the dates");
  picture(issue.cover, "the picture");
  if (new TextEncoder().encode(recordOf(issue)).length > 24000) bad.push("the issue is over 24,000 bytes without its charts");
  return bad;
};
// The exact text recorded on Midgard and fingerprinted: the whole issue except the
// chart lines, as JSON with its keys in alphabetical order.
globalThis.recordOf = (issue) => {
  const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
  const { numbers, ...rest } = issue;
  if (numbers) { const { charts, ...words } = numbers; rest.numbers = words; }
  return JSON.stringify(sorted(rest));
};

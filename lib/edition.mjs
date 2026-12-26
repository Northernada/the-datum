// Makes one issue: writes it, checks it, and adds the figures, a guest feature and adverts.
import { randomBytes } from "node:crypto";
import "../site/rules.js";
import { citedPosts, unknownPosts } from "./x.mjs";

export const PLAIN_COVER = { alt: "An illustration of a folded newspaper", caption: "The morning paper.", shapes: [
  ["rect", 0, 0, 32, 32, 10], ["rect", 7, 6, 20, 22, 1], ["rect", 5, 4, 20, 22, 0], ["rect", 7, 6, 16, 3, 1], ["rect", 7, 11, 8, 7, 5],
  ["rect", 17, 11, 6, 1, 2], ["rect", 17, 13, 6, 1, 2], ["rect", 17, 15, 6, 1, 2], ["rect", 17, 17, 6, 1, 2], ["rect", 7, 20, 16, 1, 2], ["rect", 7, 22, 16, 1, 2]] };
const story = ({ headline, standfirst, body, views, contested, sources }) => ({ headline, ...(standfirst && { standfirst }), body, ...(views?.length && { views }), ...(contested && { contested: true }), sources });

export const assemble = (d, { date, number, stats }) => {
  const words = new Map((d.governance?.ballot ?? []).map((n) => [n.id, n]));
  return { date, number, cover: d.cover, lead: story(d.lead), stories: (d.stories ?? []).map(story),
    governance: { ...(d.governance?.report && { report: story(d.governance.report) }), asOf: `Votes at ${stats.numbers.asOf}`,
      // Amounts, dates and votes come from the chain; the writer supplies the words.
      actions: stats.actions.map(({ id, title, ask, closes, yes, needs, committee, link }) => {
        const w = words.get(id) ?? {};
        return { title: w.title ?? title, ask, closes, yes, needs, committee, link, ...Object.fromEntries(["by", "about", "for", "against"].filter((k) => w[k]).map((k) => [k, w[k]])) };
      }) },
    cabal: { stories: (d.cabal ?? []).map(story), projects: [] },
    // The section pictures are drawn from this. See site/art-1.js.
    art: { version: 1, seed: randomBytes(8).toString("hex") },
    numbers: stats.numbers, dates: d.dates ?? [], ...(d.dates?.length && { dateSources: d.dateSources }) };
};
/** Applies the fact-checker's verdicts. Anything without a clear verdict is dropped. */
export const applyChecks = (draft, r) => {
  const why = [];
  const judge = (s, v) => {
    if (v?.verdict === "keep") return s;
    if (v?.verdict === "fix" && v.story) {
      const known = new Set(s.sources.map((x) => x.url)), f = story({ ...s, ...v.story, contested: s.contested || v.story.contested });
      if (f.sources.every((x) => known.has(x.url))) return f;
    }
    why.push(`"${s.headline}": ${v?.reason ?? "no verdict"}`);
    return null;
  };
  const lead = judge(draft.lead, r?.lead), matched = (stories, v) => stories.map((s, i) => judge(s, v?.length === stories.length ? v[i] : null)).filter(Boolean);
  const issue = { ...draft, stories: matched(draft.stories, r?.stories), cabal: { ...draft.cabal, stories: matched(draft.cabal.stories, r?.cabal) }, dates: draft.dates.filter((_, i) => Array.isArray(r?.badDates) && !r.badDates.includes(i)) };
  const { report, ...ballot } = draft.governance, checked = report && judge(report, r?.governance);
  // Words about a vote that did not check out are removed. The vote itself stays.
  ballot.actions = ballot.actions.map((a, i) => (Array.isArray(r?.badBallot) && !r.badBallot.includes(i) ? a : (({ title, ask, closes, yes, needs, committee, link }) => ({ title, ask, closes, yes, needs, committee, link }))(a)));
  issue.governance = { ...ballot, ...(checked && { report: checked }) };
  if (!issue.dates.length) delete issue.dateSources;
  if (lead) issue.lead = lead;
  else {
    const at = issue.stories.findIndex((s) => new Set(s.sources.map((x) => new URL(x.url).hostname)).size > 1);
    if (at < 0) return { issue: null, leadDropped: true, why: why.join(" ") };
    [issue.lead] = issue.stories.splice(at, 1);
  }
  if (!lead || !r.coverOk) issue.cover = PLAIN_COVER;
  return { issue, leadDropped: !lead, why: why.join(" ") };
};
export const makeIssue = async ({ date, number, recent, stats, staff, features = [], projects = [], ads = [], posts = [], log = () => {} }) => {
  let retry = "", kept = null;
  for (let go = 0; go < 2 && !kept; go++) {
    log(go ? "Writing again" : "Researching and writing");
    const draft = assemble(await staff.write({ date, number, recent, retry, stats, posts }), { date, number, stats });
    const problems = [...checkIssue(draft), ...unknownPosts(draft, posts).map((u) => `it links to ${u}, which is not one of the X posts supplied`)];
    if (problems.length) { retry = `It broke these rules: ${problems.join("; ")}.`; log(retry); continue; }
    log("Checking facts");
    const { numbers, ...words } = draft, result = applyChecks(draft, await staff.check(structuredClone(words), citedPosts(draft, posts)));
    if (result.why) log(`Dropped: ${result.why}`);
    if (result.leadDropped && go === 0) { retry = `The fact-checker rejected the lead "${draft.lead.headline}": ${result.why}`; continue; }
    if (result.issue && checkIssue(result.issue).length === 0) kept = result.issue;
    else retry = `Too little of it survived fact-checking. ${result.why}`;
  }
  if (!kept) throw new Error(`Nothing passed the checks, so no issue was made. ${retry}`);
  return addGuests(kept, { features, projects, ads });
};
/** Adds the first of each that fits. The rest wait for the next issue. */
export const addGuests = (kept, { features = [], projects = [], ads = [] }) => {
  for (const f of features) if (checkIssue({ ...kept, feature: f }).length === 0) { kept.feature = f; break; }
  for (const p of projects) { const next = { ...kept.cabal, projects: [...kept.cabal.projects, p] }; if (next.projects.length <= 3 && checkIssue({ ...kept, cabal: next }).length === 0) kept.cabal = next; }
  kept.ads = [];
  for (const a of ads) if (kept.ads.length < 2 && checkIssue({ ...kept, ads: [...kept.ads, a] }).length === 0) kept.ads.push(a);
  return kept;
};

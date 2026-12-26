// Makes today's issue and puts it in site/issues. Does nothing if today's is already there.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { staff } from "../lib/claude.mjs";
import { addGuests, makeIssue } from "../lib/edition.mjs";
import { collect } from "../lib/stats.mjs";
import { parse } from "../lib/submissions.mjs";
import { readX } from "../lib/x.mjs";

const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url)), log = (m) => console.log(m);
/** Saves an issue as the newest one. Accepted guest features and projects join it here if they have not already. */
export const save = async (issue, dir) => {
  if (!dir && !issue.feature && !issue.cabal?.projects?.length) issue = await withGuests(issue);
  dir ??= here("site/issues");
  await mkdir(dir, { recursive: true });
  const text = JSON.stringify(issue);
  await writeFile(`${dir}/${issue.date}.json`, text);
  await writeFile(`${dir}/${issue.date}.js`, `window.ISSUE=${text};\n`);
  const dates = (await readdir(dir)).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map((f) => f.slice(0, 10)).sort().reverse();
  await writeFile(`${dir}/list.json`, JSON.stringify(dates));
  await writeFile(`${dir}/list.js`, `window.DATES=${JSON.stringify(dates)};\n`);
};
const json = async (p) => JSON.parse(await readFile(here(p), "utf8")), pastIssues = async () => Promise.all((await json("site/issues/list.json").catch(() => [])).map((d) => json(`site/issues/${d}.json`)));
/** Accepted submissions that have not run yet, oldest first. */
export const accepted = async (past) => {
  const used = new Set(past.flatMap((i) => [i.feature?.file, ...(i.cabal?.projects ?? []).map((p) => p.file), ...(i.ads ?? []).map((a) => a.file)]));
  const added = (file) => { try { return Number(execFileSync("git", ["log", "--diff-filter=A", "--format=%ct", "-1", "--", file], { cwd: here("."), encoding: "utf8" })) || Infinity; } catch { return Infinity; } };
  const waiting = async (kind) => {
    const files = (await readdir(here(kind))).filter((f) => /^[a-z0-9][a-z0-9-]*\.md$/.test(f)).map((f) => `${kind}/${f}`).filter((f) => !used.has(f)).sort((a, b) => added(a) - added(b) || a.localeCompare(b));
    const out = [];
    for (const file of files) { const { bad, item } = parse(kind, await readFile(here(file), "utf8")); if (bad.length) log(`Skipped ${file}: ${bad.join(" ")}`); else out.push({ ...item, file }); }
    return out;
  };
  return { features: await waiting("features"), projects: await waiting("cabal"), ads: (await waiting("ads")).slice(0, 10) };
};
/** Puts the next accepted guest feature, projects and adverts into a finished issue. */
export const withGuests = async (issue) => addGuests(issue, await accepted(await pastIssues()));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = JSON.parse(await readFile(here("config.json"), "utf8"));
  const date = new Date().toLocaleDateString("en-CA", { timeZone: config.timeZone });
  const dates = JSON.parse(await readFile(here("site/issues/list.json"), "utf8").catch(() => "[]"));
  if (dates.includes(date)) { log(`The issue for ${date} is already out.`); process.exit(0); }
  if (!process.env.ANTHROPIC_API_KEY) { log("No ANTHROPIC_API_KEY yet, so there is no new issue. The paper is put online as it is."); process.exit(0); }
  const past = await pastIssues();
  const issue = await makeIssue({
    date, number: Math.max(0, ...past.map((i) => i.number)) + 1, stats: await collect({ log }), log,
    posts: await readX({ token: process.env.X_BEARER_TOKEN, accounts: config.x.accounts, perAccount: config.x.postsPerAccount, log }),
    recent: past.slice(0, 5).flatMap((i) => [i.lead, ...i.stories, i.governance?.report, ...(i.cabal?.stories ?? [])].filter(Boolean).map((s) => s.headline)),
    staff: staff({ model: config.model, budgets: config.budgets }), ...await accepted(past),
  });
  await save(issue);
  log(`Issue ${issue.number}: ${issue.lead.headline}`);
}

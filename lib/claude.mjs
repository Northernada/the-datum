// The AI staff. Each job is a separate run of Claude Code that can only search and
// read the web: no files, no commands, no wallet, no GitHub access.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const S = { type: "string" }, arr = (items) => ({ type: "array", items }), obj = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const sources = arr(obj({ name: S, url: S })), views = arr(obj({ title: S, text: S }));
const story = obj({ headline: S, body: arr(S), contested: { type: "boolean" }, sources });
const lead = obj({ headline: S, standfirst: S, body: arr(S), views, sources }, ["headline", "standfirst", "body", "sources"]);
const picture = obj({ alt: S, caption: S, shapes: arr(arr({ type: ["string", "integer"] })) });
export const issueSchema = obj({
  lead, stories: arr(story), governance: obj({ report: story, ballot: arr(obj({ id: S, title: S, by: S, about: S, for: S, against: S }, ["id", "title", "about"])) }), cabal: arr(story), dates: arr(obj({ when: S, what: S })), dateSources: sources,
  cover: picture,
});
const verdict = obj({ verdict: { enum: ["keep", "fix", "drop"] }, reason: S, story: obj({ headline: S, standfirst: S, body: arr(S), views, contested: { type: "boolean" }, sources }, ["headline", "body", "sources"]) }, ["verdict", "reason"]);
export const checkSchema = obj({ lead: verdict, stories: arr(verdict), governance: verdict, cabal: arr(verdict), badDates: arr({ type: "integer" }), badBallot: arr({ type: "integer" }), coverOk: { type: "boolean" } });
export const moderationSchema = obj({ verdict: { enum: ["approve", "changes", "reject"] }, reason: S });

export const curatorSchema = obj({ verdict: { enum: ["show", "hide"] }, alt: S });

export const runClaude = async (prompt, schema, { bin = "claude", model, minutes = 25, budget = 4, files = {} } = {}) => {
  const cwd = await mkdtemp(join(tmpdir(), "the-datum-"));
  for (const [name, data] of Object.entries(files)) await writeFile(join(cwd, name), data);
  const tools = Object.keys(files).length ? "Read,WebSearch" : "WebSearch,WebFetch";
  const { PATH, HOME, USER, LANG, ANTHROPIC_API_KEY, CLAUDE_CODE_OAUTH_TOKEN } = process.env;
  const env = Object.fromEntries(Object.entries({ PATH, HOME, USER, LANG, ANTHROPIC_API_KEY, CLAUDE_CODE_OAUTH_TOKEN }).filter(([, v]) => v));
  try {
    const out = await new Promise((done, fail) => {
      const p = spawn(bin, ["-p", "--output-format", "json", "--json-schema", JSON.stringify(schema), "--tools", tools,
        "--allowedTools", tools, "--restricted", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--max-budget-usd", String(budget), ...(model ? ["--model", model] : [])],
      { cwd, env, timeout: minutes * 60_000, stdio: ["pipe", "pipe", "pipe"] });
      let o = "", e = "";
      p.stdout.on("data", (d) => { o += d; }); p.stderr.on("data", (d) => { e += d; });
      p.on("error", (x) => fail(new Error(x.code === "ENOENT" ? "Claude Code is not installed, or not found." : x.message)));
      p.on("close", (code, signal) => (o ? done(o) : fail(new Error(`Claude Code stopped (${signal ?? code}). ${e.slice(-300)}`))));
      p.stdin.on("error", () => {});
      p.stdin.end(prompt);
    });
    const r = JSON.parse(out);
    if (r.is_error) throw new Error(`Claude Code: ${String(r.result).slice(0, 300)}`);
    if (r.structured_output) return r.structured_output;
    return JSON.parse(String(r.result).replace(/^```(json)?|```$/gm, ""));
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
};

const fill = async (file, values) => Object.entries(values).reduce((t, [k, v]) => t.replaceAll(`{{${k}}}`, () => v),
  await readFile(new URL(`../desk/${file}`, import.meta.url), "utf8"));
const today = () => new Date().toISOString().slice(0, 10);
export const staff = ({ run = runClaude, budgets = {}, ...options } = {}) => ({
  write: async ({ date, number, recent, retry, stats, posts = [] }) => run(await fill("writer.md", {
    TODAY: date, NUMBER: String(number), RECENT: recent.map((h) => `  - ${h}`).join("\n") || "  (none yet)",
    NUMBERS: stats.numbers.rows.map((r) => `  - ${r.label}: ${r.value}${r.change === null ? "" : ` (${r.change > 0 ? "+" : ""}${r.change}%)`}, ${r.note}`).join("\n"),
    BALLOT: JSON.stringify(stats.actions, null, 1),
    POSTS: posts.length ? posts.map((p) => `- @${p.account}, ${p.at}, ${p.url}\n  ${p.text}`).join("\n") : "(none this time: X was not available, so do not write about posts on X)",
    RETRY: retry ? `\nYOUR LAST ATTEMPT WAS TURNED DOWN\n${retry}\nWrite a new issue that avoids this.` : "",
  }), issueSchema, { ...options, budget: budgets.write ?? 5 }),
  check: async (issue, posts = []) => run(await fill("checker.md", { TODAY: issue.date, ISSUE: JSON.stringify(issue, null, 1), POSTS: posts.map((p) => `- ${p.url}, @${p.account}, ${p.at}\n  ${p.text}`).join("\n") || "(none)" }), checkSchema, { ...options, budget: budgets.check ?? 4 }),
  look: async (item, file, data) => run(await fill("curator.md", { FILE: file, ITEM: JSON.stringify(item, null, 1) }), curatorSchema, { ...options, minutes: 8, budget: budgets.moderate ?? 1, files: { [file]: data } }),
  moderate: async (kind, item) => run(await fill("moderator.md", { TODAY: today(), KIND: { ads: "paid advert", cabal: "project for The Cabal, the open-source section", features: "guest feature" }[kind], RULES: await readFile(new URL(kind === "ads" ? "../ADVERTISING.md" : "../CONTRIBUTING.md", import.meta.url), "utf8"), SUBMISSION: JSON.stringify(item, null, 1) }), moderationSchema, { ...options, minutes: 8, budget: budgets.moderate ?? 1 }),
});

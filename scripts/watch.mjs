// Checks from outside that the paper is out and the mint is answering. When something is wrong it
// opens an issue on GitHub that names the owner, so GitHub emails them, and closes it once it is fixed.
import { readFile } from "node:fs/promises";

const FIX = "If this Mac is off or asleep, wake it. If it is on, open Terminal and run:\n\n    launchctl kickstart -k gui/$(id -u)/org.thedatum.mint";
/** What is wrong, worked out from what the paper and the mint answered (null means no answer). */
export const judge = ({ dates, mint, now }) => {
  if (!dates) return { site: ["The paper's website cannot be reached", "The site did not answer three times in a row. GitHub may be having trouble: see https://www.githubstatus.com"] };
  const wrong = {}, at = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", hour: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((p) => [p.type, p.value])), today = `${at.year}-${at.month}-${at.day}`;
  if (["Mon", "Thu"].includes(at.weekday) && Number(at.hour) >= 10 && !dates.includes(today)) wrong.issue = ["Today's issue has not come out", "It was due this morning. Open the task called The Datum newspaper (public site) in Claude to see what stopped it, or run it again from there."];
  if (!mint) wrong.mint = ["The mint cannot be reached", `Readers can still read the paper, but minting, The Arts and The Wire are off.\n\n${FIX}`];
  else if (!mint.ready) wrong.mint = ["The mint is not connected to Midgard", "The mint is running, but it has not been able to join Midgard. It tries again every five minutes, so this may fix itself. Midgard itself may be down or may have been reset."];
  else if (mint.closes && !mint.record?.block && now > mint.closes - 69 * 3_600_000) wrong.record = ["The newest issue is not in a Midgard block yet", "It has been three hours. The mint keeps trying by itself. If this goes on, the paper's working wallet may need more test ADA."];
  return wrong;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ask = async (url, gap = 90_000) => { for (let i = 0; i < 3; i++) { if (i) await wait(gap); try { const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) }); if (r.ok) return await r.json(); } catch { /* try again */ } } return null; };
if (import.meta.main) {
  const repo = process.env.GITHUB_REPOSITORY, owner = process.env.GITHUB_REPOSITORY_OWNER, site = new URL("../site/", import.meta.url);
  const api = async (path, method = "GET", body) => { const r = await fetch(`https://api.github.com/repos/${repo}/${path}`, { method, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json" }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`GitHub answered ${r.status} to ${method} ${path}`); return r.json(); };
  const raise = (kind, [title, text]) => api("issues", "POST", { title, body: `@${owner} ${text}\n\nThis closes by itself once it is fixed.\n\n<!-- watch:${kind} -->`, assignees: [owner] });
  if (process.env.TEST === "true") { const { number } = await raise("test", ["Test alert: nothing is wrong", "This is what an alert looks like. If you were emailed about it, alerts work."]); await api(`issues/${number}`, "PATCH", { state: "closed" }); console.log(`Test alert: issue ${number}`); process.exit(0); }
  const address = (await readFile(new URL("address.txt", site), "utf8")).trim(), mintAt = /mint:"([^"]+)"/.exec(await readFile(new URL("config.js", site), "utf8"))?.[1];
  const dates = await ask(`${address}issues/list.json?n=${Date.now()}`), mint = dates && mintAt ? await ask(`${mintAt.replace(/\/$/, "")}/api/issue?date=${[...dates].sort().at(-1)}`) : null;
  const wrong = judge({ dates, mint, now: Date.now() }), open = (await api("issues?state=open&creator=github-actions%5Bbot%5D&per_page=100")).flatMap((i) => { const kind = /<!-- watch:(\w+) -->/.exec(i.body ?? "")?.[1]; return kind ? [{ kind, number: i.number }] : []; });
  for (const [kind, what] of Object.entries(wrong)) if (!open.some((o) => o.kind === kind)) { await raise(kind, what); console.log(`Raised: ${what[0]}`); }
  // With the site down nothing else can be judged, so other alerts stay as they are.
  if (dates) for (const o of open) if (!wrong[o.kind]) { await api(`issues/${o.number}/comments`, "POST", { body: "Working again." }); await api(`issues/${o.number}`, "PATCH", { state: "closed" }); console.log(`Fixed: ${o.kind}`); }
  console.log(Object.keys(wrong).length ? `Wrong: ${Object.keys(wrong).join(", ")}` : "All well.");
}

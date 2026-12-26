// For the scheduled Claude task that reads what strangers send in.
//   node scripts/desk.mjs list    puts everything waiting in ./waiting and prints it
//   node scripts/desk.mjs answer  checks ./waiting/answers.json and adds it to desk/verdicts.json
// It only reads from GitHub. It never comments, merges or runs anything that was sent in.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { deskStaff, record } from "../lib/desk.mjs";
import { github } from "../lib/github.mjs";
import { moderate } from "../lib/moderate.mjs";

const root = fileURLToPath(new URL("../", import.meta.url)), at = (p) => `${root}${p}`, json = (p, or) => readFile(at(p), "utf8").then(JSON.parse, () => or);
const run = (cmd, args, o = {}) => execFileSync(cmd, args, { cwd: root, maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"], ...o });
const verdicts = await json("desk/verdicts.json", {});
if (process.argv[2] === "answer") {
  const waiting = await json("waiting/list.json", []);
  await writeFile(at("desk/verdicts.json"), `${JSON.stringify(record(verdicts, await json("waiting/answers.json", {}), waiting), null, 1)}\n`);
  console.log("Written to desk/verdicts.json"); process.exit(0);
}
const waiting = [], config = await json("config.json"), repo = run("git", ["remote", "get-url", "origin"]).toString().trim().replace(/\.git$/, "").split(/[/:]/).slice(-2).join("/");
await rm(at("waiting"), { recursive: true, force: true }); await mkdir(at("waiting"));
const call = async (url, { method }) => {
  if (method !== "GET") throw new Error("reading only");
  try { const v = JSON.parse(run("gh", ["api", url.replace("https://api.github.com/", "")])); return { ok: true, status: 200, json: async () => v }; }
  catch (e) { const status = Number(/HTTP (\d+)/.exec(String(e.stderr))?.[1] ?? 500); return { ok: false, status }; }
};
const nothing = async () => {}; config.ads.address = "";
await moderate({ config, payments: async () => [], gh: { ...github({ repo, token: "", call }), say: nothing, merge: nothing, close: nothing }, staff: deskStaff(verdicts, (w) => waiting.push(w)), log: () => {} });
// Pictures: fetched and set out by the Gallery job on GitHub.
try {
  run("git", ["fetch", "-q", "--depth=1", "origin", "refs/waiting/gallery"]);
  const show = (f) => run("git", ["show", `FETCH_HEAD:waiting/${f}`]);
  for (const w of JSON.parse(show("list.json"))) if (!verdicts[w.key] && /^[a-z0-9]{1,12}\.(png|jpg|webp)$/.test(w.file)) { await writeFile(at(`waiting/${w.file}`), show(w.file)); waiting.push(w); }
} catch (e) { if (!/couldn't find remote ref/.test(String(e.stderr))) console.log(`Pictures could not be read: ${String(e.stderr || e.message).slice(0, 200)}`); }
await writeFile(at("waiting/list.json"), JSON.stringify(waiting, null, 1));
console.log(waiting.length ? `${waiting.length} waiting. See waiting/list.json` : "Nothing is waiting.");

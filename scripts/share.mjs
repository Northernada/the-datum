// Run just before the site goes online: makes the feed people can follow, and the picture and
// words that show when someone shares the paper's address. If the picture can't be drawn, the
// plain one kept in site/share.png is used, so this can never hold up an issue.
import { execFile } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { promisify } from "node:util";

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const long = (d) => new Date(`${d}T12:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(",", "");
export const feed = (issues, address) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>The Datum</title><link>${esc(address)}</link><description>A Cardano newspaper, out on Mondays and Thursdays.</description><language>en-gb</language><atom:link href="${esc(address)}feed.xml" rel="self" type="application/rss+xml"/>
${issues.map((i) => `<item><title>${esc(`No. ${i.number}: ${i.lead.headline}`)}</title><link>${esc(`${address}#${i.date}`)}</link><guid isPermaLink="false">the-datum-${i.date}</guid><pubDate>${new Date(`${i.date}T08:00Z`).toUTCString()}</pubDate><description>${esc([i.lead.standfirst, i.stories.length && `Also in this issue: ${i.stories.map((s) => s.headline).join("; ")}.`].filter(Boolean).join(" "))}</description></item>`).join("\n")}
</channel></rss>
`;
export const headFor = (issue, address, picture) => { const title = `The Datum: ${issue.lead.headline}`, about = issue.lead.standfirst || "A Cardano newspaper, out on Mondays and Thursdays."; return [
  ["property", "og:type", "website"], ["property", "og:site_name", "The Datum"], ["property", "og:title", title], ["property", "og:description", about], ["property", "og:url", address], ["property", "og:image", address + picture], ["property", "og:image:width", "1200"], ["property", "og:image:height", "630"], ["property", "og:image:alt", `The front page for ${long(issue.date)}`],
  ["name", "twitter:card", "summary_large_image"], ["name", "twitter:title", title], ["name", "twitter:description", about], ["name", "twitter:image", address + picture],
].map(([k, n, v]) => `<meta ${k}="${n}" content="${esc(v)}">`).join("\n"); };

const site = new URL("../site/", import.meta.url), run = promisify(execFile);
/** Draws the 1200 by 630 share picture with the Chrome on this computer. */
export const snap = async (issue, to) => {
  const about = issue && { number: issue.number, day: long(issue.date), headline: issue.lead.headline, shapes: issue.cover.shapes, seed: issue.art.seed }, page = (await readFile(new URL("share.html", import.meta.url), "utf8")).replace("ISSUE_HERE", () => JSON.stringify(about ?? null).replace(/</g, "\\u003c"));
  const server = createServer(async (q, r) => { const f = q.url.slice(1); if (!f) return r.setHeader("content-type", "text/html").end(page); const b = /^(fonts\/)?[a-z0-9-]+\.(js|woff)$/.test(f) && await readFile(new URL(f, site)).catch(() => null); if (!b) return r.writeHead(404).end(); r.setHeader("content-type", f.endsWith("js") ? "text/javascript" : "font/woff"); r.end(b); });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try { await run(process.env.CHROME ?? "google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--window-size=1200,630", "--virtual-time-budget=8000", `--screenshot=${to}`, `http://127.0.0.1:${server.address().port}/`], { timeout: 60_000 }); if ((await stat(to)).size < 10_000) throw new Error("the picture came out empty"); }
  finally { server.close(); server.closeAllConnections(); }
};
if (import.meta.main) {
  const read = async (f) => readFile(new URL(f, site), "utf8"), address = (await read("address.txt")).trim(), dates = JSON.parse(await read("issues/list.json")).sort().reverse(), issues = await Promise.all(dates.slice(0, 30).map(async (d) => JSON.parse(await read(`issues/${d}.json`))));
  if (issues.length) {
    await writeFile(new URL("feed.xml", site), feed(issues, address)); let picture = `share-${dates[0]}.png`;
    try { await snap(issues[0], new URL(picture, site).pathname); } catch (e) { console.log(`Using the plain share picture: ${e.message}`); picture = "share.png"; }
    await writeFile(new URL("index.html", site), (await read("index.html")).replace("<!-- share -->", () => headFor(issues[0], address, picture))); console.log(`Feed: ${issues.length} issues. Share picture: ${picture}`);
  }
}

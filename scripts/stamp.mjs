// Run just before the site goes online: gives every script and stylesheet an address of its own
// for this version, so a browser can never pair a new page with an old, saved script.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

export const stamp = (text, v) => text
  .replace(/((?:src|href)=")([\w-]+\.(?:js|css))"/g, `$1$2?v=${v}"`)
  .replace(/(import\(|from\s+)(['"])(\.\/[\w-]+\.js)\2/g, `$1$2$3?v=${v}$2`);
if (import.meta.main) {
  const site = new URL("../site/", import.meta.url), names = (await readdir(site)).filter((f) => /\.(html|js|css)$/.test(f)).sort(), files = await Promise.all(names.map(async (f) => [f, await readFile(new URL(f, site), "utf8")]));
  const v = createHash("sha256").update(JSON.stringify(files)).digest("hex").slice(0, 10);
  for (const [f, text] of files) if (/\.(html|js)$/.test(f) && stamp(text, v) !== text) await writeFile(new URL(f, site), stamp(text, v));
  console.log(`Stamped ${v}`);
}

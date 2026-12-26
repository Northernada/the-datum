import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { stamp } from "../scripts/stamp.mjs";
test("every script a page loads carries the version it was published with", async () => {
  const read = (f) => readFile(new URL(`../site/${f}`, import.meta.url), "utf8");
  for (const f of ["index.html", "sell.html", "pay.html", "midgard.js", "wallet.js"]) {
    const out = stamp(await read(f), "abc"), left = out.match(/(?:src|href)="[\w-]+\.(?:js|css)"|(?:import\(|from\s+)['"]\.\/[\w-]+\.js['"]/g); assert.equal(left, null, f); assert.match(out, /\.(js|css)\?v=abc/);
  }
});

// Watches an exchange from the outside and says whether each batch was fair. Anyone can run it; it needs no money.
//   node scripts/check.mjs <market id>
import { readFile } from "node:fs/promises";
import { connect } from "../lib/connect.mjs";
import { Exchange } from "../site/core/exchange.js";

const market = process.argv[2] ?? JSON.parse(await readFile(new URL("../market.json", import.meta.url), "utf8").catch(() => "{}")).unit; if (!market) { console.log("Say which market: node scripts/check.mjs <market id>"); process.exit(1); }
const x = new Exchange({ chain: await connect({ watching: true }), market, match: false }); let told = 0; console.log("Watching. Each batch is held up against the whole book as it stood a moment before.");
for (;;) {
  await x.tick().catch((e) => console.log(e.message));
  for (; told < x.trades.length; told++) { const t = x.trades[told]; console.log(`${new Date(t.at).toLocaleTimeString("en-GB")}  batch ${t.batch} at $${(t.price / 1e6).toFixed(4)}: ${t.ok ? "fair, nobody passed over" : t.passed ? `${t.passed} orders with a better price were passed over` : `the fair price was $${(t.fair / 1e6).toFixed(4)}`}`); }
  await new Promise((r) => setTimeout(r, 1000));
}

// Writes contract tests from the matching engine, so the two can never drift apart unnoticed.
import { writeFileSync } from "node:fs";
import { cellData, batchData, SETTLE, CANCEL, refData } from "../site/core/data.js";
import { keyOf, plan } from "../site/core/match.js";
let seed = 11; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
const book = (n, spread, lots) => Array.from({ length: n }, (_, i) => ({ ref: { tx: "aa", index: i + 1 }, side: rnd(2) ? "buy" : "sell", limit: 100 * (1000 - spread + rnd(2 * spread + 1)), lots: 1 + rnd(lots), feeLeft: 100000 }));
const S = (s) => `Share { traded: ${s.traded}, asked: ${s.asked}, spare: ${s.spare} }`;
const O = (o, f) => `Row { side: ${o.side === "buy" ? "Buy" : "Sell"}, limit: ${o.limit}, lots: ${o.lots}, filled: ${f} }`;
const B = (p, over = {}) => `Batch { price: ${over.price ?? p.price}, fee: 1000, market: 0, buys: ${S(over.buys ?? p.shares.buy)}, sells: ${S(over.sells ?? p.shares.sell)} }`;
const out = [], fill = (p) => `[${p.orders.map((o) => O(o, p.fills.get(keyOf(o.ref)) ?? 0)).join(", ")}]`;
let good = 0, bad = 0;
while (good < 60) { const last = 100 * (985 + rnd(31)), b = book(2 + rnd(9), 10, 9), p = plan(b, last); if (!p) continue; out.push(`test agrees_${++good}() {\n  accepts(${fill(p)}, ${last}, ${B(p)})\n}`);
  if (bad < 60) { const k = rnd(3), price = p.price + 100 * (rnd(2) ? 1 : -1); if (k === 0) out.push(`test refuses_${++bad}() fail {\n  accepts(${fill(p)}, ${last}, ${B(p, { price })})\n}`); else { const i = rnd(p.orders.length), o = p.orders[i], f = p.fills.get(keyOf(o.ref)); if (!f) continue; const rows = p.orders.map((x, j) => O(x, (p.fills.get(keyOf(x.ref)) ?? 0) - (j === i ? 1 : 0))); out.push(`test refuses_${++bad}() fail {\n  accepts([${rows.join(", ")}], ${last}, ${B(p)})\n}`); } } }
// Full-size batches, half of each side with one order part filled, to see how much of the budget they use.
for (const n of [10, 20, 30, 40, 50, 60]) { const orders = Array.from({ length: n }, (_, i) => ({ ref: { tx: "aa", index: i + 1 }, side: i % 2 ? "buy" : "sell", limit: i % 2 ? 100000 + 100 * (i % 7) : 100000 - 100 * (i % 7 + 1), lots: 100 + (i === 1 ? 50 : 0), feeLeft: 100000 }));
  const p = plan(orders, 100000, { max: n }); if (p.orders.length !== n) throw new Error(`size ${n}: ${p.orders.length}`);
  out.push(`test size_${n}_setup() {\n  ready(${fill(p)}, 100000, ${B(p)})\n}\n\ntest size_${n}_checked() {\n  accepts(${fill(p)}, 100000, ${B(p)})\n}`); }
writeFileSync(new URL("../contracts/validators/generated.ak", import.meta.url), `//// Made by scripts/vectors.mjs. Do not edit.\n\nuse callover/helpers.{Row, accepts, ready}\nuse callover/rules.{Batch, Buy, Sell, Share}\n\n${out.join("\n\n")}\n`);
// The bytes the app sends, pinned in the contract's tests.
const k = "11".repeat(28), m = "22".repeat(28) + "4d";
const order = cellData({ kind: "order", owner: k, payout: { pay: { hash: k, script: false }, stake: { hash: "33".repeat(28), script: false } }, market: m, side: "sell", limit: 263000, lots: 400, feeLeft: 500000 });
const market = cellData({ kind: "market", base: "lovelace", quote: "44".repeat(28) + "55", lot: 1000000, tick: 100, last: 263000, batch: 3, notBefore: 1798310000000, gap: 10000 });
const batch = batchData({ price: 263000, fee: 1000, market: 2, buys: { traded: 1, asked: 2, spare: 0 }, sells: { traded: 0, asked: 0, spare: 0 } });
writeFileSync(new URL("../contracts/validators/bytes.ak", import.meta.url), `//// Made by scripts/vectors.mjs. Do not edit.

use aiken/builtin
use callover/rules.{AssetId, Batch, Buy, Cancel, Market, Order, Sell, Settle, Share}
use cardano/address.{Address, Inline, VerificationKey}
use cardano/transaction.{OutputReference}

fn same(data: Data, bytes: ByteArray) -> Bool {
  builtin.serialise_data(data) == bytes
}

test the_app_writes_the_same_bytes() {
  let order: Data =
    Order {
      owner: #"${k}",
      payout: Address {
        payment_credential: VerificationKey(#"${k}"),
        stake_credential: Some(Inline(VerificationKey(#"${"33".repeat(28)}"))),
      },
      market: AssetId { policy: #"${"22".repeat(28)}", name: #"4d" },
      side: Sell,
      limit: 263000,
      lots: 400,
      fee_left: 500000,
    }
  let market: Data =
    Market {
      base: AssetId { policy: "", name: "" },
      quote: AssetId { policy: #"${"44".repeat(28)}", name: #"55" },
      lot: 1000000,
      tick: 100,
      last_price: 263000,
      batch: 3,
      not_before: 1798310000000,
      gap: 10000,
    }
  let batch: Data =
    Batch {
      price: 263000,
      fee: 1000,
      market: 2,
      buys: Share { traded: 1, asked: 2, spare: 0 },
      sells: Share { traded: 0, asked: 0, spare: 0 },
    }
  let cancel: Data = Cancel
  let settle: Data = Settle
  let buy: Data = Buy
  let own: Data = OutputReference { transaction_id: #"aa", output_index: 7 }
  and {
    same(order, #"${order}"),
    same(market, #"${market}"),
    same(batch, #"${batch}"),
    same(cancel, #"${CANCEL}"),
    same(settle, #"${SETTLE}"),
    same(buy, #"d87980"),
    same(own, #"${refData({ tx: "aa", index: 7 })}"),
  }
}
`);
console.log(`${good} batches to accept, ${bad} to refuse, 6 sizes`);

// The matching rules, kept word for word in step with contracts/validators/book.ak.
// An order: { ref: { tx, index }, side: "buy" | "sell", limit, lots, ... }. Everything is whole numbers.

/** The order the chain itself puts inputs in. */
export const byRef = (a, b) => (a.ref.tx < b.ref.tx ? -1 : a.ref.tx > b.ref.tx ? 1 : a.ref.index - b.ref.index);
export const keyOf = (ref) => `${ref.tx}#${ref.index}`;
const sum = (l) => l.reduce((n, o) => n + o.lots, 0), clamp = (v, low, high) => Math.min(Math.max(v, low), high);

/** The price where the most can trade, and what each order gets there. Null when nothing crosses. */
export const clear = (orders, last) => {
  const buys = orders.filter((o) => o.side === "buy"), sells = orders.filter((o) => o.side === "sell"); if (!buys.length || !sells.length) return null;
  const prices = [...new Set(orders.map((o) => o.limit))].sort((a, b) => a - b), at = new Map(prices.map((p) => [p, { buy: 0, sell: 0 }]));
  for (const o of orders) at.get(o.limit)[o.side] += o.lots;
  let above = sum(buys), below = 0, low = null, high = null;
  // A price clears when nobody better is left waiting: buyers above it can all be met, and so can sellers below it.
  for (let i = 0; i < prices.length; i++) {
    const p = prices[i], { buy, sell } = at.get(p), strictBuy = above - buy, sellTo = below + sell;
    if (strictBuy <= sellTo && below <= above) { low ??= p; high = p; }
    above = strictBuy; below = sellTo;
    // Between this price and the next, the same amounts stand on each side.
    if (above === below && above > 0 && i + 1 < prices.length) { low ??= p; high = prices[i + 1]; }
  }
  if (low === null) return null;
  const price = clamp(last, low, high), wants = sum(buys.filter((o) => o.limit >= price)), offers = sum(sells.filter((o) => o.limit <= price)), volume = Math.min(wants, offers);
  if (!volume) return null;
  const fills = new Map(), shares = {};
  for (const [side, list, better] of [["buy", buys, (o) => o.limit > price], ["sell", sells, (o) => o.limit < price]]) {
    const sure = list.filter(better), edge = list.filter((o) => o.limit === price).sort(byRef), traded = volume - sum(sure), asked = sum(edge);
    sure.forEach((o) => fills.set(keyOf(o.ref), o.lots));
    const floors = edge.map((o) => (traded === asked ? o.lots : Number(BigInt(traded) * BigInt(o.lots) / BigInt(asked)))); let spare = traded - floors.reduce((n, v) => n + v, 0);
    shares[side] = edge.length ? { traded, asked, spare } : { traded: 0, asked: 0, spare: 0 };
    edge.forEach((o, i) => fills.set(keyOf(o.ref), floors[i] + (spare-- > 0 ? 1 : 0)));
  }
  return { price, volume, fills, shares, low, high, edge: orders.filter((o) => o.limit === price) };
};

/** A batch the contract will accept, using at most `max` orders. */
export const plan = (orders, last, { max = 40 } = {}) => {
  const best = (side, n) => orders.filter((o) => o.side === side).sort((a, b) => (side === "buy" ? b.limit - a.limit : a.limit - b.limit) || byRef(a, b)).slice(0, n);
  for (let n = Math.max(orders.length, 1); n >= 1; n = Math.min(n - 1, Math.ceil(n * .8))) {
    const seen = [...best("buy", n), ...best("sell", n)], r = clear(seen, last); if (!r) return null;
    // Orders at the price share as a group, so they come as a group. A group that gets nothing is
    // only brought along when it is the reason the price stops where it does.
    const live = new Map([["buy", r.shares.buy.traded > 0], ["sell", r.shares.sell.traded > 0]]);
    let used = seen.filter((o) => r.fills.get(keyOf(o.ref)) > 0 || (o.limit === r.price && live.get(o.side))); const shares = { ...r.shares };
    for (const side of ["buy", "sell"]) if (!live.get(side)) shares[side] = { traded: 0, asked: 0, spare: 0 };
    const [low, high] = bounds(used, r.fills);
    if (clamp(last, low, high) !== r.price) { const witness = seen.filter((o) => o.limit === r.price && !live.get(o.side) && (o.side === "buy" ? last < r.price : last > r.price)).sort((a, b) => a.lots - b.lots)[0]; if (!witness) throw new Error("no order explains this price"); used = [...used, witness]; shares[witness.side] = { traded: 0, asked: witness.lots, spare: 0 }; }
    if (used.length <= max) return { ...r, shares, orders: used.sort(byRef) };
  }
  return null;
};
const bounds = (orders, fills) => orders.reduce(([low, high], o) => { const f = fills.get(keyOf(o.ref)) ?? 0, up = (v) => { low = Math.max(low, v); }, down = (v) => { high = Math.min(high, v); }; if (o.side === "buy") { if (f > 0) down(o.limit); if (f < o.lots) up(o.limit); } else { if (f > 0) up(o.limit); if (f < o.lots) down(o.limit); } return [low, high]; }, [0, 1e15]);

/** The contract's own test, for the practice chain and for checking a batch before it is sent. Returns the fills or throws. */
export const verify = ({ price, fee, buys, sells }, orders, { last, tick }) => {
  const no = (why) => { throw new Error(why); }, list = [...orders].sort(byRef), spare = { buy: buys.spare, sell: sells.spare }, share = { buy: buys, sell: sells }, seen = { buy: { traded: 0, asked: 0 }, sell: { traded: 0, asked: 0 } }, got = { buy: 0, sell: 0 }, fills = new Map();
  if (!(price > 0) || price % tick || fee < 0) no("price"); for (const s of [buys, sells]) if (s.traded < 0 || s.traded > s.asked || s.spare < 0) no("share");
  for (const o of list) {
    if (o.lots <= 0 || o.limit % tick || fee > o.feeLeft) no("order"); const edge = o.limit === price, s = share[o.side];
    if (o.side === "buy" ? o.limit < price : o.limit > price) no("limit");
    let f = o.lots; if (edge) { if (s.traded !== s.asked) f = Number(BigInt(s.traded) * BigInt(o.lots) / BigInt(s.asked)) + (spare[o.side] > 0 ? 1 : 0); spare[o.side]--; seen[o.side].traded += f; seen[o.side].asked += o.lots; }
    if (f < 0 || f > o.lots) no("fill"); got[o.side] += f; fills.set(keyOf(o.ref), f);
  }
  if (got.buy !== got.sell || !(got.buy > 0)) no("balance");
  for (const side of ["buy", "sell"]) if (seen[side].traded !== share[side].traded || seen[side].asked !== share[side].asked) no("shares");
  const [low, high] = bounds(list, fills); if (low > high || price !== clamp(last, low, high)) no("clearing price"); return fills;
};

/** Holds a finished batch up against the whole book. Lists the orders it passed over that should have traded. */
export const check = (book, batch, last) => {
  const used = new Set(batch.orders.map((o) => keyOf(o.ref))), fair = clear(book, last), passed = book.filter((o) => !used.has(keyOf(o.ref)) && (o.side === "buy" ? o.limit > batch.price : o.limit < batch.price));
  return { ok: passed.length === 0 && (!fair || fair.price === batch.price), passed: passed.map((o) => keyOf(o.ref)), price: batch.price, fair: fair?.price ?? null, volume: batch.volume, best: fair?.volume ?? 0 };
};

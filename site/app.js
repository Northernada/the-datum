import { ADA } from "./core/data.js";
import { DEPOSIT, FEE_ALLOWANCE, SMALLEST } from "./core/exchange.js";
import * as purse from "./purse.js";
import { live, practice } from "./session.js";

const $ = (id) => document.getElementById(id), el = (t, text, ...kids) => { const [tag, c] = t.split("."), e = document.createElement(tag); if (c) e.className = c; if (text !== "" && text != null) e.textContent = text; e.append(...kids); return e; };
const NS = "http://www.w3.org/2000/svg", draw = (tag, a, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
const usd = (micro, d = 4) => `$${(micro / 1e6).toFixed(d)}`, money = (micro) => `$${(micro / 1e6).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, ada = (n, d = 0) => n.toLocaleString("en-GB", { maximumFractionDigits: d }), many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const say = (text, bad) => { $("note").textContent = text; $("note").className = bad ? "bad" : ""; };
let s = null, shift = 0, side = "buy", touched = false, busy = false, lastBatch = null, view = null;

// ---- the order ticket
const limitNow = () => { const v = Number($("limit").value.replace(/[$,\s]/g, "")); return Number.isFinite(v) ? Math.round(v * 1e6) : 0; }, lotsNow = () => { const v = Number($("lots").value.replace(/[,\s]/g, "")); return Number.isFinite(v) ? v : 0; };
const setLimit = (micro) => { const t = s?.market?.tick ?? 100; $("limit").value = (Math.max(t, Math.round(micro / t) * t) / 1e6).toFixed(4); touched = true; tally(); board(); };
const tally = () => {
  const m = s?.market; document.documentElement.style.setProperty("--side", side === "buy" ? "var(--buy)" : "var(--sell)"); $("limitname").textContent = side === "buy" ? "Highest price you will pay" : "Lowest price you will take"; $("place").textContent = `Place ${side} order`; if (!m) return;
  const lots = lotsNow(), limit = limitNow(), whole = Number.isInteger(lots) && lots >= SMALLEST, step = limit > 0 && limit % m.tick === 0, crosses = side === "buy" ? s.sells[0] && limit >= s.sells[0].price : s.buys[0] && limit <= s.buys[0].price;
  $("sum").replaceChildren(...(!whole ? [`Enter a whole number of ADA, ${SMALLEST} or more.`] : !step ? ["Enter a price in steps of $0.0001."] : [side === "buy" ? "You pay at most " : "You get at least ", el("b", money(limit * lots)), `, plus a ${DEPOSIT / 1e6} ADA deposit that comes back. `, crosses ? "This can trade in the next batch." : "This waits on the book until the price reaches it."]));
  $("place").disabled = busy || !whole || !step;
};
document.querySelectorAll("[name=side]").forEach((r) => { r.onchange = () => { side = r.value; if (!touched) $("limit").value = ""; follow(); tally(); board(); }; });
$("lots").oninput = tally; $("limit").oninput = () => { touched = true; tally(); board(); }; $("up").onclick = () => setLimit(limitNow() + s.market.tick); $("down").onclick = () => setLimit(limitNow() - s.market.tick);
for (const n of [50, 100, 250, 1000]) { const b = el("button", ada(n)); b.type = "button"; b.onclick = () => { $("lots").value = n; tally(); }; $("sizes").append(b); }
// The price that fills the whole amount from the orders waiting now, with a little to spare in case the market moves before the batch. The trader still gets the batch price.
const enough = () => { const buying = side === "buy", want = lotsNow(); let n = 0, price = s.market.last; for (const l of buying ? s.sells : s.buys) { if (l.lots === l.mine) continue; price = l.price; n += l.lots - l.mine; if (n >= want) break; } return price * (buying ? 1.003 : .997); };
for (const [name, price] of [["Trade now", enough], ["Last price", () => s.market.last], ["Hold out", () => s.market.last * (side === "buy" ? .996 : 1.004)]]) { const b = el("button", name); b.type = "button"; b.onclick = () => s?.market && setLimit(price()); $("prices").append(b); }
const follow = () => { if (!touched && s?.market && document.activeElement !== $("limit")) $("limit").value = (s.market.last / 1e6).toFixed(4); };
$("ticket").onsubmit = async (e) => {
  e.preventDefault(); if (busy) return; busy = true; tally(); say("Sending your order."); const order = { kind: "place", side, limit: limitNow(), lots: lotsNow() };
  try { const r = await session.act(order); say(r ? `Order placed: ${side} ${ada(order.lots)} ADA at ${usd(order.limit)} or better.` : ""); await look(); } catch (x) { say(x.message, true); } finally { busy = false; tally(); }
};
const cancel = async (o, b) => { b.disabled = true; b.textContent = "Cancelling"; try { await session.act({ kind: "cancel", ref: o.ref }); say("Order cancelled. Everything in it is back in your wallet."); } catch (x) { say(x.message, true); } await look(); };

// ---- the board: buyers step down, sellers step up, and the price is called where they meet
const board = () => {
  const svg = $("chart"), m = s?.market; if (!m) return; const w = svg.clientWidth || 700, h = svg.clientHeight || 400, left = 6, right = 62, top = 8, foot = 24, call = s.next?.price ?? m.last;
  const all = [...s.buys, ...s.sells].map((l) => l.price), far = Math.max(m.last * .009, ...all.map((p) => Math.abs(p - m.last)).filter((d) => d < m.last * .016)), low = m.last - far * 1.08, high = m.last + far * 1.08, y = (p) => top + (high - p) / (high - low) * (h - top - foot);
  const seen = (l) => l.filter((x) => x.price >= low && x.price <= high), run = (l) => { let n = 0; return seen(l).map((x) => ({ ...x, from: n, to: (n += x.lots) })); }, buys = run(s.buys), sells = run(s.sells), widest = Math.max(100, buys.at(-1)?.to ?? 0, sells.at(-1)?.to ?? 0) * 1.04, x = (n) => left + n / widest * (w - left - right);
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("aria-label", `Buyers want ${ada(buys.at(-1)?.to ?? 0)} ADA and sellers offer ${ada(sells.at(-1)?.to ?? 0)} ADA near ${usd(m.last)}.`); const g = [];
  const gap = [100, 200, 500, 1000, 2000, 5000].find((n) => (high - low) / n < (h > 340 ? 9 : 6)) ?? 10_000; for (let p = Math.ceil(low / gap) * gap; p < high; p += gap) { g.push(draw("line", { x1: left, x2: w - right, y1: y(p), y2: y(p), stroke: "#29557a" })); if (Math.abs(y(p) - y(call)) > 23) g.push(draw("text", { x: w - right + 8, y: y(p) + 4.5 }, usd(p))); }
  const wide = [50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000].find((n) => widest / n < (w > 500 ? 7 : 4)) ?? 50_000; for (let n = wide; n < widest; n += wide) g.push(draw("text", { x: x(n), y: h - 5, "text-anchor": "middle" }, `${ada(n)}${n === wide ? " ADA" : ""}`));
  for (const [list, colour, edge] of [[buys, "#7fd0f5", h - foot], [sells, "#ff9db4", top]]) {
    if (!list.length) continue; let d = `M${left} ${edge}`, line = ""; list.forEach((l, i) => { d += `L${x(l.from)} ${y(l.price)}L${x(l.to)} ${y(l.price)}`; line += `${i ? "L" : "M"}${x(l.from)} ${y(l.price)}L${x(l.to)} ${y(l.price)}`; });
    g.push(draw("path", { d: `${d}L${x(list.at(-1).to)} ${edge}Z`, fill: colour, "fill-opacity": .2 }), draw("path", { d: line, fill: "none", stroke: colour, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    for (const l of list) if (l.mine) g.push(draw("line", { x1: x(l.to - l.mine), x2: x(l.to), y1: y(l.price), y2: y(l.price), stroke: "#fff", "stroke-width": 6 }));
  }
  const mark = limitNow(); if (touched && mark > low && mark < high) g.push(draw("line", { x1: left, x2: w - right, y1: y(mark), y2: y(mark), stroke: "#fff", "stroke-dasharray": "2 6", "stroke-width": 1.5 }));
  // The yellow line is the price about to be called. It fills as the batch comes due.
  const cy = y(call); g.push(draw("line", { x1: left, x2: w - right, y1: cy, y2: cy, stroke: "#ffd447", "stroke-opacity": .35, "stroke-width": 3 }), draw("line", { id: "due", x1: left, x2: left, y1: cy, y2: cy, stroke: "#ffd447", "stroke-width": 4 }), draw("rect", { x: w - right, y: cy - 13, width: right, height: 26, fill: "#ffd447" }), draw("text", { class: "callat", x: w - right / 2, y: cy + 6.5, "text-anchor": "middle" }, usd(call)));
  svg.replaceChildren(...g); view = { low, high, top, foot, h, from: left, to: w - right }; due();
};
const until = () => (s?.market ? Math.max(0, s.market.notBefore - (Date.now() + shift)) : 0);
const due = () => { const l = $("due"); if (l && view) l.setAttribute("x2", view.from + (view.to - view.from) * (1 - Math.min(1, until() / s.market.gap))); };
$("chart").onclick = (e) => { if (!view) return; const r = $("chart").getBoundingClientRect(), t = (e.clientY - r.top - view.top) / (view.h - view.top - view.foot); if (t >= 0 && t <= 1) { setLimit(view.high - t * (view.high - view.low)); say(""); } };

// ---- words and tables
const speak = () => {
  const m = s?.market; if (!m) return; const left = Math.ceil(until() / 1000), when = left > 0 ? `in ${many(left, "second")}` : "now", p = $("say"), n = s.next;
  p.replaceChildren(...(n ? [el("b", `${ada(n.lots)} ADA`), " is ready to trade at ", el("b", usd(n.price)), `. Batch ${ada(m.batch + 1)} settles ${when}.`] : ["No buyer and seller agree yet. The next batch settles as soon as they do."]));
  if (s.trouble) p.append(" The last batch did not go through and is being tried again.");
};
const table = (heads, rows) => el("table", "", el("thead", "", el("tr", "", ...heads.map(([t, c]) => { const h = el("th", t); if (c) h.className = c; h.scope = "col"; return h; }))), el("tbody", "", ...rows));
const cell = (v, c) => { const d = el("td"); if (c) d.className = c; d.append(v); return d; }, clock = (t) => new Date(t).toLocaleTimeString("en-GB"), way = (x) => cell(x === "buy" ? "Buy" : "Sell", x === "buy" ? "b" : "s");
const link = (tx, text) => { if (!/^https:/.test(s.explorer) || !tx) return text; const a = el("a", text); a.href = `${s.explorer}/transaction/${tx}`; a.target = "_blank"; a.rel = "noopener"; return a; };
const STATE = { accepted: "Accepted", block: "In a block", lost: "Dropped" };
const tables = () => {
  $("mine").replaceChildren(s.mine.length ? table([["Side"], ["Limit", "n"], ["Still to trade", "n"], ["Traded so far", "n wide"], ["", "n"]], s.mine.map((o) => { const b = el("button.plain", o.leaving ? "Cancelling" : "Cancel"); b.type = "button"; b.disabled = o.leaving; b.onclick = () => cancel(o, b); return el("tr", "", way(o.side), cell(usd(o.limit), "n"), cell(`${ada(o.lots)} ADA`, "n"), cell(o.got ? (o.side === "buy" ? `${ada(o.got)} ADA bought` : `${money(o.got)} earned`) : "None yet", "n wide"), cell(b, "n")); })) : el("p.empty", "You have no open orders. Set an amount and a price above to place one."));
  $("dealt").hidden = !s.filled.length; $("fills").replaceChildren(...(s.filled.length ? [table([["Batch"], ["Side"], ["Amount", "n"], ["Price", "n"], ["Better than your limit by", "n wide"], ["State", "wide"]], s.filled.slice(0, 8).map((f) => el("tr", "", cell(link(f.tx, ada(f.batch))), way(f.side), cell(`${ada(f.lots)} ADA`, "n"), cell(usd(f.price), "n"), cell(Math.abs(f.limit - f.price) ? money(Math.abs(f.limit - f.price) * f.lots) : "Same price", "n wide"), cell(STATE[f.state], "wide"))))] : []));
  $("batches").replaceChildren(s.trades.length ? table([["Batch"], ["Time", "wide"], ["Price", "n"], ["Traded", "n"], ["Orders", "n wide"], ["Check"], ["State", "wide"]], s.trades.slice(0, 10).map((t) => el("tr", "", cell(link(t.tx, ada(t.batch))), cell(clock(t.at), "wide"), cell(usd(t.price), "n"), cell(t.lots === null ? "Not known" : `${ada(t.lots)} ADA`, "n"), cell(ada(t.orders), "n wide"), cell(t.ok ? "Nobody passed over" : t.passed ? `${many(t.passed, "order")} passed over` : `Fair price was ${usd(t.fair)}`, t.ok ? "" : "bad"), cell(STATE[t.state], "wide")))) : el("p.empty", "No batches yet. The first settles when a buyer and a seller agree on a price."));
  const side = (l, name) => table([[name], ["Amount", "n"]], l.slice(0, 14).map((x) => el("tr", "", cell(usd(x.price), name === "Buyers" ? "b" : "s"), cell(`${ada(x.lots)} ADA`, "n")))); $("levels").replaceChildren(side(s.buys, "Buyers"), side(s.sells, "Sellers"));
};
const history = () => {
  const svg = $("line"), l = [...s.trades].reverse(), w = svg.clientWidth || 800, h = 92; svg.toggleAttribute("hidden", l.length < 3); if (l.length < 3) return; const p = l.map((t) => t.price), lo = Math.min(...p), hi = Math.max(...p), x = (i) => 2 + i / (l.length - 1) * (w - 66), y = (v) => 12 + (hi === lo ? .5 : (hi - v) / (hi - lo)) * (h - 26);
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("aria-label", `Price over the last ${l.length} batches, between ${usd(lo)} and ${usd(hi)}.`); const text = (v) => draw("text", { x: w - 56, y: y(v) + 4.5, "font-size": 13, fill: "#4b6378" }, usd(v));
  svg.replaceChildren(draw("path", { d: l.map((t, i) => (i ? `H${x(i)}V${y(t.price)}` : `M${x(0)} ${y(t.price)}`)).join(""), fill: "none", stroke: "#10283d", "stroke-width": 2 }), draw("circle", { cx: x(l.length - 1), cy: y(p.at(-1)), r: 4.5, fill: "#ffd447", stroke: "#10283d", "stroke-width": 2 }), text(hi), ...(hi === lo ? [] : [text(lo)]));
};
const account = async () => {
  const me = await session.me(), box = $("account"); if (!me) { const b = el("button.plain", "Open a test wallet"); b.onclick = async () => { if (await purse.need()) await look(); }; box.replaceChildren(b); return; }
  const have = s?.purse ?? {}, kids = [el("p", "", `${ada((have[ADA] ?? 0) / 1e6, 1)} ADA`, el("br"), money(have[s?.market?.quote] ?? 0))];
  if (!session.practice) { if ((have[ADA] ?? 0) < DEPOSIT + FEE_ALLOWANCE + 2e6 && s?.gifts) { const g = el("button.plain", "Get test money"); g.onclick = async () => { g.disabled = true; g.textContent = "Sending"; try { await session.gift(); say("Test money has arrived."); } catch (x) { say(x.message, true); } await look(); }; kids.push(g); } const w = el("button.plain", "Wallet"); w.onclick = purse.show; kids.push(w); } box.replaceChildren(...kids);
};
const look = async () => {
  try { const v = await session.state(); if (!v.ready) { $("say").textContent = v.trouble ? "The exchange is having trouble reaching Midgard. Trying again." : "The exchange is starting."; return; } s = v; shift = v.now - Date.now(); } catch (e) { $("say").textContent = e.message; return; }
  const m = s.market; if (lastBatch !== null && m.batch !== lastBatch) { const p = $("price"); p.classList.remove("struck"); void p.offsetWidth; p.classList.add("struck"); } lastBatch = m.batch;
  $("price").textContent = usd(m.last); $("kind").textContent = s.practice ? "Practice market, with pretend traders and pretend money" : "Midgard test network, test money only";
  $("foot").textContent = s.practice ? "Everything here is pretend. The prices, the traders and the money are made up in this page, and nothing is sent anywhere." : "Test money only: it is worth nothing. Some orders come from Callover's own bot, which keeps the book from being empty.";
  follow(); tally(); board(); speak(); tables(); history(); await account();
};
const session = window.CALLOVER?.practice ? await practice() : await live(purse);
await look(); setInterval(() => { if (!document.hidden) void look(); }, 1000); setInterval(() => { due(); speak(); }, 200); addEventListener("resize", () => { board(); if (s) history(); });

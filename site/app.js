import { ada, depthChart, priceChart, usd } from "./charts.js";
import { ADA } from "./core/data.js";
import { DEPOSIT, FEE_ALLOWANCE, RUNGS, SMALLEST, spread } from "./core/exchange.js";
import * as purse from "./purse.js";
import { live, practice } from "./session.js";
import { swapScreen } from "./swap.js";

const $ = (id) => document.getElementById(id), main = document.querySelector("main"), el = (t, text, ...kids) => { const [tag, c] = t.split("."), e = document.createElement(tag); if (c) e.className = c; if (text !== "" && text != null) e.textContent = text; e.append(...kids); return e; };
const money = (micro) => `$${(micro / 1e6).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, BOX = DEPOSIT + FEE_ALLOWANCE;
let s = null, shift = 0, side = "buy", type = "limit", range = "hour", history = null, pick = null, touched = false, scaled = false, busy = false, lastBatch = null, chart = null, priceAt = null, toastEnds = 0;
const complain = (t) => { $("note").textContent = t; }, toast = (t) => { $("toast").textContent = t; clearTimeout(toastEnds); toastEnds = setTimeout(() => { $("toast").textContent = ""; }, 5000); };
/** Rebuilds a part of the page only when it has something new to say, so buttons stay put under a finger. */
const said = new Map(), fill = (id, facts, make) => { const k = JSON.stringify(facts); if (said.get(id) === k) return; said.set(id, k); $(id).replaceChildren(...[make()].flat()); };
const facts = (rows) => rows.map(([k, v, c]) => { const d = el("dd", ""); d.append(v); if (c) d.className = c; return el("div", "", el("dt", k), d); });

// ---- the order ticket
const read = (id) => { const v = Number($(id).value.replace(/[$,\s]/g, "")); return Number.isFinite(v) && v > 0 ? v : 0; }, priceIn = (id) => Math.round(read(id) * 1e6), show = (id, micro) => { const t = s?.market?.tick ?? 100; $(id).value = (Math.max(t, Math.round(micro / t) * t) / 1e6).toFixed(4); };
// A limit that should fill in the next batch: past every order needed, the last price and the price the batch is heading for, with 1% to spare. The trader still gets the batch price.
const enough = () => { const buying = side === "buy", want = read("lots"), others = (buying ? s.sells : s.buys).filter((l) => l.lots > l.mine); if (!others.length) return null; let n = 0, price; for (const l of others) { price = l.price; n += l.lots - l.mine; if (n >= want) break; } const t = s.market.tick, known = [price, s.market.last, s.next?.price ?? price]; return { price: Math.round((buying ? Math.max(...known) * 1.01 : Math.min(...known) * .99) / t) * t, all: n >= want }; };
/** What the ticket asks for: orders to send, or the reason it cannot be sent yet. */
const wanted = () => {
  const lots = read("lots"), t = s.market.tick; if (!Number.isInteger(lots) || lots < SMALLEST) return { why: `Enter a whole number of ADA, ${SMALLEST} or more.` };
  if (type === "now") { const e = enough(); return e ? { orders: [{ limit: e.price, lots }], all: e.all } : { why: `Nobody is ${side === "buy" ? "selling" : "buying"} right now. Use Limit to leave an order waiting.` }; }
  if (type === "limit") { const limit = priceIn("limit"); return limit && limit % t === 0 ? { orders: [{ limit, lots }] } : { why: "Enter a price in steps of $0.0001." }; }
  const from = priceIn("from"), to = priceIn("to"), count = read("count"); if (!Number.isInteger(count) || count < 2 || count > RUNGS) return { why: `Spread it over 2 to ${RUNGS} orders.` }; if (!from || !to || from % t || to % t) return { why: "Enter both prices in steps of $0.0001." };
  if (Math.abs(to - from) < t * (count - 1)) return { why: "Those prices are too close together for that many orders." }; if (lots < count * SMALLEST) return { why: `${count} orders need at least ${count * SMALLEST} ADA in all.` }; return { orders: spread({ from, to, count, lots, tick: t }) };
};
const ABOUT = { now: { buy: "Buys in the next batch, at its price.", sell: "Sells in the next batch, at its price." }, limit: { buy: "Waits until the price is at or below yours.", sell: "Waits until the price is at or above yours." }, scale: { buy: "Splits your order into equal parts, each at a lower price.", sell: "Splits your order into equal parts, each at a higher price." } };
const tally = () => {
  document.documentElement.style.setProperty("--side", `var(--${side})`); $("ticket").dataset.type = type; $("about").textContent = ABOUT[type][side]; $("limitname").textContent = side === "buy" ? "Highest price" : "Lowest price"; for (const b of $("types").children) b.setAttribute("aria-pressed", b.dataset.type === type); if (!s?.market) return;
  const w = wanted(), o = w.orders, have = s.purse ?? {}, n = o?.length ?? 1; $("place").disabled = busy || !o; $("place").textContent = busy ? "Sending" : n > 1 ? `Place ${n} ${side} orders` : type === "now" ? `${side === "buy" ? "Buy" : "Sell"} ${o ? `${ada(o[0].lots)} ` : ""}ADA` : `Place ${side} order`;
  const total = o?.reduce((t, x) => t + x.limit * x.lots, 0), best = side === "buy" ? s.sells[0]?.price : s.buys[0]?.price, now = o && best && o.some((x) => (side === "buy" ? x.limit >= best : x.limit <= best));
  $("sum").replaceChildren(...facts([["Available", side === "buy" ? money(have[s.market.quote] ?? 0) : `${ada((have[ADA] ?? 0) / 1e6, 1)} ADA`], ...(o ? [[side === "buy" ? "You pay at most" : "You get at least", money(total)], ...(n > 1 ? [["Each order", `${ada(o.at(-1).lots)} ADA`]] : type === "now" ? [[side === "buy" ? "Highest price" : "Lowest price", usd(o[0].limit)]] : []), ["Deposit, returned to you", `${ada(n * DEPOSIT / 1e6)} ADA`], ["Trades", w.all === false ? "Part now, the rest waits" : now ? (n > 1 ? "Some in the next batch" : "Next batch") : "When the price gets there"]] : [["", w.why]])]));
};
const follow = () => { if (!s?.market) return; const m = s.market.last; if (!touched && document.activeElement !== $("limit")) show("limit", m); if (!scaled) { show("from", m * (side === "buy" ? .998 : 1.002)); show("to", m * (side === "buy" ? .985 : 1.015)); } };
const changed = () => { complain(""); tally(); if (main.dataset.view === "depth") pictures(); }, setSide = (v) => { side = v; document.querySelector(`[name=side][value=${v}]`).checked = true; touched = scaled = false; follow(); changed(); }, setType = (v) => { type = v; follow(); changed(); };
const setPrice = (p) => { if (type === "scale") { scaled = true; show("from", p); } else { if (type === "now") setType("limit"); touched = true; show("limit", p); } changed(); };
document.querySelectorAll("[name=side]").forEach((r) => { r.onchange = () => setSide(r.value); }); $("types").onclick = (e) => e.target.dataset.type && setType(e.target.dataset.type);
$("lots").oninput = $("count").oninput = changed; $("limit").oninput = () => { touched = true; changed(); }; $("from").oninput = $("to").oninput = () => { scaled = true; changed(); }; $("up").onclick = () => setPrice(priceIn("limit") + s.market.tick); $("down").onclick = () => setPrice(priceIn("limit") - s.market.tick);
for (const [id, by] of [["more", 1], ["fewer", -1]]) $(id).onclick = () => { $("count").value = Math.min(RUNGS, Math.max(2, (read("count") || 2) + by)); changed(); };
$("shares").onclick = (e) => {
  const part = Number(e.target.dataset.share) / 100; if (!part || !s?.market) return; const have = s.purse ?? {}, n = type === "scale" ? Math.max(1, read("count")) : 1, spare = (have[ADA] ?? 0) - n * BOX - 1e6, list = side === "buy" && type === "scale" ? spread({ from: priceIn("from"), to: priceIn("to"), count: n > 1 ? n : 2, lots: 0, tick: s.market.tick }).map((o) => o.limit) : null;
  const all = side === "sell" ? spare / 1e6 : spare < 0 ? 0 : (have[s.market.quote] ?? 0) / (list ? Math.max(...list) : type === "now" ? enough()?.price ?? s.market.last * 1.003 : priceIn("limit") || s.market.last); $("lots").value = Math.max(0, Math.floor(all * part)); changed(); if (all < SMALLEST) complain(side === "sell" || spare < 0 ? "You need more ADA: each order also holds a 3 ADA deposit." : "You need more dollars for this.");
};
const sheet = (up) => { $("ticket").classList.toggle("up", up); if (!up) complain(""); }; $("act").onclick = (e) => { if (e.target.dataset.side) { setSide(e.target.dataset.side); sheet(true); } }; $("shut").onclick = $("shade").onclick = () => sheet(false); addEventListener("keydown", (e) => e.key === "Escape" && sheet(false));
$("ticket").onsubmit = async (e) => {
  e.preventDefault(); const w = s?.market && wanted(); if (busy || !w?.orders) return; busy = true; complain(""); tally(); const total = w.orders.reduce((n, o) => n + o.lots, 0);
  try { const r = await session.act({ kind: "place", side, orders: w.orders }); if (r) { toast(`Accepted in ${secs(r.took)}. ` + (w.orders.length > 1 ? `${w.orders.length} ${side} orders for ${ada(total)} ADA` : `${side === "buy" ? "Buy" : "Sell"} ${ada(total)} ADA at ${usd(w.orders[0].limit)} or better`)); sheet(false); more("open"); } await look(); } catch (x) { complain(x.message); } finally { busy = false; tally(); }
};
// A batch can fill or change an order while its cancellation is on the way. Then this looks again and cancels what is left of it.
const cancel = async (list, b) => {
  const all = b.id === "all", same = (o) => all || list.some((x) => x.side === o.side && x.limit === o.limit); let left = list, trouble = null; b.disabled = true; b.textContent = "Cancelling";
  for (let i = 0; i < 5 && left.length; i++) { trouble = null; try { const r = await session.act({ kind: "cancel", refs: left.map((o) => o.ref) }); if (r) toast(`Cancelled ${many(left.length, "order")} in ${secs(r.took)}. Everything is back in your wallet`); break; } catch (e) { trouble = e.message; await look(); left = s ? s.mine.filter((o) => same(o) && !o.leaving).slice(0, all ? undefined : 1) : []; } }
  if (!left.length) toast("Filled before it could be cancelled"); else if (trouble) toast(trouble); said.delete("open"); b.disabled = false; b.textContent = all ? "Cancel all" : "Cancel"; await look();
};

// ---- charts
const pictures = () => {
  if (!s?.market) return; const v = main.dataset.view; if (v === "depth") priceAt = depthChart($("depth"), s, side && (touched || scaled) && type !== "now" ? (type === "scale" ? wanted().orders?.map((o) => o.limit) ?? [] : [priceIn("limit")]) : []);
  if (v === "price" && history) { chart = priceChart($("candles"), history, s.market.last, pick); const r = chart.shown.find((x) => x[0] === pick) ?? chart.shown.at(-1), t = r && new Date(r[0] * history.step * 60_000); $("read").replaceChildren(...(r ? [[t.toLocaleString("en-GB", { ...(range === "hour" ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" }), ""], ["Open", usd(r[1])], ["High", usd(r[2])], ["Low", usd(r[3])], ["Close", usd(r[4])], ["Traded", `${ada(r[5])} ADA`]].flatMap(([k, b]) => [el("span", `${k} `, el("b", b)), " "]) : ["The chart starts with the first trade."])); }
  if (v === "depth") $("read").textContent = "Buyers in blue, sellers in pink. Tap to set your price.";
};
const loadChart = async () => { history = await session.candles(range).catch(() => history); pictures(); }, press = (box, k, v) => box.querySelectorAll(`[data-${k}]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset[k] === v));
const more = (v) => { main.dataset.more = v; press($("mores"), "more", v); }, view = (v) => { main.dataset.view = v; press($("views"), "view", v); pictures(); ladder(); };
$("views").onclick = (e) => { const { view: v, range: r } = e.target.dataset; if (v) view(v); if (r) { range = r; pick = null; press($("ranges"), "range", r); void loadChart(); } }; $("mores").onclick = (e) => { if (e.target.dataset.more) more(e.target.dataset.more); };
$("candles").onpointermove = $("candles").onpointerdown = (e) => { if (!chart) return; const p = chart.slotAt(e.clientX - $("candles").getBoundingClientRect().left); if (p !== pick) { pick = p; pictures(); } }; $("candles").onpointerleave = () => { pick = null; pictures(); };
$("candles").onkeydown = (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by || !chart?.shown.length) return; e.preventDefault(); const l = chart.shown.map((r) => r[0]), i = pick === null ? l.length - 1 : l.indexOf(pick); pick = l[Math.min(l.length - 1, Math.max(0, i + by))]; pictures(); };
$("depth").onclick = (e) => { const p = priceAt?.(e.clientY - $("depth").getBoundingClientRect().top); if (p) { setPrice(p); if (matchMedia("(max-width:759px)").matches) sheet(true); } };

// ---- the book, with the next batch in the middle of it
const ladder = () => {
  if (!s?.market) return; const box = (id, list, up) => { const e = $(id), row = matchMedia("(max-width:759px)").matches ? 27 : 23, room = e.clientHeight && getComputedStyle(e).flexGrow === "1" ? Math.floor(e.clientHeight / row) : 7; let n = 0; const l = list.slice(0, room).map((x) => ({ ...x, total: (n += x.lots) })); while (e.children.length > l.length) e.lastChild.remove(); while (e.children.length < l.length) { const b = el("button.row", "", el("span"), el("span"), el("span")); b.type = "button"; b.onclick = () => { setPrice(Number(b.dataset.price)); if (matchMedia("(max-width:759px)").matches) sheet(true); }; e.append(b); } return [e, up ? l.reverse() : l, n]; };
  const a = box("asks", s.sells, true), b = box("bids", s.buys), most = Math.max(a[2], b[2], 1); for (const [e, l] of [a, b]) l.forEach((x, i) => { const r = e.children[i]; r.dataset.price = x.price; r.style.setProperty("--w", `${x.total / most * 100}%`); r.classList.toggle("mine", x.mine > 0); [(x.price / 1e6).toFixed(4), ada(x.lots), ada(x.total)].forEach((t, j) => { if (r.children[j].textContent !== t) r.children[j].textContent = t; }); });
};
const secs = (ms) => `${(ms / 1000).toFixed(1)}s`, ago = (ms) => { const n = Math.floor(ms / 1000); return n < 60 ? `${n}s ago` : n < 3600 ? `${Math.floor(n / 60)}m ago` : n < 86_400 ? `${Math.floor(n / 3600)}h ago` : `${Math.floor(n / 86_400)}d ago`; };
const say = (text, time = "", lit = false) => document.querySelectorAll(".call").forEach((c) => { const [t, b] = c.children; if (t.textContent !== text) t.textContent = text; if (b.textContent !== time) b.textContent = time; if (lit) { c.classList.remove("new"); void c.offsetWidth; c.classList.add("new"); } });
/** The latest batch and how long it took to be accepted. It lights up with each new one. */
const speak = (lit) => { const m = s?.market, t = s?.trades[0]; if (!m) return; const old = t ? Date.now() + shift - t.at : 0; if (s.trouble) say("The last batch is being tried again"); else if (!t) say("Waiting for a buyer and a seller to agree"); else say(`${t.lots === null ? "Batch settled" : `${ada(t.lots)} ADA settled`} at ${usd(t.price)}`, old < 8000 && t.took ? secs(t.took) : old < 3000 ? "Just now" : ago(old), lit); };
const middle = (l) => { const v = l.filter((x) => x > 0).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };

// ---- orders and history
const table = (heads, rows) => el("table", "", el("thead", "", el("tr", "", ...heads.map(([t, c]) => { const h = el("th", t); if (c) h.className = c; h.scope = "col"; if (t instanceof Node) h.replaceChildren(t); return h; }))), el("tbody", "", ...rows)), cell = (v, c) => { const d = el("td"); if (c) d.className = c; d.append(v); return d; }, way = (x) => cell(x === "buy" ? "Buy" : "Sell", x === "buy" ? "b" : "s");
const link = (tx, text) => { if (!/^https:/.test(s.explorer) || !tx) return text; const a = el("a", text); a.href = `${s.explorer}/transaction/${tx}`; a.target = "_blank"; a.rel = "noopener"; return a; }, STATE = { accepted: "Accepted", block: "In a block", lost: "Dropped" }, clock = (t) => new Date(t).toLocaleTimeString("en-GB");
const cancelAll = () => { const b = el("button.link", "Cancel all"); b.type = "button"; b.id = "all"; b.onclick = () => cancel(s.mine.filter((o) => !o.leaving), b); return b; };
const tables = () => {
  document.querySelector('[data-more="open"]:not(main)').textContent = s.mine.length ? `Open orders (${s.mine.length})` : "Open orders";
  fill("open", s.mine, () => (s.mine.length ? table([["Side"], ["Price", "n"], ["To trade", "n"], ["Traded", "n hide"], [s.mine.length > 1 ? cancelAll() : "", "n"]], s.mine.map((o) => { const b = el("button.link", o.leaving ? "Cancelling" : "Cancel"); b.type = "button"; b.disabled = o.leaving; b.onclick = () => cancel([o], b); return el("tr", "", way(o.side), cell(usd(o.limit), "n"), cell(`${ada(o.lots)} ADA`, "n"), cell(o.got ? (o.side === "buy" ? `${ada(o.got)} ADA bought` : `${money(o.got)} earned`) : "None yet", "n hide"), cell(b, "n")); })) : el("p.empty", "No open orders.")));
  fill("trades", s.filled, () => (s.filled.length ? table([["Batch", "hide"], ["Side"], ["Amount", "n"], ["Price", "n"], ["Saved on your limit", "n hide"], ["State", "n"]], s.filled.map((f) => el("tr", "", cell(link(f.tx, ada(f.batch)), "hide"), way(f.side), cell(`${ada(f.lots)} ADA`, "n"), cell(usd(f.price), "n"), cell(money(Math.abs(f.limit - f.price) * f.lots), "n hide"), cell(STATE[f.state], "n")))) : el("p.empty", "No trades yet.")));
  const l = s.trades.slice(0, 30); fill("batches", l, () => (l.length ? table([["Batch"], ["Time", "hide"], ["Price", "n"], ["Traded", "n"], ["Orders", "n hide"], ["Fairness check"], ["Accepted in", "n hide"], ["State", "n hide"]], l.map((t) => el("tr", "", cell(link(t.tx, ada(t.batch))), cell(clock(t.at), "hide"), cell(usd(t.price), "n"), cell(t.lots === null ? "Not known" : `${ada(t.lots)} ADA`, "n"), cell(ada(t.orders), "n hide"), cell(t.ok ? "Nobody passed over" : t.passed ? `${many(t.passed, "order")} passed over` : `Fair price was ${usd(t.fair)}`, t.ok ? "" : "bad"), cell(t.took ? secs(t.took) : "", "n hide"), cell(STATE[t.state], "n hide")))) : el("p.empty", "No batches yet.")));
};
const account = async () => {
  const me = await session.me(), have = s?.purse ?? {}, low = !session.practice && me && (have[ADA] ?? 0) < BOX + 2e6 && s?.gifts;
  fill("account", [me, have, low], () => { if (!me) { const b = el("button.plain", "Open a test wallet"); b.onclick = async () => { if (await purse.need()) await look(); }; return b; }
    const kids = [el("b", `${ada((have[ADA] ?? 0) / 1e6, 1)} ADA`), el("b", money(have[s?.market?.quote] ?? 0))]; if (low) { const g = el("button.plain", "Get test money"); g.onclick = async () => { g.disabled = true; g.textContent = "Sending"; try { await session.gift(); toast("Test money has arrived"); } catch (x) { toast(x.message); } said.delete("account"); await look(); }; kids.push(g); } if (!session.practice) { const w = el("button.plain", "Wallet"); w.onclick = purse.show; kids.push(w); } return kids; });
};
const look = async () => {
  try { const v = await session.state(); if (!v.ready) { say(v.trouble ? "The exchange is having trouble reaching Midgard. Trying again." : "The exchange is starting"); s = null; return; } s = v; shift = v.now - Date.now(); } catch (e) { s = null; say(e.message); return; }
  const m = s.market, d = s.day, fresh = m.batch !== lastBatch; if (fresh && lastBatch !== null) { const p = $("price"); p.classList.remove("struck"); void p.offsetWidth; p.classList.add("struck"); } lastBatch = m.batch; $("price").textContent = usd(m.last);
  const move = d ? (m.last - d.from) / d.from * 100 : 0; const quick = middle(s.trades.slice(0, 30).map((t) => t.took)); fill("stats", [d, m.last, quick], () => facts([[d?.whole ? "24h change" : "Since opening", `${move < 0 ? "−" : "+"}${Math.abs(move).toFixed(2)}%`, move < 0 ? "dn" : "up"], ["High", usd(d?.high ?? m.last)], ["Low", usd(d?.low ?? m.last)], ["Traded", `${ada(d?.lots ?? 0)} ADA`], ...(quick ? [["Accepted in", secs(quick)]] : [])]));
  $("foot").textContent = s.practice ? "Everything here is pretend. The prices, the traders and the money are made up in this page, and nothing is sent anywhere. Even the waiting is an imitation of Midgard's usual second." : "Test money only: it is worth nothing. Some orders come from Callover's own bot, which keeps the book from being empty.";
  if (fresh || !history) await loadChart(); else if (main.dataset.view === "depth") pictures(); follow(); tally(); ladder(); speak(fresh); tables(); await account();
};
const session = window.CALLOVER?.practice ? await practice() : await live(purse);
const swaps = swapScreen({ session, toast, secs, account: () => said.delete("account") }), go = (v) => { const swap = v === "swap"; $("swap").hidden = !swap; main.hidden = swap; sheet(false); press($("places"), "place", swap ? "swap" : "trade"); if (swap) void swaps.look(); else { pictures(); ladder(); } };
$("places").onclick = (e) => { const v = e.target.dataset.place; if (v) { try { history_(v); } catch { /* the page still changes */ } go(v); } }; const history_ = (v) => { location.hash = v; }; addEventListener("hashchange", () => go(location.hash.slice(1)));
press($("ranges"), "range", range); more("open"); go(location.hash.slice(1)); view("price"); tally(); await look(); setInterval(() => { if (!document.hidden) { void look(); if (!$("swap").hidden) void swaps.look(); } }, 700); setInterval(() => speak(false), 1000); addEventListener("resize", () => { pictures(); ladder(); });

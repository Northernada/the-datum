// The Wire, on the front page. It asks for the feed every few seconds while someone is looking.
const P = window.PAPER || {}, box = document.getElementById("wire"), $ = (q) => box.querySelector(q);
const el = (t, cls, text, ...kids) => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; e.append(...kids); return e; };
const ask = typeof P.wire === "function" ? P.wire : (async () => { const r = await fetch(`${P.mint.replace(/\/$/, "")}/api/wire`); if (!r.ok) throw new Error(); return r.json(); });
const when = (at) => { const d = new Date(at * 1000), today = d.toDateString() === new Date().toDateString(), time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); return today ? time : `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}`; };
const NAMES = { governance: "Governance", software: "Software", network: "Network", paper: "The Datum", arts: "The Arts" };
let newest = 0, open = false, last = "";
const row = (i, explorer, fresh) => {
  const words = el("p", "", i.text), link = (href, text) => { const a = el("a", "", text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };
  if (/^https:\/\//.test(i.link || "")) words.append(" ", link(i.link, "See it"));
  const state = i.block ? "In a block" : i.ms ? `Accepted in ${(i.ms / 1000).toFixed(1)} seconds` : i.tx ? "Accepted" : "", mark = el("p", `state${i.block ? " done" : ""}`);
  if (state) mark.append(/^https:/.test(explorer || "") && i.tx ? link(`${explorer}/transaction/${i.tx}`, state) : state);
  const li = el("li", fresh ? "new" : "", "", el("p", "when", "", el("b", "", when(i.at)), ` ${NAMES[i.kind] || ""}`), words, mark); return li;
};
const draw = ({ items, explorer }) => {
  const key = JSON.stringify([items, open]); if (key === last) return; last = key;
  box.hidden = !items.length; if (!items.length) return; const first = newest === 0;
  $("ol").replaceChildren(...items.slice(0, open ? 12 : 3).map((i) => row(i, explorer, !first && i.n > newest)));
  if (!first && items[0].n > newest) $("[role=status]").textContent = `New on The Wire: ${items[0].text}`;
  newest = Math.max(newest, items[0].n); $("button").hidden = items.length <= 3; $("button").textContent = open ? "Show fewer" : "Show earlier updates"; $("button").setAttribute("aria-expanded", open);
};
let feed = null; const look = async () => { if (!document.hidden) { try { draw(feed = await ask()); } catch { /* the desk is out of reach: keep what is there */ } } setTimeout(look, 4000); };
$("button").onclick = () => { open = !open; if (feed) draw(feed); };
document.addEventListener("visibilitychange", () => { if (!document.hidden && feed) draw(feed); });
look();

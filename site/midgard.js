// The reader's Midgard wallet and the gallery. The wallet lives in this browser and
// never leaves it: the paper only ever sees an address and a finished signature.
import { entropyFrom, makeWallet, phraseFrom, signerFrom, toHex } from "./wallet.js";

const KEY = "the-datum-wallet", P = window.PAPER || {};
const el = (t, text, ...kids) => { const [tag, ...c] = t.split("."), e = document.createElement(tag); if (c.length) e.className = c.join(" "); if (text) e.textContent = text; e.append(...kids); return e; };
const button = (text, run, plain) => { const b = el(plain ? "button.plain" : "button", text); b.type = "button"; b.onclick = () => run(b); return b; };
const saved = () => { try { const h = localStorage.getItem(KEY); return /^[0-9a-f]{64}$/.test(h || "") ? Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16)) : null; } catch { return null; } };
const keep = (e) => { try { localStorage.setItem(KEY, toHex(e)); } catch { /* it still works until the page is closed */ } };
let mine = null;
export const open = async () => { const e = mine ? null : saved(); if (e) mine = { ...await signerFrom(e), entropy: e }; return mine; };
export const forget = () => { mine = null; try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };

export const call = async (path, body) => {
  let r; try { r = await fetch(P.mint.replace(/\/$/, "") + path, body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); } catch { throw new Error("Midgard's desk cannot be reached. Try again in a minute."); }
  const v = await r.json(); if (v.error) throw Object.assign(new Error(v.error), { short: v.short }); return v;
};
/** Gives back the reader's wallet, opening a window to make or restore one if there is none. */
export const wallet = async () => (await open()) || new Promise((done) => {
  const box = el("dialog.walletbox"), page = (...x) => { box.replaceChildren(...x); (box.querySelector("input,textarea,button") || box).focus(); };
  const end = (w) => { box.close(); box.remove(); done(w); }, cancel = () => button("Cancel", () => end(null), true);
  const use = async (entropy) => { mine = { ...await signerFrom(entropy), entropy }; keep(entropy); end(mine); window.dispatchEvent(new CustomEvent("datum-wallet", { detail: mine.address })); };
  const start = () => page(el("h3", "Your Midgard wallet"), el("p", "It is made in this browser, and it is only for test ADA. Never send real ADA to it."),
    button("Make me a wallet", async (b) => { b.disabled = true; try { words(await makeWallet()); } catch { page(el("p", "This browser cannot make a wallet. Try an up-to-date one."), cancel()); } }), button("I have 24 words", restore, true), cancel());
  const words = (w) => page(el("h3", "These 24 words are your wallet"), el("p", "Write them down in order and keep them private. They are the only way to get it back on another device."), el("ol.words", "", ...w.words.map((x, i) => el("li", "", el("b", String(i + 1)), x))), button("I have written them down", () => check(w)), cancel());
  const check = (w) => { const n = crypto.getRandomValues(new Uint8Array(1))[0] % 24, i = el("input"), no = el("p"), f = el("form", "", el("label", `To check, type word number ${n + 1}`, i), no); i.autocomplete = "off"; i.autocapitalize = "none"; i.spellcheck = false; const go = el("button", "Use this wallet"); f.append(go, cancel()); f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim().toLowerCase() === w.words[n]) use(w.entropy); else no.textContent = "That is not the right word. Check what you wrote down."; }; page(f); };
  const restore = () => { const t = el("textarea"), no = el("p"), f = el("form", "", el("label", "Type the 24 words of a wallet this paper made for you. Never type words from a wallet that holds real ADA.", t), no); t.rows = 5; t.autocapitalize = "none"; t.spellcheck = false; t.autocomplete = "off"; f.append(el("button", "Open my wallet"), cancel()); f.onsubmit = async (e) => { e.preventDefault(); const x = await entropyFrom(t.value.trim().toLowerCase().split(/\s+/)); if (x) use(x); else no.textContent = "Those are not 24 words from a wallet. Check the spelling and the order."; }; page(f); };
  box.oncancel = (e) => { e.preventDefault(); end(null); }; document.body.append(box); start(); box.showModal();
});

export const signAndSend = async (request) => { const w = await wallet(); if (!w) return null; const { id } = await call("/api/prepare", { ...request, address: w.address }); return call("/api/finish", { id, ...(await w.sign(id)) }); };
const NAMES = { cover: "The front page", governance: "Governance", cabal: "The Cabal", gallery: "The Arts", figures: "The Figures", guest: "Guest Feature", back: "The Back Page" };
export const titleOf = (d) => d.set ? d.title : `${NAMES[d.part]}, No. ${d.number}`;
export const labelOf = (d) => d.set ? `${d.title}, ${d.when}` : `${titleOf(d)}, copy ${d.copy}`;
// A set's pictures are drawn by the program kept beside them on Midgard. It runs in a sealed frame:
// no network, and no way to reach this page or the reader's wallet. Only a finished picture comes out.
// Phones allow little memory for drawing, so each canvas is emptied as soon as its picture is done.
const programs = new Map(), pictures = new Map(), asked = new Map(); let sealed, asks = 0;
const studio = () => sealed ??= new Promise((ready) => {
  const f = el("iframe"); f.setAttribute("sandbox", "allow-scripts"); f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.style.cssText = "position:fixed;width:1px;height:1px;left:0;bottom:0;border:0;opacity:0;pointer-events:none";
  f.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'"><script>onmessage=(e)=>{const {id,program,n}=e.data;const used=[],make=document.createElement.bind(document);document.createElement=(t)=>{const e=make(t);if(t==="canvas")used.push(e);return e};try{(0,eval)(program);const c=document.createElement("canvas"),s=document.createElement("canvas");DRAW(c,n);s.width=800;s.height=Math.round(800*c.height/c.width);const x=s.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(c,0,0,s.width,s.height);parent.postMessage({id,picture:s.toDataURL("image/jpeg",.92)},"*")}catch(x){parent.postMessage({id},"*")}for(const u of used)u.width=u.height=0;document.createElement=make}<\/script>`;
  addEventListener("message", (e) => { if (e.source !== f.contentWindow) return; const p = String(e.data?.picture ?? ""), done = asked.get(e.data?.id); asked.delete(e.data?.id); done?.(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) ? p : null); });
  f.onload = () => ready(f.contentWindow); document.body.append(f);
});
const drawSet = (d) => {
  const i = el("img"), k = `${d.set}/${d.n}`; i.alt = d.alt; i.className = "tall";
  if (!programs.has(d.set)) programs.set(d.set, call(`/api/art?set=${encodeURIComponent(d.set)}`));
  if (!pictures.has(k)) pictures.set(k, Promise.all([studio(), programs.get(d.set)]).then(([w, { program }]) => new Promise((done) => { const id = ++asks; asked.set(id, done); w.postMessage({ id, program, n: d.n }, "*"); })));
  pictures.get(k).then((p) => { if (p) i.src = p; }, () => { programs.delete(d.set); pictures.delete(k); }); return i;
};
/** Draws one of the paper's own pieces: from its seed, or by its program. */
export const draw = (d) => { if (d.set) return drawSet(d); const c = el("canvas"); c.setAttribute("role", "img"); c.setAttribute("aria-label", titleOf(d)); if (d.part === "cover") printCover(c, d.shapes, DATUM_ART.cover(d.seed)); else { const s = el("canvas"); s.width = 2000; s.height = 500; DATUM_ART.draw(s.getContext("2d", { willReadFrequently: true }), d.part, d.seed); const p = el("canvas"); DATUM_ART.print(p, s); c.width = c.height = 500; c.getContext("2d").drawImage(p, 750, 0, 500, 500, 0, 0, 500, 500); s.width = s.height = p.width = p.height = 0; } return c; };
export const approvedArt = async () => { try { const a = await (await fetch("gallery/approved.json")).json(); return Object.fromEntries(Object.entries(a).filter(([, x]) => /^[0-9a-f]{32}\.(png|jpg|webp|gif)$/.test(x.image))); } catch { return {}; } };
export const ada = (lovelace) => (lovelace / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 2 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A whole issue read back from Midgard: from this reader's copy, or the paper's own record. */
export const paperFrom = async (kind, id) => { const w = kind === "mine" ? await open() : null; return call(kind === "mine" ? `/api/paper?unit=${encodeURIComponent(id)}${w ? `&address=${w.address}` : ""}` : `/api/paper?date=${encodeURIComponent(id)}`); };
/** Everything the wallet holds: its pictures, its Datum and its address. */
export const showWallet = async () => {
  const w = await open(); if (!w) return;
  const box = el("dialog.walletbox.mywallet"), body = el("div", "Looking on Midgard…"), end = () => { box.close(); box.remove(); };
  box.setAttribute("aria-label", "Your Midgard wallet"); box.append(el("h3", "Your Midgard wallet"), body, button("Close", end)); box.oncancel = (e) => { e.preventDefault(); end(); };
  document.body.append(box); box.showModal();
  let p; try { p = await call(`/api/purse?address=${w.address}`); } catch (e) { body.textContent = e.message; return; }
  const ours = p.units.filter((u) => u.datum), others = p.units.length - ours.length, address = el("input"), copy = button("Copy address", async () => { address.select(); try { await navigator.clipboard.writeText(w.address); copy.textContent = "Copied"; } catch { copy.textContent = "Press copy on your keyboard"; } });
  address.readOnly = true; address.value = w.address; address.setAttribute("aria-label", "Your address"); address.onfocus = () => address.select();
  const coin = el("img"); coin.src = "datum.svg"; coin.alt = ""; coin.width = coin.height = 44;
  const words = el("div", "", button("Show my 24 words", async () => { const list = await phraseFrom(w.entropy); words.replaceChildren(el("p", "Keep these private. Anyone who has them has your wallet."), el("ol.words", "", ...list.map((x, i) => el("li", "", el("b", String(i + 1)), x)))); }, true));
  body.replaceChildren(el("p", `${ada(p.ada * 1e6)} test ADA to spend`), el("div.coins", "", coin, el("p", p.tokens === 1 ? "1 Datum, the paper’s token" : `${p.tokens} Datum, the paper’s token`)),
    ...(ours.length ? [el("div.owned", "", ...ours.map((u) => el("figure", "", el("div.frame", "", draw(u.datum)), el("figcaption", labelOf(u.datum)), ...(p.reads && u.datum.part === "cover" ? [button("Read the paper", () => { end(); location.hash = `mine/${u.unit}`; })] : []))))] : [el("p", "No pictures yet. Mint an issue and you get seven.")]),
    ...(others ? [el("p.meta", `And ${others} from elsewhere on Midgard.`)] : []), el("p", "Your address, which is safe to share:"), address, copy, words);
  const { explorer } = await call("/api/gallery").catch(() => ({}));
  if (/^https:/.test(explorer || "")) { const a = el("a", "See it on Midgard's explorer"); a.href = `${explorer}/address/${w.address}`; a.target = "_blank"; a.rel = "noopener"; copy.after(el("p", "", a)); }
};

/** The line that shows the wallet: its balance, and starter ADA if it has none. */
export const purseLine = async (box, say, changed) => {
  const w = await open();
  if (!w) { box.replaceChildren(button("Open a Midgard wallet", async () => { if (await wallet()) changed(); })); return null; }
  const p = await call(`/api/purse?address=${w.address}`), out = [el("p.meta", `Your wallet: ${ada(p.ada * 1e6)} test ADA${p.tokens ? ` and ${p.tokens} Datum` : ""}`)];
  if (p.starter) out.push(button(`Get ${p.starter} test ADA, free`, async (b) => { b.disabled = true; say("Sending your starter ADA…"); try { await call("/api/start", { address: w.address }); say(`${p.starter} test ADA is in your wallet.`); changed(); window.dispatchEvent(new Event("datum-purse")); } catch (e) { say(e.message); b.disabled = false; } }));
  out.push(button("See my wallet", showWallet));
  box.replaceChildren(...out); return p;
};

export const gallery = async ({ wall, say, empty }) => {
  const approved = await approvedArt(); let me = null, explorer = "";
  const act = async (b, item) => { b.disabled = true; say("Signing in your browser…"); try { const r = await signAndSend({ kind: "buy", ref: item.ref, price: item.price }); if (!r) { say(""); b.disabled = false; return; } say("Sent to Midgard. Waiting for it to settle…"); for (let i = 0; i < 40; i++) { await wait(1500); const { items } = await call("/api/gallery").catch(() => ({ items: [item] })); if (!items.some((x) => x.ref === item.ref)) { say("It is yours. The seller has been paid."); window.dispatchEvent(new Event("datum-wallet")); return; } } say("Midgard is slow just now. Look again in a few minutes."); } catch (e) { say(e.message); b.disabled = false; } };
  const card = (x) => { const a = approved[x.unit], f = el("div.frame"); if (x.datum) f.append(draw(x.datum)); else { const i = el("img"); i.src = `gallery/${a.image}`; i.alt = a.alt; i.loading = "lazy"; f.append(i); } const own = me && x.seller === me.address, b = button(own ? "Yours" : "Buy", (q) => act(q, x)); b.disabled = Boolean(own);
    return el("article.piece", "", f, el("h3", x.datum ? titleOf(x.datum) : a.name), el("p.meta", x.datum ? x.datum.set ? `${x.datum.when}. One of one, made and sold by The Datum` : `From The Datum, copy ${x.datum.copy}` : a.by ? `Credited to ${a.by}` : `Policy ${x.unit.slice(0, 8)}…${x.unit.slice(48, 56)}`), el("p.price", `${ada(x.price)} test ADA`), ...(x.datum?.set && /^https:/.test(explorer) ? [source(x.datum.tx)] : []), b); };
  const source = (tx) => { const a = el("a", "Drawn from Midgard"); a.href = `${explorer}/transaction/${tx}`; a.target = "_blank"; a.rel = "noopener"; return el("p.meta", "", a); };
  const show = async () => { me = await open(); const { items, explorer: at } = await call("/api/gallery"); explorer = at || ""; const seen = items.filter((x) => x.datum || approved[x.unit]).sort((a, b) => (a.datum?.set ? a.datum.n : 99) - (b.datum?.set ? b.datum.n : 99)).slice(0, 60); wall.replaceChildren(seen.length ? el(`div.cols.c4${seen.length === 5 ? ".five" : ""}`, "", ...seen.map(card)) : empty()); };
  window.addEventListener("datum-wallet", () => show().catch(() => {}));
  await show().catch((e) => { say(e.message); wall.replaceChildren(empty()); });
};

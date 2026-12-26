// Draws an issue's front page as one picture: the masthead, the headline, the picture and the
// whole lead story. This is what the front-page NFT shows. It needs cover.js and art-1.js.
const W = 1200, H = 1680, M = 56, INK = "#17161a", PAPER = "#efeee9", SOFT = "#55535a";
const FONTS = { mast: "Masthead", head: "Headline", text: "Text" }, faces = () => Promise.all([`20px Masthead`, `700 20px Headline`, `20px Text`, `italic 20px Text`, `700 20px Text`].map((f) => document.fonts.load(f))).catch(() => {});
const wrap = (c, words, width, first = 0) => { const out = []; let line = [], room = width - first; for (const w of words.split(/\s+/).filter(Boolean)) { if (line.length && c.measureText([...line, w].join(" ")).width > room) { out.push(line); line = []; room = width; } line.push(w); } if (line.length) out.push(line); return out; };
const day = (d) => new Date(`${d}T12:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(",", "");
/** Fills `canvas` with the front page. `front` is { number, date, lead, cover, art }. */
export const drawFront = async (canvas, front) => {
  await faces(); const { lead, cover } = front, wide = W - 2 * M;
  const page = document.createElement("canvas"); page.width = W; page.height = H; const c = page.getContext("2d");
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H); c.fillStyle = INK; c.textBaseline = "alphabetic";
  const rule = (y, h) => c.fillRect(M, y, wide, h), fit = (size, face, text, lines, width) => { for (; ; size -= 2) { c.font = face(size); const l = wrap(c, text, width); if (l.length <= lines || size < 24) return [l, size]; } };
  c.textAlign = "center"; let big = 200; do { c.font = `${big -= 2}px ${FONTS.mast}, serif`; } while (c.measureText("The Datum").width > wide * .84); c.fillText("The Datum", W / 2, 190); rule(232, 5);
  c.font = `22px ${FONTS.text}, serif`; c.fillText(day(front.date), W / 2, 264); c.textAlign = "left"; c.fillText(`No. ${front.number}`, M, 264); c.textAlign = "right"; c.fillText("Free to read", W - M, 264); c.textAlign = "left"; rule(278, 2);
  let y = 292; const [head, hs] = fit(92, (s) => `700 ${s}px ${FONTS.head}, serif`, lead.headline, 2, wide); for (const l of head) { y += hs; c.fillText(l.join(" "), M, y); } y += 22;
  if (lead.standfirst) { const [st, ss] = fit(32, (s) => `italic ${s}px ${FONTS.text}, serif`, lead.standfirst, 2, wide); for (const l of st) { y += ss * 1.25; c.fillText(l.join(" "), M, y); } y += 24; }
  const art = document.createElement("canvas"); printCover(art, cover.shapes, DATUM_ART.cover(front.art.seed)); const ph = Math.round(wide * art.height / art.width);
  c.drawImage(art, M, y, wide, ph); y += ph + 26; c.fillStyle = SOFT; c.font = `italic 19px ${FONTS.text}, serif`; for (const l of wrap(c, cover.caption, wide).slice(0, 2)) { c.fillText(l.join(" "), M, y); y += 24; } c.fillStyle = INK; y += 2; rule(y, 2);
  // The story runs in three columns, at the largest size that lets all of it fit.
  const top = y + 14, bottom = H - M, gap = 30, cw = (wide - 2 * gap) / 3, parts = [...lead.body.map((t, i) => ({ t, in: i ? 1 : 0 })), ...(lead.views ?? []).flatMap((v) => [{ t: v.title, head: 1, in: 0 }, { t: v.text, in: 0 }])];
  const set = (size) => { const lh = size * 1.3, rows = Math.floor((bottom - top) / lh), out = []; for (const p of parts) { c.font = p.head ? `700 ${size * 1.12}px ${FONTS.head}, serif` : `${size}px ${FONTS.text}, serif`; if (p.head && out.length % rows) out.push(null); const lines = wrap(c, p.t, cw, p.in * size); lines.forEach((l, i) => out.push({ l, head: p.head, x: i ? 0 : p.in * size, last: i === lines.length - 1 })); } return { lh, rows, out }; };
  let size = 27, s; do { s = set(size -= .5); } while (s.out.length > s.rows * 3 && size > 9);
  const rows = Math.min(s.rows, Math.ceil(s.out.length / 3) + 1), cols = Math.ceil(s.out.length / rows); s.out.forEach((o, i) => { if (!o) return; const x = M + Math.floor(i / rows) * (cw + gap), at = top + (i % rows + .82) * s.lh; c.font = o.head ? `700 ${size * 1.12}px ${FONTS.head}, serif` : `${size}px ${FONTS.text}, serif`;
    if (o.last || o.head || o.l.length < 3) c.fillText(o.l.join(" "), x + o.x, at); else { const used = o.l.reduce((n, w) => n + c.measureText(w).width, 0), space = (cw - o.x - used) / (o.l.length - 1); if (space > size * .85) { c.fillText(o.l.join(" "), x + o.x, at); return; } let at2 = x + o.x; for (const w of o.l) { c.fillText(w, at2, at); at2 += c.measureText(w).width + space; } } });
  c.fillStyle = "#b9b7b0"; for (let i = 1; i < cols; i++) c.fillRect(M + i * (cw + gap) - gap / 2, top, 1, rows * s.lh);
  canvas.width = W; canvas.height = H; canvas.getContext("2d").drawImage(page, 0, 0); page.width = page.height = art.width = art.height = 0; return canvas;
};

// The Datum's section art, version 1.
// A seed goes in. Out come two printing inks for the issue and six abstract
// pictures. The same seed always draws the same pictures, so an issue's art can
// be redrawn for ever from its seed and this file.
// Never change this file once an issue has been minted: make art-2.js instead.
{
const SECTIONS = ["governance", "cabal", "gallery", "figures", "guest", "back"], PAPER = "#f0eee9", INK = "#17161a", W = 2000, H = 500, TAU = Math.PI * 2;
// Two inks, the stronger one first. Everything in an issue is printed in these two and black.
const INKS = [["#ff4b1f", "#1f3dff"], ["#f0195f", "#00a7c4"], ["#ff2d2d", "#00a86b"], ["#5b2be0", "#f2c500"], ["#ff6a00", "#007f8c"], ["#ff3fa4", "#3a2bd1"], ["#e0218a", "#e8d800"], ["#ff5533", "#7cc800"]];
const chance = (text) => {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 8; i++) next();
  const r = { next, num: (lo, hi) => lo + next() * (hi - lo), int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)), pick: (l) => l[Math.floor(next() * l.length)], yes: (p) => next() < p };
  r.mix = (l) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = r.int(0, i); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  return r;
};
const blend = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
const pen = (c) => ({
  c, ink(k) { c.fillStyle = c.strokeStyle = k; },
  box(k, x, y, w, h) { this.ink(k); c.fillRect(x, y, w, h); },
  disc(k, x, y, r) { this.ink(k); c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); },
  arc(k, width, x, y, r, a = 0, b = TAU) { this.ink(k); c.lineWidth = width; c.lineCap = "butt"; c.beginPath(); c.arc(x, y, Math.max(0, r), a, b); c.stroke(); },
  line(k, width, pts, join = "round") { this.ink(k); c.lineWidth = width; c.lineCap = "butt"; c.lineJoin = join; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); },
  shape(k, pts) { this.ink(k); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); },
  within(draw, clip) { c.save(); c.beginPath(); clip(); c.clip(); draw(); c.restore(); },
});

// Each scene gets a pen, the dice, and the inks: g ground, f figure, a and b the two colours.
const SCENES = {
  // A one-dimensional machine: each row is worked out from the row above.
  automaton(t, r, { g, f, a, b }) {
    const s = 20, n = W / s, rule = r.pick([30, 45, 73, 90, 105, 110, 150]); t.box(g, 0, 0, W, H);
    let row = Array.from({ length: n }, () => (r.yes(rule === 90 || rule === 150 ? .06 : .3) ? 1 : 0)); const cut = r.int(20, 80), wide = r.int(12, 30);
    for (let y = 0; y < H / s; y++) { row.forEach((v, x) => { if (v) t.box(x > cut && x < cut + wide ? a : (x + y * 2) % 41 < 5 ? b : f, x * s, y * s, s, s); }); row = row.map((_, x) => (rule >> ((row[(x + n - 1) % n] << 2) | (row[x] << 1) | row[(x + 1) % n])) & 1); }
  },
  // A message with everything important blacked out.
  redacted(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const rows = r.int(8, 10), h = H / rows, lit = r.int(2, rows - 3);
    for (let i = 0; i < rows; i++) for (let x = r.int(-160, 0); x < W;) { const w = r.pick([40, 60, 90, 140, 220, 340]) * r.num(.8, 1.2), hot = i === lit ? r.yes(.7) : r.yes(.07); t.box(hot ? (i === lit ? a : b) : f, x, i * h + h * .16, w, h * .68); x += w + 18; }
  },
  // Two sets of rings crossing.
  moire(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const step = r.int(30, 38), x1 = r.int(420, 880), x2 = x1 + r.int(280, 620), y1 = r.int(120, 380), y2 = r.int(120, 380);
    for (let q = step; q < 2100; q += step) t.arc(q % (step * 6) ? f : a, step * .42, x1, y1, q);
    t.c.globalCompositeOperation = g === INK ? "lighten" : "darken"; for (let q = step; q < 2100; q += step) t.arc(b, step * .42, x2, y2, q); t.c.globalCompositeOperation = "source-over";
  },
  // A key schedule: cells carrying one of two quarter turns.
  weave(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const s = r.pick([100, 125]), w = s * .3, bias = r.num(.35, .65), cx = r.int(300, 1700), cy = r.int(0, H);
    for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) { const d = Math.hypot(x + s / 2 - cx, y + s / 2 - cy), k = d < 230 ? a : d < 400 ? b : f; t.within(() => { if (r.yes(bias)) { t.arc(k, w, x, y, s / 2); t.arc(k, w, x + s, y + s, s / 2); } else { t.arc(k, w, x + s, y, s / 2); t.arc(k, w, x, y + s, s / 2); } }, () => t.c.rect(x, y, s, s)); }
  },
  // Straight lines bent by something hidden underneath.
  field(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const wells = Array.from({ length: r.int(3, 5) }, (_, i, l) => [r.int(150, 1850), r.int(80, 420), r.num(100, 210), r.num(60, 130) * r.pick([-1, 1])]), gap = 25, lit = r.int(4, 14);
    for (let i = -7; i < H / gap + 7; i++) { const pts = []; for (let x = -20; x <= W + 20; x += 10) { let y = i * gap; for (const [px, py, s, p] of wells) y += p * Math.exp(-((x - px) ** 2 + (i * gap - py) ** 2) / (2 * s * s)); pts.push([x, y]); } t.line(i === lit ? a : i % 6 === 0 ? b : f, i === lit ? 20 : 10, pts); }
  },
  // Fingerprints of fingerprints, joined in pairs up to a single root.
  merkle(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const deep = 6, path = r.int(0, 2 ** (deep - 1) - 1), flip = r.yes(.5), Y = (l) => (flip ? H - 50 - l * 81 : 50 + l * 81);
    const each = (draw) => { for (const hot of [false, true]) for (let l = 0; l < deep; l++) for (let i = 0; i < 2 ** l; i++) draw(l, i, W / 2 ** l, hot); }, on = (l, i) => path >> (deep - 1 - l) === i;
    each((l, i, gap, hot) => { if (l === deep - 1) return; const x = gap * (i + .5), y = Y(l), m = (y + Y(l + 1)) / 2; for (const q of [0, 1]) { const lit = on(l + 1, i * 2 + q); if (lit !== hot) continue; const cx = gap / 2 * (i * 2 + q + .5); t.line(lit ? a : f, lit ? 15 : 9, [[x, y], [x, m], [cx, m], [cx, Y(l + 1)]], "miter"); } });
    each((l, i, gap, hot) => { if (hot) return; const s = [84, 76, 62, 48, 36, 26][l], x = gap * (i + .5), y = Y(l); t.box(g, x - s / 2 - 7, y - s / 2 - 7, s + 14, s + 14); t.box(on(l, i) ? a : i % 3 === 1 ? b : f, x - s / 2, y - s / 2, s, s); if (l < 4 && r.yes(.6)) t.box(g, x - s / 5, y - s / 5, s * .4, s * .4); });
  },
  // Tracks on a board.
  traces(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const lanes = 14, gap = H / lanes; let shift = Array.from({ length: lanes + 12 }, (_, i) => i - 6); const turns = []; for (let x = r.int(120, 320); x < W + 200; x += r.int(430, 600)) turns.push([x, r.pick([-3, -2, 2, 3])]);
    const hot = r.int(8, 12), cool = r.int(13, 17); shift.forEach((lane, i) => { let y = (lane + .5) * gap; const stop = r.yes(.3) ? r.int(300, 1700) : W + 40, pts = [[-20, y]]; for (const [x, d] of turns) { const bend = x + (d > 0 ? -1 : 1) * (lane - lanes / 2) * gap * .414; if (bend + Math.abs(d) * gap > stop) break; pts.push([bend, y]); y += d * gap; pts.push([bend + Math.abs(d) * gap, y]); } pts.push([Math.max(stop, pts.at(-1)[0]), y]); const k = i === hot ? a : i === cool ? b : f; t.line(k, 13, pts, "miter"); if (stop < W) { t.disc(k, ...pts.at(-1), 19); t.disc(g, ...pts.at(-1), 8); } });
  },
  // One plain shape, sent badly.
  glitch(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const shape = r.pick(["disc", "square", "ring", "cross"]), xs = [330, 1000, 1670], cuts = []; for (let y = 0; y < H;) { const h = r.pick([14, 22, 34, 56, 80]); cuts.push([y, h, r.yes(.5) ? r.int(-150, 150) : 0]); y += h; }
    const draw = (k, dx) => { for (const x of xs) { if (shape === "disc") t.disc(k, x + dx, 250, 215); if (shape === "square") t.box(k, x + dx - 200, 50, 400, 400); if (shape === "ring") t.arc(k, 110, x + dx, 250, 165); if (shape === "cross") { t.line(k, 105, [[x + dx - 190, 60], [x + dx + 190, 440]]); t.line(k, 105, [[x + dx + 190, 60], [x + dx - 190, 440]]); } } };
    for (const [y, h, d] of cuts) t.within(() => { draw(a, d - 34); draw(b, d + 34); draw(f, d); }, () => t.c.rect(0, y, W, h)); for (let y = 0; y < H; y += 20) t.box(g, 0, y, W, 5);
  },
  // Squares turning into the distance.
  tunnel(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const turn = r.num(.05, .13) * r.pick([-1, 1]), x0 = r.int(700, 1300), hot = r.int(6, 12), sides = r.pick([4, 4, 3, 6]); let i = 0;
    for (let q = 1900; q > 14; q *= .868, i++) t.shape(i % 2 ? g : i === hot || i === hot + 1 ? a : i % 8 === 0 ? b : f, Array.from({ length: sides }, (_, k) => [x0 + Math.cos(i * turn + k * TAU / sides) * q, 250 + Math.sin(i * turn + k * TAU / sides) * q]));
  },
  // The family of curves that signs every payment.
  curves(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const p = r.num(-3.2, -1.2), hot = r.int(2, 6); let n = 0;
    for (let q = -5; q < 13; q += 1.5, n++) { const k = n === hot ? a : n % 4 === 0 ? b : f, runs = []; let run = null; for (let x = -4; x < 6; x += .01) { const v = x ** 3 + p * x + q; if (v >= 0) { if (!run) runs.push(run = x > -4 ? [[x - .005, 0]] : []); run.push([x, Math.sqrt(v) * 58]); } else if (run) { run.push([x - .005, 0]); run = null; } } for (const l of runs) for (const side of [-1, 1]) t.line(k, n === hot ? 20 : 9, [...l.map(([x, y]) => [W / 2 + side * (560 - x * 150), 250 - y]).reverse(), ...l.map(([x, y]) => [W / 2 + side * (560 - x * 150), 250 + y])]); }
    t.line(b, 9, [[0, r.int(300, 480)], [W, r.int(20, 200)]]);
  },
  // Noise on one side, order on the other.
  entropy(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const s = 25, from = r.yes(.5), block = r.int(3, 5); for (let y = 0; y < H / s; y++) for (let x = 0; x < W / s; x++) { const p = Math.min(1, Math.max(0, (from ? x : W / s - 1 - x) / (W / s) * 1.5 - .25)), tidy = (Math.floor(x / block) + Math.floor(y / block)) % 2 === 0; if (r.yes(p) ? tidy : r.yes(.5)) t.box(r.yes((1 - p) * .28) ? r.pick([a, b]) : tidy && p > .8 && Math.floor(y / block) === 1 ? a : f, x * s, y * s, s, s); }
  },
  // Rotors: rings that only line up for the right key.
  rotors(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); [[250, 0], [750, 1], [1250, 2], [1750, 3]].forEach(([x]) => { for (let q = 235, i = 0; q > 25; q -= 38, i++) { const teeth = r.int(3, 9), start = r.num(0, TAU), k = r.yes(.2) ? a : r.yes(.2) ? b : f; for (let n = 0; n < teeth; n++) { const from = start + n * TAU / teeth; t.arc(k, 27, x, 250, q, from, from + TAU / teeth * r.num(.35, .85)); } } t.disc(r.pick([a, b, f]), x, 250, 17); });
  },
  // A board that something is pushing through.
  bulge(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const s = 62.5, balls = [[r.int(300, 700), r.int(150, 350), r.int(230, 330)], [r.int(1200, 1700), r.int(150, 350), r.int(230, 330)]], push = (x, y) => { for (const [px, py, q] of balls) { const d = Math.hypot(x - px, y - py); if (d < q && d) { const e = Math.sin(d / q * Math.PI / 2) * q; x = px + (x - px) / d * e; y = py + (y - py) / d * e; } } return [x, y]; };
    for (let j = -4; j < 12; j++) for (let i = -4; i < 36; i++) if ((i + j) % 2 === 0) { const x = i * s, y = j * s, pts = []; for (const [dx, dy, ex, ey] of [[0, 0, 1, 0], [1, 0, 0, 1], [1, 1, -1, 0], [0, 1, 0, -1]]) for (let q = 0; q < 1; q += .2) pts.push(push(x + (dx + ex * q) * s, y + (dy + ey * q) * s)); const near = balls.findIndex(([px, py, q]) => Math.hypot(x + s / 2 - px, y + s / 2 - py) < q * .42); t.shape(near === 0 ? a : near === 1 ? b : f, pts); }
  },
  // Holes in a paper tape.
  tape(t, r, { g, f, a, b }) {
    t.box(g, 0, 0, W, H); const rows = 8, s = H / rows; for (let x = 0; x < W / s; x++) { const word = r.int(1, 255), hot = r.yes(.1) ? a : r.yes(.1) ? b : f; for (let y = 0; y < rows; y++) { const on = (word >> y) & 1; if (on) t.disc(hot, (x + .5) * s, (y + .5) * s, s * .4); else t.disc(f, (x + .5) * s, (y + .5) * s, s * .13); } }
  },
};
const inks = (seed) => { const r = chance(`the-datum/1/${seed}/inks`), [a, b] = r.pick(INKS); return { a, b }; };
// Six different scenes an issue, four on black and two on paper.
const plates = (seed) => { const r = chance(`the-datum/1/${seed}/plan`), scenes = r.mix(Object.keys(SCENES)), dark = r.mix([1, 1, 1, 1, 0, 0]); return Object.fromEntries(SECTIONS.map((id, i) => [id, { scene: scenes[i], dark: dark[i] }])); };
globalThis.DATUM_ART = {
  version: 1, sections: SECTIONS, scenes: Object.keys(SCENES), paper: PAPER, inks,
  scene: (id, seed) => plates(seed)[id].scene,
  /** The cover's 16 colours, remixed from the issue's two inks: reds and yellows from the first, greens and blues from the second. */
  cover(seed) { const { a, b } = inks(seed), light = (k, t) => blend(k, PAPER, t), deep = (k) => blend(k, INK, .45); return [PAPER, INK, "#85828a", "#cfccc6", a, light(a, .25), light(a, .62), light(a, .82), deep(b), light(b, .45), b, light(b, .62), light(deep(b), .2), light(a, .5), deep(a), light(a, .72)]; },
  /** Draws one picture flat, 2000 by 500, on a canvas context of that size. */
  draw(c, id, seed, name = plates(seed)[id].scene) { const { a, b } = inks(seed), d = plates(seed)[id].dark; c.save(); SCENES[name](pen(c), chance(`the-datum/1/${seed}/${id}`), { a, b, g: d ? INK : PAPER, f: d ? PAPER : INK }); c.restore(); return name; },
  /** Prints a flat picture as newspaper dots. */
  print(canvas, flat, g = 5) {
    const w = flat.width, h = flat.height, d = flat.getContext("2d").getImageData(0, 0, w, h).data; canvas.width = w; canvas.height = h; const o = canvas.getContext("2d"); o.fillStyle = PAPER; o.fillRect(0, 0, w, h); o.globalAlpha = .5; o.drawImage(flat, 0, 0); o.globalAlpha = 1;
    const u = g * Math.SQRT1_2, runs = new Map(); for (let n = 0, y = 0; y <= h + g; y = ++n * u) for (let x = n % 2 ? u : 0; x <= w + g; x += 2 * u) { const q = (Math.min(h - 1, y | 0) * w + Math.min(w - 1, x | 0)) * 4, k = (d[q] << 16) | (d[q + 1] << 8) | d[q + 2]; if (!runs.has(k)) runs.set(k, []); runs.get(k).push(x, y); }
    for (const [k, at] of runs) { const R = k >> 16, G = (k >> 8) & 255, B = k & 255, lum = (R * .3 + G * .59 + B * .11) / 255; if (lum > .9) continue; o.fillStyle = `rgb(${R},${G},${B})`; const s = g * (.4 + .3 * (1 - lum)); o.beginPath(); for (let i = 0; i < at.length; i += 2) { o.moveTo(at[i] + s, at[i + 1]); o.arc(at[i], at[i + 1], s, 0, TAU); } o.fill(); }
  },
};
}

// Price history, one row a minute: [minute, open, high, low, close, lots traded].
const MINUTE = 60_000, KEPT = 10_080; // a week
export const RANGES = { hour: { step: 1, slots: 60 }, day: { step: 15, slots: 96 }, week: { step: 120, slots: 84 } };
const merge = (c, d) => { c[2] = Math.max(c[2], d[2]); c[3] = Math.min(c[3], d[3]); c[4] = d[4]; c[5] += d[5]; };
/** Adds a trade. Says whether it began a new minute. */
export const addTrade = (list, at, price, lots) => { const row = [Math.floor(at / MINUTE), price, price, price, price, lots ?? 0], last = list.at(-1); if (last && last[0] >= row[0]) { merge(last, row); return false; } list.push(row); if (list.length > KEPT) list.splice(0, list.length - KEPT); return true; };
/** Minutes gathered into the candles of a range, oldest first. Quiet stretches are left out. */
export const candles = (list, range, now) => { const { step, slots } = RANGES[range] ?? RANGES.hour, end = Math.floor(now / MINUTE / step), out = []; for (const r of list) { const slot = Math.floor(r[0] / step); if (slot <= end - slots) continue; const last = out.at(-1); if (last?.[0] === slot) merge(last, r); else out.push([slot, ...r.slice(1)]); } return { step, slots, end, rows: out }; };
/** The last day in five numbers. */
export const summary = (list, now) => { const from = Math.floor(now / MINUTE) - 1440, l = list.filter((r) => r[0] > from); if (!l.length) return null; const all = l[0].slice(); for (const r of l.slice(1)) merge(all, r); const before = list.filter((r) => r[0] <= from).at(-1); return { from: before ? before[4] : all[1], high: all[2], low: all[3], lots: all[5], whole: Boolean(before) }; };

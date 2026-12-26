// The exact data the contract reads and writes, as hex. No libraries, so it runs in the browser too.
const h = (n, l) => n.toString(16).padStart(l, "0");
const head = (major, n) => { const v = BigInt(n), m = major << 5; return v < 24n ? h(m | Number(v), 2) : v < 256n ? h(m | 24, 2) + h(v, 2) : v < 65536n ? h(m | 25, 2) + h(v, 4) : v < 4294967296n ? h(m | 26, 2) + h(v, 8) : h(m | 27, 2) + h(v, 16); };
export const I = (n) => (BigInt(n) < 0n ? head(1, -1n - BigInt(n)) : head(0, n));
export const B = (hex) => head(2, hex.length / 2) + hex;
export const C = (tag, ...f) => `d8${h(121 + tag, 2)}${f.length ? `9f${f.join("")}ff` : "80"}`;

export const read = (hex) => {
  let i = 0; const byte = () => { const v = parseInt(hex.substr(i, 2), 16); if (Number.isNaN(v)) throw new Error("short"); i += 2; return v; }, take = (n) => { const v = hex.substr(i, n * 2); if (v.length !== n * 2) throw new Error("short"); i += n * 2; return v; };
  const start = () => { const x = byte(), major = x >> 5, info = x & 31; if (info < 24) return [major, BigInt(info)]; if (info === 31) return [major, null]; const n = { 24: 1, 25: 2, 26: 4, 27: 8 }[info]; if (!n) throw new Error("kind"); return [major, BigInt(`0x${take(n)}`)]; };
  const item = (deep) => {
    if (deep > 12) throw new Error("deep"); const [major, n] = start();
    if (major === 0) return n; if (major === 1) return -1n - n;
    if (major === 2 && n !== null) return take(Number(n));
    if (major === 4) { const list = []; if (n === null) { while (hex.substr(i, 2) !== "ff") list.push(item(deep + 1)); i += 2; } else for (let q = 0n; q < n; q++) list.push(item(deep + 1)); return list; }
    if (major === 6 && n >= 121n && n <= 127n) { const f = item(deep + 1); if (!Array.isArray(f)) throw new Error("fields"); return { tag: Number(n - 121n), f }; }
    throw new Error("kind");
  };
  const v = item(0); if (i !== hex.length) throw new Error("extra"); return v;
};

const credential = (c) => C(c.script ? 1 : 0, B(c.hash));
/** address: { pay: { hash, script }, stake: { hash, script } | null } */
export const addressData = (a) => C(0, credential(a.pay), a.stake ? C(0, C(0, credential(a.stake))) : C(1));
/** A unit is a policy and a name joined together, or "lovelace". */
export const ADA = "lovelace";
const split = (u) => (u === ADA ? ["", ""] : [u.slice(0, 56), u.slice(56)]);
export const assetData = (u) => C(0, ...split(u).map(B));
export const refData = (r) => C(0, B(r.tx), I(r.index));
export const cellData = (c) => c.kind === "market"
  ? C(0, assetData(c.base), assetData(c.quote), ...[c.lot, c.tick, c.last, c.batch, c.notBefore, c.gap].map(I))
  : C(1, B(c.owner), addressData(c.payout), assetData(c.market), C(c.side === "buy" ? 0 : 1), I(c.limit), I(c.lots), I(c.feeLeft));
const share = (s) => C(0, I(s.traded), I(s.asked), I(s.spare));
export const batchData = (b) => C(0, I(b.price), I(b.fee), I(b.market), share(b.buys), share(b.sells));
export const CANCEL = C(0), SETTLE = C(1);

const HASH = /^[0-9a-f]{56}$/;
const isCredential = (c) => [0, 1].includes(c?.tag) && c.f.length === 1 && HASH.test(c.f[0]) ? { hash: c.f[0], script: c.tag === 1 } : null;
const small = (n) => { if (typeof n !== "bigint" || n > 9007199254740991n || n < -9007199254740991n) throw new Error("size"); return Number(n); };
const asset = (a) => { if (a?.tag !== 0 || a.f.length !== 2 || typeof a.f[0] !== "string" || typeof a.f[1] !== "string") throw new Error("asset"); const [p, n] = a.f; if (p === "" && n === "") return ADA; if (!HASH.test(p) || n.length > 64) throw new Error("asset"); return p + n; };
/** What a box in the book holds, or null for anything the contract would not accept. */
export const readCell = (hex) => {
  try {
    const d = read(hex);
    if (d.tag === 0 && d.f.length === 8) { const [lot, tick, last, batch, notBefore, gap] = d.f.slice(2).map(small); return { kind: "market", base: asset(d.f[0]), quote: asset(d.f[1]), lot, tick, last, batch, notBefore, gap }; }
    if (d.tag !== 1 || d.f.length !== 7) return null;
    const [owner, to, market, side, ...rest] = d.f, [limit, lots, feeLeft] = rest.map(small), pay = isCredential(to?.f?.[0]), s = to?.f?.[1];
    if (!HASH.test(owner) || to.tag !== 0 || to.f.length !== 2 || !pay || ![0, 1].includes(side?.tag) || side.f.length || limit <= 0 || lots <= 0 || feeLeft < 0) return null;
    const none = s?.tag === 1 && s.f.length === 0, stake = none ? null : s?.tag === 0 && s.f[0]?.tag === 0 ? isCredential(s.f[0].f[0]) : null;
    if (!none && !stake) return null;
    return { kind: "order", owner, payout: { pay, stake }, market: asset(market), side: side.tag === 0 ? "buy" : "sell", limit, lots, feeLeft };
  } catch { return null; }
};

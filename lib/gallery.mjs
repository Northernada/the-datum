// What the gallery needs to read listings on Midgard, and to decide what the paper shows.
// The contract decides what a sale is.
import { createHash } from "node:crypto";

const SET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const bech32 = (prefix, bytes) => {
  const w = []; let acc = 0, bits = 0;
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; w.push((acc >> bits) & 31); } acc &= 31; }
  if (bits) w.push((acc << (5 - bits)) & 31);
  const step = (l) => l.reduce((c, v) => { const t = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ v; [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach((g, i) => { if ((t >> i) & 1) c ^= g; }); return c; }, 1);
  const pre = [...prefix].map((c) => c.charCodeAt(0)), sum = step([...pre.map((c) => c >> 5), 0, ...pre.map((c) => c & 31), ...w, 0, 0, 0, 0, 0, 0]) ^ 1;
  return `${prefix}1${[...w, ...[0, 1, 2, 3, 4, 5].map((i) => (sum >> (5 * (5 - i))) & 31)].map((v) => SET[v]).join("")}`;
};
const main = (network) => network === "mainnet";
export const scriptAddress = (hash, network) => bech32(main(network) ? "addr" : "addr_test", Buffer.from((main(network) ? "71" : "70") + hash, "hex"));

const HEX28 = /^[0-9a-f]{56}$/;
/** A listing's data, or null if it is not exactly what the contract expects. */
export const readListing = (d) => {
  const credential = (c) => ([0, 1].includes(c?.constructor) && c.fields?.length === 1 && HEX28.test(c.fields[0].bytes) ? { script: c.constructor === 1, hash: c.fields[0].bytes } : null);
  if (d?.constructor !== 0 || d.fields?.length !== 3) return null;
  const [address, owner, price] = d.fields, pay = credential(address?.fields?.[0]), stake = address?.fields?.[1];
  // Money can only go to an ordinary wallet, so a buyer's payment can never get stuck.
  if (address?.constructor !== 0 || address.fields.length !== 2 || !pay || pay.script || !HEX28.test(owner?.bytes)) return null;
  const none = stake?.constructor === 1 && stake.fields?.length === 0, part = none ? null : credential(stake?.fields?.[0]?.fields?.[0]);
  if (!none && !(stake?.constructor === 0 && stake.fields?.length === 1 && stake.fields[0].constructor === 0 && part && !part.script)) return null;
  const lovelace = Number(price?.int);
  // From 1 to 1,000,000 ADA.
  return Number.isSafeInteger(lovelace) && lovelace >= 1e6 && lovelace <= 1e12 ? { seller: pay.hash, stake: part?.hash ?? null, owner: owner.bytes, price: lovelace } : null;
};
export const sellerAddress = ({ seller, stake }, network) => bech32(main(network) ? "addr" : "addr_test", Buffer.from(`${stake ? "0" : "6"}${main(network) ? 1 : 0}${seller}${stake ?? ""}`, "hex"));

/** The two key hashes inside an ordinary test address, or null. */
export const keysOf = (address) => {
  const v = [...String(address).slice(10)].map((c) => SET.indexOf(c)); if (!/^addr_test1[02-9ac-hj-np-z]{50,110}$/.test(address) || v.includes(-1)) return null;
  const out = []; let acc = 0, bits = 0; for (const x of v.slice(0, -6)) { acc = (acc << 5) | x; bits += 5; if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; } }
  const b = Buffer.from(out); if (bech32("addr_test", b) !== address) return null;
  if (b[0] === 0x00 && b.length === 57) return { pay: b.subarray(1, 29).toString("hex"), stake: b.subarray(29).toString("hex") };
  return b[0] === 0x60 && b.length === 29 ? { pay: b.subarray(1).toString("hex"), stake: null } : null;
};
/** Reads Plutus data from CBOR hex. Returns null for anything unexpected. */
export const readData = (hex) => {
  const b = Buffer.from(String(hex), "hex"); let i = 0;
  const need = (n) => { if (i + n > b.length) throw new Error("short"); }, head = () => { need(1); const x = b[i++], major = x >> 5, info = x & 31; if (info < 24) return [major, BigInt(info)]; if (info === 31) return [major, null]; const n = { 24: 1, 25: 2, 26: 4, 27: 8 }[info]; need(n); const v = BigInt(`0x${b.subarray(i, i + n).toString("hex")}`); i += n; return [major, v]; };
  const item = (deep) => {
    if (deep > 12) throw new Error("deep"); const [major, n] = head(), take = () => { const o = Buffer.from(b.subarray(i, i + Number(n))); need(Number(n)); i += Number(n); return o; };
    if (major === 0) return { int: n }; if (major === 1) return { int: -1n - n };
    if (major === 2) { if (n !== null) return { bytes: take().toString("hex") }; let all = ""; while (b[i] !== 0xff) { const c = item(deep + 1); if (typeof c.bytes !== "string") throw new Error("chunk"); all += c.bytes; } i++; return { bytes: all }; }
    if (major === 4) { const list = []; if (n === null) { while (b[i] !== 0xff) { need(1); list.push(item(deep + 1)); } i++; } else for (let q = 0n; q < n; q++) list.push(item(deep + 1)); return { list }; }
    if (major === 6 && n >= 121n && n <= 127n) { const { list } = item(deep + 1); if (!list) throw new Error("fields"); return { constructor: Number(n - 121n), fields: list }; }
    throw new Error("kind");
  };
  try { const v = item(0); return i === b.length ? v : null; } catch { return null; }
};
export const num = (v) => { const n = BigInt(v), h = (x, l) => x.toString(16).padStart(l, "0"); return n < 24n ? h(n, 2) : n < 256n ? `18${h(n, 2)}` : n < 65536n ? `19${h(n, 4)}` : n < 4294967296n ? `1a${h(n, 8)}` : `1b${h(n, 16)}`; };
/** The data that goes with a listing, a payment and a withdrawal, exactly as the contract's tests pin them. */
export const addressData = ({ pay, stake }) => `d8799fd8799f581c${pay}ff${stake ? `d8799fd8799fd8799f581c${stake}ffffff` : "d87a80"}ff`;
export const listingData = (keys, price) => `d8799f${addressData(keys)}581c${keys.pay}${num(price)}ff`;
export const paymentData = (tx, index) => `d8799f5820${tx}${num(index)}ff`;
export const BUY = "d8799f00ff", CANCEL = "d87a80";

const words = (v, max) => [v].flat().filter((x) => typeof x === "string").join("").replace(/[<>\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
export const describe = (info) => {
  const policy = info.policy_id, m721 = info.minting_tx_metadata?.["721"]?.[policy], own = m721?.[info.asset_name_ascii] ?? m721?.[info.asset_name], m68 = info.cip68_metadata?.["222"]?.fields?.[0]?.map;
  const from68 = m68 && Object.fromEntries(m68.map(({ k, v }) => [Buffer.from(k.bytes ?? "", "hex").toString(), v.bytes ? Buffer.from(v.bytes, "hex").toString() : (v.list ?? []).map((x) => Buffer.from(x.bytes ?? "", "hex").toString()).join("")]));
  const m = own ?? from68 ?? {}, image = [m.image].flat().filter((x) => typeof x === "string").join(""), cid = /^(?:ipfs:\/\/)?(?:ipfs\/)?([A-Za-z0-9]{46,100}(?:\/[\w.%-]+)*)$/.exec(image)?.[1];
  return { name: words(m.name, 60) || words(info.asset_name_ascii, 60) || "Untitled", by: words(m.artist ?? m.Artist ?? m.creator, 60), about: words(m.description, 280), cid: cid ?? null };
};
/** Only real picture files. Never SVG, which can carry code. */
export const kindOf = (b) => (b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ? "png" : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpg" : b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" ? "webp" : /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1")) ? "gif" : null);

/** Looks at pieces the paper hasn't seen. The paper's own art needs no check. */
export const refresh = async ({ units, info, picture, look, seen = {}, save, limit = 10, log = () => {} }) => {
  let left = limit;
  for (const unit of units) {
    if (seen[unit] || !/^[0-9a-f]{56,120}$/.test(unit) || Buffer.from(unit.slice(56), "hex").toString().startsWith("TheDatum-")) continue;
    if (left-- <= 0) break;
    try {
      const facts = await info(unit), d = describe(facts), hide = { show: false };
      if (facts.total_supply !== "1" || !d.cid) { seen[unit] = hide; continue; }
      const data = await picture(d.cid), kind = kindOf(data);
      if (!kind) { seen[unit] = hide; continue; }
      const file = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${kind}`, r = await look({ name: d.name, by: d.by, about: d.about }, `picture.${kind}`, data, unit);
      if (!["show", "hide"].includes(r?.verdict)) throw new Error("the check came back unreadable");
      if (r.verdict === "show") await save(file, data);
      seen[unit] = r.verdict === "show" ? { show: true, name: d.name, by: d.by, alt: words(r.alt, 160) || d.name, image: file } : hide;
      log(`${unit.slice(0, 12)}: ${seen[unit].show ? "shown" : "not shown"}`);
    } catch (e) { log(`${unit.slice(0, 12)}: ${e.message}`); } // tried again next time
  }
  return { approved: Object.fromEntries(Object.entries(seen).filter(([, s]) => s.show).map(([u, { name, by, alt, image }]) => [u, { name, by, alt, image }])), seen };
};

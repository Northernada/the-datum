// Test network addresses, read and written without any libraries.
const SET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
export const bech32 = (prefix, bytes) => {
  const w = []; let acc = 0, bits = 0;
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; w.push((acc >> bits) & 31); } acc &= 31; }
  if (bits) w.push((acc << (5 - bits)) & 31);
  const step = (l) => l.reduce((c, v) => { const t = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ v; [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach((g, i) => { if ((t >> i) & 1) c ^= g; }); return c; }, 1);
  const pre = [...prefix].map((c) => c.charCodeAt(0)), sum = step([...pre.map((c) => c >> 5), 0, ...pre.map((c) => c & 31), ...w, 0, 0, 0, 0, 0, 0]) ^ 1;
  return `${prefix}1${[...w, ...[0, 1, 2, 3, 4, 5].map((i) => (sum >> (5 * (5 - i))) & 31)].map((v) => SET[v]).join("")}`;
};
export const scriptAddress = (hash) => bech32("addr_test", Buffer.from(`70${hash}`, "hex"));
/** The two key hashes inside an ordinary test address, or null. */
export const keysOf = (address) => {
  const v = [...String(address).slice(10)].map((c) => SET.indexOf(c)); if (!/^addr_test1[02-9ac-hj-np-z]{50,110}$/.test(address) || v.includes(-1)) return null;
  const out = []; let acc = 0, bits = 0; for (const x of v.slice(0, -6)) { acc = (acc << 5) | x; bits += 5; if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; } }
  const b = Buffer.from(out); if (bech32("addr_test", b) !== address) return null;
  if (b[0] === 0x00 && b.length === 57) return { pay: b.subarray(1, 29).toString("hex"), stake: b.subarray(29).toString("hex") };
  return b[0] === 0x60 && b.length === 29 ? { pay: b.subarray(1).toString("hex"), stake: null } : null;
};

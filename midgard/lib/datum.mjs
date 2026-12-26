// What goes on Midgard, as canonical Plutus data.
//   A reader's copy, one record holding the whole front page beside its two NFTs:
//     Constr 0 [ "the-datum-copy-v3", issue, date, copy, lead headline, SHA-256 of the issue
//                text, 32, 16 colours, cover picture, art version, art seed, the front
//                page as JSON (gzipped): lead story, picture and ADA price ]
//     Copies made before 27 December 2026 are v2, which stops at the art seed.
//     The section pictures are drawn from the seed by the art program.
//   The issue itself:
//     Constr 0 [ "the-datum-issue-v3", issue, date, SHA-256 of the text, the whole issue as
//                JSON with its charts (gzipped), art version, the art program (gzipped JavaScript) ]
//     In v2 the JSON leaves out the charts.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { readData } from "../../lib/gallery.mjs";
import "../../site/art-1.js";
import "../../site/cover.js";
import "../../site/rules.js";

const head = (major, n) => {
  const m = major << 5;
  if (n < 24) return Buffer.from([m | n]);
  if (n < 0x100) return Buffer.from([m | 24, n]);
  if (n < 0x10000) return Buffer.from([m | 25, n >> 8, n & 255]);
  const b = Buffer.alloc(5);
  b[0] = m | 26;
  b.writeUInt32BE(n, 1);
  return b;
};
// Plutus data splits byte strings over 64 bytes into chunks.
export const bytes = (v) => {
  const b = Buffer.from(v);
  if (b.length <= 64) return Buffer.concat([head(2, b.length), b]);
  const parts = [Buffer.from([0x5f])];
  for (let i = 0; i < b.length; i += 64) { const c = b.subarray(i, i + 64); parts.push(head(2, c.length), c); }
  return Buffer.concat([...parts, Buffer.from([0xff])]);
};
export const listOf = (...items) => Buffer.concat([Buffer.from([0x9f]), ...items, Buffer.from([0xff])]);
export const whole = (n) => head(0, n);
export const constr = (...fields) => Buffer.concat([Buffer.from([0xd8, 0x79, 0x9f]), ...fields, Buffer.from([0xff])]).toString("hex");

export const fingerprint = (issue) => createHash("sha256").update(recordOf(issue)).digest("hex");

// The same issue always gives the same bytes, so the keys go in alphabetical order.
const ordered = (v) => Array.isArray(v) ? v.map(ordered) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordered(v[k])])) : v;
const pressed = (issue) => gzipSync(JSON.stringify(ordered(issue)), { level: 9 });
/** The front page as a copy keeps it: everything needed to print it, and nothing from the inside pages. */
export const frontOf = ({ number, date, lead, cover, art, numbers }) => ordered({ number, date, lead, cover, art, ada: numbers?.rows.find((r) => /^ADA price/.test(r.label)) ?? null });
const openUp = (field) => JSON.parse(gunzipSync(Buffer.from(field.bytes, "hex"), { maxOutputLength: 200_000 }));
/** What the paper wrote on Midgard: { issue } from an issue's record, { front, copy } from a reader's copy, or null. */
export const readPaper = (datum) => {
  try {
    const { constructor, fields: f } = readData(datum), tag = Buffer.from(f[0].bytes, "hex").toString(); if (constructor !== 0) return null;
    if (tag === "the-datum-copy-v3") return { front: openUp(f[11]), copy: Number(f[3].int), print: f[5].bytes };
    if (!/^the-datum-issue-v[23]$/.test(tag)) return null;
    const issue = openUp(f[4]); if (issue.numbers) issue.numbers.charts ??= []; // the first records left these out
    return checkIssue(issue).length || fingerprint(issue) !== f[3].bytes ? null : { issue };
  } catch { return null; }
};

const ART = gzipSync(readFileSync(new URL("../../site/art-1.js", import.meta.url)), { level: 9 });
/** The section pictures. Each copy comes with one of them, picked at random. */
export const PICKS = ["gov", "cabal", "art", "figs", "guest", "back"];
/** The NFTs in one copy: the front page and its section picture. Names fit in 32 bytes. */
export const copyNames = (date, n, pick) => ["", `-${pick}`].map((s) => `TheDatum-${date}-${n}${s}`);
// The cover is printed in the same two inks as the rest of its issue.
const palette = (issue) => Buffer.from(DATUM_ART.cover(issue.art.seed).map((c) => c.slice(1)).join(""), "hex");
export const copyDatum = (issue, copy) => constr(
  bytes("the-datum-copy-v3"), head(0, issue.number), bytes(issue.date), head(0, copy), bytes(issue.lead.headline),
  bytes(Buffer.from(fingerprint(issue), "hex")), head(0, 32), bytes(palette(issue)),
  bytes(Buffer.from(coverPixels(issue.cover.shapes).map((p) => p.toString(16)).join(""), "hex")),
  head(0, issue.art.version), bytes(Buffer.from(issue.art.seed, "hex")), bytes(pressed(frontOf(issue))));
const record = (tag, issue, text) => constr(
  bytes(tag), head(0, issue.number), bytes(issue.date),
  bytes(Buffer.from(fingerprint(issue), "hex")), bytes(text), head(0, issue.art.version), bytes(ART));
/** Leaves the charts out, as v2 did, only when a very long issue would not fit in one place. */
export const issueDatum = (issue) => { const all = record("the-datum-issue-v3", issue, pressed(issue)); return all.length / 2 < 15_500 ? all : record("the-datum-issue-v2", issue, gzipSync(recordOf(issue), { level: 9 })); };

/** The paper's token, one with every mint. The first four bytes of each name are the CIP-68 labels
 *  that tell a wallet "this is a token" and "this is the record that describes it". */
export const TOKEN = Buffer.concat([Buffer.from("0014df10", "hex"), Buffer.from("Datum")]), TOKEN_RECORD = Buffer.concat([Buffer.from("000643b0", "hex"), Buffer.from("Datum")]);
export const tokenDatum = () => {
  const logo = `data:image/svg+xml;base64,${readFileSync(new URL("../../site/datum.svg", import.meta.url)).toString("base64")}`;
  const map = { name: bytes("Datum"), description: bytes("One comes with every issue of The Datum newspaper minted on Midgard."), ticker: bytes("DATUM"), decimals: head(0, 0), logo: bytes(logo) };
  return constr(Buffer.concat([head(5, Object.keys(map).length), ...Object.entries(map).flatMap(([k, v]) => [bytes(k), v])]), head(0, 1), Buffer.from("d87980", "hex"));
};

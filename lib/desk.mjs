// The free way to check what strangers send in. No API key is needed: GitHub sets out what is
// waiting, a scheduled Claude task reads it once a day and leaves its verdicts in desk/verdicts.json,
// and GitHub then does the commenting, merging and publishing. A verdict only counts for exactly
// the version that was read.
import { createHash } from "node:crypto";

export const shaOf = (data) => createHash("sha256").update(data).digest("hex");
export const pullKey = ({ number, sha }) => `pull-${number}-${sha}`, artKey = (unit, data) => `art-${unit}-${shaOf(data)}`;
const waits = () => Object.assign(new Error("waiting to be read"), { waiting: true });
/** One frame of a moving picture says nothing about the rest, so these are not shown. */
export const moves = (b) => b.subarray(0, 4).toString("latin1") === "GIF8" || (b.subarray(0, 4).toString("latin1") === "RIFF" && b.includes("ANIM")) || (b[0] === 0x89 && b.includes("acTL"));

/** Answers from verdicts already given. Anything without one waits, and is passed to `waiting`. */
export const deskStaff = (verdicts, waiting = () => {}) => ({
  moderate: async (kind, item, at) => { const key = pullKey(at), v = verdicts[key]; if (v) return v; waiting({ key, kind, item }); throw waits(); },
  look: async (item, file, data, unit) => { if (moves(data)) return { verdict: "hide", alt: "" }; const key = artKey(unit, data), v = verdicts[key]; if (v) return v; waiting({ key, kind: "art", item, file, data }); throw waits(); },
});
const CHOICES = { art: ["show", "hide"], other: ["approve", "changes", "reject"] };
/** Adds new answers to the file, only for things that really are waiting. The newest 300 are kept. */
export const record = (old, answers, waiting) => {
  const added = {};
  for (const [key, a] of Object.entries(answers)) {
    const w = waiting.find((x) => x.key === key); if (!w) throw new Error(`${key} is not waiting`);
    if (!CHOICES[w.kind === "art" ? "art" : "other"].includes(a?.verdict)) throw new Error(`${key}: the verdict must be one of ${CHOICES[w.kind === "art" ? "art" : "other"].join(", ")}`);
    const words = String(a[w.kind === "art" ? "alt" : "reason"] ?? "").trim().slice(0, 700); if (!words && a.verdict !== "hide") throw new Error(`${key}: say why in a sentence`);
    added[key] = w.kind === "art" ? { verdict: a.verdict, alt: words.slice(0, 160) } : { verdict: a.verdict, reason: words };
  }
  return Object.fromEntries([...Object.entries(old).filter(([k]) => !(k in added)), ...Object.entries(added)].slice(-300));
};

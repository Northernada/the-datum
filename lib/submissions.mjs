// Reads what guests send in: a small text file with a few named lines at the top.
export const PATHS = /^(features|cabal|ads)\/([a-z0-9][a-z0-9-]{2,59})\.md$/;
const NEED = { cabal: ["name", "who", "repo"], features: ["title", "author", "interest"], ads: ["name", "link"] };

export const parse = (kind, source) => {
  const bad = [], t = String(source).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (t.length > 8000) return { bad: ["The file is over 8,000 characters."] };
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(t);
  if (!m) return { bad: ["The file must start with the named lines between two rows of three dashes, as in the example."] };
  const head = {};
  for (const line of m[1].split("\n").filter((l) => l.trim())) {
    const p = /^([a-z]+):\s*(.*?)\s*$/.exec(line);
    if (!p || ![...NEED[kind], ...(kind === "features" ? ["link"] : [])].includes(p[1])) bad.push(`This line at the top is not one we use: "${line.replace(/[^\w :.,-]/g, "").slice(0, 60)}".`); else head[p[1]] = p[2].replace(/^"(.*)"$/, "$1");
  }
  for (const k of NEED[kind]) if (!head[k]) bad.push(`"${k}" is missing at the top.`);
  if (/[<>`\u0000-\u0008\u200b-\u200f\u202a-\u202e\u2066-\u2069]|!\[|\]\(|^#|https?:\/\//m.test(m[2])) bad.push("The text must be plain: no HTML, headings, images or links. Put one link at the top.");
  const body = m[2].split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  const item = kind === "features" ? { title: head.title, author: head.author, interest: head.interest, ...(head.link && { link: head.link }), body }
    : kind === "cabal" ? { name: head.name, who: head.who, repo: head.repo, text: body.join(" ") }
    : { name: head.name, link: head.link, text: body.join(" ") };
  return { bad, item };
};

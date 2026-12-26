// Reviews guest features, open-source projects and adverts sent as pull requests, takes payment for adverts,
// and merges what passes. It never merges code: only one new text file in features/, cabal/ or ads/.
import "../site/rules.js";
import { parse, PATHS } from "./submissions.mjs";

const BOT = "github-actions[bot]", HOUR = 3_600_000;
const MARK = /<!-- datum (\{.*?\}) -->/;
const PLACE = { lead: { headline: "x", body: ["x"], sources: [{ name: "a", url: "https://a.example" }, { name: "b", url: "https://b.example" }] }, stories: [], date: "2027-01-01", number: 1, cover: { alt: "x", caption: "x", shapes: [["rect", 0, 0, 32, 32, 0]] } };
/** The AI's words are shown in public, so no mentions, links or markup get through. */
export const plain = (t) => String(t ?? "").replace(/https?:\/\/\S+/g, "(link)").replace(/[@<>`*_\[\]#|\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 700);
/** Every advert gets its own exact amount, so a payment names its advert. */
export const priceFor = (n, ada) => BigInt(ada) * 1_000_000n + BigInt(n % 999_999) + 1n;
export const show = (lovelace) => `${lovelace / 1_000_000n}.${String(lovelace % 1_000_000n).padStart(6, "0")}`;

export const paid = async ({ address, lovelace, since, get, now }) => {
  const list = await get(address);
  // Twenty minutes deep before it counts.
  return list.find((u) => String(u.value) === String(lovelace) && u.block_time * 1000 >= since && u.block_time * 1000 <= now - HOUR / 3) ?? null;
};
export const moderate = async ({ gh, staff, config, payments, now = Date.now(), log = console.log }) => {
  const recent = await gh.commentsSince(new Date(now - 24 * HOUR).toISOString());
  let left = config.reviewsPerDay - recent.filter((c) => c.user?.login === BOT && MARK.test(c.body) && JSON.parse(MARK.exec(c.body)[1]).ai).length;
  const seen = new Set();
  for (const pr of await gh.open()) {
    try {
      const files = await gh.files(pr.number);
      if (!files.some((f) => /^(features|cabal|ads)\//.test(f.filename))) continue; // code changes are for people
      const notes = (await gh.comments(pr.number)).filter((c) => c.user?.login === BOT && MARK.test(c.body)).map((c) => JSON.parse(MARK.exec(c.body)[1]));
      const last = notes.at(-1), sha = pr.head.sha;
      const say = (state, words, extra = {}) => gh.say(pr.number, `${words}\n\n<!-- datum ${JSON.stringify({ sha, state, at: now, ...extra })} -->`);
      const quote = async (extra) => {
        const price = priceFor(pr.number, config.ads.priceAda);
        await say("pay", `This advert meets the rules.\n\nTo book it, pay **exactly ${show(price)} test ADA** here:\n\n${config.ads.page}?pay=${price}\n\nIt goes to the paper's adverts wallet on Midgard:\n\n\`${config.ads.address}\`\n\nThe odd amount is how your payment is recognised. I will check every half hour for ${config.ads.daysToPay} days. Do not change this pull request after paying, or it will need a new review.`, { ...extra, price: price.toString() });
      };
      const first = !seen.has(pr.user.login); seen.add(pr.user.login);

      if (last?.sha === sha) {
        if (last.state === "closed" && config.ads.address) { await quote(); continue; }
        if (last.state !== "pay" || !config.ads.address) continue;
        if (await paid({ address: config.ads.address, lovelace: last.price, since: last.at, get: payments, now })) {
          await gh.merge(pr.number, sha, `Advert from pull request ${pr.number}`);
          await say("done", "Paid, thank you. Your advert is booked for the next issue with a free space. Adverts run in the order they were paid for.");
          log(`#${pr.number}: advert paid and booked`);
        } else if (now - last.at > config.ads.daysToPay * 24 * HOUR) {
          await say("late", `No payment arrived within ${config.ads.daysToPay} days, so I am closing this. You are welcome to send it again.`);
          await gh.close(pr.number);
        }
        continue;
      }
      if (pr.draft) continue;
      const f = files[0], where = files.length === 1 && f.status === "added" && PATHS.exec(f.filename);
      if (!where || await gh.exists(f.filename)) {
        await say("shape", "To be considered for the paper, a pull request must add exactly one new file, in `features/`, `cabal/` or `ads/`, named with small letters, digits and dashes and ending in `.md`. Please change it and I will look again.");
        continue;
      }
      if (!first) { await say("wait", "One submission at a time, please. Push to this pull request again once your earlier one is settled."); continue; }
      const kind = where[1], { bad, item } = parse(kind, await gh.text(f.sha));
      const problems = bad.length ? bad : checkIssue({ ...PLACE, ...(kind === "ads" ? { ads: [item] } : kind === "cabal" ? { cabal: { stories: [], projects: [item] } } : { feature: item }) }).map((p) => `${p[0].toUpperCase()}${p.slice(1)}.`);
      if (problems.length) { await say("shape", `Not quite ready:\n\n${problems.slice(0, 8).map((p) => `- ${p}`).join("\n")}\n\nPush a fix and I will look again.`); continue; }
      const tries = notes.filter((n) => n.ai).length;
      if (tries >= config.reviewsPerPullRequest) { await say("limit", "This has had all its reviews. A person will need to look at it."); continue; }
      if (left <= 0) { log("Review limit for today reached"); continue; } // looked at again tomorrow
      left--;
      const r = await staff.moderate(kind, item, { number: pr.number, sha }), reason = plain(r?.reason);
      if (!["approve", "changes", "reject"].includes(r?.verdict)) throw new Error("the review came back unreadable");
      log(`#${pr.number}: ${kind} ${r?.verdict}`);
      if (r?.verdict === "approve" && kind !== "ads") {
        await gh.merge(pr.number, sha, `${{ cabal: "Cabal project" }[kind] ?? "Guest feature"} from pull request ${pr.number}`);
        await say("done", `Accepted, thank you. ${reason}\n\nIt will run in the next issue with space${{ cabal: ", in The Cabal" }[kind] ?? ", labelled as a guest feature with your name and interest"}.`, { ai: true });
      } else if (r?.verdict === "approve") {
        if (!config.ads.address) { await say("closed", "This advert meets the rules, but the paper is not taking payment yet. It stays here until it does.", { ai: true }); continue; }
        await quote({ ai: true });
      } else if (r?.verdict === "changes") await say("changes", `Close, but it needs a change: ${reason}\n\nPush a fix and I will look again.`, { ai: true });
      else { await say("rejected", `Not for this paper: ${reason || "it does not meet the rules."}`, { ai: true }); await gh.close(pr.number); }
    } catch (e) { if (e.waiting) left++; log(`#${pr.number}: ${e.message}`); } // nothing is merged on an error; tried again next time
  }
};

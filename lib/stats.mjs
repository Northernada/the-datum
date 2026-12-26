// The figures, fetched and worked out by code. No AI touches these numbers.
// Sources: Koios (the chain itself) and DefiLlama.
const KOIOS = "https://api.koios.rest/api/v1", EPOCH = 432_000, DAY = 86_400;
// The share of delegates' votes each kind of action needs. Others vary, so they are left out.
const NEEDS = { TreasuryWithdrawals: 67, NewConstitution: 75 };
const STABLE = /(USDC|USDM|USDA|IUSD|DJED|USDT|USDRF)/i;

export const fetchJson = async (url) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
      return await r.json();
    } catch (e) { if (i === 2) throw e; await new Promise((ok) => setTimeout(ok, 2000 * (i + 1))); }
  }
};
const change = (now, was) => (was > 0 ? Math.round((now / was - 1) * 1000) / 10 : null);
const short = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)}bn` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}m` : Math.round(n).toLocaleString("en-GB"));
const day = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const at = (list, t) => list.findLast((p) => p.t <= t + 3600)?.v;
const monthOf = (t) => new Date(t * 1000).toISOString().slice(0, 7);
const round = (n) => Math.round(n * 100) / 100;
/** Twelve months ending now. `before` is the month before the first, so every bar has a change. */
const chart = (title, unit, months) => {
  const list = [...months].sort(([a], [b]) => a.localeCompare(b)).slice(-13), first = list.length === 13 ? list.shift() : null;
  return { title, unit, before: first ? round(first[1]) : null, points: list.map(([m, v]) => [new Date(`${m}-15T12:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }), round(v)]) };
};
/** For amounts: where each month ended, or stands now. */
const monthEnds = (list, scale) => new Map(list.map((x) => [monthOf(x.t - 1), x.v / scale]));
/** For activity: the average per day over the epochs that ended in each month. */
const perDay = (epochs, pick) => {
  const sums = new Map();
  for (const e of epochs) { const s = sums.get(monthOf(e.end)) ?? [0, 0]; sums.set(monthOf(e.end), [s[0] + pick(e), s[1] + 5]); }
  return new Map([...sums].map(([m, [total, days]]) => [m, total / days / 1000]));
};

export const collect = async ({ get = fetchJson, now = Date.now() / 1000, log = () => {} } = {}) => {
  // One source being down costs one figure, not the paper.
  const ask = (url) => get(url).catch((e) => { log(`No figures from ${url.split("?")[0]}: ${e.message}`); return null; });
  const [epochs, totals, dreps, tvl, coins, dex, price, pools, open] = await Promise.all([
    ask(`${KOIOS}/epoch_info?select=epoch_no,tx_count,fees,end_time&order=epoch_no.desc&limit=90`),
    ask(`${KOIOS}/totals?order=epoch_no.desc&limit=2`),
    ask(`${KOIOS}/drep_epoch_summary?order=epoch_no.desc&limit=2`),
    ask("https://api.llama.fi/v2/historicalChainTvl/cardano"),
    ask("https://stablecoins.llama.fi/stablecoincharts/Cardano"),
    ask("https://api.llama.fi/overview/dexs/cardano?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true"),
    ask("https://coins.llama.fi/chart/coingecko:cardano?span=8&period=1d"),
    ask("https://yields.llama.fi/pools"),
    ask(`${KOIOS}/proposal_list?enacted_epoch=is.null&dropped_epoch=is.null&expired_epoch=is.null&order=block_time.desc`),
  ]);
  const rows = [], charts = [], row = (label, value, chg, note) => rows.push({ label, value, change: chg, note });

  const p = price?.coins?.["coingecko:cardano"]?.prices ?? [], ada = p.at(-1)?.price ?? null;
  if (ada) row("ADA price", `$${ada.toFixed(3)}`, change(ada, p.find((x) => x.timestamp >= p.at(-1).timestamp - 7 * DAY - 3600)?.price), "on the week");

  const tv = (tvl ?? []).map((x) => ({ t: Number(x.date), v: Number(x.tvl) })).filter((x) => x.v > 0);
  if (tv.length > 8 && now - tv.at(-1).t < 3 * DAY) {
    row("Value locked in apps (TVL)", `$${short(tv.at(-1).v)}`, change(tv.at(-1).v, at(tv, tv.at(-1).t - 7 * DAY)), "on the week");
    charts.push(chart("Value locked in apps", "$m", monthEnds(tv.slice(-420), 1e6)));
  }
  const sc = (coins ?? []).map((x) => ({ t: Number(x.date), v: Object.values(x.totalCirculatingUSD ?? {}).reduce((a, b) => a + Number(b), 0) })).filter((x) => x.v > 0);
  if (sc.length > 8 && now - sc.at(-1).t < 3 * DAY) {
    row("Stablecoins on Cardano", `$${short(sc.at(-1).v)}`, change(sc.at(-1).v, at(sc, sc.at(-1).t - 7 * DAY)), "on the week");
    charts.push(chart("Stablecoins on Cardano", "$m", monthEnds(sc.slice(-420), 1e6)));
  }
  const pool = (pools?.data ?? []).filter((x) => x.chain === "Cardano" && STABLE.test(x.symbol)).reduce((n, x) => n + (Number(x.tvlUsd) || 0), 0);
  if (pool > 0) row("Stablecoin liquidity", `$${short(pool)}`, null, "in pools that hold a stablecoin");
  if (dex?.total7d > 0) row("Traded on exchanges, 7 days", `$${short(dex.total7d)}`, typeof dex.change_7dover7d === "number" ? Math.round(dex.change_7dover7d * 10) / 10 : null, "on the week before");

  // Only finished epochs, so a part-finished one never looks like a crash.
  const done = (epochs ?? []).filter((e) => e.end_time <= now).reverse().map((e) => ({ n: e.epoch_no, tx: Number(e.tx_count), fees: Number(e.fees) / 1e6, end: e.end_time }));
  if (done.length > 1 && now - done.at(-1).end < 6 * DAY) {
    const [was, last] = done.slice(-2);
    row("Transactions, last epoch", last.tx.toLocaleString("en-GB"), change(last.tx, was.tx), "on the epoch before");
    charts.push(chart("Transactions a day", "thousand", perDay(done, (e) => e.tx)));
    // Fees are paid in ADA. Each epoch's are valued at ADA's price when that epoch ended.
    const old = (await ask(`https://coins.llama.fi/chart/coingecko:cardano?start=${done[0].end}&span=${done.length}&period=5d`))?.coins?.["coingecko:cardano"]?.prices ?? [];
    for (const e of done) { const near = old.find((x) => Math.abs(x.timestamp - e.end) < DAY); e.usd = near ? e.fees * near.price : null; }
    if (last.usd && was.usd) row("Network fee revenue, last epoch", `$${short(last.usd)}`, change(last.usd, was.usd), `${short(last.fees)} ADA`);
    if (done.every((e) => e.usd !== null)) charts.push(chart("Fee revenue a day", "$", perDay(done, (e) => e.usd * 1000)));
  }
  if (totals?.length) row("Treasury", `${short(Number(totals[0].treasury) / 1e6)} ADA`, change(Number(totals[0].treasury), Number(totals[1]?.treasury)), "on the epoch before");
  if (dreps?.length) row("ADA with voting delegates", `${short(Number(dreps[0].amount) / 1e6)}`, change(Number(dreps[0].amount), Number(dreps[1]?.amount)), "on the epoch before");

  const first = epochs?.find((e) => e.end_time), actions = [];
  for (const g of (open ?? []).slice(0, 10)) {
    const votes = await ask(`${KOIOS}/proposal_voting_summary?_proposal_id=${encodeURIComponent(g.proposal_id)}`);
    const v = Array.isArray(votes) ? votes[0] : votes, asked = [g.withdrawal ?? []].flat().reduce((n, w) => n + Number(w.amount ?? 0), 0) / 1e6;
    // An action can be voted on until the epoch it expires in begins.
    const closes = first && Number.isInteger(g.expiration) ? first.end_time + (g.expiration - first.epoch_no - 1) * EPOCH : null;
    if (closes && closes < now) continue;
    actions.push({ ends: closes, id: g.proposal_id, title: String(g.meta_json?.body?.title ?? g.proposal_type).slice(0, 90), kind: g.proposal_type, ask: asked ? `${short(asked)} ADA` : null,
      closes: closes ? day(closes) : null, needs: NEEDS[g.proposal_type] ?? null, committee: Number.isInteger(v?.committee_yes_votes_cast) ? v.committee_yes_votes_cast : null,
      link: `https://explorer.cardano.org/governance-action/${g.proposal_id}`, full: String(g.meta_json?.body?.abstract ?? "").slice(0, 2500),
      yes: typeof v?.drep_yes_pct === "number" ? Math.round(v.drep_yes_pct * 10) / 10 : null });
  }
  // Closing soonest first.
  actions.sort((a, b) => (a.ends ?? Infinity) - (b.ends ?? Infinity));
  if (rows.length < 4) throw new Error("too few figures could be fetched");
  return { numbers: { asOf: day(now), rows, charts, sources: [{ name: "Koios", url: "https://koios.rest/" }, { name: "DefiLlama", url: "https://defillama.com/chain/Cardano" }] }, actions };
};

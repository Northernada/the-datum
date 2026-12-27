// The house bot, which keeps orders on both sides, and the pretend traders used in practice.
const pick = (l) => l[Math.floor(Math.random() * l.length)], near = (x, tick) => Math.max(tick, Math.round(x / tick) * tick);

/** The orders the house bot wants open around a fair price. */
export const ladder = ({ fair, tick, levels = 5, step = .0015, lots = 200 }) => Array.from({ length: levels }, (_, i) => { const away = Math.max(tick * (i + 1), fair * step * (i + 1)), size = Math.round(lots * (1 + i * .5)); return [{ side: "buy", limit: near(fair - away, tick), lots: size }, { side: "sell", limit: near(fair + away, tick), lots: size }]; }).flat();
/** What to cancel and what to add, leaving orders that are already right alone. */
export const steer = (open, want, close = 0) => { const left = [...want], stale = []; for (const o of open) { const i = left.findIndex((w) => w.side === o.side && Math.abs(w.limit - o.limit) <= close && o.lots >= w.lots * .5); if (i >= 0) left.splice(i, 1); else stale.push(o); } return { stale, fresh: left }; };

export class House {
  constructor({ exchange, address, send, fair, options = {} }) { Object.assign(this, { exchange, address, send, fair, options }); }
  async turn() {
    const v = this.exchange.view(this.exchange.chain.keysOf(this.address).pay); if (!v.ready) return; const fair = await this.fair(v.market.last); if (!fair) return;
    const { stale, fresh } = steer(v.mine, ladder({ fair, tick: v.market.tick, ...this.options }), fair * (this.options.close ?? 0));
    for (const o of stale.slice(0, 4)) await this.send({ kind: "cancel", address: this.address, ref: o.ref }).catch(() => {});
    for (const o of fresh.slice(0, 4)) await this.send({ kind: "place", address: this.address, ...o }).catch(() => {});
  }
}
/** Pretend traders for practice: people with opinions, arriving one at a time. */
export const crowd = ({ exchange, chain, units, people = 14 }) => {
  const names = Array.from({ length: people }, (_, i) => (i + 1).toString(16).padStart(2, "0").repeat(28)), house = "ee".repeat(28); let drift = exchange.home?.last ?? 127_000;
  for (const n of names) chain.give(n, { [units.base]: 9e12, [units.quote]: 9e12 }); chain.give(house, { [units.base]: 9e13, [units.quote]: 9e13 });
  const send = async (r) => { const { id } = await exchange.prepare(r); await chain.finish({ id }); };
  const bot = new House({ exchange, address: house, send, fair: async () => { drift *= 1 + (Math.random() - .5) * .0016; return drift; }, options: { lots: 400 } });
  return { house, bot: () => bot.turn(), someone: async () => {
    const h = exchange.home; if (!h) return; const who = pick(names), mine = exchange.orders.filter((o) => o.owner === who); if (mine.length > 3) return send({ kind: "cancel", address: who, ref: pick(mine).ref }).catch(() => {});
    const side = Math.random() < .5 ? "buy" : "sell", keen = (Math.random() * 1.5 - .45) * .006, limit = near(drift * (1 + (side === "buy" ? keen : -keen)), h.tick), lots = pick([25, 40, 60, 100, 150, 250, 400, 750]);
    return send({ kind: "place", address: who, side, limit, lots }).catch(() => {});
  } };
};

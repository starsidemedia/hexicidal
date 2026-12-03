// ============================================================================
//  SECRET LAIR VALUE TRACKING
//  Secret Lairs are tracked like an investment: what the drop cost at release
//  vs. what its cards are worth today. A daily GitHub Action
//  (scripts/value_history.py) re-prices them into data/value-history/.
// ============================================================================
import fs from "node:fs";
import path from "node:path";
import type { Opening, PullCard } from "@/lib/openings";

export type ValuePoint = { date: string; value: number; prices: Record<string, number | null>; source?: string };

type History = {
  slug: string;
  releasePrice: number | null;
  releasedAt?: string;
  updatedAt?: string;
  cards: Record<string, { stale?: boolean }>;
  points: ValuePoint[];
};

export type CardMove = { first: number | null; now: number | null; pct: number | null; since: string };

export type Investment = {
  releasePrice: number | null;
  releasedAt: string | null;
  value: number;
  asOf: string;
  change: number | null;
  changePct: number | null;
  firstTracked: string;
  points: { date: string; value: number }[];
  moves: CardMove[]; // same order as opening.cards
};

const DIR = path.join(process.cwd(), "data", "value-history");

/** Same key rule as scripts/value_history.py. */
export function cardKeys(cards: Pick<PullCard, "name" | "set" | "cn">[]): string[] {
  const seen = new Map<string, number>();
  return cards.map((c) => {
    const base = c.set && c.cn ? `${c.set}:${c.cn}` : c.name.trim().toLowerCase();
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}#${n}`;
  });
}

function history(slug: string): History | null {
  const p = path.join(DIR, `${slug}.json`);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as History) : null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Value today vs. release price, the value over time, and each card's move. */
export function investment(o: Opening): Investment {
  const h = history(o.slug);
  const keys = cardKeys(o.cards);
  const studio: ValuePoint = {
    date: o.pricesAsOf,
    value: o.total,
    prices: Object.fromEntries(keys.map((k, i) => [k, o.cards[i].price])),
  };
  // Studio's own price check counts as a point too, and wins on its date.
  const byDate = new Map<string, ValuePoint>();
  for (const p of h?.points ?? []) byDate.set(p.date, p);
  if (!byDate.has(studio.date) || byDate.get(studio.date)?.source !== "studio") byDate.set(studio.date, studio);
  const points = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const first = points[0];
  const last = points[points.length - 1];
  const release = o.paid;
  return {
    releasePrice: release,
    releasedAt: h?.releasedAt ?? null,
    value: last.value,
    asOf: last.date,
    change: release !== null ? round(last.value - release) : null,
    changePct: release ? (last.value - release) / release : null,
    firstTracked: first.date,
    points: points.map((p) => ({ date: p.date, value: p.value })),
    moves: keys.map((k) => {
      const a = first.prices[k] ?? null;
      const b = last.prices[k] ?? null;
      return { first: a, now: b, pct: a && b !== null ? (b - a) / a : null, since: first.date };
    }),
  };
}

/** A Secret Lair with its card prices, total and profit brought up to today's values. */
export function withCurrentValue(o: Opening): Opening {
  if (o.kind !== "secret-lair") return o;
  const inv = investment(o);
  const cards = o.cards.map((c, i) => ({ ...c, price: inv.moves[i].now ?? c.price, hit: false }));
  return { ...o, cards, total: inv.value, pricesAsOf: inv.asOf, profit: inv.change, investment: inv };
}

export function pct(p: number | null, digits = 1): string {
  if (p === null || !Number.isFinite(p)) return "—";
  const v = (p * 100).toFixed(digits);
  return `${p >= 0 ? "+" : ""}${v}%`;
}

// ============================================================================
//  PULL TRACKER DATA
//  One JSON file per opening lives in /data/openings. They're written by the
//  Hexicidal Studio dashboard ("Publish to website") - don't hand-edit them.
// ============================================================================
import fs from "node:fs";
import path from "node:path";
import { featuredVideos, featuredTikToks } from "@/lib/site-config";
import { withCurrentValue, type Investment } from "@/lib/value";

export type Game = "mtg" | "pokemon" | "riftbound";

// What each game is called, where its prices come from, and who owns its card art.
export const GAMES: Record<Game, { label: string; source: string; images: string }> = {
  mtg: { label: "Magic", source: "Scryfall", images: "Wizards of the Coast, via Scryfall" },
  pokemon: { label: "Pokémon", source: "TCGdex", images: "The Pokémon Company, via TCGdex" },
  riftbound: { label: "Riftbound", source: "TCGCSV", images: "Riot Games, via TCGplayer" },
};

export const gameOf = (o: { game?: Game }): Game => (o.game && o.game in GAMES ? o.game : "mtg");

export type PullCard = {
  name: string;
  printing: string;
  set: string;
  cn: string;
  price: number | null;
  image: string;
  scryfall: string; // the card's page on its price source (Scryfall or TCGplayer)
  hit: boolean;
  tcgplayer?: string; // TCGplayer product page (Studio adds it; older openings use data/tcgplayer-ids.json)
};

export type Opening = {
  slug: string;
  videoId?: string; // our ID for the video: hexicidal.com/v/<id> and Impact subId2 (missing = slug minus dashes)
  title: string;
  series: string;
  game?: Game; // missing = Magic (openings published before other games)
  kind: "pack" | "secret-lair";
  foil: boolean;
  date: string; // YYYY-MM-DD opened
  pricesAsOf: string; // YYYY-MM-DD prices captured
  paid: number | null;
  total: number;
  profit: number | null;
  cards: PullCard[];
  posts: { youtube?: string; tiktok?: string; instagram?: string };
  youtubeId?: string;
  tiktokId?: string;
  // Secret Lairs only: release price vs. value today (cards, total and profit
  // above are already today's values for them).
  investment?: Investment;
};

const DIR = path.join(process.cwd(), "data", "openings");

export function getOpenings(): Opening[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => withCurrentValue(tidy(JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as Opening)))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

// ---------------------------------------------------------------------------
//  Name cleanup: the dashboard sometimes publishes raw job names
//  ("MB2_Pack_17", "mystery_booster_2_pack_1"). Tidy them for display and
//  so every pack of a product groups under one series. Files stay untouched.
// ---------------------------------------------------------------------------
const SERIES_ALIASES: Record<string, string> = {
  mb2: "Mystery Booster 2",
};

function cleanName(raw: string): string {
  let s = raw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  if (s === s.toLowerCase()) s = s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const [first, ...rest] = s.split(" ");
  const alias = SERIES_ALIASES[first.toLowerCase()];
  return alias ? [alias, ...rest].join(" ") : s;
}

function cleanSeries(raw: string): string {
  return cleanName(raw).replace(/\s+pack\s+\d+$/i, "").trim();
}

function tidy(o: Opening): Opening {
  return { ...o, title: cleanName(o.title), series: cleanSeries(o.series) };
}

export function getOpening(slug: string): Opening | undefined {
  return getOpenings().find((o) => o.slug === slug);
}

/** Letters and digits only, so it works as an Impact sub ID. Same rule as Studio's affiliate.py. */
export const videoIdOf = (o: Pick<Opening, "slug" | "videoId">): string =>
  o.videoId || o.slug.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 64);

/** The opening for hexicidal.com/v/<id>: its video ID, or (old links) its slug. */
export function getOpeningByVideoId(id: string): Opening | undefined {
  const want = id.toLowerCase();
  const all = getOpenings();
  return all.find((o) => videoIdOf(o) === want) ?? all.find((o) => o.slug === want);
}

// ---------------------------------------------------------------------------
//  Stats
// ---------------------------------------------------------------------------
export type Totals = { count: number; spent: number; value: number; net: number; tracked: number };

export function totals(list: Opening[]): Totals {
  const paidOnes = list.filter((o) => o.paid !== null);
  const spent = paidOnes.reduce((s, o) => s + (o.paid ?? 0), 0);
  const valueOfPaid = paidOnes.reduce((s, o) => s + o.total, 0);
  return {
    count: list.length,
    spent,
    value: list.reduce((s, o) => s + o.total, 0),
    net: valueOfPaid - spent,
    tracked: paidOnes.length,
  };
}

export type SeriesStats = {
  series: string;
  game: Game;
  kind: Opening["kind"];
  count: number;
  avgValue: number;
  avgPaid: number | null;
  avgProfit: number | null;
  winRate: number | null; // share of openings that beat their price
  best: { card: PullCard; opening: Opening } | null;
};

export function seriesStats(list: Opening[]): SeriesStats[] {
  const groups = new Map<string, Opening[]>();
  // grouped per game too, so a "Booster Pack" series in two games stays two cards
  for (const o of list) {
    const key = `${gameOf(o)}|${o.series}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  return [...groups.entries()]
    .map(([, os]) => {
      const series = os[0].series;
      const paid = os.filter((o) => o.paid !== null);
      let best: SeriesStats["best"] = null;
      for (const o of os)
        for (const c of o.cards)
          if (c.price !== null && (!best || c.price > (best.card.price ?? 0))) best = { card: c, opening: o };
      return {
        series,
        game: gameOf(os[0]),
        kind: os[0].kind,
        count: os.length,
        avgValue: os.reduce((s, o) => s + o.total, 0) / os.length,
        avgPaid: paid.length ? paid.reduce((s, o) => s + (o.paid ?? 0), 0) / paid.length : null,
        avgProfit: paid.length ? paid.reduce((s, o) => s + (o.profit ?? 0), 0) / paid.length : null,
        winRate: paid.length ? paid.filter((o) => (o.profit ?? 0) >= 0).length / paid.length : null,
        best,
      };
    })
    .sort((a, b) => b.count - a.count || a.series.localeCompare(b.series));
}

export function biggestHits(list: Opening[], n: number) {
  return list
    .filter((o) => o.kind !== "secret-lair") // Secret Lairs are tracked as investments, not hits
    .flatMap((o) => o.cards.filter((c) => c.price !== null).map((card) => ({ card, opening: o })))
    .sort((a, b) => (b.card.price ?? 0) - (a.card.price ?? 0))
    .slice(0, n);
}

// ---------------------------------------------------------------------------
//  Latest videos: newest posted openings first, then the hand-picked IDs
// ---------------------------------------------------------------------------
export function latestYouTube(n: number): { id: string; title: string; opening?: Opening }[] {
  const fromPulls = getOpenings()
    .filter((o) => o.youtubeId)
    .map((o) => ({ id: o.youtubeId as string, title: o.title, opening: o }));
  return dedupe<{ id: string; title: string; opening?: Opening }>([...fromPulls, ...featuredVideos], (v) => v.id).slice(0, n);
}

export function latestTikToks(n: number): { id: string; opening?: Opening }[] {
  const fromPulls = getOpenings()
    .filter((o) => o.tiktokId)
    .map((o) => ({ id: o.tiktokId as string, opening: o }));
  return dedupe<{ id: string; opening?: Opening }>([...fromPulls, ...featuredTikToks], (v) => v.id).slice(0, n);
}

function dedupe<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((t) => (seen.has(key(t)) ? false : (seen.add(key(t)), true)));
}

// ---------------------------------------------------------------------------
//  Formatting
// ---------------------------------------------------------------------------
export const money = (v: number) =>
  "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const signed = (v: number) => (v >= 0 ? "+" : "−") + money(Math.abs(v));

/** Whole dollars, for big headline numbers where cents would overflow the box. */
export const signedWhole = (v: number) =>
  (v >= 0 ? "+" : "−") + "$" + Math.round(Math.abs(v)).toLocaleString("en-US");

export const prettyDate = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

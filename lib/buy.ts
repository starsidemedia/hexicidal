// Outbound "buy" links, wrapped in the TCGplayer affiliate link (Impact) when one is set.
//
// The tracking link is NOT in this repo: it's the Vercel environment variable
// TCGPLAYER_AFFILIATE_BASE (the full link from Impact's "Create a link" box,
// e.g. https://tcgplayer.pxf.io/c/1234567/123456/12345). Without it, buy links
// are plain TCGplayer links and the affiliate disclosure stays hidden.
//
// Deep link: <base>?u=<product page>&subId1=<platform>&subId2=<video id>&subId3=<card>
// Same format as Studio's affiliate.py, so Impact reports line up.
import fs from "node:fs";
import path from "node:path";
import type { Game, PullCard } from "@/lib/openings";

export type Platform = "site" | "youtube" | "tiktok" | "instagram";
export const PLATFORMS: Platform[] = ["site", "youtube", "tiktok", "instagram"];

const LINE: Record<Game, string> = {
  mtg: "magic",
  pokemon: "pokemon",
  riftbound: "all",
};

const SUB_KEYS = new Set(["u", "subid1", "subid2", "subid3"]);

/** The base tracking link, or "" if unset or not a deep-linkable Impact link. */
function readBase(): string {
  const raw = (process.env.TCGPLAYER_AFFILIATE_BASE || "").trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || !/^\/c\/\d+\/\d+\/\d+\/?$/.test(u.pathname)) {
      console.warn("TCGPLAYER_AFFILIATE_BASE isn't a full Impact tracking link; buy links stay plain.");
      return "";
    }
    for (const k of Array.from(u.searchParams.keys())) if (SUB_KEYS.has(k.toLowerCase())) u.searchParams.delete(k);
    u.pathname = u.pathname.replace(/\/$/, "");
    return u.toString();
  } catch {
    return "";
  }
}

const BASE = readBase();
export const hasAffiliate = Boolean(BASE);
export const buyRel = hasAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer";
export const DISCLOSURE = "Paid links: I earn a commission from TCGplayer on purchases made through the links on this page. #ad";

export const subId = (s: string) => s.replace(/[^A-Za-z0-9]/g, "").slice(0, 64);

/** Affiliate deep link to a TCGplayer page (the plain page when no base link is set). */
export function affiliateUrl(target: string, platform: Platform, videoId: string, item = ""): string {
  if (!BASE) return target;
  const u = new URL(BASE);
  u.searchParams.set("u", target);
  u.searchParams.set("subId1", platform);
  u.searchParams.set("subId2", subId(videoId) || "none");
  if (subId(item)) u.searchParams.set("subId3", subId(item)); // which card (or "sealed") got the click
  return u.toString().replace(/\+/g, "%20");
}

// Older openings (published before Studio added each card's TCGplayer page):
// "set:cn" -> TCGplayer product ID, filled in by scripts/tcgplayer_ids.py.
let IDS: Record<string, number> | null = null;
function knownIds(): Record<string, number> {
  if (IDS) return IDS;
  try {
    IDS = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "tcgplayer-ids.json"), "utf8"));
  } catch {
    IDS = {};
  }
  return IDS!;
}

/** The card's TCGplayer product page, or a TCGplayer search for it. */
export function cardProductUrl(card: PullCard, game: Game): string {
  if (card.tcgplayer) return card.tcgplayer;
  const id = card.set && card.cn ? knownIds()[`${card.set}:${card.cn}`] : undefined;
  if (id) return `https://www.tcgplayer.com/product/${id}`;
  const extra = game === "pokemon" ? ` ${card.printing.replace(/\s*\([^)]*\)\s*$/, "")}` : "";
  return `https://www.tcgplayer.com/search/${LINE[game]}/product?q=${encodeURIComponent((card.name + extra).trim())}`;
}

export function buyCardUrl(card: PullCard, game: Game, videoId: string, platform: Platform = "site"): string {
  return affiliateUrl(cardProductUrl(card, game), platform, videoId, card.name.toLowerCase());
}

export function buyProductUrl(query: string, game: Game, videoId = "shop"): string {
  return affiliateUrl(
    `https://www.tcgplayer.com/search/${LINE[game]}/product?q=${encodeURIComponent(query)}&productTypeName=Sealed+Products`,
    "site",
    videoId,
    "sealed",
  );
}

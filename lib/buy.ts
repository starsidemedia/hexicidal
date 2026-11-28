// Outbound "buy" links for the Pull Tracker, wrapped in the affiliate link when one is set.
import { affiliates } from "@/lib/site-config";
import type { Game } from "@/lib/openings";

const LINE: Record<Game, string> = {
  mtg: "magic",
  pokemon: "pokemon",
  riftbound: "all",
};

export const hasAffiliate = Boolean(affiliates.tcgplayer.trim());

function wrap(url: string): string {
  const base = affiliates.tcgplayer.trim();
  if (!base) return url;
  return `${base}${base.includes("?") ? "&" : "?"}u=${encodeURIComponent(url)}`;
}

export function buyCardUrl(name: string, game: Game): string {
  return wrap(`https://www.tcgplayer.com/search/${LINE[game]}/product?q=${encodeURIComponent(name)}`);
}

export function buyProductUrl(query: string, game: Game): string {
  return wrap(
    `https://www.tcgplayer.com/search/${LINE[game]}/product?q=${encodeURIComponent(query)}&productTypeName=Sealed+Products`,
  );
}

export const buyRel = hasAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer";

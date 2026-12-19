import Link from "next/link";
import { GAMES, gameOf, money, signed, videoIdOf, type Game, type Opening, type PullCard } from "@/lib/openings";
import { buyCardUrl, buyProductUrl, buyRel, hasAffiliate } from "@/lib/buy";
import { links } from "@/lib/site-config";
import { MoveLine } from "@/components/investment";
import type { CardMove } from "@/lib/value";

export function StatTile({
  label,
  value,
  color = "bg-white",
  tilt = "rotate-1",
  note,
}: {
  label: string;
  value: string;
  color?: string;
  tilt?: string;
  note?: string;
}) {
  return (
    <div className={`card ${color} ${tilt} p-5`}>
      <p className="font-display text-xs font-black uppercase tracking-wider text-ink/60">{label}</p>
      <p className="mt-1 font-display text-3xl font-black sm:text-4xl">{value}</p>
      {note && <p className="mt-1 font-body text-sm font-medium text-ink/60">{note}</p>}
    </div>
  );
}

export function ProfitBadge({ profit, big = false }: { profit: number | null; big?: boolean }) {
  if (profit === null) return null;
  const up = profit >= 0;
  return (
    <span
      className={`inline-block rounded-lg border-[3px] border-ink px-2 py-0.5 font-display font-black uppercase ${
        up ? "bg-pop-lime" : "bg-pop-pink text-white"
      } ${big ? "text-xl sm:text-2xl" : "text-xs"}`}
    >
      {up ? "Profit" : "Loss"} {signed(profit)}
    </span>
  );
}

const GAME_PILL: Record<Game, string> = {
  mtg: "bg-pop-cyan",
  pokemon: "bg-pop-yellow",
  riftbound: "bg-pop-lime",
};

export function KindPill({ o }: { o: Pick<Opening, "kind" | "foil" | "game"> }) {
  const game = gameOf(o);
  const color = o.kind === "secret-lair" ? "bg-pop-purple text-white" : GAME_PILL[game];
  const label = o.kind === "secret-lair" ? "Secret Lair" : game === "mtg" ? "Pack" : `${GAMES[game].label} · Pack`;
  return (
    <span className={`pill ${color} text-xs`}>
      {label}
      {o.foil ? " · Foil" : ""}
    </span>
  );
}

export function CardTile({
  card,
  opening,
  game,
  index = 0,
  move,
  videoId,
}: {
  card: PullCard;
  opening?: Opening;
  game?: Game;
  index?: number;
  move?: CardMove; // Secret Lairs: the card's price move since it was first priced
  videoId?: string; // which video the buy link is credited to (Impact subId2)
}) {
  const g = game ?? (opening ? gameOf(opening) : "mtg");
  const vid = videoId ?? (opening ? videoIdOf(opening) : "site");
  const tilt = index % 3 === 0 ? "rotate-1" : index % 3 === 1 ? "-rotate-1" : "rotate-0";
  return (
    <figure className={`card relative overflow-hidden p-2 ${tilt} ${card.hit ? "bg-pop-yellow" : "bg-white"}`}>
      {card.hit && (
        <span className="absolute left-3 top-3 z-10 rounded-md border-[3px] border-ink bg-pop-pink px-2 py-0.5 font-display text-[10px] font-black uppercase text-white">
          Big hit
        </span>
      )}
      <a href={card.scryfall || undefined} target="_blank" rel="noopener noreferrer">
        {card.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.image}
            alt={card.name}
            loading="lazy"
            className="aspect-[488/680] w-full rounded-lg border-2 border-ink bg-cream object-contain"
          />
        ) : (
          <div className="flex aspect-[488/680] w-full items-center justify-center rounded-lg border-2 border-ink bg-cream p-3 text-center font-display text-sm font-black uppercase">
            {card.name}
          </div>
        )}
      </a>
      <figcaption className="px-1 pb-1 pt-2">
        <p className="font-display text-sm font-black uppercase leading-tight">{card.name}</p>
        <p className="mt-0.5 truncate font-body text-xs font-medium text-ink/60" title={card.printing}>
          {card.printing}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="font-display text-lg font-black">{card.price !== null ? money(card.price) : "—"}</span>
          <a
            href={buyCardUrl(card, g, vid)}
            target="_blank"
            rel={buyRel}
            data-aff=""
            className="shrink-0 rounded-md border-2 border-ink bg-pop-lime px-2 py-0.5 font-display text-[10px] font-black uppercase hover:bg-pop-yellow"
          >
            Buy
          </a>
        </div>
        {move && <MoveLine move={move} />}
        {opening && (
          <div className="mt-1">
            <Link href={`/pulls/${opening.slug}`} className="block truncate font-body text-xs font-bold text-pop-pink hover:underline">
              {opening.title}
            </Link>
          </div>
        )}
      </figcaption>
    </figure>
  );
}

export function PricesNote({ asOf, games = ["mtg"] }: { asOf?: string; games?: Game[] }) {
  const list = Array.from(new Set(games));
  const sources = list.map((g) => GAMES[g].source).join(", ");
  const images = list.map((g) => `${list.length > 1 ? GAMES[g].label + " images" : "Card images"} © ${GAMES[g].images}`);
  return (
    <p className="font-body text-xs font-medium text-ink/50">
      Prices are TCGplayer market values via {sources}
      {asOf ? `, captured ${asOf}` : ""}. They move daily. Not financial advice. {images.join(". ")}.
      {hasAffiliate && " Buy links are affiliate links: if you purchase through them, Hexicidal may earn a commission at no extra cost to you."}
    </p>
  );
}

export function SupportBox({ o }: { o: Opening }) {
  const game = gameOf(o);
  const product = o.kind === "secret-lair" ? o.title : o.series;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card -rotate-1 bg-pop-cyan p-6">
        <p className="font-display text-xs font-black uppercase tracking-wider text-ink/60">Feeling lucky?</p>
        <p className="mt-1 font-display text-2xl font-black uppercase leading-tight">Crack your own {product}</p>
        <p className="mt-2 font-body text-sm font-medium">See current listings and prices on TCGplayer.</p>
        <a href={buyProductUrl(product, game, videoIdOf(o))} target="_blank" rel={buyRel} data-aff="" className="btn mt-4 bg-white">
          Shop {product} →
        </a>
      </div>
      <div className="card rotate-1 bg-pop-yellow p-6">
        <p className="font-display text-xs font-black uppercase tracking-wider text-ink/60">Enjoyed the rip?</p>
        <p className="mt-1 font-display text-2xl font-black uppercase leading-tight">Fund the next one</p>
        <p className="mt-2 font-body text-sm font-medium">Every tip goes straight into more product to open.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={links.patreon} target="_blank" rel="noopener noreferrer" className="btn bg-pop-pink text-white">
            Join on Patreon
          </a>
          <a href={links.donate} target="_blank" rel="noopener noreferrer" className="btn bg-white">
            Tip the jar
          </a>
        </div>
      </div>
    </div>
  );
}

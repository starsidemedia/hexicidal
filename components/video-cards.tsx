import Link from "next/link";
import { buyCardUrl, buyRel, hasAffiliate } from "@/lib/buy";
import { gameOf, money, videoIdOf, type Opening } from "@/lib/openings";

// Under a video embed: the cards that show up in that video, each linking to
// TCGplayer (credited to the video), plus a link to the video's shop page.
// Small openings (Secret Lairs) list every card in the order they appear;
// big ones (booster packs) list the four most valuable.
export default function VideoCards({ o }: { o: Opening }) {
  const game = gameOf(o);
  const vid = videoIdOf(o);
  const priced = o.cards.filter((c) => c.price !== null);
  const shown =
    o.cards.length <= 8 ? o.cards : [...priced].sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, 4);

  return (
    <div className="bg-white p-3">
      <p className="font-display text-[11px] font-black uppercase tracking-wider text-ink/60">
        {o.cards.length <= 8 ? "Cards in this video" : "Best pulls in this video"}
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {shown.map((card, i) => (
          <li key={`${card.name}-${i}`}>
            <a
              href={buyCardUrl(card, game, vid)}
              target="_blank"
              rel={buyRel}
              data-aff=""
              className="flex items-center gap-2 rounded-lg border-2 border-ink bg-cream px-2 py-1 transition-colors hover:bg-pop-yellow"
            >
              {card.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={card.image}
                  alt=""
                  loading="lazy"
                  className="aspect-[488/680] w-7 shrink-0 self-center rounded-sm border border-ink object-contain"
                />
              ) : null}
              <span className="line-clamp-2 min-w-0 flex-1 font-body text-sm font-bold leading-tight">{card.name}</span>
              <span className="shrink-0 font-display text-sm font-black">
                {card.price !== null ? money(card.price) : "—"}
              </span>
              <span className="shrink-0 rounded border-2 border-ink bg-pop-lime px-1 font-display text-[10px] font-black uppercase">
                Buy
              </span>
            </a>
          </li>
        ))}
      </ul>
      <Link
        href={`/v/${vid}`}
        className="mt-2 inline-block font-display text-xs font-black uppercase text-pop-pink hover:underline"
      >
        Every card from this video ({o.cards.length}) →
      </Link>
      {hasAffiliate && <p className="mt-1 font-body text-[10px] text-ink/50">Paid links: I earn a commission from TCGplayer. #ad</p>}
    </div>
  );
}

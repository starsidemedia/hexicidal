import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import { YouTubeIcon, TikTokIcon, InstagramIcon } from "@/components/icons";
import { KindPill, PricesNote } from "@/components/pull-ui";
import { DISCLOSURE, buyCardUrl, buyRel, hasAffiliate } from "@/lib/buy";
import { gameOf, getOpeningByVideoId, getOpenings, money, prettyDate, videoIdOf } from "@/lib/openings";

// hexicidal.com/v/<video id>: the "shop this video" page that captions and bio
// links point to. Every card from the video with its price and a TCGplayer link.
type Props = { params: { id: string } };

export function generateStaticParams() {
  return getOpenings().map((o) => ({ id: videoIdOf(o) }));
}

export function generateMetadata({ params }: Props): Metadata {
  const o = getOpeningByVideoId(params.id);
  if (!o) return {};
  return {
    title: `${o.title}: every card`,
    description: `Every card from my ${o.title} video, priced, with TCGplayer links.`,
    alternates: { canonical: `/v/${videoIdOf(o)}` },
  };
}

export default function VideoShopPage({ params }: Props) {
  const o = getOpeningByVideoId(params.id);
  if (!o) notFound();
  const vid = videoIdOf(o);
  if (params.id !== vid) permanentRedirect(`/v/${vid}`);
  const game = gameOf(o);
  const cards = [...o.cards].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  const value = o.investment?.value ?? o.total;

  return (
    <main>
      <Navbar />

      {hasAffiliate && (
        <div className="border-b-[3px] border-ink bg-pop-yellow">
          <p className="mx-auto max-w-3xl px-4 py-2 text-center font-body text-sm font-bold sm:px-6">{DISCLOSURE}</p>
        </div>
      )}

      <section className="dots border-b-[3px] border-ink">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <KindPill o={o} />
            <span className="pill bg-white text-xs">Opened {prettyDate(o.date)}</span>
          </div>
          <h1 className="mt-4 font-display text-3xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {o.title}
          </h1>
          <p className="mt-3 font-body text-lg font-medium">
            {cards.length} cards, worth <b>{money(value)}</b>
            {o.investment ? " today" : ""}. Tap a card to find your own copy on TCGplayer.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {o.posts.tiktok && (
              <a href={o.posts.tiktok} target="_blank" rel="noopener noreferrer" className="btn bg-pop-cyan text-sm">
                <TikTokIcon className="h-4 w-4" /> Watch
              </a>
            )}
            {o.posts.youtube && (
              <a href={o.posts.youtube} target="_blank" rel="noopener noreferrer" className="btn bg-pop-pink text-sm text-white">
                <YouTubeIcon className="h-4 w-4" /> Watch
              </a>
            )}
            {o.posts.instagram && (
              <a href={o.posts.instagram} target="_blank" rel="noopener noreferrer" className="btn bg-pop-yellow text-sm">
                <InstagramIcon className="h-4 w-4" /> Watch
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <ol className="flex flex-col gap-3">
          {cards.map((card, i) => (
            <li key={`${card.name}-${i}`}>
              <a
                href={buyCardUrl(card, game, vid)}
                target="_blank"
                rel={buyRel}
                data-aff=""
                className={`card flex items-center gap-3 p-2 pr-3 transition-transform hover:-rotate-1 ${
                  card.hit ? "bg-pop-yellow" : "bg-white"
                }`}
              >
                {card.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={card.image}
                    alt=""
                    loading={i < 6 ? "eager" : "lazy"}
                    className="aspect-[488/680] w-16 shrink-0 self-center rounded-md border-2 border-ink bg-cream object-contain sm:w-20"
                  />
                ) : (
                  <div className="aspect-[488/680] w-16 shrink-0 rounded-md border-2 border-ink bg-cream sm:w-20" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-black uppercase leading-tight sm:text-lg">{card.name}</p>
                  <p className="truncate font-body text-xs font-medium text-ink/60">{card.printing}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-xl font-black">{card.price !== null ? money(card.price) : "—"}</p>
                  <span className="mt-1 inline-block rounded-md border-2 border-ink bg-pop-lime px-2 py-0.5 font-display text-[10px] font-black uppercase">
                    TCGplayer →
                  </span>
                </div>
              </a>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/pulls/${o.slug}`} className="btn bg-white">
            Full breakdown →
          </Link>
          <Link href="/links" data-from="" className="btn bg-pop-cyan">
            More videos
          </Link>
        </div>

        <div className="mt-8">
          <PricesNote asOf={o.investment?.asOf ?? o.pricesAsOf} games={[game]} />
        </div>
      </section>

      <Footer />
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import Marquee from "@/components/marquee";
import { CardTile, KindPill, PricesNote, ProfitBadge, StatTile } from "@/components/pull-ui";
import { InvestmentBadge } from "@/components/investment";
import { pct } from "@/lib/value";
import { biggestHits, gameOf, getOpenings, money, prettyDate, seriesStats, signed, totals, videoIdOf } from "@/lib/openings";
import { buyCardUrl, buyProductUrl, buyRel } from "@/lib/buy";

export const metadata: Metadata = {
  title: "Pull Tracker",
  description:
    "Every Magic, Pokémon and Riftbound pack Hexicidal opens, priced card by card. Is the product worth it? Here's the running math.",
};

export default function PullsPage() {
  const openings = getOpenings();
  const t = totals(openings);
  const series = seriesStats(openings);
  const hits = biggestHits(openings, 8);

  return (
    <main>
      <Navbar />

      <section className="dots border-b-[3px] border-ink">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <span className="pill mb-5 -rotate-2 bg-pop-yellow">Updated after every opening</span>
          <h1 className="font-display text-5xl font-black uppercase leading-[0.9] tracking-tight sm:text-7xl">
            <span className="block">Pull</span>
            <span className="block text-pop-pink stroke-ink">Tracker</span>
          </h1>
          <p className="mt-5 max-w-xl font-body text-lg font-medium">
            Every opening on the channel, priced card by card. Paid vs. pulled, product by product, so you can see
            what&apos;s actually worth cracking.
          </p>
        </div>
      </section>

      {openings.length === 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
          <p className="font-display text-2xl font-black uppercase">First openings landing soon.</p>
        </section>
      ) : (
        <>
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              <StatTile label="Openings" value={String(t.count)} color="bg-pop-cyan" tilt="-rotate-1" />
              <StatTile label="Spent" value={money(t.spent)} tilt="rotate-1" />
              <StatTile label="Pulled" value={money(t.value)} color="bg-pop-yellow" tilt="-rotate-1" />
              <StatTile
                label="Net"
                value={signed(t.net)}
                color={t.net >= 0 ? "bg-pop-lime" : "bg-pop-pink"}
                tilt="rotate-1"
                note={t.tracked < t.count ? `across ${t.tracked} with a known price` : undefined}
              />
            </div>
          </section>

          <section className="border-y-[3px] border-ink bg-pop-purple/15">
            <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
              <h2 className="font-display text-3xl font-black uppercase sm:text-4xl">
                By <span className="text-pop-pink">product</span>
              </h2>
              <p className="mt-2 font-body font-medium text-ink/60">Average opening, and how often it beats its price.</p>
              <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {series.map((s, i) => {
                  const lairs = s.kind === "secret-lair"
                    ? openings.filter((o) => o.investment && o.series === s.series && gameOf(o) === s.game && o.paid !== null)
                    : [];
                  if (lairs.length) {
                    const cost = lairs.reduce((n, o) => n + (o.paid ?? 0), 0);
                    const worth = lairs.reduce((n, o) => n + o.total, 0);
                    const best = [...lairs].sort((a, b) => (b.investment?.changePct ?? 0) - (a.investment?.changePct ?? 0))[0];
                    return (
                      <div key={`${s.game}-${s.series}`} className={`card flex flex-col bg-pop-purple/10 p-6 ${i % 2 ? "-rotate-1" : "rotate-1"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-display text-xl font-black uppercase leading-tight">{s.series}</p>
                          <KindPill o={{ kind: s.kind, foil: false, game: s.game }} />
                        </div>
                        <p className="mt-1 font-body text-sm font-medium text-ink/60">
                          {lairs.length} drop{lairs.length === 1 ? "" : "s"}, tracked like an investment
                        </p>
                        <dl className="mt-4 grid grid-cols-2 gap-3 font-body">
                          <div>
                            <dt className="text-xs font-bold uppercase text-ink/50">Cost at release</dt>
                            <dd className="font-display text-2xl font-black">{money(cost)}</dd>
                          </div>
                          <div>
                            <dt className="text-xs font-bold uppercase text-ink/50">Worth today</dt>
                            <dd className="font-display text-2xl font-black">{money(worth)}</dd>
                          </div>
                        </dl>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span className={`inline-block rounded-lg border-[3px] border-ink px-2 py-0.5 font-display text-xs font-black uppercase ${worth >= cost ? "bg-pop-lime" : "bg-pop-pink text-white"}`}>
                            {worth >= cost ? "▲" : "▼"} {pct((worth - cost) / cost)} since release
                          </span>
                          <span className="font-body text-sm font-bold">{signed(worth - cost)}</span>
                        </div>
                        {best?.investment && (
                          <p className="mt-auto pt-4 font-body text-sm font-medium">
                            Best performer: <span className="font-bold">{best.title.replace(/^Secret Lair - /, "")}</span> ·{" "}
                            {pct(best.investment.changePct)}
                          </p>
                        )}
                      </div>
                    );
                  }
                  return (
                  <div key={`${s.game}-${s.series}`} className={`card flex flex-col p-6 ${i % 2 ? "-rotate-1" : "rotate-1"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-display text-xl font-black uppercase leading-tight">{s.series}</p>
                      <KindPill o={{ kind: s.kind, foil: false, game: s.game }} />
                    </div>
                    <p className="mt-1 font-body text-sm font-medium text-ink/60">
                      {s.count} opening{s.count === 1 ? "" : "s"}
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-3 font-body">
                      <div>
                        <dt className="text-xs font-bold uppercase text-ink/50">Avg value</dt>
                        <dd className="font-display text-2xl font-black">{money(s.avgValue)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase text-ink/50">Avg paid</dt>
                        <dd className="font-display text-2xl font-black">{s.avgPaid !== null ? money(s.avgPaid) : "—"}</dd>
                      </div>
                    </dl>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <ProfitBadge profit={s.avgProfit} />
                      {s.winRate !== null && (
                        <span className="font-body text-sm font-bold">
                          Beat the price {Math.round(s.winRate * 100)}% of the time
                        </span>
                      )}
                    </div>
                    {s.best && (
                      <p className="mt-auto pt-4 font-body text-sm font-medium">
                        Best pull: <span className="font-bold">{s.best.card.name}</span> ·{" "}
                        {money(s.best.card.price ?? 0)}
                      </p>
                    )}
                  </div>
                  );
                })}
              </div>
            </div>
          </section>

          {hits.length > 0 && (
            <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
              <h2 className="font-display text-3xl font-black uppercase sm:text-4xl">
                Biggest <span className="text-pop-pink">hits</span>
              </h2>
              <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
                {hits.map(({ card, opening }, i) => (
                  <CardTile key={`${opening.slug}-${card.name}-${i}`} card={card} opening={opening} index={i} />
                ))}
              </div>
            </section>
          )}

          <Marquee color="bg-pop-cyan" />

          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="font-display text-3xl font-black uppercase sm:text-4xl">
              Every <span className="text-pop-pink">opening</span>
            </h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {openings.map((o, i) => {
                const top = [...o.cards].filter((c) => c.price !== null).sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0];
                const product = o.kind === "secret-lair" ? o.title : o.series;
                const vid = videoIdOf(o);
                return (
                  <article
                    key={o.slug}
                    className={`card group relative flex gap-4 p-4 transition-transform hover:-translate-y-1 hover:shadow-pop-lg ${
                      i % 2 ? "-rotate-1" : "rotate-1"
                    }`}
                  >
                    {top?.image && (
                      <a
                        href={buyCardUrl(top, gameOf(o), vid)}
                        target="_blank"
                        rel={buyRel}
                        data-aff=""
                        title={`${top.name} on TCGplayer`}
                        className="relative z-10 w-20 shrink-0 self-start sm:w-24"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={top.image}
                          alt={top.name}
                          loading="lazy"
                          className="block aspect-[488/680] w-full rounded-md border-2 border-ink bg-cream object-contain"
                        />
                        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border-2 border-ink bg-pop-lime px-1.5 font-display text-[10px] font-black uppercase">
                          Buy ↗
                        </span>
                      </a>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <KindPill o={o} />
                        <span className="font-body text-xs font-bold text-ink/50">{prettyDate(o.date)}</span>
                      </div>
                      <Link
                        href={`/pulls/${o.slug}`}
                        className="mt-2 block font-display text-lg font-black uppercase leading-tight after:absolute after:inset-0 after:content-[''] group-hover:text-pop-pink"
                      >
                        {o.title}
                      </Link>
                      <p className="mt-1 font-body text-sm font-medium">
                        {o.investment ? (
                          <>
                            {o.paid !== null && <>released at {money(o.paid)} · </>}worth{" "}
                            <span className="font-bold">{money(o.total)}</span> today
                          </>
                        ) : (
                          <>
                            {o.cards.length} cards · worth <span className="font-bold">{money(o.total)}</span>
                            {o.paid !== null && <> · paid {money(o.paid)}</>}
                          </>
                        )}
                      </p>
                      <div className="mt-2">
                        {o.investment ? <InvestmentBadge inv={o.investment} /> : <ProfitBadge profit={o.profit} />}
                      </div>
                      <div className="relative z-10 mt-3 flex flex-wrap gap-2">
                        <a
                          href={buyProductUrl(product, gameOf(o), vid)}
                          target="_blank"
                          rel={buyRel}
                          data-aff=""
                          className="rounded-lg border-2 border-ink bg-pop-cyan px-2 py-1 font-display text-[11px] font-black uppercase hover:bg-pop-yellow"
                        >
                          {o.kind === "secret-lair" ? "Buy this drop" : "Buy packs"} ↗
                        </a>
                        <Link
                          href={`/v/${vid}`}
                          className="rounded-lg border-2 border-ink bg-white px-2 py-1 font-display text-[11px] font-black uppercase hover:bg-pop-yellow"
                        >
                          Shop the cards
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-10">
              <PricesNote games={openings.map(gameOf)} />
            </div>
          </section>
        </>
      )}

      <Footer />
    </main>
  );
}

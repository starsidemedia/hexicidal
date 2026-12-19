import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/logo";
import { YouTubeIcon, TikTokIcon, InstagramIcon, PatreonIcon } from "@/components/icons";
import { DISCLOSURE, hasAffiliate } from "@/lib/buy";
import { getOpenings, money, prettyDate, videoIdOf } from "@/lib/openings";
import { links } from "@/lib/site-config";

// hexicidal.com/links: where the bio links on TikTok / Instagram / YouTube point.
// Use ?from=tiktok (or instagram / youtube) in each bio so sales are tagged by platform.
export const metadata: Metadata = {
  title: "Links",
  description: "Every card from every video, priced, plus where to find Hexicidal.",
  alternates: { canonical: "/links" },
};

export default function LinksPage() {
  const openings = getOpenings().slice(0, 30);
  const socials = [
    { href: links.tiktok, label: "TikTok", icon: TikTokIcon, color: "bg-pop-cyan" },
    { href: links.youtube, label: "YouTube", icon: YouTubeIcon, color: "bg-pop-pink text-white" },
    { href: links.instagram, label: "Instagram", icon: InstagramIcon, color: "bg-pop-yellow" },
    { href: links.patreon, label: "Patreon", icon: PatreonIcon, color: "bg-white" },
  ].filter((s) => s.href);

  return (
    <main className="dots min-h-screen">
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="text-center">
          <a href="/" aria-label="Hexicidal home">
            <Wordmark className="text-4xl" />
          </a>
          <p className="mt-2 font-body font-medium">Pack openings, every card priced.</p>
        </div>

        <div className="mt-6 grid grid-cols-4 gap-2">
          {socials.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              className={`card flex h-12 items-center justify-center ${s.color}`}
            >
              <s.icon className="h-5 w-5" />
            </a>
          ))}
        </div>

        <h1 className="mt-8 font-display text-xl font-black uppercase">Shop the cards from a video</h1>
        {hasAffiliate && (
          <p className="mt-2 rounded-lg border-2 border-ink bg-white px-3 py-1.5 font-body text-xs font-bold">{DISCLOSURE}</p>
        )}

        <ul className="mt-4 flex flex-col gap-3">
          {openings.map((o, i) => {
            const top = [...o.cards].sort((a, b) => (b.price ?? -1) - (a.price ?? -1))[0];
            return (
              <li key={o.slug}>
                <Link
                  href={`/v/${videoIdOf(o)}`}
                  data-from=""
                  className={`card flex items-center gap-3 p-2 pr-3 transition-transform hover:-rotate-1 ${
                    i === 0 ? "bg-pop-yellow" : "bg-white"
                  }`}
                >
                  {top?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={top.image}
                      alt=""
                      loading={i < 5 ? "eager" : "lazy"}
                      className="aspect-[488/680] w-12 shrink-0 self-center rounded-md border-2 border-ink bg-cream object-contain"
                    />
                  ) : (
                    <div className="aspect-[488/680] w-12 shrink-0 rounded-md border-2 border-ink bg-cream" />
                  )}
                  <div className="min-w-0 flex-1">
                    {i === 0 && <p className="font-display text-[10px] font-black uppercase text-pop-pink">Newest</p>}
                    <p className="font-display text-sm font-black uppercase leading-tight">{o.title}</p>
                    <p className="font-body text-xs font-medium text-ink/60">
                      {o.cards.length} cards · {money(o.investment?.value ?? o.total)} · {prettyDate(o.date)}
                    </p>
                  </div>
                  <span className="font-display text-lg font-black">→</span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-8 flex flex-col gap-3">
          <Link href="/pulls" className="btn justify-center bg-white">
            Pull Tracker: every opening
          </Link>
          <a href={links.donate} target="_blank" rel="noopener noreferrer" className="btn justify-center bg-pop-lime">
            Tip the jar
          </a>
        </div>
      </div>
    </main>
  );
}

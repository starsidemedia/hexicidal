import { site, links } from "@/lib/site-config";
import { Wordmark } from "./logo";
import { YouTubeIcon, InstagramIcon, TikTokIcon, PatreonIcon } from "./icons";

const socialIcons = [
  { href: links.youtube, icon: YouTubeIcon, label: "YouTube" },
  { href: links.tiktok, icon: TikTokIcon, label: "TikTok" },
  { href: links.instagram, icon: InstagramIcon, label: "Instagram" },
  { href: links.patreon, icon: PatreonIcon, label: "Patreon" },
];

export default function Footer() {
  return (
    <footer className="border-t-[3px] border-ink bg-ink text-cream">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col items-center gap-6 text-center">
          <a href="/" aria-label={site.name}>
            <Wordmark className="text-3xl" />
          </a>

          <div className="flex gap-3">
            {socialIcons.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-[3px] border-cream bg-transparent transition-colors hover:bg-pop-pink hover:border-pop-pink"
              >
                <s.icon className="h-5 w-5" />
              </a>
            ))}
          </div>

          {site.email && !site.email.startsWith("TODO") && (
            <a href={`mailto:${site.email}`} className="font-body text-sm text-cream/70 hover:text-pop-yellow">
              {site.email}
            </a>
          )}

          <nav className="flex gap-4 font-body text-xs font-semibold text-cream/60">
            <a href="/privacy" className="hover:text-pop-yellow">Privacy</a>
            <a href="/terms" className="hover:text-pop-yellow">Terms</a>
          </nav>

          <p className="font-body text-xs text-cream/50">
            © {new Date().getFullYear()} {site.name}. Not affiliated with Wizards of the Coast, The Pokémon Company or Riot Games.
          </p>
        </div>
      </div>
    </footer>
  );
}

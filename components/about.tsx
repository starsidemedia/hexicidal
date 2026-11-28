import { site, aboutBullets } from "@/lib/site-config";
import fs from "node:fs";
import path from "node:path";
import { SparkIcon } from "./icons";

// Shows /public/portrait.jpg once it exists; until then, a brand badge instead of a placeholder.
const hasPortrait = fs.existsSync(path.join(process.cwd(), "public", "portrait.jpg"));

export default function About() {
  return (
    <section id="about" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="grid items-center gap-10 md:grid-cols-[1fr_1.2fr]">
        <div className="relative mx-auto w-full max-w-sm">
          <div className="card dots aspect-[4/5] rotate-2 bg-pop-cyan p-2">
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border-[3px] border-ink bg-white">
              {hasPortrait ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/portrait.jpg" alt={`${site.name} portrait`} className="h-full w-full object-cover" />
              ) : (
                <span className="font-display text-[9rem] font-black uppercase leading-none tracking-tight">
                  <span className="text-pop-pink">H</span>
                  <span className="text-ink">X</span>
                </span>
              )}
            </div>
          </div>
          <div className="card absolute -right-4 -top-4 -rotate-6 bg-pop-pink px-3 py-1">
            <span className="font-display text-xs font-black uppercase text-white">MTG Finance</span>
          </div>
        </div>

        <div>
          <span className="pill mb-4 -rotate-1 bg-pop-lime">The Lore</span>
          <h2 className="font-display text-3xl font-black uppercase sm:text-4xl">
            Who is <span className="text-pop-pink">Hexicidal?</span>
          </h2>
          <p className="mt-4 font-body text-lg font-medium">
            {site.description}
            {site.creatorName ? ` I'm ${site.creatorName} — nice to meet you.` : ""}
          </p>

          <ul className="mt-6 space-y-3">
            {aboutBullets.map((b, i) => (
              <li key={i} className="flex items-start gap-3 font-body font-medium">
                <SparkIcon className="mt-1 h-5 w-5 shrink-0 text-pop-pink" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

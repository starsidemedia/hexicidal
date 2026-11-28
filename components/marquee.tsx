const items = [
  "NEW VIDEO EVERY WEEK",
  "MAGIC & POKÉMON",
  "EVERY PULL PRICED",
  "PACKS, BOXES & SECRET LAIRS",
  "PAID VS. PULLED",
];

export default function Marquee({ color = "bg-pop-pink" }: { color?: string }) {
  return (
    <div className={`${color} overflow-hidden border-y-[3px] border-ink py-3`}>
      <div className="flex w-max animate-marquee">
        {[0, 1].map((dup) => (
          <ul key={dup} className="flex items-center" aria-hidden={dup === 1}>
            {items.map((item, i) => (
              <li key={`${dup}-${i}`} className="flex items-center font-display text-lg font-black uppercase tracking-wide text-white sm:text-2xl">
                <span className="px-6">{item}</span>
                <span className="text-2xl opacity-60">/</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

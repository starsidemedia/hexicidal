// The Hexicidal mark: a hexagon with an H and a spark. Same shapes as app/icon.svg.
export const MARK_PATHS = {
  shadow: "54,9 92,31 92,75 54,97 16,75 16,31",
  hex: "50,5 88,27 88,71 50,93 12,71 12,27",
  h: "M31 28h13v15h12V28h13v44H56V55H44v17H31z",
  spark: "M84 4l3.2 8.8L96 16l-8.8 3.2L84 28l-3.2-8.8L72 16l8.8-3.2z",
};

export function LogoMark({ className = "h-10 w-10", spark = true }: { className?: string; spark?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon points={MARK_PATHS.shadow} fill="#0d0b14" />
      <polygon points={MARK_PATHS.hex} fill="#ff2e88" stroke="#0d0b14" strokeWidth={5} strokeLinejoin="round" />
      <path d={MARK_PATHS.h} fill="#fff8e7" stroke="#0d0b14" strokeWidth={4} strokeLinejoin="round" />
      {spark && (
        <path d={MARK_PATHS.spark} fill="#ffe600" stroke="#0d0b14" strokeWidth={3} strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-black uppercase tracking-tight ${className}`}>
      <LogoMark className="h-[1.4em] w-[1.4em] shrink-0" spark={false} />
      <span>
        <span className="text-pop-pink">HEX</span>
        <span>ICIDAL</span>
      </span>
    </span>
  );
}

// The Hexicidal mark: a price tag with an H. Same shapes as app/icon.svg.
const TAG = "M34 25 H88 a4 4 0 0 1 4 4 V75 a4 4 0 0 1 -4 4 H34 L14 52 Z";

export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g transform="translate(50 50) rotate(-12) scale(0.9) translate(-55 -54)">
        <path d={TAG} fill="#0d0b14" transform="translate(4 4)" />
        <path d={TAG} fill="#ff2e88" stroke="#0d0b14" strokeWidth={5} strokeLinejoin="round" />
        <circle cx={31} cy={52} r={6} fill="#fff8e7" stroke="#0d0b14" strokeWidth={4} />
        <path d="M47 35h11v12h11V35h11v34H69V57H58v12H47z" fill="#fff8e7" stroke="#0d0b14" strokeWidth={4} strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-black uppercase tracking-tight ${className}`}>
      <LogoMark className="h-[1.5em] w-[1.5em] shrink-0" />
      <span>
        <span className="text-pop-pink">HEX</span>
        <span>ICIDAL</span>
      </span>
    </span>
  );
}

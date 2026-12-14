import { money } from "@/lib/openings";
import { pct, type CardMove, type Investment } from "@/lib/value";

const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function InvestmentBadge({ inv, big = false }: { inv?: Investment; big?: boolean }) {
  if (!inv || inv.changePct === null) return null;
  const up = inv.changePct >= 0;
  return (
    <span
      className={`inline-block rounded-lg border-[3px] border-ink px-2 py-0.5 font-display font-black uppercase ${
        up ? "bg-pop-lime" : "bg-pop-pink text-white"
      } ${big ? "text-xl sm:text-2xl" : "text-xs"}`}
    >
      {up ? "▲" : "▼"} {pct(inv.changePct)} since release
    </span>
  );
}

export function MoveLine({ move }: { move: CardMove }) {
  if (move.pct === null) return null;
  const flat = Math.abs(move.pct) < 0.005;
  const up = move.pct > 0;
  return (
    <p
      className={`mt-0.5 font-body text-xs font-bold ${flat ? "text-ink/50" : up ? "text-emerald-700" : "text-pop-pink"}`}
      title={`${money(move.first ?? 0)} on ${shortDate(move.since)}`}
    >
      {flat ? "■ flat" : `${up ? "▲" : "▼"} ${pct(move.pct, 0)}`} since {shortDate(move.since)}
    </p>
  );
}

/** Value over time against the release price. Drawn as plain SVG on the server:
 *  a wide version for desktop and a compact one with bigger text for phones. */
export function ValueChart({ inv }: { inv: Investment }) {
  return (
    <figure className="card bg-white p-4 sm:p-6">
      <ChartSvg inv={inv} W={640} H={260} R={150} className="hidden h-auto w-full sm:block" />
      <ChartSvg inv={inv} W={360} H={250} R={92} className="h-auto w-full sm:hidden" />
      <figcaption className="mt-2 font-body text-sm font-medium text-ink/60">
        {inv.releasePrice !== null
          ? "Total value of the cards from this drop, re-priced daily, against what it cost at release."
          : "Total value of the cards from this drop, re-priced daily. Release price not recorded yet, so the dashed line marks the first price."}
        {inv.points.length < 3 && ` Daily tracking started ${shortDate(inv.firstTracked)}, so the line grows from here.`}
      </figcaption>
    </figure>
  );
}

function ChartSvg({ inv, W, H, R, className }: { inv: Investment; W: number; H: number; R: number; className: string }) {
  const L = 16, T = 28, B = 40;
  const day = 86_400_000;
  const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
  const xs = inv.points.map((p) => t(p.date));
  const rel = inv.releasedAt ? t(inv.releasedAt) : null;
  let x0 = Math.min(...xs, rel ?? Infinity);
  let x1 = Math.max(...xs);
  if (x1 - x0 < 2 * day) {
    // too little history to span the chart: give the point some room
    x0 = rel !== null && rel < x1 ? rel : x1 - 6 * day;
    x1 = x1 + Math.max(2 * day, (x1 - x0) * 0.25);
  }
  const vals = inv.points.map((p) => p.value);
  const base = inv.releasePrice ?? vals[0];
  const baseLabel = inv.releasePrice !== null ? "Release" : "First priced";
  const lo = Math.min(base, ...vals);
  const hi = Math.max(base, ...vals);
  const pad = Math.max((hi - lo) * 0.25, hi * 0.08, 1);
  const y0 = Math.max(0, lo - pad), y1 = hi + pad;
  const X = (ms: number) => L + ((ms - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);

  const line = inv.points.map((p, i) => `${i ? "L" : "M"}${X(t(p.date)).toFixed(1)},${Y(p.value).toFixed(1)}`).join(" ");
  const first = inv.points[0];
  const last = inv.points[inv.points.length - 1];
  const up = inv.changePct === null || inv.changePct >= 0;
  const stroke = up ? "#0d0b14" : "#ff2e88";
  const lx = X(t(last.date)), ly = Y(last.value);
  const fx = X(t(first.date));
  const by = Y(base);
  const small = { fontSize: 14, fontWeight: 600, fill: "#0d0b14", opacity: 0.6 } as const;
  const labels: { x: number; text: string }[] = [];
  if (rel !== null) labels.push({ x: X(rel), text: `Released ${shortDate(inv.releasedAt!)}` });
  labels.push({ x: fx, text: shortDate(first.date) });
  if (inv.points.length > 1) labels.push({ x: lx, text: shortDate(last.date) });
  // place each date label (start/middle/end) and drop any that would overlap the one before
  const span = (l: { x: number; text: string }) => {
    const w = l.text.length * 7.6;
    const anchor = l.x < L + w / 2 ? "start" : l.x > W - R - w / 2 + 40 ? "end" : "middle";
    const left = anchor === "start" ? l.x : anchor === "end" ? l.x - w : l.x - w / 2;
    return { ...l, anchor, left, right: left + w };
  };
  const shown: ReturnType<typeof span>[] = [];
  for (const l of labels.map(span)) if (!shown.length || l.left > shown[shown.length - 1].right + 10) shown.push(l);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img"
      aria-label={`Value ${money(last.value)} on ${shortDate(last.date)} vs. ${baseLabel.toLowerCase()} ${money(base)}`}>
      {inv.points.length > 1 && (
        <path d={`${line} L${lx.toFixed(1)},${by.toFixed(1)} L${fx.toFixed(1)},${by.toFixed(1)} Z`}
          fill={up ? "#b6ff3b" : "#ff2e88"} opacity={0.35} />
      )}
      {inv.points.length === 1 && (
        <line x1={fx} x2={fx} y1={by} y2={ly} stroke={up ? "#b6ff3b" : "#ff2e88"} strokeWidth={10} opacity={0.6} />
      )}
      <line x1={L} x2={W - R} y1={by} y2={by} stroke="#0d0b14" strokeWidth={2} strokeDasharray="7 6" opacity={0.55} />
      <text x={W - R + 10} y={by - 4} fontSize={14} fontWeight={600} fill="#0d0b14" opacity={0.6}>{baseLabel}</text>
      <text x={W - R + 10} y={by + 14} fontSize={16} fontWeight={800} fill="#0d0b14" opacity={0.75}>{money(base)}</text>
      {rel !== null && inv.releasePrice !== null && <circle cx={X(rel)} cy={by} r={6} fill="#fff8e7" stroke="#0d0b14" strokeWidth={3} />}
      {inv.points.length > 1 && <path d={line} fill="none" stroke={stroke} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
      {inv.points.length <= 20 && inv.points.map((p) => (
        <circle key={p.date} cx={X(t(p.date))} cy={Y(p.value)} r={4.5} fill={stroke} />
      ))}
      <circle cx={lx} cy={ly} r={7} fill={up ? "#b6ff3b" : "#ff2e88"} stroke="#0d0b14" strokeWidth={3} />
      <text x={W - R + 10} y={Math.abs(ly - by) < 22 ? ly + (ly < by ? -12 : 26) : ly + 6} fontSize={18} fontWeight={800} fill="#0d0b14">
        {money(last.value)}
      </text>
      <text x={W - R + 10} y={(Math.abs(ly - by) < 22 ? ly + (ly < by ? -12 : 26) : ly + 6) + 18} {...small}>
        today
      </text>
      {shown.map((l, i) => (
        <text key={i} x={l.x} y={H - 12} {...small} textAnchor={l.anchor as "start" | "middle" | "end"}>
          {l.text}
        </text>
      ))}
    </svg>
  );
}

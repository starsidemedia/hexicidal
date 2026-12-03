import { ImageResponse } from "next/og";
import { C, DISPLAY, OG_SIZE, OgFrame, Stat, ogFonts } from "@/lib/og";
import { getOpening, getOpenings, money, signed } from "@/lib/openings";

export const alt = "Hexicidal opening, every card priced";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getOpenings().map((o) => ({ slug: o.slug }));
}

export default function Image({ params }: { params: { slug: string } }) {
  const o = getOpening(params.slug);
  const title = o?.title ?? "Pull Tracker";
  const top = o ? [...o.cards].filter((c) => c.price !== null).sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0] : undefined;
  return new ImageResponse(
    (
      <OgFrame kicker="Pull Tracker" footer={`hexicidal.com/pulls/${params.slug}`}>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 34 ? 58 : 72,
            fontFamily: DISPLAY,
            lineHeight: 1.02,
            textTransform: "uppercase",
          }}
        >
          {title}
        </div>
        {o && (
          <div style={{ display: "flex", marginTop: 30, alignItems: "flex-end" }}>
            <Stat label={o.investment ? "Worth today" : "Pulled"} value={money(o.total)} bg={C.yellow} />
            {o.paid !== null && <Stat label={o.investment ? "Release" : "Paid"} value={money(o.paid)} bg="#ffffff" />}
            {o.investment && o.investment.changePct !== null ? (
              <Stat label="Since release" value={`${o.investment.changePct >= 0 ? "+" : ""}${(o.investment.changePct * 100).toFixed(1)}%`}
                bg={o.investment.changePct >= 0 ? C.lime : C.pink} />
            ) : o.profit !== null && (
              <Stat label={o.profit >= 0 ? "Profit" : "Loss"} value={signed(o.profit)} bg={o.profit >= 0 ? C.lime : C.pink} />
            )}
          </div>
        )}
        {top && (
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, marginTop: 26 }}>
            {o?.investment ? "Top card" : "Top pull"}: {top.name} ({money(top.price ?? 0)})
          </div>
        )}
      </OgFrame>
    ),
    { ...size, fonts: ogFonts() },
  );
}

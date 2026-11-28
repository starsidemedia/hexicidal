import { ImageResponse } from "next/og";
import { C, DISPLAY, OG_SIZE, OgFrame, Stat, ogFonts } from "@/lib/og";
import { getOpenings, money, signed, totals } from "@/lib/openings";

export const alt = "Hexicidal Pull Tracker: every opening priced card by card";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  const t = totals(getOpenings());
  return new ImageResponse(
    (
      <OgFrame kicker="Receipts, not vibes" footer="hexicidal.com/pulls">
        <div style={{ display: "flex", fontSize: 92, fontFamily: DISPLAY, lineHeight: 1, textTransform: "uppercase" }}>
          Pull <span style={{ color: C.pink, marginLeft: 24 }}>Tracker</span>
        </div>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 500, marginTop: 14 }}>
          Is it worth cracking? Every opening, priced card by card.
        </div>
        <div style={{ display: "flex", marginTop: 30 }}>
          <Stat label="Openings" value={String(t.count)} bg={C.cyan} />
          <Stat label="Spent" value={money(t.spent)} bg="#ffffff" />
          <Stat label="Net" value={signed(t.net)} bg={t.net >= 0 ? C.lime : C.pink} />
        </div>
      </OgFrame>
    ),
    { ...size, fonts: ogFonts() },
  );
}

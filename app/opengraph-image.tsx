import { ImageResponse } from "next/og";
import { C, DISPLAY, OG_SIZE, OgFrame, Stat, ogFonts } from "@/lib/og";
import { getOpenings, money, signed, totals } from "@/lib/openings";

export const alt = "Hexicidal: Magic and Pokémon pack openings, every card priced";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  const t = totals(getOpenings());
  return new ImageResponse(
    (
      <OgFrame kicker="New videos weekly">
        <div style={{ display: "flex", fontSize: 76, fontFamily: DISPLAY, lineHeight: 1, textTransform: "uppercase" }}>
          Pack openings,
        </div>
        <div style={{ display: "flex", fontSize: 76, fontFamily: DISPLAY, lineHeight: 1.05, textTransform: "uppercase", color: C.pink }}>
          every card priced
        </div>
        <div style={{ display: "flex", marginTop: 34 }}>
          <Stat label="Openings" value={String(t.count)} bg={C.cyan} />
          <Stat label="Pulled" value={money(t.value)} bg={C.yellow} />
          <Stat label="Net" value={signed(t.net)} bg={t.net >= 0 ? C.lime : C.pink} />
        </div>
      </OgFrame>
    ),
    { ...size, fonts: ogFonts() },
  );
}

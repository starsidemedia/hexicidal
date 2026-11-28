// Shared look for the social share images (the preview card shown when a
// hexicidal.com link is posted on TikTok, Discord, X, iMessage, etc).
import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";

// The site's own fonts (Archivo Black + Space Grotesk), loaded from npm so the
// images render on-brand at build time without a network fetch.
const font = (pkg: string, file: string) =>
  fs.readFileSync(path.join(process.cwd(), "node_modules", "@fontsource", pkg, "files", file));

export function ogFonts() {
  return [
    { name: "Display", data: font("archivo-black", "archivo-black-latin-400-normal.woff"), weight: 400 as const, style: "normal" as const },
    { name: "Body", data: font("space-grotesk", "space-grotesk-latin-500-normal.woff"), weight: 500 as const, style: "normal" as const },
    { name: "Body", data: font("space-grotesk", "space-grotesk-latin-700-normal.woff"), weight: 700 as const, style: "normal" as const },
  ];
}

const D = "Display";

// The logo mark (app/icon.svg) as an image, for the top-left of every card.
export const MARK_SRC =
  "data:image/svg+xml;base64," + fs.readFileSync(path.join(process.cwd(), "app", "icon.svg")).toString("base64");

export const OG_SIZE = { width: 1200, height: 630 };

export const C = {
  ink: "#0d0b14",
  cream: "#fff8e7",
  pink: "#ff2e88",
  yellow: "#ffe600",
  cyan: "#00e5ff",
  purple: "#9b5de5",
  lime: "#b6ff3b",
};

export function OgFrame({ kicker, children, footer }: { kicker: string; children: ReactNode; footer?: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: C.cream,
        border: `16px solid ${C.ink}`,
        padding: "48px 60px",
        color: C.ink,
        fontFamily: "Body",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", fontFamily: D, fontSize: 44, letterSpacing: -1 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={MARK_SRC} width={64} height={64} style={{ marginRight: 16 }} />
          <span style={{ color: C.pink }}>HEX</span>
          <span>ICIDAL</span>
        </div>
        <div
          style={{
            display: "flex",
            background: C.yellow,
            border: `4px solid ${C.ink}`,
            borderRadius: 14,
            padding: "8px 20px",
            fontFamily: D,
            fontSize: 24,
            textTransform: "uppercase",
            transform: "rotate(-2deg)",
          }}
        >
          {kicker}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>{children}</div>
      <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: "#0d0b1499" }}>
        {footer ?? "hexicidal.com"}
      </div>
    </div>
  );
}

export function Stat({ label, value, bg }: { label: string; value: string; bg: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        background: bg,
        border: `5px solid ${C.ink}`,
        borderRadius: 18,
        boxShadow: `8px 8px 0 0 ${C.ink}`,
        padding: "14px 26px",
        marginRight: 28,
      }}
    >
      <span style={{ fontSize: 22, fontWeight: 700, textTransform: "uppercase", opacity: 0.65 }}>{label}</span>
      <span style={{ fontFamily: D, fontSize: 52 }}>{value}</span>
    </div>
  );
}

export const DISPLAY = D;

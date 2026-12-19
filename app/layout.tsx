import type { Metadata } from "next";
import { Archivo_Black, Space_Grotesk } from "next/font/google";
import { site } from "@/lib/site-config";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import FromTag from "@/components/from-tag";
import "./globals.css";

const display = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const body = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} | Pack Openings, Every Card Priced`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  keywords: ["MTG", "Magic the Gathering", "Pokémon TCG", "pack opening", "pull tracker", "card prices", "Hexicidal"],
  openGraph: {
    title: `${site.name} | Pack Openings, Every Card Priced`,
    description: site.description,
    url: site.url,
    siteName: site.name,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} | Pack Openings, Every Card Priced`,
    description: site.description,
  },
  // Google Search Console ownership check (the token isn't secret; set it in Vercel)
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <head>
        {/* impact.com ownership check for the TCGplayer affiliate program */}
        <meta
          name="impact-site-verification"
          content="5efc1861-dc23-42b8-9310-936e41560433"
          {...{ value: "5efc1861-dc23-42b8-9310-936e41560433" }}
        />
      </head>
      <body className="font-body">
        {children}
        <FromTag />
        {/* Cookieless, anonymous page-view counts and page speed (Vercel dashboard → Analytics / Speed Insights) */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

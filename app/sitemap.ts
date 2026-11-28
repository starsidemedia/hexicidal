import type { MetadataRoute } from "next";
import { site } from "@/lib/site-config";
import { getOpenings } from "@/lib/openings";

export default function sitemap(): MetadataRoute.Sitemap {
  const openings = getOpenings();
  const latest = openings[0]?.pricesAsOf ?? openings[0]?.date;
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/pulls`, lastModified: latest, changeFrequency: "weekly", priority: 0.9 },
    ...openings.map((o) => ({
      url: `${site.url}/pulls/${o.slug}`,
      lastModified: o.pricesAsOf || o.date,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}

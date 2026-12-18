"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Bio links say where the visitor came from: hexicidal.com/links?from=tiktok.
// This remembers it for the visit and re-tags every affiliate link on the page
// (subId1 = tiktok / instagram / youtube instead of site), so Impact shows which
// platform the sale came from. Links to /v/ pages carry ?from= along too.
const OK = new Set(["site", "youtube", "tiktok", "instagram"]);

export default function FromTag() {
  const pathname = usePathname(); // re-tag after every page change, not just the first load
  useEffect(() => {
    let from = "";
    try {
      const q = new URLSearchParams(window.location.search).get("from")?.toLowerCase() ?? "";
      if (OK.has(q)) sessionStorage.setItem("hx-from", q);
      from = OK.has(q) ? q : sessionStorage.getItem("hx-from") ?? "";
    } catch {
      from = new URLSearchParams(window.location.search).get("from")?.toLowerCase() ?? "";
    }
    if (!OK.has(from) || from === "site") return;
    document.querySelectorAll<HTMLAnchorElement>("a[data-aff]").forEach((a) => {
      try {
        const u = new URL(a.href);
        if (u.searchParams.has("subId1")) {
          u.searchParams.set("subId1", from);
          a.href = u.toString().replace(/\+/g, "%20");
        }
      } catch {}
    });
    document.querySelectorAll<HTMLAnchorElement>("a[data-from]").forEach((a) => {
      try {
        const u = new URL(a.href, window.location.origin);
        u.searchParams.set("from", from);
        a.href = u.pathname + u.search;
      } catch {}
    });
  }, [pathname]);
  return null;
}

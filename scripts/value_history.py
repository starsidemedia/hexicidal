"""Secret Lair value tracker: re-prices every Secret Lair opening once a day.

For each Secret Lair in data/openings/, looks up each card's current TCGplayer
market price on Scryfall (foil price for foil drops) and records the drop's
total value for today in data/value-history/<slug>.json. The site uses that to
show value today vs. the release price, like an investment tracker.

Never touches data/openings/ (Studio writes those). Run by
.github/workflows/value-history.yml; locally: python scripts/value_history.py
"""
from __future__ import annotations

import datetime as dt
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OPENINGS = ROOT / "data" / "openings"
HISTORY = ROOT / "data" / "value-history"
API = "https://api.scryfall.com"
HEADERS = {"User-Agent": "HexicidalValueTracker/1.0 (+https://www.hexicidal.com)", "Accept": "application/json"}


def fetch(url: str) -> dict | None:
    """GET JSON from Scryfall; None on 404. Polite: ~10 requests/second max."""
    for attempt in range(4):
        time.sleep(0.12)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code == 429 or e.code >= 500:
                time.sleep(2 ** attempt)
                continue
            raise
    raise RuntimeError(f"Scryfall kept failing for {url}")


def card_keys(cards: list[dict]) -> list[str]:
    """Stable key per card in an opening (same rule as lib/value.ts)."""
    seen: dict[str, int] = {}
    out = []
    for c in cards:
        base = f"{c['set']}:{c['cn']}" if c.get("set") and c.get("cn") else c["name"].strip().lower()
        seen[base] = seen.get(base, 0) + 1
        out.append(base if seen[base] == 1 else f"{base}#{seen[base]}")
    return out


def price_of(card: dict, foil: bool) -> float | None:
    p = card.get("prices") or {}
    order = ("usd_foil", "usd_etched", "usd") if foil else ("usd", "usd_foil", "usd_etched")
    for k in order:
        if p.get(k):
            return float(p[k])
    return None


def resolve(card: dict, foil: bool, get=fetch) -> dict:
    """Which Scryfall printing this card is. Studio already knows set + number
    for most; the rest are looked up in the Secret Lair (and SL token) sets."""
    if card.get("set") and card.get("cn"):
        return {"name": card["name"], "set": card["set"], "cn": card["cn"], "how": "studio"}
    name = card["name"].strip()
    queries = []
    if name.lower().endswith(" token"):
        queries.append(f'!"{name[:-6].strip()}" set:tsld')
    queries.append(f'!"{name}" set:sld')
    for q in queries:
        res = get(f"{API}/cards/search?unique=prints&q={urllib.parse.quote(q)}")
        found = (res or {}).get("data") or []
        if not found:
            continue
        if len(found) == 1:
            pick, how = found[0], "search"
        else:  # several printings: the one closest to the price Studio recorded
            target = card.get("price")
            priced = [c for c in found if price_of(c, foil) is not None]
            if target is None or not priced:
                return {"name": name, "set": "", "cn": "", "how": "ambiguous"}
            pick, how = min(priced, key=lambda c: abs(price_of(c, foil) - target)), "search-closest"
        return {"name": name, "set": pick["set"], "cn": pick["collector_number"], "how": how}
    return {"name": name, "set": "", "cn": "", "how": "none"}


def update(opening: dict, hist: dict | None, today: str, get=fetch) -> dict:
    foil = bool(opening.get("foil"))
    keys = card_keys(opening["cards"])
    hist = hist or {"slug": opening["slug"], "cards": {}, "points": []}
    hist["title"] = opening["title"]
    hist["releasePrice"] = opening.get("paid")
    last = hist["points"][-1]["prices"] if hist["points"] else {}

    # Studio's own price check is the first data point.
    if not any(p["date"] == opening["pricesAsOf"] for p in hist["points"]):
        hist["points"].append({
            "date": opening["pricesAsOf"],
            "value": round(sum(c["price"] or 0 for c in opening["cards"]), 2),
            "prices": {k: c["price"] for k, c in zip(keys, opening["cards"])},
            "source": "studio",
        })

    prices: dict[str, float | None] = {}
    released: list[str] = []
    for key, card in zip(keys, opening["cards"]):
        m = hist["cards"].get(key)
        if not m or m.get("how") in ("none", "ambiguous") and card.get("set"):
            m = hist["cards"][key] = resolve(card, foil, get)
        price = None
        if m["set"] and m["cn"]:
            sc = get(f"{API}/cards/{m['set']}/{urllib.parse.quote(m['cn'])}")
            if sc:
                price = price_of(sc, foil)
                if sc.get("released_at") and sc.get("set") in ("sld", card.get("set")):
                    released.append(sc["released_at"])
        if price is None:  # no live price: carry the last known one so the total doesn't dip
            price = last.get(key, card.get("price"))
            m["stale"] = True
        else:
            m.pop("stale", None)
        prices[key] = price

    if released and not hist.get("releasedAt"):
        hist["releasedAt"] = min(released)
    point = {"date": today, "value": round(sum(p or 0 for p in prices.values()), 2), "prices": prices, "source": "scryfall"}
    hist["points"] = [p for p in hist["points"] if p["date"] != today] + [point]
    hist["points"].sort(key=lambda p: p["date"])
    hist["updatedAt"] = today
    return hist


def main() -> int:
    today = dt.date.today().isoformat()
    HISTORY.mkdir(parents=True, exist_ok=True)
    changed = 0
    for path in sorted(OPENINGS.glob("*.json")):
        o = json.loads(path.read_text("utf-8"))
        if o.get("kind") != "secret-lair":
            continue
        out = HISTORY / f"{o['slug']}.json"
        before = out.read_text("utf-8") if out.exists() else None
        hist = update(o, json.loads(before) if before else None, today)
        text = json.dumps(hist, indent=1, ensure_ascii=False) + "\n"
        if text != before:
            out.write_text(text, "utf-8")
            changed += 1
        stale = [k for k, m in hist["cards"].items() if m.get("stale")]
        print(f"{o['title']}: ${hist['points'][-1]['value']:.2f} vs ${o.get('paid') or 0:.2f} release"
              + (f" ({len(stale)} card(s) without a live price)" if stale else ""))
    print(f"{changed} file(s) updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())

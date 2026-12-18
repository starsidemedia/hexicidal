"""TCGplayer product IDs for Magic cards in openings published before Studio
added each card's TCGplayer page ("tcgplayer" field).

Writes data/tcgplayer-ids.json: {"<set>:<collector number>": <TCGplayer product id>}.
lib/buy.ts uses it so those cards' buy links go straight to the product page
instead of a TCGplayer search. Only looks up cards it doesn't know yet.
Run by .github/workflows/value-history.yml (Scryfall is reachable there).
"""
from __future__ import annotations

import json
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from value_history import API, fetch  # noqa: E402  (same polite Scryfall client)

ROOT = Path(__file__).resolve().parents[1]
OPENINGS = ROOT / "data" / "openings"
OUT = ROOT / "data" / "tcgplayer-ids.json"


def main() -> int:
    known: dict[str, int] = json.loads(OUT.read_text()) if OUT.exists() else {}
    want: set[str] = set()
    for f in sorted(OPENINGS.glob("*.json")):
        o = json.loads(f.read_text())
        if (o.get("game") or "mtg") != "mtg":
            continue
        for c in o.get("cards", []):
            if c.get("set") and c.get("cn") and not c.get("tcgplayer"):
                want.add(f"{c['set']}:{c['cn']}")
    added = 0
    for key in sorted(want - set(known)):
        set_code, cn = key.split(":", 1)
        card = fetch(f"{API}/cards/{set_code}/{urllib.parse.quote(cn, safe='')}")
        if card and card.get("tcgplayer_id"):
            known[key] = int(card["tcgplayer_id"])
            added += 1
    OUT.write_text(json.dumps(dict(sorted(known.items())), indent=1) + "\n")
    print(f"TCGplayer IDs: {added} added, {len(known)} known, {len(want - set(known))} not on TCGplayer")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

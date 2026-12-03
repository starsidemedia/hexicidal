import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("vh", Path(__file__).with_name("value_history.py"))
vh = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vh)

OPENING = {
    "slug": "secret-lair-test", "title": "Secret Lair - Test (Foil)", "kind": "secret-lair", "foil": True,
    "pricesAsOf": "2026-11-16", "paid": 39.99,
    "cards": [
        {"name": "Sol Ring", "set": "sld", "cn": "1011", "price": 6.25},
        {"name": "Scion of Draco", "set": "sld", "cn": "2000", "price": 6.93},
        {"name": "Scion of Draco", "set": "sld", "cn": "2000", "price": 12.41},
        {"name": "Treasure Token", "set": "", "cn": "", "price": 11.97},
        {"name": "Pelican Town", "set": "", "cn": "", "price": 11.45},
        {"name": "DECKMASTER", "set": "", "cn": "", "price": None},
    ],
}


def fake_get(url):
    cards = {
        "sld/1011": {"set": "sld", "collector_number": "1011", "released_at": "2026-10-20", "prices": {"usd": "3.00", "usd_foil": "7.50"}},
        "sld/2000": {"set": "sld", "collector_number": "2000", "released_at": "2026-10-20", "prices": {"usd_foil": "9.00"}},
        "tsld/31": {"set": "tsld", "collector_number": "31", "released_at": "2026-10-21", "prices": {"usd_foil": "13.00"}},
        "sld/2900": {"set": "sld", "collector_number": "2900", "released_at": "2026-10-20", "prices": {"usd_foil": "11.00"}},
        "sld/2901": {"set": "sld", "collector_number": "2901", "released_at": "2026-10-20", "prices": {"usd_foil": "25.00"}},
    }
    if "/cards/search" in url:
        if "Treasure" in url and "tsld" in url:
            return {"data": [cards["tsld/31"]]}
        if "Pelican" in url:
            return {"data": [cards["sld/2900"], cards["sld/2901"]]}
        return None
    return cards.get(url.split("/cards/")[1])


def test_tracks_value_against_release_price():
    h = vh.update(OPENING, None, "2026-12-03", get=fake_get)
    assert h["releasePrice"] == 39.99 and h["releasedAt"] == "2026-10-20"
    first, now = h["points"]
    assert first == {"date": "2026-11-16", "value": 49.01, "source": "studio", "prices": {
        "sld:1011": 6.25, "sld:2000": 6.93, "sld:2000#2": 12.41, "treasure token": 11.97, "pelican town": 11.45, "deckmaster": None}}
    p = now["prices"]
    assert p["sld:1011"] == 7.5            # foil price for a foil drop
    assert p["sld:2000#2"] == 9.0          # duplicates tracked separately
    assert p["treasure token"] == 13.0     # token found in the SL token set
    assert p["pelican town"] == 11.0       # two printings: the one nearest Studio's price
    assert p["deckmaster"] is None
    assert h["cards"]["pelican town"]["how"] == "search-closest"
    assert h["cards"]["deckmaster"]["stale"] is True
    assert now["value"] == round(7.5 + 9 + 9 + 13 + 11, 2)


def test_one_point_per_day_and_carry_forward():
    h = vh.update(OPENING, None, "2026-12-03", get=fake_get)

    def down(url):  # Scryfall has no price today for Sol Ring
        r = fake_get(url)
        if r and r.get("collector_number") == "1011":
            r = {**r, "prices": {}}
        return r

    h = vh.update(OPENING, h, "2026-12-03", get=down)
    assert [p["date"] for p in h["points"]] == ["2026-11-16", "2026-12-03"]
    assert h["points"][-1]["prices"]["sld:1011"] == 7.5
    h = vh.update(OPENING, h, "2026-12-04", get=fake_get)
    assert len(h["points"]) == 3

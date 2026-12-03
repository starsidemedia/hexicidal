"""Command line for hexpost. Studio calls the same functions directly.

    python -m hexpost init                 create config.json in HEXPOST_HOME
    python -m hexpost exports              list recent CapCut exports
    python -m hexpost new VIDEO --at "2026-12-05 17:00" --title "..." --caption "..."
    python -m hexpost list
    python -m hexpost show ID
    python -m hexpost edit ID --instagram-caption "..." --at "..."
    python -m hexpost approve ID
    python -m hexpost unapprove ID
    python -m hexpost retry ID PLATFORM
    python -m hexpost run                  publish whatever is due (schedule this)
    python -m hexpost signin youtube|instagram|tiktok
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

from pathlib import Path

from . import config, media, runner, store


def _when(text: str) -> str:
    """'2026-12-05 17:00' in the configured time zone, or a full ISO time."""
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=ZoneInfo(config.load()["timezone"]))
    return dt.isoformat()


def _row(p: dict) -> str:
    tz = ZoneInfo(config.load()["timezone"])
    at = datetime.fromisoformat(p["publish_at"]).astimezone(tz).strftime("%a %b %d %I:%M %p")
    plats = " ".join(f"{k}:{p['results'][k]['state']}" for k, v in p["platforms"].items() if v["enabled"])
    return f"{p['id']}  {store.overall(p):9}  {at}  {Path(p['video']).name}  [{plats}]"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="hexpost")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init")
    sub.add_parser("exports")
    n = sub.add_parser("new")
    n.add_argument("video")
    n.add_argument("--at", required=True)
    n.add_argument("--title", default="")
    n.add_argument("--caption", default="")
    n.add_argument("--only", nargs="+", choices=store.PLATFORMS)
    sub.add_parser("list")
    s = sub.add_parser("show")
    s.add_argument("id")
    e = sub.add_parser("edit")
    e.add_argument("id")
    e.add_argument("--at")
    e.add_argument("--video")
    e.add_argument("--youtube-title")
    e.add_argument("--youtube-description")
    e.add_argument("--tiktok-caption")
    e.add_argument("--instagram-caption")
    for k in store.PLATFORMS:
        e.add_argument(f"--{k}", choices=["on", "off"])
    for cmd in ("approve", "unapprove", "delete"):
        sub.add_parser(cmd).add_argument("id")
    r = sub.add_parser("retry")
    r.add_argument("id")
    r.add_argument("platform", choices=store.PLATFORMS)
    sub.add_parser("run")
    si = sub.add_parser("signin")
    si.add_argument("platform", choices=store.PLATFORMS)
    a = ap.parse_args(argv)

    try:
        if a.cmd == "init":
            print(config.write_default_config())
        elif a.cmd == "exports":
            folder = config.load()["capcut_export_dir"]
            for x in media.list_exports(folder):
                print(f"{x['modified'][:16]}  {x['size_mb']:>7} MB  {x['path']}")
        elif a.cmd == "new":
            p = store.new_post(a.video, _when(a.at), caption=a.caption, title=a.title, platforms=tuple(a.only or store.PLATFORMS))
            for w in media.warnings(p["video"], [k for k, v in p["platforms"].items() if v["enabled"]]):
                print("warning:", w)
            print(_row(p))
        elif a.cmd == "list":
            for p in store.load():
                print(_row(p))
        elif a.cmd == "show":
            print(json.dumps(store.get(store.load(), a.id), indent=2, ensure_ascii=False))
        elif a.cmd == "edit":
            fields: dict[str, dict] = {}
            if a.youtube_title is not None:
                fields.setdefault("youtube", {})["title"] = a.youtube_title
            if a.youtube_description is not None:
                fields.setdefault("youtube", {})["description"] = a.youtube_description
            if a.tiktok_caption is not None:
                fields.setdefault("tiktok", {})["caption"] = a.tiktok_caption
            if a.instagram_caption is not None:
                fields.setdefault("instagram", {})["caption"] = a.instagram_caption
            for k in store.PLATFORMS:
                if getattr(a, k):
                    fields.setdefault(k, {})["enabled"] = getattr(a, k) == "on"
            p = store.edit(a.id, publish_at=_when(a.at) if a.at else None, video=a.video, **fields)
            print(_row(p))
        elif a.cmd == "approve":
            print(_row(store.approve(a.id)))
        elif a.cmd == "unapprove":
            print(_row(store.unapprove(a.id)))
        elif a.cmd == "delete":
            store.delete(a.id)
        elif a.cmd == "retry":
            print(_row(store.retry(a.id, a.platform)))
        elif a.cmd == "run":
            for line in runner.run_due():
                print(line)
        elif a.cmd == "signin":
            from importlib import import_module

            who = import_module(f"hexpost.{a.platform}").sign_in()
            print(f"{a.platform}: signed in as {who}")
    except store.QueueError as err:
        print(f"error: {err}", file=sys.stderr)
        return 2
    return 0

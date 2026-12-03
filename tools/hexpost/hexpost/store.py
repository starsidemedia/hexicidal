"""The post queue: drafts, approval, and per-platform progress.

Approval locks the exact file: its SHA-256 is recorded, and a post whose video
changed after approval is never published. Editing an approved post sends it
back to draft so it has to be approved again.
"""
from __future__ import annotations

import json
import os
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterator

from . import config
from .media import sha256

PLATFORMS = ("youtube", "tiktok", "instagram")

# Per-platform states. "scheduled" is final for YouTube (YouTube flips it public
# at the scheduled time by itself).
FINAL_OK = {"posted", "scheduled"}
IN_FLIGHT = {"uploading", "publishing"}


class QueueError(Exception):
    pass


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _path() -> Path:
    return config.home() / "queue.json"


def load() -> list[dict[str, Any]]:
    p = _path()
    return json.loads(p.read_text("utf-8")) if p.exists() else []


def save(posts: list[dict[str, Any]]) -> None:
    p = _path()
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(posts, indent=2, ensure_ascii=False), "utf-8")
    os.replace(tmp, p)


@contextmanager
def locked(stale_after: float = 3 * 3600) -> Iterator[None]:
    """One run at a time. A lock older than 3 hours is treated as left over."""
    lock = config.home() / "run.lock"
    lock.parent.mkdir(parents=True, exist_ok=True)
    try:
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        if time.time() - lock.stat().st_mtime < stale_after:
            raise QueueError("another run is in progress")
        lock.unlink(missing_ok=True)
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    try:
        os.write(fd, str(os.getpid()).encode())
        os.close(fd)
        yield
    finally:
        lock.unlink(missing_ok=True)


def get(posts: list[dict], post_id: str) -> dict:
    for p in posts:
        if p["id"] == post_id or p["id"].startswith(post_id):
            return p
    raise QueueError(f"no post {post_id!r}")


def parse_time(value: str | datetime) -> datetime:
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(value)
    if dt.tzinfo is None:
        raise QueueError("publish time needs a time zone")
    return dt


def new_post(
    video: str | Path,
    publish_at: str | datetime,
    caption: str = "",
    title: str = "",
    platforms: tuple[str, ...] = PLATFORMS,
) -> dict[str, Any]:
    """A draft. `caption` seeds every platform; edit each one before approving."""
    video = str(Path(video).resolve())
    if not Path(video).is_file():
        raise QueueError(f"video not found: {video}")
    post = {
        "id": uuid.uuid4().hex[:10],
        "created_at": _now().isoformat(),
        "video": video,
        "publish_at": parse_time(publish_at).isoformat(),
        "status": "draft",
        "approved_at": None,
        "video_sha256": None,
        "platforms": {
            "youtube": {
                "enabled": "youtube" in platforms,
                "title": title or Path(video).stem.replace("_", " "),
                "description": caption,
                "tags": [],
                "privacy": "public",
            },
            "tiktok": {"enabled": "tiktok" in platforms, "caption": caption},
            "instagram": {"enabled": "instagram" in platforms, "caption": caption, "share_to_feed": True},
        },
        "results": {k: {"state": "pending", "attempts": 0} for k in PLATFORMS},
    }
    posts = load()
    posts.append(post)
    save(posts)
    return post


def edit(post_id: str, publish_at: str | None = None, video: str | None = None, **platform_fields: dict) -> dict:
    """Change a post. Approved posts go back to draft. Started posts can't change."""
    posts = load()
    post = get(posts, post_id)
    if any(r["state"] != "pending" for r in post["results"].values()):
        raise QueueError("this post has already started publishing; make a new post instead")
    if publish_at:
        post["publish_at"] = parse_time(publish_at).isoformat()
    if video:
        post["video"] = str(Path(video).resolve())
    for name, fields in platform_fields.items():
        if name not in PLATFORMS:
            raise QueueError(f"unknown platform {name}")
        post["platforms"][name].update(fields)
    if post["status"] == "approved":
        post.update(status="draft", approved_at=None, video_sha256=None)
    save(posts)
    return post


def problems(post: dict) -> list[str]:
    out = []
    if not Path(post["video"]).is_file():
        out.append("video file is missing")
    enabled = [k for k, v in post["platforms"].items() if v["enabled"]]
    if not enabled:
        out.append("no platform is turned on")
    pf = post["platforms"]
    if pf["youtube"]["enabled"]:
        if not pf["youtube"]["title"].strip():
            out.append("YouTube needs a title")
        if len(pf["youtube"]["title"]) > 100:
            out.append("YouTube title is over 100 characters")
        if len(pf["youtube"]["description"]) > 5000:
            out.append("YouTube description is over 5000 characters")
    if pf["instagram"]["enabled"] and len(pf["instagram"]["caption"]) > 2200:
        out.append("Instagram caption is over 2200 characters")
    if pf["tiktok"]["enabled"] and len(pf["tiktok"]["caption"]) > 2200:
        out.append("TikTok caption is over 2200 characters")
    return out


def approve(post_id: str) -> dict:
    posts = load()
    post = get(posts, post_id)
    if post["status"] != "draft":
        raise QueueError(f"post is {post['status']}, not a draft")
    issues = problems(post)
    if issues:
        raise QueueError("; ".join(issues))
    if parse_time(post["publish_at"]) < _now() - timedelta(minutes=5):
        raise QueueError("publish time is in the past")
    post.update(status="approved", approved_at=_now().isoformat(), video_sha256=sha256(post["video"]))
    save(posts)
    return post


def unapprove(post_id: str) -> dict:
    posts = load()
    post = get(posts, post_id)
    if any(r["state"] != "pending" for r in post["results"].values()):
        raise QueueError("already started publishing; cancel it on the platform instead")
    post.update(status="draft", approved_at=None, video_sha256=None)
    save(posts)
    return post


def retry(post_id: str, platform: str) -> dict:
    """Owner's explicit go-ahead to try a failed or flagged platform again
    (also allows a late post). Check the account first: a post flagged
    mid-publish may already be live."""
    posts = load()
    post = get(posts, post_id)
    res = post["results"][platform]
    if res["state"] not in ("failed", "needs_attention"):
        raise QueueError(f"{platform} is {res['state']}, nothing to retry")
    post["results"][platform] = {"state": "pending", "attempts": 0, "allow_late": True}
    if post["status"] == "done":
        post["status"] = "approved"
    save(posts)
    return post


def delete(post_id: str) -> None:
    posts = load()
    post = get(posts, post_id)
    if post["status"] != "draft":
        raise QueueError("only drafts can be deleted; unapprove it first")
    save([p for p in posts if p is not post])


def overall(post: dict) -> str:
    states = [post["results"][k]["state"] for k, v in post["platforms"].items() if v["enabled"]]
    if all(s in FINAL_OK for s in states):
        return "done"
    if any(s in ("failed", "needs_attention") for s in states):
        return "attention"
    return post["status"]

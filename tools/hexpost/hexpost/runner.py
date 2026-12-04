"""The scheduled run: publishes approved posts that are due.

Called every few minutes (Windows Task Scheduler, or Studio itself). Built so a
post is never published twice: each platform's state is saved before the step
that makes it public, and a run that finds a platform stuck mid-publish checks
with the platform instead of trying again.
"""
from __future__ import annotations

import traceback
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

from . import store
from .media import sha256

MAX_ATTEMPTS = 3
MAX_LATE = timedelta(hours=24)  # PC was off too long: ask instead of posting stale
STUCK = timedelta(hours=2)


def _default_publishers() -> dict[str, Callable[..., Any]]:
    from . import instagram, tiktok, youtube

    return {
        "youtube": lambda video, f, at, on_state: youtube.upload(video, f, at),
        "instagram": lambda video, f, at, on_state: instagram.post(video, f["caption"], f.get("share_to_feed", True), on_state),
        "tiktok": lambda video, f, at, on_state: tiktok.post(video, f["caption"], on_state),
        "instagram_status": instagram.container_status,
        "instagram_publish": instagram.publish_container,
        "tiktok_status": tiktok.status,
    }


def run_due(now: datetime | None = None, publishers: dict | None = None) -> list[str]:
    """Returns a plain-language log line per thing that happened."""
    now = now or datetime.now(timezone.utc)
    pubs = publishers or _default_publishers()
    log: list[str] = []
    with store.locked():
        posts = store.load()
        for post in posts:
            if post["status"] != "approved":
                continue
            _run_post(post, posts, now, pubs, log)
            if store.overall(post) == "done":
                post["status"] = "done"
            store.save(posts)
    return log


def _label(post: dict) -> str:
    return Path(post["video"]).name


def _run_post(post: dict, posts: list, now: datetime, pubs: dict, log: list[str]) -> None:
    at = datetime.fromisoformat(post["publish_at"])
    video_ok: bool | None = None

    def video_unchanged() -> bool:
        nonlocal video_ok
        if video_ok is None:
            video_ok = Path(post["video"]).is_file() and sha256(post["video"]) == post["video_sha256"]
        return video_ok

    for name in ("youtube", "instagram", "tiktok"):
        if not post["platforms"][name]["enabled"]:
            continue
        res = post["results"][name]

        def save_state(state: str, extra: dict | None = None, _res=res) -> None:
            _res["state"] = state
            _res.update(extra or {})
            _res["updated_at"] = now.isoformat()
            store.save(posts)

        if res["state"] in IN_FLIGHT:
            _recover(name, post, res, now, pubs, save_state, log)
            continue
        if res["state"] != "pending":
            continue
        # YouTube uploads right away (YouTube does the scheduling); the others wait.
        due = name == "youtube" or now >= at
        if not due:
            continue
        if name != "youtube" and now - at > MAX_LATE and not res.get("allow_late"):
            save_state("needs_attention", {"error": f"{name} post is over 24 h late (was the PC off?). Use Retry to post it anyway."})
            log.append(f"{_label(post)}: {name} skipped, over 24 h late")
            continue
        if not video_unchanged():
            save_state("failed", {"error": "the video file changed or moved after approval"})
            log.append(f"{_label(post)}: {name} blocked, video changed after approval")
            continue

        res["attempts"] = res.get("attempts", 0) + 1
        save_state("uploading" if name == "youtube" else "pending")
        try:
            out = pubs[name](post["video"], post["platforms"][name], at, lambda st, extra: save_state(st, extra))
        except Exception as e:  # noqa: BLE001
            _on_error(name, post, res, e, save_state, log)
            continue
        final = "scheduled" if name == "youtube" and out.get("privacy") == "private" and post["platforms"]["youtube"].get("privacy", "public") == "public" else "posted"
        save_state(final, {"result": out, "error": None})
        log.append(f"{_label(post)}: {name} {final}" + (f" ({out['note']})" if out.get("note") else "") + (f" {out['url']}" if out.get("url") else ""))


IN_FLIGHT = store.IN_FLIGHT


def _on_error(name: str, post: dict, res: dict, e: Exception, save_state, log: list[str]) -> None:
    msg = str(e) or e.__class__.__name__
    if name == "tiktok" and res["state"] == "publishing" and not res.get("publish_id"):
        res["state"] = "pending"  # init never went through; nothing was created
    if name == "instagram" and res["state"] == "publishing":
        save_state("publishing", {"error": msg})  # container exists; recovery checks it
        log.append(f"{_label(post)}: instagram publish step errored, will check next run: {msg}")
        return
    if name == "tiktok" and res.get("publish_id"):
        save_state("publishing", {"error": msg})  # TikTok has it; recovery checks status
        log.append(f"{_label(post)}: tiktok upload errored, will check next run: {msg}")
        return
    if name == "youtube":
        # A resumable upload that never finished creates no video, so a retry is safe.
        res["state"] = "pending"
    detail = {"error": msg, "trace": traceback.format_exc(limit=3)}
    if res.get("attempts", 0) >= MAX_ATTEMPTS:
        save_state("failed", detail)
        log.append(f"{_label(post)}: {name} failed after {MAX_ATTEMPTS} tries: {msg}")
    else:
        save_state("pending", detail)
        log.append(f"{_label(post)}: {name} error, will retry: {msg}")


def _recover(name: str, post: dict, res: dict, now: datetime, pubs: dict, save_state, log: list[str]) -> None:
    updated = datetime.fromisoformat(res.get("updated_at") or post["publish_at"])
    try:
        if name == "instagram" and res.get("container_id"):
            st = pubs["instagram_status"](res["container_id"])
            if st == "PUBLISHED":
                save_state("posted", {"error": None})
                log.append(f"{_label(post)}: instagram confirmed posted")
                return
            if st == "FINISHED":  # processed but never published: safe to publish
                out = pubs["instagram_publish"](res["container_id"])
                save_state("posted", {"result": out, "error": None})
                log.append(f"{_label(post)}: instagram posted {out.get('url') or ''}".strip())
                return
        if name == "tiktok" and res.get("publish_id"):
            st = pubs["tiktok_status"](res["publish_id"])
            if st.get("status") in ("PUBLISH_COMPLETE", "SEND_TO_USER_INBOX"):
                save_state("posted", {"error": None})
                log.append(f"{_label(post)}: tiktok confirmed posted")
                return
            if st.get("status") == "FAILED":
                save_state("failed", {"error": f"TikTok rejected it ({st.get('fail_reason')})"})
                log.append(f"{_label(post)}: tiktok failed: {st.get('fail_reason')}")
                return
            if now - updated < STUCK:
                return  # still processing
    except Exception as e:  # noqa: BLE001
        if now - updated < STUCK:
            return
        res["error"] = str(e)
    save_state("needs_attention", {"error": res.get("error") or f"{name} was interrupted mid-publish; check the account before re-posting"})
    log.append(f"{_label(post)}: {name} needs a look (interrupted mid-publish)")

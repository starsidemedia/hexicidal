"""TikTok Content Posting API, uploading the file from this PC. Two modes
(config tiktok.mode):

- "drafts" (default): Upload. The video lands in the creator's TikTok inbox;
  he taps the notification, adds sounds and the caption, and posts it.
  TikTok doesn't take a caption for these, so Studio shows it to copy.
- "direct": Direct Post. Until TikTok audits the app, only private (SELF_ONLY)
  posts are allowed; hexpost asks which privacy levels are allowed each time
  and falls back to private, noting that on the post.
"""
from __future__ import annotations

import math
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable
from urllib.parse import urlencode

import requests

from . import config, signin

API = "https://open.tiktokapis.com/v2"
TOKEN = "tiktok_token.json"
SCOPES = {"drafts": "user.info.basic,video.upload", "direct": "user.info.basic,video.publish"}
DRAFT_DONE = ("SEND_TO_USER_INBOX", "PUBLISH_COMPLETE")

MB = 1024 * 1024
SINGLE_CHUNK_MAX = 64 * MB
CHUNK = 10 * MB  # TikTok: chunks 5-64 MB; the last one may be bigger (up to 128 MB)


def _cfg() -> dict:
    return config.load()["tiktok"]


def mode() -> str:
    return "direct" if _cfg().get("mode") == "direct" else "drafts"


def _check(r: requests.Response) -> dict:
    data = r.json() if r.content else {}
    err = data.get("error") or {}
    if r.status_code >= 400 or (err.get("code") not in (None, "ok")):
        raise RuntimeError(f"TikTok: {err.get('message') or err.get('code') or r.text[:300]}")
    return data


def auth_url(state: str) -> str:
    c = _cfg()
    return "https://www.tiktok.com/v2/auth/authorize/?" + urlencode({
        "client_key": c["client_key"], "scope": SCOPES[mode()], "response_type": "code",
        "redirect_uri": c["redirect_uri"], "state": state,
    })


def _save(data: dict) -> dict:
    now = datetime.now(timezone.utc)
    tok = {
        "access_token": data["access_token"],
        "refresh_token": data["refresh_token"],
        "open_id": data.get("open_id"),
        "expires_at": (now + timedelta(seconds=data.get("expires_in", 86400))).isoformat(),
        "refresh_expires_at": (now + timedelta(seconds=data.get("refresh_expires_in", 31_536_000))).isoformat(),
    }
    signin.save_token(config.secret_path(TOKEN), tok)
    return tok


def finish_sign_in(code: str) -> dict:
    c = _cfg()
    r = requests.post(f"{API}/oauth/token/", data={
        "client_key": c["client_key"], "client_secret": c["client_secret"], "code": code,
        "grant_type": "authorization_code", "redirect_uri": c["redirect_uri"],
    }, headers={"Content-Type": "application/x-www-form-urlencoded"}, timeout=30)
    data = r.json()
    if "access_token" not in data:
        raise RuntimeError(f"TikTok sign-in failed: {data.get('error_description') or data}")
    return _save(data)


def sign_in() -> str:
    state = signin.new_state("tiktok")
    signin.open_browser(auth_url(state))
    code = signin.wait_for_code(state)
    if not code:
        raise RuntimeError("no sign-in code arrived within 5 minutes")
    finish_sign_in(code)
    if mode() == "direct":
        return creator_info().get("creator_username") or "signed in"
    return user_info().get("display_name") or "signed in"


def user_info() -> dict:
    r = requests.get(f"{API}/user/info/", params={"fields": "open_id,display_name,avatar_url"},
                     headers={"Authorization": f"Bearer {_access()}"}, timeout=30)
    return (_check(r).get("data") or {}).get("user") or {}


def _access() -> str:
    tok = signin.load_token(config.secret_path(TOKEN))
    if not tok:
        raise RuntimeError("TikTok isn't signed in")
    if datetime.fromisoformat(tok["expires_at"]) - datetime.now(timezone.utc) < timedelta(minutes=10):
        c = _cfg()
        data = requests.post(f"{API}/oauth/token/", data={
            "client_key": c["client_key"], "client_secret": c["client_secret"],
            "grant_type": "refresh_token", "refresh_token": tok["refresh_token"],
        }, headers={"Content-Type": "application/x-www-form-urlencoded"}, timeout=30).json()
        if "access_token" not in data:
            raise RuntimeError("TikTok sign-in expired; sign in again in Studio")
        tok = _save(data)
    return tok["access_token"]


def _headers() -> dict:
    return {"Authorization": f"Bearer {_access()}", "Content-Type": "application/json; charset=UTF-8"}


def creator_info() -> dict:
    return _check(requests.post(f"{API}/post/publish/creator_info/query/", headers=_headers(), timeout=30))["data"]


def chunk_plan(size: int) -> tuple[int, int]:
    """(chunk_size, total_chunk_count) per TikTok's media transfer rules."""
    if size <= SINGLE_CHUNK_MAX:
        return size, 1
    return CHUNK, size // CHUNK  # the remainder rides on the last chunk


def status(publish_id: str) -> dict:
    return _check(requests.post(f"{API}/post/publish/status/fetch/", headers=_headers(), json={"publish_id": publish_id}, timeout=30))["data"]


def wait(publish_id: str, poll: float = 10, max_wait: float = 900) -> dict:
    waited = 0.0
    while True:
        s = status(publish_id)
        if s.get("status") == "PUBLISH_COMPLETE":
            return s
        if s.get("status") == "FAILED":
            raise RuntimeError(f"TikTok rejected the post ({s.get('fail_reason', 'no reason given')})")
        if waited >= max_wait:
            raise RuntimeError("TikTok is still processing after 15 minutes")
        time.sleep(poll)
        waited += poll


def _upload(upload_url: str, video: str, size: int, chunk_size: int, count: int) -> None:
    with open(video, "rb") as f:
        for i in range(count):
            start = i * chunk_size
            end = size - 1 if i == count - 1 else start + chunk_size - 1
            f.seek(start)
            part = f.read(end - start + 1)
            r = requests.put(upload_url, data=part, headers={
                "Content-Type": "video/mp4", "Content-Length": str(len(part)),
                "Content-Range": f"bytes {start}-{end}/{size}",
            }, timeout=600)
            if r.status_code not in (200, 201, 206):
                raise RuntimeError(f"TikTok upload failed on part {i + 1} of {count} (HTTP {r.status_code})")


def post(video: str, caption: str, on_state: Callable[[str, dict], None], poll: float = 10) -> dict:
    if mode() == "direct":
        return post_direct(video, caption, on_state, poll)
    return post_draft(video, caption, on_state, poll)


def post_draft(video: str, caption: str, on_state: Callable[[str, dict], None], poll: float = 10, max_wait: float = 900) -> dict:
    """Send to the creator's TikTok inbox. Nothing goes public until he posts it."""
    size = Path(video).stat().st_size
    chunk_size, count = chunk_plan(size)
    on_state("publishing", {})
    data = _check(requests.post(f"{API}/post/publish/inbox/video/init/", headers=_headers(), json={
        "source_info": {"source": "FILE_UPLOAD", "video_size": size, "chunk_size": chunk_size, "total_chunk_count": count},
    }, timeout=60))["data"]
    publish_id = data["publish_id"]
    on_state("publishing", {"publish_id": publish_id})
    _upload(data["upload_url"], video, size, chunk_size, count)
    waited = 0.0
    while True:
        s = status(publish_id)
        if s.get("status") in DRAFT_DONE:
            break
        if s.get("status") == "FAILED":
            raise RuntimeError(f"TikTok rejected the upload ({s.get('fail_reason', 'no reason given')})")
        if waited >= max_wait:
            raise RuntimeError("TikTok is still processing after 15 minutes")
        time.sleep(poll)
        waited += poll
    return {"publish_id": publish_id, "url": None, "draft": True, "caption": caption,
            "note": "in your TikTok inbox: tap the notification in TikTok, paste the caption and post"}


def post_direct(video: str, caption: str, on_state: Callable[[str, dict], None], poll: float = 10) -> dict:
    info = creator_info()
    allowed = info.get("privacy_level_options") or []
    want = _cfg()["privacy_level"]
    privacy = want if want in allowed else ("SELF_ONLY" if "SELF_ONLY" in allowed else (allowed or ["SELF_ONLY"])[0])
    max_sec = info.get("max_video_post_duration_sec")

    size = Path(video).stat().st_size
    chunk_size, count = chunk_plan(size)
    body = {
        "post_info": {
            "title": caption, "privacy_level": privacy,
            "disable_comment": bool(info.get("comment_disabled")),
            "disable_duet": bool(info.get("duet_disabled")),
            "disable_stitch": bool(info.get("stitch_disabled")),
        },
        "source_info": {"source": "FILE_UPLOAD", "video_size": size, "chunk_size": chunk_size, "total_chunk_count": count},
    }
    # From here on TikTok will publish once the upload completes.
    on_state("publishing", {"privacy": privacy, "max_video_post_duration_sec": max_sec})
    data = _check(requests.post(f"{API}/post/publish/video/init/", headers=_headers(), json=body, timeout=60))["data"]
    publish_id, upload_url = data["publish_id"], data["upload_url"]
    on_state("publishing", {"publish_id": publish_id})

    _upload(upload_url, video, size, chunk_size, count)
    final = wait(publish_id, poll=poll)
    ids = final.get("publicaly_available_post_id") or final.get("publicly_available_post_id") or []
    return {
        "publish_id": publish_id,
        "privacy": privacy,
        "url": f"https://www.tiktok.com/@{info.get('creator_username')}/video/{ids[0]}" if ids else None,
        "note": None if privacy == want else "posted private: TikTok hasn't approved the app for public posts yet",
    }

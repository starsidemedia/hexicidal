"""TikTok Content Posting API, Direct Post with a file upload from this PC.

Until TikTok audits the app, it only allows private (SELF_ONLY) posts. hexpost
asks TikTok which privacy levels are allowed each time and falls back to
private when public isn't offered, noting that on the post.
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
SCOPES = "user.info.basic,video.publish"

MB = 1024 * 1024
SINGLE_CHUNK_MAX = 64 * MB
CHUNK = 10 * MB  # TikTok: chunks 5-64 MB; the last one may be bigger (up to 128 MB)


def _cfg() -> dict:
    return config.load()["tiktok"]


def _check(r: requests.Response) -> dict:
    data = r.json() if r.content else {}
    err = data.get("error") or {}
    if r.status_code >= 400 or (err.get("code") not in (None, "ok")):
        raise RuntimeError(f"TikTok: {err.get('message') or err.get('code') or r.text[:300]}")
    return data


def auth_url(state: str) -> str:
    c = _cfg()
    return "https://www.tiktok.com/v2/auth/authorize/?" + urlencode({
        "client_key": c["client_key"], "scope": SCOPES, "response_type": "code",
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
    return creator_info().get("creator_username") or "signed in"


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


def post(video: str, caption: str, on_state: Callable[[str, dict], None], poll: float = 10) -> dict:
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

    final = wait(publish_id, poll=poll)
    ids = final.get("publicaly_available_post_id") or final.get("publicly_available_post_id") or []
    return {
        "publish_id": publish_id,
        "privacy": privacy,
        "url": f"https://www.tiktok.com/@{info.get('creator_username')}/video/{ids[0]}" if ids else None,
        "note": None if privacy == want else "posted private: TikTok hasn't approved the app for public posts yet",
    }

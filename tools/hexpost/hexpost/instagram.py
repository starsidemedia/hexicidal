"""Instagram Reels through the Instagram API, with either login setup:

- Unified Login (config "login": "unified"): sign in through facebook.com with
  the Meta app ID/secret and a login configuration (config_id). The token is a
  Business Integration System User token; calls go to graph.facebook.com.
- Instagram Login ("login": "instagram"): sign in through instagram.com with the
  Instagram app ID/secret; calls go to graph.instagram.com.

Needs a professional (Creator or Business) account. Instagram downloads the
video from a public link, so the file goes to Vercel Blob for the few minutes
the publish takes, then is deleted.
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable
from urllib.parse import urlencode

import requests

from . import config, signin

TOKEN = "instagram_token.json"
SCOPES = "instagram_business_basic,instagram_business_content_publish"


def _cfg() -> dict:
    return config.load()["instagram"]


def unified() -> bool:
    return _cfg().get("login", "unified") == "unified"


def _graph(tok: dict | None = None) -> str:
    c = _cfg()
    fb = (tok or {}).get("host") == "facebook" if tok else unified()
    return (f"https://graph.facebook.com/{c['facebook_graph_version']}" if fb
            else f"https://graph.instagram.com/{c['graph_version']}")


def _check(r: requests.Response) -> dict:
    data = r.json() if r.content else {}
    if r.status_code >= 400 or "error" in data:
        err = data.get("error", {})
        msg = err.get("error_user_msg") or err.get("message") or r.text[:300]
        raise RuntimeError(f"Instagram: {msg}")
    return data


def auth_url(state: str) -> str:
    c = _cfg()
    if unified():
        return "https://www.facebook.com/dialog/oauth?" + urlencode({
            "client_id": c["app_id"], "config_id": c["config_id"], "redirect_uri": c["redirect_uri"],
            "response_type": "code", "override_default_response_type": "true", "state": state,
        })
    return "https://www.instagram.com/oauth/authorize?" + urlencode({
        "client_id": c["app_id"], "redirect_uri": c["redirect_uri"],
        "response_type": "code", "scope": SCOPES, "state": state,
    })


def _finish_unified(code: str) -> dict:
    c = _cfg()
    g = _graph()
    tok = _check(requests.get(f"{g}/oauth/access_token", params={
        "client_id": c["app_id"], "client_secret": c["app_secret"],
        "redirect_uri": c["redirect_uri"], "code": code.split("#")[0],
    }, timeout=30))
    access = tok["access_token"]
    accounts = _check(requests.get(f"{g}/me/assigned_instagram_accounts", params={
        "fields": "id,username", "access_token": access}, timeout=30)).get("data") or []
    if not accounts:
        raise RuntimeError("Instagram: no Instagram account was shared. Connect again and pick hex_icidal.")
    acct = accounts[0]
    expires_at = None
    try:  # 0 means the token never expires
        info = _check(requests.get(f"{g}/debug_token", params={
            "input_token": access, "access_token": f"{c['app_id']}|{c['app_secret']}"}, timeout=30)).get("data", {})
        if info.get("expires_at"):
            expires_at = datetime.fromtimestamp(info["expires_at"], timezone.utc).isoformat()
    except Exception:
        if tok.get("expires_in"):
            expires_at = (datetime.now(timezone.utc) + timedelta(seconds=tok["expires_in"])).isoformat()
    token = {"access_token": access, "user_id": str(acct["id"]), "username": acct.get("username"),
             "host": "facebook", "expires_at": expires_at,
             "other_accounts": [a.get("username") for a in accounts[1:]]}
    signin.save_token(config.secret_path(TOKEN), token)
    return token


def finish_sign_in(code: str) -> dict:
    if unified():
        return _finish_unified(code)
    c = _cfg()
    short = _check(requests.post("https://api.instagram.com/oauth/access_token", data={
        "client_id": c["app_id"], "client_secret": c["app_secret"], "grant_type": "authorization_code",
        "redirect_uri": c["redirect_uri"], "code": code.split("#")[0],
    }, timeout=30))
    long = _check(requests.get("https://graph.instagram.com/access_token", params={
        "grant_type": "ig_exchange_token", "client_secret": c["app_secret"], "access_token": short["access_token"],
    }, timeout=30))
    token = {
        "access_token": long["access_token"],
        "user_id": str(short["user_id"]),
        "expires_at": (datetime.now(timezone.utc) + timedelta(seconds=long.get("expires_in", 5_184_000))).isoformat(),
    }
    me = _check(requests.get(f"{_graph()}/me", params={"fields": "user_id,username,account_type", "access_token": token["access_token"]}, timeout=30))
    token["user_id"] = str(me.get("user_id") or token["user_id"])
    token["username"] = me.get("username")
    signin.save_token(config.secret_path(TOKEN), token)
    return token


def sign_in() -> str:
    state = signin.new_state("instagram")
    signin.open_browser(auth_url(state))
    code = signin.wait_for_code(state)
    if not code:
        raise RuntimeError("no sign-in code arrived within 5 minutes")
    return finish_sign_in(code).get("username") or "signed in"


def _token() -> dict:
    tok = signin.load_token(config.secret_path(TOKEN))
    if not tok:
        raise RuntimeError("Instagram isn't signed in")
    if tok.get("host") == "facebook":  # Unified Login: can't be refreshed from here
        if tok.get("expires_at") and datetime.fromisoformat(tok["expires_at"]) <= datetime.now(timezone.utc):
            raise RuntimeError("Instagram sign-in expired. Click Connect next to Instagram again.")
        return tok
    # Long-lived tokens last 60 days; refresh once fewer than 10 are left.
    if datetime.fromisoformat(tok["expires_at"]) - datetime.now(timezone.utc) < timedelta(days=10):
        new = _check(requests.get("https://graph.instagram.com/refresh_access_token", params={
            "grant_type": "ig_refresh_token", "access_token": tok["access_token"]}, timeout=30))
        tok["access_token"] = new["access_token"]
        tok["expires_at"] = (datetime.now(timezone.utc) + timedelta(seconds=new.get("expires_in", 5_184_000))).isoformat()
        signin.save_token(config.secret_path(TOKEN), tok)
    return tok


def _blob():
    import os

    from vercel.blob import sync as blob

    token = config.load()["blob"]["token"]
    if token:
        os.environ["BLOB_READ_WRITE_TOKEN"] = token
    return blob


def _host(video: str) -> str:
    """Upload to the public Vercel Blob store; returns the public link."""
    blob = _blob()
    name = f"hexpost/{uuid.uuid4().hex}{Path(video).suffix.lower()}"
    with open(video, "rb") as f:
        return blob.put_blob(name, f, access="public", content_length=Path(video).stat().st_size, content_type="video/mp4").url


def _unhost(url: str) -> None:
    try:
        _blob().delete_blob(url)
    except Exception:
        pass  # a leftover file is harmless


def container_status(container_id: str) -> str:
    tok = _token()
    return _check(requests.get(f"{_graph(tok)}/{container_id}", params={"fields": "status_code,status", "access_token": tok["access_token"]}, timeout=30)).get("status_code", "")


def publish_container(container_id: str) -> dict:
    tok = _token()
    media = _check(requests.post(f"{_graph(tok)}/{tok['user_id']}/media_publish", data={"creation_id": container_id, "access_token": tok["access_token"]}, timeout=60))
    link = _check(requests.get(f"{_graph(tok)}/{media['id']}", params={"fields": "permalink", "access_token": tok["access_token"]}, timeout=30))
    return {"id": media["id"], "url": link.get("permalink")}


def post(video: str, caption: str, share_to_feed: bool, on_state: Callable[[str, dict], None], poll: float = 20, max_wait: float = 900) -> dict:
    """Upload, wait for Instagram to process, publish. `on_state("publishing",
    {...})` is called just before the step that makes it public."""
    tok = _token()
    url = _host(video)
    try:
        container = _check(requests.post(f"{_graph(tok)}/{tok['user_id']}/media", data={
            "media_type": "REELS", "video_url": url, "caption": caption,
            "share_to_feed": "true" if share_to_feed else "false", "access_token": tok["access_token"],
        }, timeout=60))["id"]
        waited = 0.0
        while True:
            status = container_status(container)
            if status == "FINISHED":
                break
            if status in ("ERROR", "EXPIRED"):
                raise RuntimeError(f"Instagram couldn't process the video ({status})")
            if waited >= max_wait:
                raise RuntimeError("Instagram is still processing after 15 minutes")
            time.sleep(poll)
            waited += poll
        on_state("publishing", {"container_id": container})
        return publish_container(container)
    finally:
        _unhost(url)

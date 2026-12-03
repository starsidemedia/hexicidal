"""YouTube: upload right after approval with a scheduled publish time.

YouTube holds the video as private and makes it public at `publishAt` by
itself, so the PC doesn't need to be on at posting time.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from . import config

SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"]
TOKEN = "youtube_token.json"


def sign_in() -> str:
    from google_auth_oauthlib.flow import InstalledAppFlow

    cfg = config.load()["youtube"]
    flow = InstalledAppFlow.from_client_secrets_file(str(config.resolve(cfg["client_secrets_file"])), SCOPES)
    creds = flow.run_local_server(port=0, prompt="consent", open_browser=True)
    config.secret_path(TOKEN).write_text(creds.to_json(), "utf-8")
    return channel_title()


def _service():
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    path = config.secret_path(TOKEN)
    if not path.exists():
        raise RuntimeError("YouTube isn't signed in")
    creds = Credentials.from_authorized_user_file(str(path), SCOPES)
    if not creds.valid:
        creds.refresh(Request())
        path.write_text(creds.to_json(), "utf-8")
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def channel_title() -> str:
    res = _service().channels().list(part="snippet", mine=True).execute()
    items = res.get("items") or []
    return items[0]["snippet"]["title"] if items else "(no channel)"


def body_for(fields: dict[str, Any], publish_at: datetime, now: datetime | None = None) -> dict[str, Any]:
    """Scheduled uploads must be private with a future publishAt. Anything due
    within 10 minutes is uploaded public instead."""
    now = now or datetime.now(timezone.utc)
    status: dict[str, Any] = {"selfDeclaredMadeForKids": False}
    if fields.get("privacy", "public") != "public":
        status["privacyStatus"] = fields["privacy"]
    elif publish_at - now > timedelta(minutes=10):
        status["privacyStatus"] = "private"
        status["publishAt"] = publish_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    else:
        status["privacyStatus"] = "public"
    return {
        "snippet": {
            "title": fields["title"][:100],
            "description": fields.get("description", ""),
            "tags": fields.get("tags") or [],
            "categoryId": config.load()["youtube"]["category_id"],
        },
        "status": status,
    }


def upload(video: str, fields: dict[str, Any], publish_at: datetime, on_progress: Callable[[int], None] | None = None) -> dict:
    from googleapiclient.http import MediaFileUpload

    media = MediaFileUpload(video, chunksize=8 * 1024 * 1024, resumable=True, mimetype="video/*")
    request = _service().videos().insert(part="snippet,status", body=body_for(fields, publish_at), media_body=media)
    response = None
    while response is None:
        status, response = request.next_chunk()
        if status and on_progress:
            on_progress(int(status.progress() * 100))
    vid = response["id"]
    return {"id": vid, "url": f"https://youtu.be/{vid}", "privacy": response["status"].get("privacyStatus")}

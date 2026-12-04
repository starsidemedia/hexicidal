"""Where hexpost keeps its files, and the settings in config.json.

Everything lives in one folder (HEXPOST_HOME, default ~/hexicidal-posting):

    config.json      settings + app keys (never commit this folder)
    queue.json       the post queue
    secrets/         sign-in tokens for each platform
    run.lock         held while a run is in progress
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

DEFAULTS: dict[str, Any] = {
    # Folder CapCut exports into (CapCut: Settings > Export > Save to).
    "capcut_export_dir": "",
    "timezone": "America/Los_Angeles",
    "youtube": {
        # OAuth client file downloaded from Google Cloud (Desktop app type).
        "client_secrets_file": "secrets/youtube_client_secret.json",
        "category_id": "20",  # Gaming
    },
    "instagram": {
        # "unified": Instagram API with Unified Login (Meta app ID/secret +
        # config_id; apps owned by a business portfolio only get this one).
        # "instagram": Instagram API with Instagram Login (Instagram app ID/secret).
        "login": "unified",
        "app_id": "",
        "app_secret": "",
        "config_id": "",
        "redirect_uri": "https://www.hexicidal.com/oauth/callback",
        "graph_version": "v27.0",           # graph.instagram.com (Instagram Login)
        "facebook_graph_version": "v26.0",  # graph.facebook.com (Unified Login)
    },
    "tiktok": {
        # "drafts": send the video to the TikTok inbox (Upload, scope video.upload);
        #   you add sounds/caption and post it in the TikTok app. No posting-screen
        #   requirements from TikTok.
        # "direct": post it directly (Direct Post, scope video.publish).
        "mode": "drafts",
        "client_key": "",
        "client_secret": "",
        "redirect_uri": "https://www.hexicidal.com/oauth/callback",
        # Used when TikTok allows it. Until TikTok audits the app, only
        # SELF_ONLY (private) is offered, and posts go up private.
        "privacy_level": "PUBLIC_TO_EVERYONE",
    },
    # Vercel Blob read-write token (public store). Instagram fetches the video
    # from a public link, so it is uploaded there for a few minutes, then deleted.
    "blob": {"token": ""},
}


def home() -> Path:
    return Path(os.environ.get("HEXPOST_HOME") or Path.home() / "hexicidal-posting")


def _merge(base: dict, over: dict) -> dict:
    out = dict(base)
    for k, v in over.items():
        out[k] = _merge(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return out


def load() -> dict[str, Any]:
    path = home() / "config.json"
    user = json.loads(path.read_text("utf-8")) if path.exists() else {}
    return _merge(DEFAULTS, user)


def secret_path(name: str) -> Path:
    p = home() / "secrets" / name
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def resolve(path_str: str) -> Path:
    p = Path(path_str)
    return p if p.is_absolute() else home() / p


def write_default_config() -> Path:
    path = home() / "config.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        path.write_text(json.dumps(DEFAULTS, indent=2), "utf-8")
    return path

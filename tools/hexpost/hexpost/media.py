"""CapCut exports: find them, fingerprint them, and check them per platform."""
from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

VIDEO_EXTS = {".mp4", ".mov"}


def sha256(path: str | Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def probe(path: str | Path) -> dict[str, Any]:
    """Duration and frame size via ffprobe (CapCut installs don't include it;
    returns {} when ffprobe isn't on PATH)."""
    if not shutil.which("ffprobe"):
        return {}
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height:format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, timeout=60,
    )
    if out.returncode != 0:
        return {}
    data = json.loads(out.stdout or "{}")
    stream = (data.get("streams") or [{}])[0]
    return {
        "duration": float(data.get("format", {}).get("duration") or 0) or None,
        "width": stream.get("width"),
        "height": stream.get("height"),
    }


def list_exports(folder: str | Path, limit: int = 50) -> list[dict[str, Any]]:
    """Newest first."""
    folder = Path(folder)
    if not folder.is_dir():
        return []
    files = [p for p in folder.rglob("*") if p.is_file() and p.suffix.lower() in VIDEO_EXTS]
    files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return [
        {
            "path": str(p),
            "name": p.name,
            "size_mb": round(p.stat().st_size / 1e6, 1),
            "modified": datetime.fromtimestamp(p.stat().st_mtime, timezone.utc).isoformat(),
        }
        for p in files[:limit]
    ]


def warnings(path: str | Path, platforms: list[str]) -> list[str]:
    """Things worth a look before approving. Not hard blocks."""
    info = probe(path)
    out: list[str] = []
    if Path(path).suffix.lower() not in VIDEO_EXTS:
        out.append("not an .mp4 or .mov file")
    if not info:
        return out
    dur, w, h = info.get("duration"), info.get("width"), info.get("height")
    vertical = bool(w and h and h >= w)
    if "youtube" in platforms and dur and (dur > 180 or not vertical):
        out.append("YouTube will post this as a regular video, not a Short (Shorts are vertical and 3 min or less)")
    if "instagram" in platforms and dur and not (3 <= dur <= 900):
        out.append("Instagram Reels must be 3 s to 15 min long")
    if "tiktok" in platforms and dur and dur > 600:
        out.append("TikTok's posting API takes videos up to 10 min (often less, per account)")
    return out

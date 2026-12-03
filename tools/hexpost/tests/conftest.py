import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture
def home(tmp_path, monkeypatch):
    monkeypatch.setenv("HEXPOST_HOME", str(tmp_path / "home"))
    (tmp_path / "home").mkdir()
    (tmp_path / "home" / "config.json").write_text(json.dumps({
        "instagram": {"app_id": "1", "app_secret": "s"},
        "tiktok": {"client_key": "k", "client_secret": "s"},
    }))
    return tmp_path / "home"


@pytest.fixture
def video(tmp_path):
    p = tmp_path / "MB2 pack 17.mp4"
    p.write_bytes(b"\x00" * 2048)
    return p


@pytest.fixture
def now():
    return datetime(2026, 12, 5, 12, 0, tzinfo=timezone.utc)


def later(now, **kw):
    return now + timedelta(**kw)

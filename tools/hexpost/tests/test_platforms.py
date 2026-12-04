import json
from datetime import datetime, timedelta, timezone

import responses

from hexpost import config, instagram, signin, tiktok, youtube

NOW = datetime(2026, 12, 5, 12, 0, tzinfo=timezone.utc)


def test_youtube_schedules_future_posts_and_publishes_near_ones(home):
    f = {"title": "MB2 Pack 17", "description": "d", "privacy": "public"}
    later = youtube.body_for(f, NOW + timedelta(hours=3), now=NOW)
    assert later["status"] == {"selfDeclaredMadeForKids": False, "privacyStatus": "private", "publishAt": "2026-12-05T15:00:00Z"}
    soon = youtube.body_for(f, NOW + timedelta(minutes=5), now=NOW)
    assert soon["status"]["privacyStatus"] == "public" and "publishAt" not in soon["status"]
    assert later["snippet"]["categoryId"] == "20"


def test_tiktok_chunk_rules():
    mb = 1024 * 1024
    assert tiktok.chunk_plan(30 * mb) == (30 * mb, 1)
    size = 205 * mb
    chunk, count = tiktok.chunk_plan(size)
    assert chunk == 10 * mb and count == 20
    last = size - chunk * (count - 1)
    assert 5 * mb <= last <= 128 * mb


def _ig_token(home):
    signin.save_token(config.secret_path(instagram.TOKEN), {
        "access_token": "T", "user_id": "42", "username": "hex_icidal",
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=50)).isoformat(),
    })


@responses.activate
def test_instagram_reel_flow(home, video, monkeypatch):
    _ig_token(home)
    hosted = []
    monkeypatch.setattr(instagram, "_host", lambda v: (hosted.append(v), "https://x.public.blob.vercel-storage.com/v.mp4")[1])
    monkeypatch.setattr(instagram, "_unhost", lambda url: hosted.append("deleted"))
    g = "https://graph.instagram.com/v27.0"
    responses.post(f"{g}/42/media", json={"id": "c1"})
    responses.get(f"{g}/c1", json={"status_code": "IN_PROGRESS"})
    responses.get(f"{g}/c1", json={"status_code": "FINISHED"})
    responses.post(f"{g}/42/media_publish", json={"id": "m1"})
    responses.get(f"{g}/m1", json={"permalink": "https://www.instagram.com/reel/abc/"})
    states = []
    out = instagram.post(str(video), "caption", True, lambda s, x: states.append((s, x)), poll=0)
    assert out == {"id": "m1", "url": "https://www.instagram.com/reel/abc/"}
    assert states == [("publishing", {"container_id": "c1"})]
    assert hosted[-1] == "deleted"
    body = dict(x.split("=") for x in responses.calls[0].request.body.split("&"))
    assert body["media_type"] == "REELS" and body["share_to_feed"] == "true"


@responses.activate
def test_instagram_processing_error_cleans_up(home, video, monkeypatch):
    _ig_token(home)
    hosted = []
    monkeypatch.setattr(instagram, "_host", lambda v: "https://x/v.mp4")
    monkeypatch.setattr(instagram, "_unhost", lambda url: hosted.append("deleted"))
    g = "https://graph.instagram.com/v27.0"
    responses.post(f"{g}/42/media", json={"id": "c1"})
    responses.get(f"{g}/c1", json={"status_code": "ERROR"})
    try:
        instagram.post(str(video), "c", True, lambda s, x: None, poll=0)
        raise AssertionError("should fail")
    except RuntimeError as e:
        assert "couldn't process" in str(e)
    assert hosted == ["deleted"]


def _tt_token():
    signin.save_token(config.secret_path(tiktok.TOKEN), {
        "access_token": "A", "refresh_token": "R", "open_id": "o",
        "expires_at": (datetime.now(timezone.utc) + timedelta(hours=20)).isoformat(),
        "refresh_expires_at": (datetime.now(timezone.utc) + timedelta(days=300)).isoformat(),
    })


@responses.activate
def test_tiktok_unaudited_falls_back_to_private(home, video):
    _tt_token()
    api = "https://open.tiktokapis.com/v2"
    responses.post(f"{api}/post/publish/creator_info/query/", json={"data": {
        "creator_username": "hexicidal", "privacy_level_options": ["SELF_ONLY"],
        "comment_disabled": False, "duet_disabled": False, "stitch_disabled": False,
        "max_video_post_duration_sec": 600}, "error": {"code": "ok"}})
    responses.post(f"{api}/post/publish/video/init/", json={"data": {"publish_id": "p1", "upload_url": "https://up.tiktok/u"}, "error": {"code": "ok"}})
    responses.put("https://up.tiktok/u", status=201)
    responses.post(f"{api}/post/publish/status/fetch/", json={"data": {"status": "PUBLISH_COMPLETE", "publicaly_available_post_id": []}, "error": {"code": "ok"}})
    states = []
    out = tiktok.post_direct(str(video), "caption", lambda s, x: states.append(x), poll=0)
    assert out["privacy"] == "SELF_ONLY" and "hasn't approved" in out["note"]
    init = json.loads(responses.calls[1].request.body)
    assert init["post_info"]["privacy_level"] == "SELF_ONLY"
    assert init["source_info"] == {"source": "FILE_UPLOAD", "video_size": 2048, "chunk_size": 2048, "total_chunk_count": 1}
    assert responses.calls[2].request.headers["Content-Range"] == "bytes 0-2047/2048"
    assert states[-1] == {"publish_id": "p1"}


@responses.activate
def test_tiktok_public_when_allowed(home, video):
    _tt_token()
    api = "https://open.tiktokapis.com/v2"
    responses.post(f"{api}/post/publish/creator_info/query/", json={"data": {
        "creator_username": "hexicidal", "privacy_level_options": ["PUBLIC_TO_EVERYONE", "SELF_ONLY"]}, "error": {"code": "ok"}})
    responses.post(f"{api}/post/publish/video/init/", json={"data": {"publish_id": "p1", "upload_url": "https://up.tiktok/u"}, "error": {"code": "ok"}})
    responses.put("https://up.tiktok/u", status=201)
    responses.post(f"{api}/post/publish/status/fetch/", json={"data": {"status": "PUBLISH_COMPLETE", "publicaly_available_post_id": [7123]}, "error": {"code": "ok"}})
    out = tiktok.post_direct(str(video), "caption", lambda s, x: None, poll=0)
    assert out["privacy"] == "PUBLIC_TO_EVERYONE" and out["note"] is None
    assert out["url"] == "https://www.tiktok.com/@hexicidal/video/7123"


def _unified_config(home):
    (home / "config.json").write_text(json.dumps({"instagram": {
        "login": "unified", "app_id": "111", "app_secret": "sec", "config_id": "cfg9"}}), "utf-8")


def test_unified_login_url(home):
    _unified_config(home)
    url = instagram.auth_url("hexpost-instagram-abc")
    assert url.startswith("https://www.facebook.com/dialog/oauth?")
    assert "client_id=111" in url and "config_id=cfg9" in url and "state=hexpost-instagram-abc" in url
    assert "redirect_uri=https%3A%2F%2Fwww.hexicidal.com%2Foauth%2Fcallback" in url and "scope" not in url


@responses.activate
def test_unified_sign_in_and_post(home, video, monkeypatch):
    _unified_config(home)
    g = "https://graph.facebook.com/v26.0"
    responses.get(f"{g}/oauth/access_token", json={"access_token": "SUAT", "token_type": "bearer"})
    responses.get(f"{g}/me/assigned_instagram_accounts", json={"data": [{"id": "1784", "username": "hex_icidal"}]})
    responses.get(f"{g}/debug_token", json={"data": {"expires_at": 0, "is_valid": True}})
    tok = instagram.finish_sign_in("CODE#_")
    assert tok["user_id"] == "1784" and tok["username"] == "hex_icidal" and tok["host"] == "facebook"
    assert tok["expires_at"] is None
    assert responses.calls[0].request.params["code"] == "CODE"

    monkeypatch.setattr(instagram, "_host", lambda v: "https://x/v.mp4")
    monkeypatch.setattr(instagram, "_unhost", lambda url: None)
    responses.post(f"{g}/1784/media", json={"id": "c1"})
    responses.get(f"{g}/c1", json={"status_code": "FINISHED"})
    responses.post(f"{g}/1784/media_publish", json={"id": "m1"})
    responses.get(f"{g}/m1", json={"permalink": "https://www.instagram.com/reel/xyz/"})
    out = instagram.post(str(video), "cap", True, lambda s, x: None, poll=0)
    assert out["url"] == "https://www.instagram.com/reel/xyz/"


def test_unified_expired_token_asks_to_reconnect(home):
    _unified_config(home)
    signin.save_token(config.secret_path(instagram.TOKEN), {
        "access_token": "T", "user_id": "1", "host": "facebook",
        "expires_at": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()})
    import pytest
    with pytest.raises(RuntimeError, match="Connect"):
        instagram._token()


@responses.activate
def test_tiktok_drafts_go_to_inbox(home, video):
    _tt_token()
    api = "https://open.tiktokapis.com/v2"
    responses.post(f"{api}/post/publish/inbox/video/init/", json={"data": {"publish_id": "d1", "upload_url": "https://up.tiktok/d"}, "error": {"code": "ok"}})
    responses.put("https://up.tiktok/d", status=201)
    responses.post(f"{api}/post/publish/status/fetch/", json={"data": {"status": "SEND_TO_USER_INBOX"}, "error": {"code": "ok"}})
    states = []
    out = tiktok.post(str(video), "my caption", lambda s, x: states.append(x), poll=0)
    assert out["draft"] and out["caption"] == "my caption" and "inbox" in out["note"]
    init = json.loads(responses.calls[0].request.body)
    assert init == {"source_info": {"source": "FILE_UPLOAD", "video_size": 2048, "chunk_size": 2048, "total_chunk_count": 1}}
    assert states[-1] == {"publish_id": "d1"}
    assert "video.upload" in tiktok.auth_url("s") and "video.publish" not in tiktok.auth_url("s")

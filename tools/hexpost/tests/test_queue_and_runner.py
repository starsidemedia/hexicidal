from datetime import timedelta

import pytest

from hexpost import runner, store


class Fake:
    """Records publisher calls; per-platform behaviour can be swapped."""

    def __init__(self):
        self.calls = []
        self.ig_status = "FINISHED"
        self.tt_status = {"status": "PROCESSING_UPLOAD"}

    def youtube(self, video, f, at, on_state):
        self.calls.append("youtube")
        return {"id": "yt1", "url": "https://youtu.be/yt1", "privacy": "private"}

    def instagram(self, video, f, at, on_state):
        self.calls.append("instagram")
        on_state("publishing", {"container_id": "c1"})
        return {"id": "ig1", "url": "https://instagram.com/reel/ig1"}

    def tiktok(self, video, f, at, on_state):
        self.calls.append("tiktok")
        on_state("publishing", {"publish_id": "p1"})
        return {"publish_id": "p1", "privacy": "SELF_ONLY", "url": None, "note": "posted private"}

    def pubs(self):
        return {
            "youtube": self.youtube, "instagram": self.instagram, "tiktok": self.tiktok,
            "instagram_status": lambda cid: self.ig_status,
            "instagram_publish": lambda cid: (self.calls.append("ig_publish"), {"id": "ig1", "url": "u"})[1],
            "tiktok_status": lambda pid: self.tt_status,
        }


def approved(video, at, **kw):
    p = store.new_post(video, at.isoformat(), caption="Opening MB2 pack 17", title="MB2 Pack 17", **kw)
    return store.approve(p["id"])


def test_approval_locks_file_and_edit_reverts_to_draft(home, video, now):
    p = approved(video, now + timedelta(days=1))
    assert p["status"] == "approved" and len(p["video_sha256"]) == 64
    p = store.edit(p["id"], instagram={"caption": "new"})
    assert p["status"] == "draft" and p["video_sha256"] is None


def test_cannot_approve_without_title_or_platforms(home, video, now):
    p = store.new_post(video, (now + timedelta(days=1)).isoformat())
    store.edit(p["id"], youtube={"title": " "})
    with pytest.raises(store.QueueError, match="title"):
        store.approve(p["id"])
    store.edit(p["id"], youtube={"enabled": False}, tiktok={"enabled": False}, instagram={"enabled": False})
    with pytest.raises(store.QueueError, match="no platform"):
        store.approve(p["id"])


def test_drafts_never_post(home, video, now):
    store.new_post(video, now.isoformat())
    f = Fake()
    assert runner.run_due(now + timedelta(hours=1), f.pubs()) == []
    assert f.calls == []


def test_youtube_goes_up_early_others_wait_until_due(home, video, now):
    at = now + timedelta(hours=5)
    p = approved(video, at)
    f = Fake()
    runner.run_due(now, f.pubs())
    assert f.calls == ["youtube"]
    p = store.get(store.load(), p["id"])
    assert p["results"]["youtube"]["state"] == "scheduled"
    assert p["results"]["instagram"]["state"] == "pending"

    runner.run_due(at + timedelta(minutes=1), f.pubs())
    assert f.calls == ["youtube", "instagram", "tiktok"]
    p = store.get(store.load(), p["id"])
    assert p["status"] == "done"

    runner.run_due(at + timedelta(minutes=10), f.pubs())  # nothing posts twice
    assert f.calls == ["youtube", "instagram", "tiktok"]


def test_changed_video_is_blocked(home, video, now):
    p = approved(video, now + timedelta(minutes=1))
    video.write_bytes(b"different cut")
    f = Fake()
    log = runner.run_due(now + timedelta(minutes=2), f.pubs())
    assert f.calls == []
    p = store.get(store.load(), p["id"])
    assert all(p["results"][k]["state"] == "failed" for k in store.PLATFORMS)
    assert any("changed after approval" in line for line in log)


def test_errors_retry_then_fail(home, video, now):
    p = approved(video, now + timedelta(minutes=1), platforms=("instagram",))
    f = Fake()

    def boom(*a):
        f.calls.append("instagram")
        raise RuntimeError("Instagram couldn't process the video (ERROR)")

    pubs = f.pubs() | {"instagram": boom}
    for i in range(3):
        runner.run_due(now + timedelta(minutes=2 + i * 5), pubs)
    p = store.get(store.load(), p["id"])
    assert f.calls == ["instagram"] * 3
    assert p["results"]["instagram"]["state"] == "failed"
    runner.run_due(now + timedelta(hours=1), pubs)
    assert len(f.calls) == 3


def test_instagram_interrupted_mid_publish_is_checked_not_reposted(home, video, now):
    p = approved(video, now + timedelta(minutes=1), platforms=("instagram",))
    f = Fake()

    def dies_after_container(video, fields, at, on_state):
        f.calls.append("instagram")
        on_state("publishing", {"container_id": "c1"})
        raise RuntimeError("connection reset")

    runner.run_due(now + timedelta(minutes=2), f.pubs() | {"instagram": dies_after_container})
    f.ig_status = "PUBLISHED"  # it actually went live
    runner.run_due(now + timedelta(minutes=7), f.pubs())
    p = store.get(store.load(), p["id"])
    assert p["results"]["instagram"]["state"] == "posted"
    assert f.calls == ["instagram"]  # never re-created or re-published


def test_instagram_processed_but_unpublished_gets_published_once(home, video, now):
    p = approved(video, now + timedelta(minutes=1), platforms=("instagram",))
    f = Fake()

    def dies(video, fields, at, on_state):
        on_state("publishing", {"container_id": "c1"})
        raise RuntimeError("timeout")

    runner.run_due(now + timedelta(minutes=2), f.pubs() | {"instagram": dies})
    f.ig_status = "FINISHED"
    runner.run_due(now + timedelta(minutes=7), f.pubs())
    runner.run_due(now + timedelta(minutes=12), f.pubs())
    assert f.calls == ["ig_publish"]
    assert store.get(store.load(), p["id"])["results"]["instagram"]["state"] == "posted"


def test_tiktok_stuck_processing_is_flagged_after_two_hours(home, video, now):
    p = approved(video, now + timedelta(minutes=1), platforms=("tiktok",))
    f = Fake()

    def dies(video, fields, at, on_state):
        on_state("publishing", {"publish_id": "p1"})
        raise RuntimeError("upload dropped")

    runner.run_due(now + timedelta(minutes=2), f.pubs() | {"tiktok": dies})
    runner.run_due(now + timedelta(minutes=30), f.pubs())
    assert store.get(store.load(), p["id"])["results"]["tiktok"]["state"] == "publishing"
    runner.run_due(now + timedelta(hours=3), f.pubs())
    assert store.get(store.load(), p["id"])["results"]["tiktok"]["state"] == "needs_attention"


def test_late_posts_wait_for_owner_then_retry_allows_them(home, video, now):
    p = approved(video, now + timedelta(minutes=1), platforms=("tiktok",))
    f = Fake()
    runner.run_due(now + timedelta(days=2), f.pubs())
    assert f.calls == []
    assert store.get(store.load(), p["id"])["results"]["tiktok"]["state"] == "needs_attention"
    store.retry(p["id"], "tiktok")
    runner.run_due(now + timedelta(days=2, minutes=5), f.pubs())
    assert f.calls == ["tiktok"]


def test_unapprove_only_before_anything_starts(home, video, now):
    p = approved(video, now + timedelta(hours=5))
    runner.run_due(now, Fake().pubs())  # YouTube goes up
    with pytest.raises(store.QueueError):
        store.unapprove(p["id"])


def test_one_run_at_a_time(home):
    with store.locked():
        with pytest.raises(store.QueueError, match="in progress"):
            with store.locked():
                pass

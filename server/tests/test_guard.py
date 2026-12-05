"""Guard's decisions against the real service in-process (no Telegram, no network)."""
import io
import json

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

import bot.guard as guard
from app import config, db
from app.fingerprint import fingerprint

SRC = "tests/fixtures/standin_cup.jpg"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", str(tmp_path / "g.db"))
    sec = tmp_path / "secrets.json"
    sec.write_text(json.dumps({"guard_key": "test-guard-key", "reviewer_key": "test-reviewer"}))
    monkeypatch.setattr(config, "SECRETS_PATH", sec)
    db.init_db()
    from app.main import app
    c = TestClient(app)
    monkeypatch.setattr(guard, "_guard_key", lambda: "test-guard-key")

    def post(path, body):
        r = c.post(path, json=body, headers={"X-Guard-Key": "test-guard-key"})
        r.raise_for_status()
        return r.json()
    monkeypatch.setattr(guard, "_post", post)
    return c


def _jpeg(img, q=80):
    b = io.BytesIO()
    img.convert("RGB").save(b, "JPEG", quality=q)
    return b.getvalue()


def test_copy_is_removed_and_reported(client):
    code = fingerprint(open(SRC, "rb").read())
    client.post("/api/shield/fingerprint", json={"owner_key": "owner-test-1", "kind": "photo", "code": code})
    copy = _jpeg(Image.open(SRC).resize((1280, 960)))
    chat = {"id": "-100", "title": "Test group"}
    out = guard.decide_photo(copy, "Pay to see more: 300 birr telebirr 0900 000 001", chat, 7)
    assert out["delete"] and out["notice"] and out["attempt"]["report_id"]
    alerts = client.get("/api/shield/alerts", params={"owner_key": "owner-test-1"}).json()
    assert len(alerts) == 1 and alerts[0]["group"] == "Test group"
    assert client.get("/api/shield/alerts", params={"owner_key": "someone-else"}).json() == []


def test_unrelated_photo_is_left_alone(client):
    code = fingerprint(open(SRC, "rb").read())
    client.post("/api/shield/fingerprint", json={"owner_key": "owner-test-1", "kind": "photo", "code": code})
    other = Image.new("RGB", (800, 600), (30, 90, 160))
    ImageDraw.Draw(other).ellipse([100, 100, 500, 500], fill=(240, 200, 40))
    assert guard.decide_photo(_jpeg(other), "", {"id": "-100", "title": "G"}, 7)["delete"] is False


def test_protected_number_is_deleted(client):
    client.post("/api/shield/fingerprint", json={"owner_key": "owner-test-2", "kind": "phone",
                                                 "code": guard.sha256_hex("+251900000020")})
    out = guard.decide_text("call her 0900 000 020", {"id": "-100", "title": "G"}, 8)
    assert out["delete"] is True


def test_pay_line_text_becomes_report(client):
    out = guard.decide_text("VIP 500 birr to 0900 000 021", {"id": "-100", "title": "G"}, 8)
    assert out["delete"] is False and out["report"]["receipt_code"]


def test_web_cannot_pretend_to_be_guard(client):
    r = client.post("/api/report", json={"source": "shield", "kind": "sale", "text": "x", "reporter_key": "abcdefgh"})
    assert r.status_code == 403
    r = client.post("/api/shield/match", json={"kind": "photo", "code": "0" * 64})
    assert r.status_code == 401


# ---------- misuse limits ----------

def _protect(client, owner="owner-test-1"):
    code = fingerprint(open(SRC, "rb").read())
    return client.post("/api/shield/fingerprint", json={"owner_key": owner, "kind": "photo", "code": code,
                                                       "checked": True}).json()["id"]


def _copy():
    return _jpeg(Image.open(SRC).resize((1280, 960)))


REV = {"X-Reviewer-Key": "test-reviewer"}


def test_admin_dispute_turns_code_off_in_that_group_then_pauses(client):
    fid = _protect(client)
    a = guard.decide_photo(_copy(), "", {"id": "-1", "title": "A"}, 7)
    out = guard.decide_dispute(a["attempt"]["id"], {"id": "-1"})
    assert out == {"off_in_group": True, "disputed_groups": 1, "paused": False}
    assert guard.decide_photo(_copy(), "", {"id": "-1", "title": "A"}, 7)["delete"] is False   # off in A
    b = guard.decide_photo(_copy(), "", {"id": "-2", "title": "B"}, 8)
    assert b["delete"] is True                                                                   # still on in B
    with pytest.raises(Exception):                                   # a removal from another group is refused
        guard.decide_dispute(b["attempt"]["id"], {"id": "-1"})
    assert guard.decide_dispute(b["attempt"]["id"], {"id": "-2"})["paused"] is True
    assert guard.decide_photo(_copy(), "", {"id": "-3", "title": "C"}, 9)["delete"] is False     # paused everywhere
    rows = client.get("/api/shield/review", headers=REV).json()
    assert rows[0]["id"] == fid and rows[0]["status"] == "paused" and rows[0]["disputed_groups"] == 2
    assert set(rows[0]) == {"id", "kind", "status", "flagged_at", "checked", "removals", "posters", "groups", "disputed_groups"}
    assert client.get("/api/shield/review").status_code == 401
    client.post(f"/api/shield/code/{fid}/resume", headers=REV).raise_for_status()
    assert guard.decide_photo(_copy(), "", {"id": "-3", "title": "C"}, 9)["delete"] is True
    assert guard.decide_photo(_copy(), "", {"id": "-1", "title": "A"}, 7)["delete"] is False     # A's choice stays


def test_wide_spread_flags_but_keeps_protecting(client):
    fid = _protect(client)
    for i in range(5):
        guard.decide_photo(_copy(), "", {"id": f"-{i % 3}", "title": "G"}, 100 + i)
    rows = client.get("/api/shield/review", headers=REV).json()
    assert rows and rows[0]["id"] == fid and rows[0]["status"] == "on" and rows[0]["posters"] == 5
    assert guard.decide_photo(_copy(), "", {"id": "-9", "title": "G"}, 200)["delete"] is True


def test_code_lapses_after_90_days_unless_renewed(client):
    fid = _protect(client)
    with db.get_db() as conn:
        conn.execute("UPDATE fingerprints SET created_at = '2020-01-01T00:00:00+00:00' WHERE id = ?", (fid,))
    assert guard.decide_photo(_copy(), "", {"id": "-1", "title": "A"}, 7)["delete"] is False
    assert client.get("/api/shield/mine", params={"owner_key": "owner-test-1"}).json()[0]["status"] == "expired"
    assert client.post(f"/api/shield/fingerprint/{fid}/renew", json={"owner_key": "someone-else"}).status_code == 404
    client.post(f"/api/shield/fingerprint/{fid}/renew", json={"owner_key": "owner-test-1"}).raise_for_status()
    assert guard.decide_photo(_copy(), "", {"id": "-1", "title": "A"}, 7)["delete"] is True


def test_unchecked_code_is_flagged_at_first_removal_and_paused_by_one_admin(client):
    code = fingerprint(open(SRC, "rb").read())     # no person in the cup: the page sends checked=false
    fid = client.post("/api/shield/fingerprint", json={"owner_key": "owner-test-2", "kind": "photo", "code": code}).json()["id"]
    a = guard.decide_photo(_copy(), "", {"id": "-1", "title": "A"}, 7)
    assert a["delete"] is True                                   # still protected
    rows = client.get("/api/shield/review", headers=REV).json()
    assert rows[0]["id"] == fid and rows[0]["checked"] == 0      # but a reviewer sees it at once
    assert guard.decide_dispute(a["attempt"]["id"], {"id": "-1"})["paused"] is True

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

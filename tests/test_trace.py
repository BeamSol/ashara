"""Levels, hash chain and the 3-reporter threshold."""
import pytest

from app import config, db
from app.routes_trace import compute_level, create_report, verify_chain


@pytest.fixture
def conn(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", str(tmp_path / "t.db"))
    db.init_db()
    c = db.connect()
    yield c
    c.close()


def test_levels():
    assert compute_level(2, 5, True, "open") == "low"          # fewer than 3 reporters: never sent
    assert compute_level(3, 1, False, "open") == "medium"
    assert compute_level(6, 1, False, "ready") == "high"
    assert compute_level(3, 3, False, "ready") == "high"
    assert compute_level(3, 1, True, "ready") == "high"
    assert compute_level(1, 1, False, "confirmed") == "confirmed"


def _report(conn, who, text="Pay 300 birr to 0900 000 001", channel="Demo channel A"):
    return create_report(conn, source="web", kind="sale", reporter_key_hash=db.sha256_hex(who),
                         channel=channel, text=text)


def _case(conn):
    return conn.execute("SELECT c.status, c.level FROM cases c JOIN accounts a ON a.id = c.account_id "
                        "WHERE a.value = '+251900000001'").fetchone()


def test_threshold_needs_three_different_reporters(conn):
    for _ in range(5):
        _report(conn, "same-person")
    assert tuple(_case(conn)) == ("open", "low")
    _report(conn, "second")
    assert tuple(_case(conn)) == ("open", "low")
    _report(conn, "third")
    assert tuple(_case(conn)) == ("ready", "medium")


def test_chain_verifies_and_detects_tampering(conn):
    for i in range(4):
        _report(conn, f"r{i}")
    assert verify_chain(conn)["ok"] and verify_chain(conn)["length"] == 4
    conn.execute("UPDATE reports SET text = 'edited' WHERE id = 2")
    v = verify_chain(conn)
    assert not v["ok"] and v["broken_at"] == 2

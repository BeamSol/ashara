"""Shared header checks for reviewer, guard and partner callers."""
import hmac

from fastapi import Header, HTTPException

from . import config, db


def _same(a: str, b: str) -> bool:
    return bool(a) and bool(b) and hmac.compare_digest(a, b)


def require_reviewer(x_reviewer_key: str = Header(default="")):
    if not _same(x_reviewer_key, config.secrets().get("reviewer_key", "")):
        raise HTTPException(401, "Reviewer key needed.")


def require_guard(x_guard_key: str = Header(default="")):
    if not _same(x_guard_key, config.secrets().get("guard_key", "")):
        raise HTTPException(401, "Guard key needed.")


def is_guard(key: str) -> bool:
    return _same(key, config.secrets().get("guard_key", ""))


def require_partner(x_api_key: str = Header(default="")):
    """Returns the partner row for this API key."""
    if not x_api_key:
        raise HTTPException(401, "API key needed.")
    with db.get_db() as conn:
        row = conn.execute("SELECT * FROM partners WHERE api_key_hash = ?",
                           (db.sha256_hex(x_api_key),)).fetchone()
    if not row:
        raise HTTPException(401, "Unknown API key.")
    return dict(row)

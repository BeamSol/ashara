"""Shield: fingerprint, match, attempt, alerts. Owner: E5.

Only codes arrive here. There is no route that accepts an image.
owner_key is stored hashed; alerts are returned only to the same owner_key.
"""
import re
from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from . import config, db
from .extract import extract
from .fingerprint import distance
from .security import require_guard

router = APIRouter()

HEX64 = re.compile(r"[0-9a-f]{64}")


def _owner(owner_key: str) -> str:
    if not 8 <= len(owner_key or "") <= 128:
        raise HTTPException(400, "Missing owner key.")
    return db.sha256_hex("owner:" + owner_key)


class FingerprintIn(BaseModel):
    owner_key: str
    kind: str      # photo: 64-hex image fingerprint; phone: sha256 hex of +251XXXXXXXXX
    code: str


@router.post("/api/shield/fingerprint")
def add_fingerprint(body: FingerprintIn):
    if body.kind not in ("photo", "phone"):
        raise HTTPException(400, "kind must be photo or phone.")
    code = body.code.lower()
    if not HEX64.fullmatch(code):
        raise HTTPException(400, "The code must be 64 hex characters.")
    owner = _owner(body.owner_key)
    with db.get_db() as conn:
        same = conn.execute("SELECT id FROM fingerprints WHERE owner_key = ? AND kind = ? AND code = ? "
                            "AND active = 1", (owner, body.kind, code)).fetchone()
        if same:
            return {"id": same["id"]}
        # created_at is ISO with T and +00:00; compare in SQLite's own format
        n =conn.execute("SELECT COUNT(*) n FROM fingerprints WHERE owner_key = ? AND "
                         "replace(substr(created_at,1,19),'T',' ') > datetime('now','-1 day')",
                         (owner,)).fetchone()["n"]
        if n >= config.FINGERPRINTS_PER_OWNER_PER_DAY:
            raise HTTPException(429, "This phone has protected 5 items today. Try again tomorrow.")
        cur = conn.execute("INSERT INTO fingerprints (owner_key, kind, code, created_at) "
                           "VALUES (?,?,?,?)", (owner, body.kind, code, db.now()))
    return {"id": cur.lastrowid}


class WithdrawIn(BaseModel):
    owner_key: str


@router.post("/api/shield/fingerprint/{fid}/withdraw")
def withdraw(fid: int, body: WithdrawIn):
    owner = _owner(body.owner_key)
    with db.get_db() as conn:
        cur = conn.execute("UPDATE fingerprints SET active = 0 WHERE id = ? AND owner_key = ?",
                           (fid, owner))
    if not cur.rowcount:
        raise HTTPException(404, "Nothing to withdraw.")
    return {"id": fid, "active": False}


@router.get("/api/shield/mine")
def mine(owner_key: str):
    owner = _owner(owner_key)
    with db.get_db() as conn:
        rows = conn.execute("SELECT id, kind, created_at FROM fingerprints WHERE owner_key = ? "
                            "AND active = 1 ORDER BY id DESC", (owner,)).fetchall()
    return [dict(r) for r in rows]


class MatchIn(BaseModel):
    kind: str
    code: str


def find_match(kind: str, code: str) -> Optional[int]:
    code = code.lower()
    if not HEX64.fullmatch(code):
        return None
    with db.get_db() as conn:
        rows = conn.execute("SELECT id, code FROM fingerprints WHERE kind = ? AND active = 1",
                            (kind,)).fetchall()
    if kind == "phone":
        return next((r["id"] for r in rows if r["code"] == code), None)
    best = min(((distance(code, r["code"]), r["id"]) for r in rows), default=None)
    if best and best[0] < config.MATCH_THRESHOLD:
        return best[1]
    return None


@router.post("/api/shield/match", dependencies=[Depends(require_guard)])
def match(body: MatchIn):
    fid = find_match(body.kind, body.code)
    return {"match": fid is not None, "id": fid}


class AttemptIn(BaseModel):
    fingerprint_id: int
    chat: Union[str, dict]
    poster: Union[str, int, None] = None
    pay_line: Optional[str] = None


@router.post("/api/shield/attempt", dependencies=[Depends(require_guard)])
def attempt(body: AttemptIn):
    from .routes_trace import create_report
    chat = body.chat if isinstance(body.chat, dict) else {"id": body.chat, "title": body.chat}
    chat_id, title = str(chat.get("id", "")), str(chat.get("title") or chat.get("id", ""))[:120]
    report_id = None
    with db.get_db() as conn:
        if not conn.execute("SELECT 1 FROM fingerprints WHERE id = ?", (body.fingerprint_id,)).fetchone():
            raise HTTPException(404, "Unknown fingerprint.")
        found = extract(body.pay_line or "")
        if found["accounts"] and found["prices"]:
            rep = create_report(conn, source="shield", kind="sale",
                                reporter_key_hash=db.sha256_hex("guard-chat:" + chat_id),
                                channel=title, text=body.pay_line)
            report_id = rep["id"]
        cur = conn.execute("INSERT INTO attempts (fingerprint_id, chat_id, chat_title, poster_id, "
                           "at, report_id) VALUES (?,?,?,?,?,?)",
                           (body.fingerprint_id, chat_id, title,
                            None if body.poster is None else str(body.poster), db.now(), report_id))
    return {"id": cur.lastrowid, "report_id": report_id}


@router.get("/api/shield/alerts")
def alerts(owner_key: str):
    owner = _owner(owner_key)
    with db.get_db() as conn:
        rows = conn.execute(
            "SELECT a.at, a.chat_title AS 'group', f.kind FROM attempts a JOIN fingerprints f "
            "ON f.id = a.fingerprint_id WHERE f.owner_key = ? ORDER BY a.at DESC", (owner,)).fetchall()
    return [dict(r) for r in rows]

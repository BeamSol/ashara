"""Shield: fingerprint, match, attempt, alerts, misuse limits. Owner: E5.

Only codes arrive here. There is no route that accepts an image.
owner_key is stored hashed; alerts are returned only to the same owner_key.

Misuse limits. The server cannot check that a photo is private (it never sees it), so it
limits how a code can be used instead:
- a code lapses after config.CODE_DAYS unless the owner renews it;
- a group admin can mark a removal as a mistake: the code is then off in that group, and
  marks from config.DISPUTES_TO_PAUSE different groups pause it everywhere;
- the page checks on the phone that a person is in the photo. A photo where none was found can
  still be protected (the check misses some close-ups), but its code is "unchecked": its first
  removal flags it for a reviewer, and one admin mark pauses it. Calls that skip the page
  are unchecked too;
- wide spread (config.FLAG_POSTERS posters in config.FLAG_GROUPS groups) flags the code for a
  reviewer, who sees counts only and can pause or resume it. Spread alone never pauses a code,
  because a real leak spreads too.
"""
import re
from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from . import config, db
from .extract import extract
from .fingerprint import distance
from .security import require_guard, require_reviewer

router = APIRouter()

HEX64 = re.compile(r"[0-9a-f]{64}")


LIVE = ("active = 1 AND status = 'on' AND "
        "replace(substr(coalesce(renewed_at, created_at),1,19),'T',' ') > datetime('now', ?)")


def _live_args() -> tuple:
    return (f"-{config.CODE_DAYS} days",)


def _expires(row) -> str:
    from datetime import datetime, timedelta
    start = datetime.fromisoformat(row["renewed_at"] or row["created_at"])
    return (start + timedelta(days=config.CODE_DAYS)).isoformat()


def _owner(owner_key: str) -> str:
    if not 8 <= len(owner_key or "") <= 128:
        raise HTTPException(400, "Missing owner key.")
    return db.sha256_hex("owner:" + owner_key)


class FingerprintIn(BaseModel):
    owner_key: str
    kind: str      # photo: 64-hex image fingerprint; phone: sha256 hex of +251XXXXXXXXX
    code: str
    checked: bool = False   # photo: the on-phone person check found a person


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
        cur = conn.execute("INSERT INTO fingerprints (owner_key, kind, code, created_at, checked) "
                           "VALUES (?,?,?,?,?)", (owner, body.kind, code, db.now(),
                                                  1 if body.kind == "phone" or body.checked else 0))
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


@router.post("/api/shield/fingerprint/{fid}/renew")
def renew(fid: int, body: WithdrawIn):
    owner = _owner(body.owner_key)
    with db.get_db() as conn:
        cur = conn.execute("UPDATE fingerprints SET renewed_at = ? WHERE id = ? AND owner_key = ? AND active = 1",
                           (db.now(), fid, owner))
        if not cur.rowcount:
            raise HTTPException(404, "Nothing to renew.")
        row = conn.execute("SELECT created_at, renewed_at FROM fingerprints WHERE id = ?", (fid,)).fetchone()
    return {"id": fid, "expires_at": _expires(row)}


@router.get("/api/shield/mine")
def mine(owner_key: str):
    owner = _owner(owner_key)
    with db.get_db() as conn:
        rows = conn.execute("SELECT id, kind, created_at, renewed_at, status FROM fingerprints "
                            "WHERE owner_key = ? AND active = 1 ORDER BY id DESC", (owner,)).fetchall()
    from datetime import datetime, timezone
    out = []
    for r in rows:
        exp = _expires(r)
        state = "expired" if datetime.fromisoformat(exp) < datetime.now(timezone.utc) else r["status"]
        out.append({"id": r["id"], "kind": r["kind"], "created_at": r["created_at"], "expires_at": exp, "status": state})
    return out


class MatchIn(BaseModel):
    kind: str
    code: str
    chat: Optional[str] = None     # the group asking; codes an admin there disputed are skipped


def find_match(kind: str, code: str, chat: Optional[str] = None) -> Optional[int]:
    code = code.lower()
    if not HEX64.fullmatch(code):
        return None
    with db.get_db() as conn:
        rows = conn.execute(f"SELECT id, code FROM fingerprints WHERE kind = ? AND {LIVE} AND id NOT IN "
                            "(SELECT fingerprint_id FROM disputes WHERE chat_id = ?)",
                            (kind, *_live_args(), str(chat or ""))).fetchall()
    if kind == "phone":
        return next((r["id"] for r in rows if r["code"] == code), None)
    best = min(((distance(code, r["code"]), r["id"]) for r in rows), default=None)
    if best and best[0] < config.MATCH_THRESHOLD:
        return best[1]
    return None


@router.post("/api/shield/match", dependencies=[Depends(require_guard)])
def match(body: MatchIn):
    fid = find_match(body.kind, body.code, body.chat)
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
        spread = conn.execute("SELECT COUNT(DISTINCT poster_id) posters, COUNT(DISTINCT chat_id) chats "
                              "FROM attempts WHERE fingerprint_id = ?", (body.fingerprint_id,)).fetchone()
        unchecked = not conn.execute("SELECT checked FROM fingerprints WHERE id = ?",
                                     (body.fingerprint_id,)).fetchone()["checked"]
        if unchecked or (spread["posters"] >= config.FLAG_POSTERS and spread["chats"] >= config.FLAG_GROUPS):
            conn.execute("UPDATE fingerprints SET flagged_at = coalesce(flagged_at, ?) WHERE id = ? "
                         "AND reviewed_at IS NULL",
                         (db.now(), body.fingerprint_id))
    return {"id": cur.lastrowid, "report_id": report_id}


class DisputeIn(BaseModel):
    attempt_id: int
    chat: str


@router.post("/api/shield/dispute", dependencies=[Depends(require_guard)])
def dispute(body: DisputeIn):
    """A group admin says this removal was a mistake. Guard checks the person is an admin."""
    with db.get_db() as conn:
        att = conn.execute("SELECT fingerprint_id, chat_id FROM attempts WHERE id = ?", (body.attempt_id,)).fetchone()
        if not att or att["chat_id"] != str(body.chat):
            raise HTTPException(404, "No such removal in this group.")
        conn.execute("INSERT OR IGNORE INTO disputes (fingerprint_id, attempt_id, chat_id, at) VALUES (?,?,?,?)",
                     (att["fingerprint_id"], body.attempt_id, att["chat_id"], db.now()))
        groups = conn.execute("SELECT COUNT(DISTINCT chat_id) n FROM disputes WHERE fingerprint_id = ?",
                              (att["fingerprint_id"],)).fetchone()["n"]
        checked = conn.execute("SELECT checked FROM fingerprints WHERE id = ?",
                               (att["fingerprint_id"],)).fetchone()["checked"]
        paused = groups >= (config.DISPUTES_TO_PAUSE if checked else config.DISPUTES_TO_PAUSE_UNCHECKED)
        if paused:
            conn.execute("UPDATE fingerprints SET status = 'paused', flagged_at = coalesce(flagged_at, ?) "
                         "WHERE id = ?", (db.now(), att["fingerprint_id"]))
    return {"off_in_group": True, "disputed_groups": groups, "paused": paused}


@router.get("/api/shield/review", dependencies=[Depends(require_reviewer)])
def review():
    """Codes a reviewer should look at: counts only. No code, no owner, no image, no group names."""
    with db.get_db() as conn:
        rows = conn.execute(
            "SELECT f.id, f.kind, f.status, f.flagged_at, f.checked, "
            " (SELECT COUNT(*) FROM attempts a WHERE a.fingerprint_id = f.id) removals, "
            " (SELECT COUNT(DISTINCT poster_id) FROM attempts a WHERE a.fingerprint_id = f.id) posters, "
            " (SELECT COUNT(DISTINCT chat_id) FROM attempts a WHERE a.fingerprint_id = f.id) groups, "
            " (SELECT COUNT(DISTINCT chat_id) FROM disputes d WHERE d.fingerprint_id = f.id) disputed_groups "
            "FROM fingerprints f WHERE f.active = 1 AND (f.flagged_at IS NOT NULL OR f.status = 'paused') "
            "ORDER BY f.flagged_at DESC").fetchall()
    return [dict(r) for r in rows]


@router.post("/api/shield/code/{fid}/{action}", dependencies=[Depends(require_reviewer)])
def set_code(fid: int, action: str):
    if action not in ("pause", "resume"):
        raise HTTPException(404)
    with db.get_db() as conn:
        resume = action == "resume"
        cur = conn.execute("UPDATE fingerprints SET status = ?, flagged_at = CASE WHEN ? THEN NULL ELSE flagged_at END, "
                           "reviewed_at = CASE WHEN ? THEN ? ELSE reviewed_at END WHERE id = ? AND active = 1",
                           ("on" if resume else "paused", resume, resume, db.now(), fid))
    if not cur.rowcount:
        raise HTTPException(404, "No such code.")
    return {"id": fid, "status": "paused" if action == "pause" else "on"}


@router.get("/api/shield/alerts")
def alerts(owner_key: str):
    owner = _owner(owner_key)
    with db.get_db() as conn:
        rows = conn.execute(
            "SELECT a.at, a.chat_title AS 'group', f.kind FROM attempts a JOIN fingerprints f "
            "ON f.id = a.fingerprint_id WHERE f.owner_key = ? ORDER BY a.at DESC", (owner,)).fetchall()
    return [dict(r) for r in rows]

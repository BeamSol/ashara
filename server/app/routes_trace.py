"""Reports, status, graph, queue, cases. Owner: E2. Contract: CLAUDE.md."""
import base64
import json
import re
import secrets as pysecrets
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from . import config, db
from .extract import extract, normalise_account
from .security import is_guard, require_reviewer
from .tgcheck import check_username, normalise_username

router = APIRouter()

GENESIS = "0" * 64
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


# ---------- pure rules (tested in tests/test_trace.py) ----------

def compute_level(reporters: int, channels: int, blackmail: bool, status: str) -> str:
    if status == "confirmed":
        return "confirmed"
    if reporters < config.REPORTERS_FOR_CASE:
        return "low"
    if reporters >= 6 or channels >= 3 or blackmail:
        return "high"
    return "medium"


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def chain_hash(prev_hash: str, record: dict) -> str:
    return db.sha256_hex(prev_hash + canonical_json(record))


def new_receipt_code() -> str:
    c = "".join(pysecrets.choice(CODE_ALPHABET) for _ in range(8))
    return f"{c[:4]}-{c[4:]}"


PUBLIC_STATUS = {
    "open": "received",
    "ready": "under review",
    "approved": "under review",
    "sent": "sent to provider",
    "confirmed": "confirmed",
    "not_confirmed": "closed",
    "rejected": "closed",
}
STATUS_ORDER = ["received", "under review", "sent to provider", "confirmed", "closed"]


# ---------- core operations (used by web, USSD, Guard and seed) ----------

def _chain_record(r: dict, accounts: List[str]) -> dict:
    return {
        "receipt_code": r["receipt_code"], "created_at": r["created_at"], "source": r["source"],
        "reporter_key": r["reporter_key"], "kind": r["kind"], "channel": r["channel"],
        "text": r["text"], "image_sha256": r["image_sha256"],
        "crop_sha256": db.sha256_hex(r["crop"]) if r["crop"] else None,
        "accounts": sorted(accounts),
    }


def create_report(conn, *, source: str, kind: str, reporter_key_hash: str, channel: str = "",
                  text: str = "", accounts: Optional[list] = None, image_sha256: Optional[str] = None,
                  crop: Optional[bytes] = None, provider_hint: Optional[str] = None) -> dict:
    """Insert one report, link its accounts, extend the chain, update cases.
    reporter_key_hash must already be hashed: raw keys and phone numbers never reach here."""
    found = extract(text)
    provider = provider_hint or found["provider"]
    norm = {a["value"]: a for a in found["accounts"]}
    for raw in accounts or []:
        a = normalise_account(raw)
        if a and a["value"] not in norm:
            norm[a["value"]] = {**a, "provider": provider}

    conn.execute("BEGIN IMMEDIATE")
    last = conn.execute("SELECT hash FROM reports ORDER BY id DESC LIMIT 1").fetchone()
    prev = last["hash"] if last else GENESIS
    r = {
        "receipt_code": new_receipt_code(), "created_at": db.now(), "source": source,
        "reporter_key": reporter_key_hash, "kind": kind, "channel": (channel or "").strip()[:120],
        "text": (text or "")[:2000], "image_sha256": image_sha256, "crop": crop,
    }
    h = chain_hash(prev, _chain_record(r, list(norm)))
    cur = conn.execute(
        """INSERT INTO reports (receipt_code, created_at, source, reporter_key, kind, channel, text,
           image_sha256, crop, prev_hash, hash) VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
        (r["receipt_code"], r["created_at"], source, reporter_key_hash, kind, r["channel"], r["text"],
         image_sha256, crop, prev, h))
    report_id = cur.lastrowid
    for value, a in norm.items():
        conn.execute("INSERT OR IGNORE INTO accounts (type, value, provider) VALUES (?,?,?)",
                     (a["type"], value, a.get("provider")))
        acc = conn.execute("SELECT id, provider FROM accounts WHERE value = ?", (value,)).fetchone()
        if not acc["provider"] and a.get("provider"):
            conn.execute("UPDATE accounts SET provider = ? WHERE id = ?", (a["provider"], acc["id"]))
        conn.execute("INSERT OR IGNORE INTO report_accounts VALUES (?,?)", (report_id, acc["id"]))
        conn.execute("INSERT OR IGNORE INTO cases (account_id) VALUES (?)", (acc["id"],))
        refresh_case(conn, acc["id"])
    conn.commit()
    return {"id": report_id, "receipt_code": r["receipt_code"], "accounts": list(norm)}


def account_stats(conn, account_id: int) -> dict:
    row = conn.execute(
        """SELECT COUNT(*) reports, COUNT(DISTINCT r.reporter_key) reporters,
                  COUNT(DISTINCT NULLIF(r.channel,'')) channels,
                  SUM(r.kind = 'blackmail') blackmail
           FROM reports r JOIN report_accounts ra ON ra.report_id = r.id
           WHERE ra.account_id = ?""", (account_id,)).fetchone()
    return {"reports": row["reports"], "reporters": row["reporters"],
            "channels": row["channels"], "blackmail": row["blackmail"] or 0}


def refresh_case(conn, account_id: int) -> None:
    case = conn.execute("SELECT * FROM cases WHERE account_id = ?", (account_id,)).fetchone()
    s = account_stats(conn, account_id)
    level = compute_level(s["reporters"], s["channels"], s["blackmail"] > 0, case["status"])
    status = case["status"]
    if status == "open" and level != "low":
        status = "ready"
    conn.execute("UPDATE cases SET level = ?, status = ? WHERE id = ?", (level, status, case["id"]))


def verify_chain(conn) -> dict:
    prev, n = GENESIS, 0
    for r in conn.execute("SELECT * FROM reports ORDER BY id"):
        accts = [a["value"] for a in conn.execute(
            "SELECT a.value FROM accounts a JOIN report_accounts ra ON ra.account_id = a.id "
            "WHERE ra.report_id = ?", (r["id"],))]
        if r["prev_hash"] != prev or chain_hash(prev, _chain_record(dict(r), accts)) != r["hash"]:
            return {"ok": False, "broken_at": r["id"], "length": n}
        prev, n = r["hash"], n + 1
    first = conn.execute("SELECT hash FROM reports ORDER BY id LIMIT 1").fetchone()
    return {"ok": True, "length": n, "start": first["hash"] if first else GENESIS, "end": prev}


# ---------- reporter routes (no IP, no names) ----------

class ReportIn(BaseModel):
    source: str = "web"
    kind: str
    channel: str = ""
    text: str = ""
    accounts: List[str] = []
    prices: List[int] = []
    image_sha256: Optional[str] = None
    crop: Optional[str] = None   # data URL or base64 of a small JPEG crop
    reporter_key: str


def decode_crop(crop: Optional[str]) -> Optional[bytes]:
    if not crop:
        return None
    b64 = crop.split(",", 1)[1] if crop.startswith("data:") else crop
    if len(b64) > config.CROP_MAX_BYTES * 4 // 3 + 8:
        raise HTTPException(413, "The crop is too large. Choose a smaller part of the screenshot.")
    try:
        data = base64.b64decode(b64, validate=True)
    except Exception:
        raise HTTPException(400, "The crop could not be read.")
    if len(data) > config.CROP_MAX_BYTES:
        raise HTTPException(413, "The crop is too large. Choose a smaller part of the screenshot.")
    if not data.startswith(b"\xff\xd8"):
        raise HTTPException(400, "The crop must be a JPEG image.")
    return data


@router.post("/api/report")
def post_report(body: ReportIn, x_guard_key: str = Header(default="")):
    if body.kind not in ("sale", "blackmail"):
        raise HTTPException(400, "Choose sale or blackmail.")
    if body.source == "shield" and not is_guard(x_guard_key):
        raise HTTPException(403, "Only Guard can send shield reports.")
    if body.source not in ("web", "shield"):
        raise HTTPException(400, "Unknown source.")
    min_len = 1 if body.source == "shield" else 8   # Guard sends the group id
    if not min_len <= len(body.reporter_key) <= 128:
        raise HTTPException(400, "Missing reporter key.")
    if body.image_sha256 and not re.fullmatch(r"[0-9a-f]{64}", body.image_sha256):
        raise HTTPException(400, "image_sha256 must be 64 hex characters.")
    crop = decode_crop(body.crop)
    channel = body.channel
    if body.source == "web" and channel.strip():
        # The report page asks for a Telegram username and checks it first; check again here.
        channel = normalise_username(channel)
        if not channel:
            raise HTTPException(422, "Enter the channel's Telegram username, like @name.")
        if check_username(channel)["exists"] is False:
            raise HTTPException(422, "No Telegram account has this username.")
    with db.get_db() as conn:
        out = create_report(conn, source=body.source, kind=body.kind,
                            # Guard reports carry the group id; one group counts as one reporter,
                            # hashed the same way as in /api/shield/attempt.
                            reporter_key_hash=db.sha256_hex(
                                ("guard-chat:" if body.source == "shield" else "reporter:") + body.reporter_key),
                            channel=channel, text=body.text, accounts=body.accounts,
                            image_sha256=body.image_sha256, crop=crop)
    return {"receipt_code": out["receipt_code"]}


def status_for_code(conn, code: str) -> Optional[str]:
    code = code.strip().upper()
    if len(code) == 8 and "-" not in code:
        code = code[:4] + "-" + code[4:]
    rep = conn.execute("SELECT id FROM reports WHERE receipt_code = ?", (code,)).fetchone()
    if not rep:
        return None
    statuses = [PUBLIC_STATUS[c["status"]] for c in conn.execute(
        "SELECT c.status FROM cases c JOIN report_accounts ra ON ra.account_id = c.account_id "
        "WHERE ra.report_id = ?", (rep["id"],))]
    if not statuses:
        return "received"
    # the furthest any linked case has gone; "closed" only if every case is closed
    open_ones = [s for s in statuses if s != "closed"]
    if not open_ones:
        return "closed"
    return max(open_ones, key=STATUS_ORDER.index)


@router.get("/api/channel/check")
def channel_check(u: str = ""):
    """Is this a Telegram username that exists? {username, exists: true|false|null, kind}.
    exists null: Telegram could not be reached; the page lets the report go anyway."""
    name = normalise_username(u)
    if not name:
        return {"username": None, "exists": False, "kind": None, "bad_format": True}
    return check_username(name)


@router.get("/api/status/{code}")
def get_status(code: str):
    with db.get_db() as conn:
        s = status_for_code(conn, code)
    if s is None:
        raise HTTPException(404, "No report has this code. Check the code and try again.")
    return {"status": s}


# ---------- reviewer routes ----------

@router.get("/api/graph", dependencies=[Depends(require_reviewer)])
def graph():
    nodes, edges = [], []
    with db.get_db() as conn:
        for c in conn.execute(
                "SELECT a.id, a.type, a.value, a.provider, c.status, c.level, c.id case_id "
                "FROM accounts a JOIN cases c ON c.account_id = a.id"):
            s = account_stats(conn, c["id"])
            nodes.append({"id": f"a{c['id']}", "kind": "account", "label": c["value"],
                          "type": c["type"], "provider": c["provider"], "status": c["status"],
                          "level": c["level"], "case_id": c["case_id"], "reports": s["reports"]})
        chans = conn.execute(
            "SELECT r.channel, ra.account_id, COUNT(*) n FROM reports r "
            "JOIN report_accounts ra ON ra.report_id = r.id WHERE r.channel != '' "
            "GROUP BY r.channel, ra.account_id").fetchall()
        seen = set()
        for ch in chans:
            cid = "c" + db.sha256_hex(ch["channel"])[:12]
            if cid not in seen:
                seen.add(cid)
                nodes.append({"id": cid, "kind": "channel", "label": ch["channel"]})
            edges.append({"from": cid, "to": f"a{ch['account_id']}", "reports": ch["n"]})
    return {"nodes": nodes, "edges": edges}


@router.get("/api/queue", dependencies=[Depends(require_reviewer)])
def queue():
    out = []
    with db.get_db() as conn:
        for c in conn.execute(
                "SELECT c.*, a.value, a.type, a.provider FROM cases c "
                "JOIN accounts a ON a.id = c.account_id"):
            s = account_stats(conn, c["account_id"])
            chans = [r["channel"] for r in conn.execute(
                "SELECT DISTINCT r.channel FROM reports r JOIN report_accounts ra "
                "ON ra.report_id = r.id WHERE ra.account_id = ? AND r.channel != ''",
                (c["account_id"],))]
            sources = [r["source"] for r in conn.execute(
                "SELECT DISTINCT r.source FROM reports r JOIN report_accounts ra "
                "ON ra.report_id = r.id WHERE ra.account_id = ?", (c["account_id"],))]
            out.append({"case_id": c["id"], "account": c["value"], "type": c["type"],
                        "provider": c["provider"], "level": c["level"], "status": c["status"],
                        **s, "channel_names": chans, "sources": sources})
        chain = verify_chain(conn)
    rank = {"ready": 0, "open": 1, "approved": 2, "sent": 3, "confirmed": 4,
            "not_confirmed": 5, "rejected": 6}
    lvl = {"high": 0, "medium": 1, "confirmed": 2, "low": 3}
    out.sort(key=lambda r: (rank[r["status"]], lvl[r["level"]], -r["reporters"]))
    return {"cases": out, "chain": chain}


def build_case_file(conn, case_id: int) -> dict:
    c = conn.execute("SELECT c.*, a.value, a.type, a.provider FROM cases c "
                     "JOIN accounts a ON a.id = c.account_id WHERE c.id = ?", (case_id,)).fetchone()
    reps = conn.execute(
        "SELECT r.* FROM reports r JOIN report_accounts ra ON ra.report_id = r.id "
        "WHERE ra.account_id = ? ORDER BY r.id", (c["account_id"],)).fetchall()
    s = account_stats(conn, c["account_id"])
    chain = verify_chain(conn)
    prices = sorted({p for r in reps for p in extract(r["text"])["prices"]})
    return {
        "case_id": c["id"],
        "account": {"type": c["type"], "value": c["value"], "provider": c["provider"]},
        "level": c["level"],
        "counts": {**s, "sale": sum(r["kind"] == "sale" for r in reps)},
        "channels": sorted({r["channel"] for r in reps if r["channel"]}),
        "payment_lines": [r["text"][:280] for r in reps if r["text"]],
        "prices_birr": prices,
        "sources": sorted({r["source"] for r in reps}),
        "first_report": reps[0]["created_at"] if reps else None,
        "last_report": reps[-1]["created_at"] if reps else None,
        "image_fingerprints": sorted({r["image_sha256"] for r in reps if r["image_sha256"]}),
        "report_hashes": [r["hash"] for r in reps],
        "chain": {"start": chain.get("start"), "end": chain.get("end"), "ok": chain["ok"]},
        "not_included": ["reporter identities or keys", "phone numbers of reporters",
                         "IP addresses", "any image or screenshot"],
        "requested_action": ("Check whether this account is used to sell private images or to "
                             "demand money. Act under your own rules and tell Ashara the outcome: "
                             "confirmed, not confirmed, or need more information."),
        "approved_at": c["approved_at"],
    }


@router.post("/api/case/{case_id}/approve", dependencies=[Depends(require_reviewer)])
def approve(case_id: int):
    from .routes_partner import push_alert, seal_for_partner, partner_for_account
    with db.get_db() as conn:
        c = conn.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
        if not c:
            raise HTTPException(404, "No such case.")
        if c["status"] != "ready" or c["level"] == "low":
            raise HTTPException(409, f"Only cases that are ready can be approved (this one is {c['status']}, level {c['level']}).")
        partner = partner_for_account(conn, c["account_id"])
        if not partner:
            raise HTTPException(409, "No partner handles this account type yet.")
        conn.execute("UPDATE cases SET status='approved', approved_at=?, approved_by=? WHERE id=?",
                     (db.now(), "reviewer", case_id))
        file = build_case_file(conn, case_id)
        plain = canonical_json(file).encode()
        conn.execute("UPDATE cases SET file_sha256 = ? WHERE id = ?", (db.sha256_hex(plain), case_id))
        conn.commit()
        seal_for_partner(partner, plain)  # fail early if the key is broken
        conn.execute("UPDATE cases SET status='sent', sent_at=? WHERE id=?", (db.now(), case_id))
        conn.commit()
        delivered = push_alert(conn, partner, case_id)
    return {"status": "sent", "partner": partner["name"], "webhook": delivered}


@router.post("/api/case/{case_id}/reject", dependencies=[Depends(require_reviewer)])
def reject(case_id: int):
    with db.get_db() as conn:
        c = conn.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
        if not c:
            raise HTTPException(404, "No such case.")
        if c["status"] not in ("open", "ready"):
            raise HTTPException(409, f"This case is already {c['status']}.")
        conn.execute("UPDATE cases SET status='rejected' WHERE id=?", (case_id,))
    return {"status": "rejected"}


@router.get("/api/chain", dependencies=[Depends(require_reviewer)])
def chain():
    with db.get_db() as conn:
        return verify_chain(conn)

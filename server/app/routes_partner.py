"""Partner API, webhook push, watchlist. Owner: E2.

Also holds two small stand-ins for the other side of the integration, so the demo runs
in one service: /demo-partner/* plays the payment provider's own backend (receives the
signed webhook, decrypts case files with its private key) and /demo-bank/* plays the
bank's backend (downloads the watchlist with its own key). In a real deployment these
live on the partner's servers and talk to Ashara over HTTPS.
"""
import base64
import hashlib
import hmac
import json
from typing import Optional

import requests
from fastapi import APIRouter, Depends, HTTPException, Request
from nacl.public import PrivateKey, PublicKey, SealedBox
from pydantic import BaseModel

from . import config, db
from .security import require_partner

router = APIRouter()

WEBHOOK_INBOX = []   # demo partner side only: what its webhook endpoint received


def partner_for_account(conn, account_id: int) -> Optional[dict]:
    a = conn.execute("SELECT type, provider FROM accounts WHERE id = ?", (account_id,)).fetchone()
    row = conn.execute("SELECT * FROM partners WHERE provider = ? OR provider = ? ORDER BY "
                       "provider = ? DESC LIMIT 1", (a["provider"] or "", a["type"],
                                                    a["provider"] or "")).fetchone()
    return dict(row) if row else None


def _partner_case(conn, partner: dict, case_id: int):
    c = conn.execute("SELECT c.*, a.value, a.type, a.provider FROM cases c JOIN accounts a "
                     "ON a.id = c.account_id WHERE c.id = ?", (case_id,)).fetchone()
    if not c or c["status"] not in ("sent", "confirmed", "not_confirmed"):
        raise HTTPException(404, "No such case for this partner.")
    p = partner_for_account(conn, c["account_id"])
    if not p or p["id"] != partner["id"]:
        raise HTTPException(404, "No such case for this partner.")
    return c


def seal_for_partner(partner: dict, plain: bytes) -> str:
    box = SealedBox(PublicKey(base64.b64decode(partner["public_key"])))
    return base64.b64encode(box.encrypt(plain)).decode()


def sign(key: str, body: bytes) -> str:
    return hmac.new(key.encode(), body, hashlib.sha256).hexdigest()


def _alert_body(conn, case_id: int) -> dict:
    from .routes_trace import account_stats
    c = conn.execute("SELECT c.*, a.value, a.type, a.provider FROM cases c JOIN accounts a "
                     "ON a.id = c.account_id WHERE c.id = ?", (case_id,)).fetchone()
    s = account_stats(conn, c["account_id"])
    return {"case_id": c["id"], "account": c["value"], "account_type": c["type"],
            "provider": c["provider"], "kind": "blackmail" if s["blackmail"] else "sale",
            "level": c["level"], "counts": s, "status": c["status"], "sent_at": c["sent_at"]}


def push_alert(conn, partner: dict, case_id: int) -> dict:
    body = json.dumps(_alert_body(conn, case_id), sort_keys=True).encode()
    sig = sign(partner["webhook_key"], body)
    url = partner["webhook_url"] or ""
    try:
        if url.startswith("internal:"):
            return demo_partner_receive(partner["provider"], body, sig)
        r = requests.post(url, data=body, timeout=5, headers={
            "Content-Type": "application/json", "X-Ashara-Signature": sig})
        return {"delivered": r.ok}
    except Exception:
        return {"delivered": False}


# ---------- partner API (API key header on every call) ----------

@router.get("/partner/v1/alerts")
def alerts(since: str = "", partner: dict = Depends(require_partner)):
    out = []
    with db.get_db() as conn:
        for c in conn.execute("SELECT id, account_id FROM cases WHERE status IN "
                              "('sent','confirmed','not_confirmed') AND sent_at > ? "
                              "ORDER BY sent_at DESC", (since,)):
            p = partner_for_account(conn, c["account_id"])
            if p and p["id"] == partner["id"]:
                out.append(_alert_body(conn, c["id"]))
    return {"partner": partner["name"], "alerts": out}


@router.get("/partner/v1/cases/{case_id}/file")
def case_file(case_id: int, partner: dict = Depends(require_partner)):
    from .routes_trace import build_case_file, canonical_json
    with db.get_db() as conn:
        _partner_case(conn, partner, case_id)
        plain = canonical_json(build_case_file(conn, case_id)).encode()
    return {"case_id": case_id, "sealed": seal_for_partner(partner, plain),
            "sha256": db.sha256_hex(plain), "scheme": "nacl-sealedbox-x25519"}


class DecisionIn(BaseModel):
    decision: str
    action_taken: str = ""
    note: str = ""


@router.post("/partner/v1/cases/{case_id}/decision")
def decision(case_id: int, body: DecisionIn, partner: dict = Depends(require_partner)):
    if body.decision not in ("confirmed", "not_confirmed", "need_more"):
        raise HTTPException(400, "decision must be confirmed, not_confirmed or need_more.")
    with db.get_db() as conn:
        _partner_case(conn, partner, case_id)
        conn.execute("INSERT INTO decisions (case_id, partner_id, decision, action_taken, note, "
                     "decided_at) VALUES (?,?,?,?,?,?)", (case_id, partner["id"], body.decision,
                                                          body.action_taken[:500], body.note[:1000],
                                                          db.now()))
        if body.decision == "confirmed":
            conn.execute("UPDATE cases SET status='confirmed', level='confirmed' WHERE id=?", (case_id,))
        elif body.decision == "not_confirmed":
            conn.execute("UPDATE cases SET status='not_confirmed' WHERE id=?", (case_id,))
        status = conn.execute("SELECT status FROM cases WHERE id=?", (case_id,)).fetchone()["status"]
    return {"case_id": case_id, "status": status}


def watchlist_rows() -> list:
    with db.get_db() as conn:
        return [{"account_sha256": db.sha256_hex(r["value"]), "level": r["level"]}
                for r in conn.execute("SELECT a.value, c.level FROM cases c JOIN accounts a "
                                      "ON a.id = c.account_id WHERE c.status = 'confirmed'")]


@router.get("/partner/v1/watchlist")
def watchlist(partner: dict = Depends(require_partner)):
    return watchlist_rows()


# ---------- demo stand-in: the payment provider's own backend ----------

def demo_partner_receive(provider: str, body: bytes, sig: str) -> dict:
    """What the provider's webhook endpoint does: check the signature, keep the alert."""
    key = config.secrets().get("partners", {}).get(provider, {}).get("webhook_key", "")
    ok = hmac.compare_digest(sign(key, body), sig)
    WEBHOOK_INBOX.append({"received_at": db.now(), "signature_ok": ok, "provider": provider,
                          "alert": json.loads(body)})
    return {"delivered": True, "signature_ok": ok}


@router.post("/demo-partner/webhook")
async def demo_partner_webhook(request: Request):
    """HTTP form of the same receiver, for testing with curl."""
    body = await request.body()
    provider = request.query_params.get("provider", "mobile")
    return demo_partner_receive(provider, body, request.headers.get("X-Ashara-Signature", ""))


@router.get("/demo-partner/inbox")
def demo_partner_inbox(partner: dict = Depends(require_partner)):
    return [w for w in reversed(WEBHOOK_INBOX) if w["provider"] == partner["provider"]][:50]


@router.get("/demo-partner/open/{case_id}")
def demo_partner_open(case_id: int, partner: dict = Depends(require_partner)):
    """Fetch the sealed file through the partner API and open it with the partner's private key."""
    sealed = case_file(case_id, partner)
    priv = config.secrets()["partners"][partner["provider"]]["private_key"]
    plain = SealedBox(PrivateKey(base64.b64decode(priv))).decrypt(base64.b64decode(sealed["sealed"]))
    return {"sealed_bytes": len(base64.b64decode(sealed["sealed"])),
            "sha256_ok": db.sha256_hex(plain) == sealed["sha256"],
            "file": json.loads(plain)}


# ---------- demo stand-in: the bank's backend ----------

@router.get("/demo-bank/watchlist")
def demo_bank_watchlist():
    """The bank's server downloads the watchlist with its own key and serves its app.
    Only fingerprints of confirmed accounts, never the numbers."""
    key = config.secrets().get("partners", {}).get("bank", {}).get("api_key", "")
    partner = require_partner(key)
    return watchlist(partner)

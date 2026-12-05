"""USSD in Africa's Talking format. Owner: E2.

POST /ussd (form: sessionId, phoneNumber, text) -> "CON ..." or "END ...".
The phone number is turned into a salted HMAC at once and never stored or logged.
"""
import hashlib
import hmac

from fastapi import APIRouter, Form
from fastapi.responses import PlainTextResponse

from . import config, db
from .extract import extract, normalise_account
from .routes_trace import create_report, status_for_code
from .texts import t

router = APIRouter()
LANG_BY_CHOICE = {"1": "am", "2": "om", "3": "ti", "4": "en"}
STATUS_KEY = {"received": "status_received", "under review": "status_under_review",
              "sent to provider": "status_sent", "confirmed": "status_confirmed",
              "closed": "status_closed"}


def reporter_key_from_phone(phone: str) -> str:
    return hmac.new(config.USSD_SALT.encode(), phone.encode(), hashlib.sha256).hexdigest()


def con(s):
    return PlainTextResponse("CON " + s)


def end(s):
    return PlainTextResponse("END " + s)


@router.post("/ussd")
def ussd(sessionId: str = Form(""), phoneNumber: str = Form(""), text: str = Form("")):
    reporter = db.sha256_hex("ussd:" + reporter_key_from_phone(phoneNumber))
    phoneNumber = None  # discard the original at once
    parts = [p for p in text.split("*")] if text else []
    lang = "am"
    if parts[:1] == ["9"]:
        if len(parts) == 1:
            return con(t("ussd_lang"))
        lang = LANG_BY_CHOICE.get(parts[1])
        if not lang:
            return end(t("ussd_bad"))
        parts = parts[2:]
    if not parts:
        return con(t("ussd_menu", lang))
    choice, rest = parts[0], parts[1:]
    if choice == "1":
        if not rest:
            return con(t("ussd_kind", lang))
        kind = {"1": "sale", "2": "blackmail"}.get(rest[0])
        if not kind:
            return end(t("ussd_bad", lang))
        if len(rest) == 1:
            return con(t("ussd_account", lang))
        acct = normalise_account(rest[1]) or (extract(rest[1])["accounts"] or [None])[0]
        if not acct:
            return end(t("err_no_account", lang))
        if len(rest) == 2:
            return con(t("ussd_channel", lang))
        channel = "" if rest[2].strip() == "0" else rest[2]
        with db.get_db() as conn:
            out = create_report(conn, source="ussd", kind=kind, reporter_key_hash=reporter,
                                channel=channel, text="", accounts=[acct["value"]])
        return end(t("report_received", lang, code=out["receipt_code"]))
    if choice == "2":
        if not rest:
            return con(t("ussd_code", lang))
        with db.get_db() as conn:
            s = status_for_code(conn, rest[0])
        return end(t(STATUS_KEY[s], lang) if s else t("err_code_unknown", lang))
    if choice == "3":
        return end(t("blackmail_first_aid", lang))
    return end(t("ussd_bad", lang))

"""Guard: the Telegram bot for protected groups. Owner: E4.

Run:  TELEGRAM_BOT_TOKEN=... python -m bot.guard
Needs: admin in the group with "Delete messages". Privacy mode off (BotFather /setprivacy)
so it sees every message, not only commands.

Image bytes stay in memory: downloaded into a bytearray, fingerprinted, dropped.
Nothing is written to disk and no content is logged.
"""
import asyncio
import logging
import os

import requests

from app import config
from app.extract import extract
from app.fingerprint import fingerprint
from app.texts import t

API = os.environ.get("ASHARA_API", "http://127.0.0.1:8000").rstrip("/")
LANG = os.environ.get("ASHARA_BOT_LANG", "am")
log = logging.getLogger("guard")


def _guard_key() -> str:
    return os.environ.get("ASHARA_GUARD_KEY") or config.secrets().get("guard_key", "")


def _post(path: str, body: dict) -> dict:
    r = requests.post(API + path, json=body, timeout=10, headers={"X-Guard-Key": _guard_key()})
    r.raise_for_status()
    return r.json()


def sha256_hex(s: str) -> str:
    import hashlib
    return hashlib.sha256(s.encode()).hexdigest()


# ---------- decisions (no Telegram objects: tested directly) ----------

def decide_photo(data: bytes, caption: str, chat: dict, poster) -> dict:
    """Returns {"delete": bool, "notice": str|None, "attempt": dict|None}."""
    code = fingerprint(data)
    m = _post("/api/shield/match", {"kind": "photo", "code": code})
    if not m["match"]:
        return {"delete": False, "notice": None, "attempt": None}
    att = _post("/api/shield/attempt", {"fingerprint_id": m["id"], "chat": chat,
                                        "poster": poster, "pay_line": caption or None})
    return {"delete": True, "notice": t("group_notice", LANG), "attempt": att}


def decide_text(text: str, chat: dict, poster) -> dict:
    found = extract(text)
    for a in found["accounts"]:
        if a["type"] != "mobile":
            continue
        m = _post("/api/shield/match", {"kind": "phone", "code": sha256_hex(a["value"])})
        if m["match"]:
            att = _post("/api/shield/attempt", {"fingerprint_id": m["id"], "chat": chat, "poster": poster})
            return {"delete": True, "notice": None, "attempt": att, "report": None}
    if found["accounts"] and found["prices"]:
        rep = _post("/api/report", {"source": "shield", "kind": "sale", "channel": chat.get("title", ""),
                                    "text": text, "accounts": [a["value"] for a in found["accounts"]],
                                    "prices": found["prices"], "reporter_key": str(chat.get("id"))})
        return {"delete": False, "notice": None, "attempt": None, "report": rep}
    return {"delete": False, "notice": None, "attempt": None, "report": None}


# ---------- Telegram wiring ----------

def _chat(update) -> dict:
    c = update.effective_chat
    return {"id": str(c.id), "title": c.title or c.username or str(c.id)}


async def on_photo(update, context):
    msg = update.effective_message
    if update.effective_chat.type == "private":
        return
    f = await msg.photo[-1].get_file()          # largest size
    data = bytes(await f.download_as_bytearray())
    try:
        out = await asyncio.to_thread(decide_photo, data, msg.caption or "", _chat(update),
                                      msg.from_user.id if msg.from_user else None)
    finally:
        del data
    log.info("photo in chat %s: match=%s", update.effective_chat.id, out["delete"])
    if out["delete"]:
        await msg.delete()
        await context.bot.send_message(update.effective_chat.id, out["notice"])


async def on_text(update, context):
    msg = update.effective_message
    if update.effective_chat.type == "private" or not msg.text:
        return
    out = await asyncio.to_thread(decide_text, msg.text, _chat(update),
                                  msg.from_user.id if msg.from_user else None)
    log.info("text in chat %s: delete=%s report=%s", update.effective_chat.id, out["delete"], bool(out["report"]))
    if out["delete"]:
        await msg.delete()


async def check(update, context):
    """/ashara_check in a group: is Guard an admin that can delete messages?"""
    me = await context.bot.get_chat_member(update.effective_chat.id, context.bot.id)
    ok = getattr(me, "can_delete_messages", False) or me.status == "creator"
    await update.effective_message.reply_text(
        "Guard is ready: admin with delete permission." if ok else
        "Guard cannot delete messages here. Make it an admin with Delete messages.")


def main():
    from telegram.ext import Application, CommandHandler, MessageHandler, filters
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)   # its log lines include the bot token in URLs
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        raise SystemExit("Set TELEGRAM_BOT_TOKEN (see .env.example).")
    app = Application.builder().token(token).build()
    app.add_handler(CommandHandler("ashara_check", check))
    app.add_handler(MessageHandler(filters.PHOTO, on_photo))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))
    log.info("Guard running against %s", API)
    app.run_polling(allowed_updates=["message"])


if __name__ == "__main__":
    main()

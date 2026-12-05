"""Guard: the Telegram bot for protected groups. Owner: E4.

Run:  TELEGRAM_BOT_TOKEN=... python -m bot.guard
Needs: admin in the group with "Delete messages". Privacy mode off (BotFather /setprivacy)
so it sees every message, not only commands.

Misuse limits on the Telegram side: Guard never removes posts by group admins, and every
removal notice carries a button with which an admin can mark the removal as a mistake.

Mini App: with ASHARA_PUBLIC_URL set to an https address of the service, /start in a private
chat and the chat menu button open the Ashara pages inside Telegram. Guard never reads or
sends the Telegram user's identity; the pages drop Telegram's launch data on arrival.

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
PUBLIC_URL = os.environ.get("ASHARA_PUBLIC_URL", "").rstrip("/")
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
    m = _post("/api/shield/match", {"kind": "photo", "code": code, "chat": str(chat.get("id", ""))})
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
        m = _post("/api/shield/match", {"kind": "phone", "code": sha256_hex(a["value"]), "chat": str(chat.get("id", ""))})
        if m["match"]:
            att = _post("/api/shield/attempt", {"fingerprint_id": m["id"], "chat": chat, "poster": poster})
            return {"delete": True, "notice": None, "attempt": att, "report": None}
    if found["accounts"] and found["prices"]:
        rep = _post("/api/report", {"source": "shield", "kind": "sale", "channel": chat.get("title", ""),
                                    "text": text, "accounts": [a["value"] for a in found["accounts"]],
                                    "prices": found["prices"], "reporter_key": str(chat.get("id"))})
        return {"delete": False, "notice": None, "attempt": None, "report": rep}
    return {"delete": False, "notice": None, "attempt": None, "report": None}


def decide_dispute(attempt_id: int, chat: dict) -> dict:
    """An admin tapped "Not a private image" under a removal notice."""
    return _post("/api/shield/dispute", {"attempt_id": attempt_id, "chat": str(chat.get("id", ""))})


# ---------- Telegram wiring ----------

def _chat(update) -> dict:
    c = update.effective_chat
    return {"id": str(c.id), "title": c.title or c.username or str(c.id)}


_admins: dict = {}   # (chat_id, user_id) -> (is_admin, checked_at); in memory only


async def _is_admin(context, chat_id: int, user_id: int) -> bool:
    import time
    hit = _admins.get((chat_id, user_id))
    if hit and time.time() - hit[1] < 300:
        return hit[0]
    try:
        m = await context.bot.get_chat_member(chat_id, user_id)
        ok = m.status in ("administrator", "creator")
    except Exception:
        ok = False
    _admins[(chat_id, user_id)] = (ok, time.time())
    return ok


async def _posted_by_admin(update, context) -> bool:
    msg, chat = update.effective_message, update.effective_chat
    if msg.sender_chat and msg.sender_chat.id == chat.id:      # an admin posting anonymously
        return True
    return bool(msg.from_user) and await _is_admin(context, chat.id, msg.from_user.id)


async def on_photo(update, context):
    msg = update.effective_message
    if update.effective_chat.type == "private" or await _posted_by_admin(update, context):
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
        from telegram import InlineKeyboardButton, InlineKeyboardMarkup
        await msg.delete()
        button = InlineKeyboardButton(t("bot_dispute_button", LANG), callback_data=f"d:{out['attempt']['id']}")
        await context.bot.send_message(update.effective_chat.id, out["notice"],
                                       reply_markup=InlineKeyboardMarkup([[button]]))


async def on_text(update, context):
    msg = update.effective_message
    if update.effective_chat.type == "private" or not msg.text or await _posted_by_admin(update, context):
        return
    out = await asyncio.to_thread(decide_text, msg.text, _chat(update),
                                  msg.from_user.id if msg.from_user else None)
    log.info("text in chat %s: delete=%s report=%s", update.effective_chat.id, out["delete"], bool(out["report"]))
    if out["delete"]:
        await msg.delete()


async def on_dispute(update, context):
    q = update.callback_query
    chat = update.effective_chat
    if not await _is_admin(context, chat.id, q.from_user.id):
        await q.answer(t("bot_admins_only", LANG), show_alert=True)
        return
    try:
        out = await asyncio.to_thread(decide_dispute, int(q.data.split(":")[1]), _chat(update))
    except Exception:
        await q.answer("Ashara could not be reached. Try again.", show_alert=True)
        return
    log.info("dispute in chat %s: paused=%s", chat.id, out.get("paused"))
    await q.answer()
    await q.edit_message_text(t("bot_dispute_done", LANG))


def _app_buttons():
    from telegram import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
    return InlineKeyboardMarkup([
        [InlineKeyboardButton(t("nav_shield", LANG), web_app=WebAppInfo(PUBLIC_URL + "/shield"))],
        [InlineKeyboardButton(t("nav_report", LANG), web_app=WebAppInfo(PUBLIC_URL + "/report")),
         InlineKeyboardButton(t("nav_status", LANG), web_app=WebAppInfo(PUBLIC_URL + "/status"))],
        # for the team and testers: every page, the demo keys (if ASHARA_DEMO_KEYS=1) and the demo story
        [InlineKeyboardButton("Tester hub (demo)", web_app=WebAppInfo(PUBLIC_URL + "/demo"))],
    ])


async def start(update, context):
    """/start in a private chat: open Ashara as a Mini App. Nothing about the person is kept."""
    if update.effective_chat.type != "private":
        return
    if not PUBLIC_URL.startswith("https://"):
        await update.effective_message.reply_text(
            t("bot_start", LANG) + "\n\n(The pages are not reachable from Telegram yet: set ASHARA_PUBLIC_URL.)")
        return
    await update.effective_message.reply_text(t("bot_start", LANG), reply_markup=_app_buttons())


async def _post_init(app):
    """Put a "Protect a photo" button next to the message box in private chats with Guard."""
    if PUBLIC_URL.startswith("https://"):
        from telegram import MenuButtonWebApp, WebAppInfo
        await app.bot.set_chat_menu_button(menu_button=MenuButtonWebApp(t("nav_shield", LANG), WebAppInfo(PUBLIC_URL + "/shield")))
        log.info("Mini App at %s", PUBLIC_URL)
    else:
        log.info("No ASHARA_PUBLIC_URL (https): Mini App buttons are off")
async def check(update, context):
    """/ashara_check in a group: is Guard an admin that can delete messages?"""
    me = await context.bot.get_chat_member(update.effective_chat.id, context.bot.id)
    ok = getattr(me, "can_delete_messages", False) or me.status == "creator"
    await update.effective_message.reply_text(
        "Guard is ready: admin with delete permission." if ok else
        "Guard cannot delete messages here. Make it an admin with Delete messages.")


def main():
    from telegram.ext import Application, CallbackQueryHandler, CommandHandler, MessageHandler, filters
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)   # its log lines include the bot token in URLs
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        raise SystemExit("Set TELEGRAM_BOT_TOKEN (see .env.example).")
    app = Application.builder().token(token).post_init(_post_init).build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("ashara_check", check))
    app.add_handler(CallbackQueryHandler(on_dispute, pattern=r"^d:\d+$"))
    app.add_handler(MessageHandler(filters.PHOTO, on_photo))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))
    log.info("Guard running against %s", API)
    app.run_polling(allowed_updates=["message", "callback_query"])


if __name__ == "__main__":
    main()

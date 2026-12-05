"""Does a Telegram username exist? Used by the report page before a channel is linked in Trace.

Reads Telegram's public preview page (https://t.me/<name>) from the server, so the reporter's
own phone never contacts Telegram from our page (and the page's connect-src 'self' stays).
Only the username is sent to Telegram; nothing about the reporter. Results are cached in memory.

Demo data must be synthetic (CLAUDE.md rule 8): usernames starting with @ashara_demo_ are
treated as existing channels and never looked up.
"""
import re
import time
from typing import Optional

import requests

DEMO_PREFIX = "ashara_demo_"
_NAME = re.compile(r"^[a-z][a-z0-9_]{3,31}$")
_LINK = re.compile(r"^(?:https?://)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)/(?:s/)?([^/?#]+)", re.I)
_CACHE: dict = {}
_TTL = 3600        # a found username is remembered for an hour
_TTL_MISSING = 60  # "not found" only for a minute: a new or just-renamed channel shows up quickly


def normalise_username(raw: str) -> Optional[str]:
    """'@Name', 't.me/Name', 'https://t.me/s/Name' or 'Name' -> '@name'. None if not a username."""
    s = (raw or "").strip()
    m = _LINK.match(s)
    if m:
        s = m.group(1)
    s = s.lstrip("@").lower()
    return "@" + s if _NAME.match(s) else None


def _kind(html: str) -> str:
    if "Start Bot" in html:
        return "bot"
    extra = re.search(r'tgme_page_extra">([^<]*)', html)
    extra = extra.group(1) if extra else ""
    if "subscriber" in extra:
        return "channel"
    if "member" in extra:
        return "group"
    return "person"


def check_username(username: str) -> dict:
    """{'username', 'exists': True|False|None, 'kind': channel|group|person|bot|None}.
    exists is None when Telegram could not be reached: the caller must not block on that."""
    name = username.lstrip("@")
    if name.startswith(DEMO_PREFIX):
        return {"username": username, "exists": True, "kind": "channel", "demo": True}
    hit = _CACHE.get(name)
    if hit and time.time() - hit[0] < (_TTL if hit[1]["exists"] else _TTL_MISSING):
        return hit[1]
    try:
        r = requests.get(f"https://t.me/{name}", timeout=6, allow_redirects=False,
                         headers={"User-Agent": "Mozilla/5.0 (compatible; link-check)"})
        if r.status_code != 200:
            raise ValueError(r.status_code)
        html = r.text
    except Exception:
        return {"username": username, "exists": None, "kind": None}
    exists = "tgme_page_title" in html
    out = {"username": username, "exists": exists, "kind": _kind(html) if exists else None}
    _CACHE[name] = (time.time(), out)
    return out

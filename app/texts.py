"""Server-side reader for static/texts.json (USSD menu, bot notice)."""
import json
from functools import lru_cache
from pathlib import Path

PATH = Path(__file__).resolve().parent.parent / "static" / "texts.json"
LANGS = ("am", "om", "ti", "en")


@lru_cache(maxsize=1)
def _load() -> dict:
    return json.loads(PATH.read_text(encoding="utf-8"))


def t(key: str, lang: str = "am", **fmt) -> str:
    entry = _load().get(key, {})
    s = entry.get(lang) or entry.get("am") or entry.get("en") or key
    return s.format(**fmt) if fmt else s

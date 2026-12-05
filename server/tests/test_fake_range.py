"""Safety rule 8: only numbers from seed/FAKE_RANGE.md may appear in the repo."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent  # the whole repo: server/ and web/
SKIP_DIRS = {".git", ".venv", "__pycache__", "vendor", "node_modules", "instance", ".next", "out", "models"}  # models: detector weights
EXTS = {".py", ".js", ".mjs", ".ts", ".tsx", ".html", ".css", ".json", ".csv", ".md", ".txt"}
SKIP_FILES = {"package-lock.json"}  # npm integrity hashes, not our data

# Ethiopian mobile in any common written form, after removing separators.
MOBILE = re.compile(r"(?:\+?251|0)?([79]\d{8})")
LONG_DIGITS = re.compile(r"\d{10,16}")


def _allowed_mobile(nine: str) -> bool:
    return nine.startswith("9000000") and 1 <= int(nine[-2:]) <= 99


def _allowed_account(digits: str) -> bool:
    return len(digits) == 14 and digits.startswith("1" + "0" * 11) and 1 <= int(digits[-2:]) <= 99


def _files():
    for p in ROOT.rglob("*"):
        if p.is_file() and p.suffix in EXTS and p.name not in SKIP_FILES and not SKIP_DIRS & set(p.parts):
            yield p


def test_only_fake_numbers():
    bad = []
    for p in _files():
        text = p.read_text(encoding="utf-8", errors="ignore")
        text = re.sub(r"<svg.*?</svg>", "", text, flags=re.S)   # icon path data, not numbers
        text = re.sub(r"\bd=\"[^\"]*\"", "", text)   # path data outside an <svg> block
        squashed = re.sub(r"(?<=\d)[ .\- ](?=\d)", "", text)
        for m in LONG_DIGITS.finditer(squashed):
            d = m.group(0)
            mob = MOBILE.fullmatch(d)
            if mob and _allowed_mobile(mob.group(1)):
                continue
            if _allowed_account(d):
                continue
            bad.append(f"{p.relative_to(ROOT)}: {d}")
    assert not bad, "Numbers outside the fake range:\n" + "\n".join(bad)

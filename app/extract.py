"""Payment-line extraction. Owner: E3. Same rules live in static/js/extract.js.

extract(text) -> {"accounts": [{"type", "value", "provider"}], "prices": [int], "provider": str|None}
"""
import re

# Spaces, dashes and dots (and thin spaces) between two digits are removed first.
_SEP = re.compile(r"(?<=\d)[   .\-]+(?=\d)")
MOBILE = re.compile(r"(?<!\d)(?:\+?251|0)?([79]\d{8})(?!\d)")
LONG = re.compile(r"(?<!\d)\d{10,16}(?!\d)")
PRICE = re.compile(r"(\d[\d,]*)\s*(?:birr|br|etb|ብር)(?![a-z])", re.IGNORECASE)

# canonical provider -> keywords (Latin and Ethiopic), longest first matters little here
PROVIDERS = {
    "telebirr": ["telebirr", "tele birr", "ቴሌብር"],
    "m-pesa": ["m-pesa", "mpesa", "ኤምፔሳ", "ምፔሳ"],
    "cbe": ["cbe", "commercial bank", "ንግድ ባንክ"],
    "awash": ["awash", "አዋሽ"],
    "dashen": ["dashen", "ዳሸን"],
    "abyssinia": ["abyssinia", "boa", "አቢሲኒያ"],
}


def squash(text: str) -> str:
    return _SEP.sub("", text or "")


def normalise_mobile(nine: str) -> str:
    return "+251" + nine


def find_provider(text: str):
    low = (text or "").lower()
    best = None
    for name, words in PROVIDERS.items():
        for w in words:
            i = low.find(w)
            if i != -1 and (best is None or i < best[0]):
                best = (i, name)
    return best[1] if best else None


def normalise_account(raw: str):
    """Normalise one typed account. Returns {"type","value"} or None."""
    s = squash(str(raw)).strip()
    m = MOBILE.fullmatch(s)
    if m:
        return {"type": "mobile", "value": normalise_mobile(m.group(1))}
    if re.fullmatch(r"\d{10,16}", s):
        return {"type": "bank", "value": s}
    return None


def extract(text: str) -> dict:
    s = squash(text)
    provider = find_provider(s)
    accounts, seen = [], set()
    mobile_spans = []
    for m in MOBILE.finditer(s):
        mobile_spans.append(m.span())
        v = normalise_mobile(m.group(1))
        if v not in seen:
            seen.add(v)
            accounts.append({"type": "mobile", "value": v, "provider": provider})
    for m in LONG.finditer(s):
        if any(a <= m.start() < b for a, b in mobile_spans):
            continue
        v = m.group(0)
        if v not in seen:
            seen.add(v)
            accounts.append({"type": "bank", "value": v, "provider": provider})
    prices = []
    for m in PRICE.finditer(s):
        n = int(m.group(1).replace(",", ""))
        if n not in prices:
            prices.append(n)
    return {"accounts": accounts, "prices": prices, "provider": provider}

import csv
from pathlib import Path

from app.extract import extract, normalise_account

POSTS = Path(__file__).resolve().parent.parent / "seed" / "posts.csv"


def score():
    ok, rows = 0, list(csv.DictReader(POSTS.open(encoding="utf-8")))
    misses = []
    for r in rows:
        got = extract(r["text"])
        accts = [a["value"] for a in got["accounts"]]
        want = [a for a in r["expected_accounts"].split(";") if a]
        price_ok = (not r["expected_price"] and not got["prices"]) or (
            r["expected_price"] and got["prices"][:1] == [int(r["expected_price"])])
        if accts == want and price_ok:
            ok += 1
        else:
            misses.append((r["id"], accts, got["prices"]))
    return ok, len(rows), misses


def test_extract_posts():
    ok, total, misses = score()
    print(f"{ok} of {total} correct")
    assert ok == total, misses


def test_normalise_account():
    assert normalise_account("0900 000 001") == {"type": "mobile", "value": "+251900000001"}
    assert normalise_account("1000-0000-0000-01") == {"type": "bank", "value": "10000000000001"}
    assert normalise_account("12") is None


if __name__ == "__main__":
    ok, total, misses = score()
    print(f"{ok} of {total} correct", misses or "")

"""Fingerprint distance on edited copies of the stand-in. Prints the numbers for the deck."""
import io
from pathlib import Path

from PIL import Image, ImageDraw

from app import config
from app.fingerprint import distance, fingerprint

SRC = (Path(__file__).resolve().parent / "fixtures" / "standin_cup.jpg").read_bytes()


def _jpeg(img, q=85):
    b = io.BytesIO()
    img.convert("RGB").save(b, "JPEG", quality=q)
    return b.getvalue()


def copies():
    img = Image.open(io.BytesIO(SRC))
    w, h = img.size
    other = Image.new("RGB", (800, 600), (30, 90, 160))
    ImageDraw.Draw(other).ellipse([100, 100, 500, 500], fill=(240, 200, 40))
    return {
        "resized 50%": (_jpeg(img.resize((w // 2, h // 2))), True),
        "telegram 1280 q80": (_jpeg(img.resize((1280, 960)), 80), True),
        "compressed q60": (_jpeg(img, 60), True),
        "cropped 5%": (_jpeg(img.crop((w // 40, h // 40, w - w // 40, h - h // 40))), True),
        "brighter": (_jpeg(img.point(lambda v: min(255, v + 20))), True),
        "png": (_png(img), True),
        "different photo": (_jpeg(other), False),
        "cup flipped": (_jpeg(img.transpose(Image.FLIP_LEFT_RIGHT)), False),
    }


def _png(img):
    b = io.BytesIO()
    img.save(b, "PNG")
    return b.getvalue()


def test_copies_match_and_others_do_not():
    base = fingerprint(SRC)
    assert len(base) == 64
    t = config.MATCH_THRESHOLD
    for name, (data, should) in copies().items():
        d = distance(base, fingerprint(data))
        print(f"{name:20s} distance {d:3d} {'match' if d < t else 'no match'}")
        assert (d < t) == should, (name, d)


if __name__ == "__main__":
    base = fingerprint(SRC)
    print("code", base)
    for name, (data, _) in copies().items():
        print(f"{name:20s} {distance(base, fingerprint(data))}")

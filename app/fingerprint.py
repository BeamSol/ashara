"""Image fingerprint and distance. Owner: E4. Browser twin: static/js/fingerprint.js.

Method "dhash" (config.FINGERPRINT_METHOD): EXIF-rotate, greyscale (ITU-R 601),
area-average down to 17x16, compare each pixel with its right neighbour -> 256 bits
-> 64 hex chars. Area averaging (BOX) is used on both sides instead of bilinear
because a browser canvas and Pillow agree on it closely; bilinear differed more.
Bytes are only ever held in memory.
"""
import io

from PIL import Image, ImageOps

from . import config

METHOD = config.FINGERPRINT_METHOD


def _grey_17x16(img: Image.Image) -> list:
    img = ImageOps.exif_transpose(img).convert("RGB")
    # match the browser: cap the long side at 1024 before averaging
    if max(img.size) > 1024:
        img.thumbnail((1024, 1024), Image.BOX)
    small = img.resize((17, 16), Image.BOX, reducing_gap=None).tobytes()
    data = [small[i:i + 3] for i in range(0, len(small), 3)]
    return [0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2] for p in data]


def fingerprint(data: bytes) -> str:
    if METHOD != "dhash":
        raise NotImplementedError("only dhash is wired; see config.FINGERPRINT_METHOD")
    with Image.open(io.BytesIO(data)) as img:
        px = _grey_17x16(img)
    bits = []
    for y in range(16):
        row = px[y * 17:(y + 1) * 17]
        bits.extend(1 if row[x] > row[x + 1] else 0 for x in range(16))
    return "".join(f"{int(''.join(map(str, bits[i:i + 4])), 2):x}" for i in range(0, 256, 4))


def distance(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")

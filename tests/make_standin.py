"""Draw the harmless stand-in photo (a coffee cup). Run once: python -m tests.make_standin"""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent / "fixtures" / "standin_cup.jpg"


def main():
    random.seed(7)
    w, h = 1200, 900
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):  # wooden table
        t = y / h
        d.line([(0, y), (w, y)], fill=(int(150 - 40 * t), int(105 - 30 * t), int(70 - 20 * t)))
    for _ in range(60):
        y = random.randint(0, h)
        d.line([(0, y), (w, y + random.randint(-20, 20))], fill=(120, 80, 50), width=2)
    d.ellipse([300, 620, 900, 780], fill=(235, 235, 230))           # saucer
    d.rectangle([420, 300, 780, 680], fill=(245, 245, 240))         # cup body
    d.ellipse([420, 640, 780, 720], fill=(245, 245, 240))
    d.ellipse([770, 400, 900, 560], outline=(245, 245, 240), width=28)  # handle
    d.ellipse([420, 260, 780, 340], fill=(250, 250, 248))           # rim
    d.ellipse([440, 270, 760, 330], fill=(90, 55, 30))              # coffee
    d.ellipse([540, 285, 660, 315], fill=(200, 160, 120))           # crema
    d.rectangle([0, 0, w, 120], fill=(200, 210, 220))               # wall
    img = img.filter(ImageFilter.GaussianBlur(1.2))
    # window light from the left, falling off to the right and bottom, plus grain
    light = Image.new("L", (w, h))
    ld = ImageDraw.Draw(light)
    for x in range(w):
        ld.line([(x, 0), (x, h)], fill=int(255 - 45 * (x / w)))
    light = Image.blend(light, light.transpose(Image.ROTATE_180).resize((w, h)), 0.15)
    img = Image.composite(img, Image.new("RGB", (w, h), (20, 15, 10)), light)
    noise = Image.effect_noise((w, h), 18).convert("RGB")
    img = Image.blend(img, noise, 0.06)
    OUT.parent.mkdir(exist_ok=True)
    img.save(OUT, quality=90)
    print("wrote", OUT)


if __name__ == "__main__":
    main()

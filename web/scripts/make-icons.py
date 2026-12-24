"""Draws the ShopSeal app icons (shield + check) as PNG files for the PWA manifest.
Run from the web folder:  python scripts/make-icons.py   (needs: pip install pillow)
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
INK, PAPER, GREEN = (11, 87, 164), (255, 255, 255), (242, 168, 29)


def draw(size, maskable=False):
    s = 4  # draw 4x bigger, then shrink, for smooth edges
    big = size * s
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle([0, 0, big, big], fill=INK)  # full bleed: the phone crops the shape
        scale, offset = 0.72, big * 0.14  # keep the shield inside the safe zone
    else:
        d.rounded_rectangle([0, 0, big, big], radius=big * 0.22, fill=INK)
        scale, offset = 1.0, 0

    def p(x, y):  # map 512-unit design coordinates to pixels
        return (offset + x / 512 * big * scale, offset + y / 512 * big * scale)

    shield = [p(256, 84), p(392, 134), p(392, 246), p(370, 320), p(320, 385), p(256, 430),
              p(192, 385), p(142, 320), p(120, 246), p(120, 134)]
    d.polygon(shield, fill=PAPER)
    width = int(40 / 512 * big * scale)
    check = [p(190, 258), p(238, 306), p(328, 208)]
    d.line(check, fill=GREEN, width=width, joint="curve")
    for x, y in check[::2]:  # round line ends
        cx, cy = p(x, y)
        d.ellipse([cx - width / 2, cy - width / 2, cx + width / 2, cy + width / 2], fill=GREEN)
    return img.resize((size, size), Image.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
draw(192).save(OUT / "icon-192.png")
draw(512).save(OUT / "icon-512.png")
draw(512, maskable=True).save(OUT / "maskable-512.png")
draw(180, maskable=True).convert("RGB").save(OUT / "apple-touch-icon.png")
print("Icons written to", OUT)

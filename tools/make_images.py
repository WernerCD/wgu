"""Draws the site icons and the social preview (og.png) with Pillow. Run locally and commit the output:
    python tools/make_images.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

SITE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "site")
BLUE, WHITE, PALE = (31, 95, 168), (255, 255, 255), (214, 229, 247)


def cap(d, cx, cy, s):
    """Mortarboard: a diamond top plus the cap band, s = half width."""
    d.polygon([(cx - s, cy), (cx, cy - s * .47), (cx + s, cy), (cx, cy + s * .47)], fill=WHITE)
    d.polygon([(cx - s * .56, cy + s * .26), (cx, cy + s * .53), (cx + s * .56, cy + s * .26),
               (cx + s * .56, cy + s * .66), (cx, cy + s * .9), (cx - s * .56, cy + s * .66)], fill=PALE)
    d.line([(cx + s * .8, cy + s * .1), (cx + s * .8, cy + s * .62)], fill=WHITE, width=max(2, int(s * .07)))


def icon(size):
    im = Image.new("RGB", (size, size), BLUE)
    cap(ImageDraw.Draw(im), size / 2, size * .42, size * .36)
    return im


def font(size, bold=False):
    for name in (["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"] if bold else ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"]):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def og():
    im = Image.new("RGB", (1200, 630), BLUE)
    d = ImageDraw.Draw(im)
    cap(d, 190, 270, 120)
    d.text((360, 200), "WGU Classes", font=font(88, True), fill=WHITE)
    d.text((364, 320), "Course tracker and practice tests", font=font(40), fill=PALE)
    d.text((364, 380), "D386 mock exam: 60 questions, 120 minutes", font=font(32), fill=PALE)
    return im


if __name__ == "__main__":
    icon(192).save(os.path.join(SITE, "icon-192.png"))
    icon(512).save(os.path.join(SITE, "icon-512.png"))
    og().save(os.path.join(SITE, "og.png"))
    print("make_images OK")

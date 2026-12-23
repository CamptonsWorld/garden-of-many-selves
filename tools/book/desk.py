"""Clears the writing desk for the map's pop-up book: art/book/desk.webp.

    pip install numpy pillow opencv-python-headless
    python tools/book/desk.py

The desk is our own painting (art/atlas-room.webp), which shows an open book lying on it. The pop-up book (ui/popbook.js) lies
in the same place, so the painted one is taken away here: its shape is filled with boards in the desk's own browns, lit by the
painted candle and lantern. Everything round it stays as it was painted.
"""
import os
import numpy as np, cv2
from PIL import Image
from bind import noise, mix, step, C

HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, "..", "..", "art")
# the painted book and its ribbon, px of the 1440 x 810 painting
BOOK = [(98, 716), (152, 556), (212, 356), (240, 246), (282, 200), (420, 188), (560, 190), (690, 214), (742, 232), (762, 206), (822, 214), (826, 226), (960, 214), (1110, 196), (1196, 198),
        (1240, 238), (1290, 400), (1346, 560), (1300, 604), (1236, 640), (1172, 690), (1060, 704), (900, 716), (824, 738), (770, 746), (716, 734), (690, 716), (520, 706), (400, 716), (330, 722), (240, 712), (150, 716)]


def boards(h, w):
    """a table seen from its near side: the boards grow wider towards us, and the light comes from both ends"""
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32); back = 262.0
    t = np.clip((Y - back) / (h - back), 0, 1); depth = np.power(t, 1.28) * 7.4 + noise(h, w, 260, 1) * .035
    n = np.floor(depth); f = depth - n; hue = np.sin(n * 12.9898) * .5 + .5
    grain = cv2.resize(np.random.default_rng(5).normal(size=(h // 2, w // 46 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    fine = cv2.resize(np.random.default_rng(6).normal(size=(h, w // 15 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    g = cv2.GaussianBlur(grain * .62 + fine * .30, (0, 0), .8) + noise(h, w, 90, 3) * .5
    c = mix(np.broadcast_to(C("3a2015"), (h, w, 3)), C("6f3f24"), np.clip(.36 + hue * .22 + g * .17, 0, 1))
    seam = np.exp(-np.minimum(f, 1 - f) * (26 + 60 * t)); c = mix(c, C("180b07"), np.clip(seam * .86, 0, 1) * (t > 0))
    lit = np.exp(-(((X - 172) / 300) ** 2 + ((Y - 380) / 190) ** 2)) + .72 * np.exp(-(((X - 1392) / 300) ** 2 + ((Y - 330) / 170) ** 2))
    c = c * (.60 + lit[..., None] * np.array([1.30, .92, .58], np.float32) * (1 + np.clip(g, -.4, 1)[..., None] * .35))
    # the sill under the window, where the table meets it
    sill = step(206, 214, Y) * (1 - step(back - 3, back + 3, Y)); s = mix(np.broadcast_to(C("2b170f"), (h, w, 3)), C("5d3a24"), np.clip(.3 + g * .2 + np.exp(-((Y - 218) / 5) ** 2) * .8, 0, 1))
    c = mix(c, s, sill); return c * (1 - np.exp(-((Y - back - 4) / 9) ** 2) * .55)[..., None]


im = np.asarray(Image.open(os.path.join(ART, "atlas-room.webp")).convert("RGB"), np.float32) / 255; h, w = im.shape[:2]
m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.array(BOOK, np.int32)], 255); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((5, 5))).astype(np.float32) / 255, (0, 0), 2.2)
c = np.clip(mix(im, boards(h, w), m), 0, 1); p = os.path.join(ART, "book", "desk.webp")
Image.fromarray((c * 255 + .5).astype(np.uint8)).save(p, quality=78, method=6); print("desk", w, h, os.path.getsize(p) // 1024, "KB")

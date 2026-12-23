"""Lifts the small ink-and-wash drawings off the painted Atlas (art/atlas-room.webp) so the site's own book can carry them:
art/book/ink-*.webp

    pip install numpy pillow opencv-python-headless
    python tools/book/ink.py

Nothing is drawn anew: the paper under each drawing is measured and taken away, which leaves the ink on clear ground.
"""
import os
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, "..", "..", "art"); OUT = os.path.join(ART, "book")
src = np.array(Image.open(os.path.join(ART, "atlas-room.webp")).convert("RGB")).astype(np.float32) / 255

# name: (box in the painting, outline to keep, in the painting's pixels)
DRAWINGS = {
    "oak": ((272, 200, 600, 412), [(286, 268), (306, 236), (338, 218), (392, 206), (470, 206), (560, 240), (598, 290), (592, 324), (520, 330), (512, 352), (516, 372), (470, 392), (400, 404), (330, 406), (274, 396), (270, 352), (304, 330), (282, 322), (278, 292)]),
    "pool": ((452, 325, 732, 512), [(596, 372), (640, 346), (676, 328), (712, 356), (730, 402), (728, 470), (704, 500), (604, 508), (540, 486), (494, 474), (452, 452), (462, 408), (504, 398), (560, 400)]),
    "terrace": ((202, 468, 552, 664), [(214, 560), (244, 500), (300, 470), (398, 482), (400, 520), (470, 508), (548, 524), (548, 560), (516, 566), (552, 604), (520, 622), (410, 640), (330, 658), (240, 650), (204, 606)]),
    "sprig": ((534, 538, 726, 636), [(534, 622), (610, 560), (690, 538), (726, 580), (724, 604), (640, 634), (534, 636)]),
    "twig": ((560, 220, 716, 288), [(560, 220), (640, 222), (716, 262), (712, 288), (620, 288), (560, 246)]),
    "hills": ((246, 412, 392, 470), [(246, 412), (392, 412), (392, 470), (246, 470)]),
    "aster": ((826, 376, 1054, 622), [(834, 446), (846, 400), (900, 378), (1010, 378), (1024, 440), (1040, 470), (1048, 600), (990, 612), (846, 616), (836, 500)]),
    "spray": ((1100, 230, 1200, 384), [(1112, 232), (1150, 232), (1176, 262), (1176, 292), (1196, 330), (1196, 384), (1100, 384), (1100, 350), (1118, 300), (1108, 262)]),
}


def lift(name, box, outline, k=1.6):
    x0, y0, x1, y1 = box; pad = 36
    X0, Y0, X1, Y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    c = src[Y0:Y1, X0:X1]
    # the paper: the brightest tone near by, smoothed
    top = cv2.dilate(cv2.GaussianBlur(c, (0, 0), 1.2), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
    r = c / np.maximum(cv2.GaussianBlur(top, (0, 0), 24), 1e-3)
    r = r[pad:-pad, pad:-pad]
    lum = r.mean(2); paper = np.median(lum[lum > np.percentile(lum, 55)])
    r = np.clip(r / (paper * .955), 0, 1)
    m = np.zeros(r.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32([(x - x0, y - y0) for x, y in outline])], 255)
    m = np.pad(m, 1)[1:-1, 1:-1]; m[[0, 1, -1, -2]] = 0; m[:, [0, 1, -1, -2]] = 0
    m = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5), np.uint8)), (0, 0), 3.2).astype(np.float32)[..., None] / 255
    r = 1 - (1 - r) * m
    h, w = r.shape[:2]; r = cv2.resize(r, (round(w * k), round(h * k)), interpolation=cv2.INTER_CUBIC)
    r = np.clip(r + (r - cv2.GaussianBlur(r, (0, 0), 1.3)) * .55, 0, 1)
    a = 1 - r.min(2); a = np.where(a < .035, 0, a)
    rgb = np.clip((r - (1 - a[..., None])) / np.maximum(a[..., None], 1e-3), 0, 1)
    p = os.path.join(OUT, "ink-" + name + ".webp")
    Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype(np.uint8), "RGBA").save(p, quality=74, alpha_quality=80, method=6)
    print(name, r.shape[1], "x", r.shape[0], os.path.getsize(p) // 1024, "KB")


for n, (b, o) in DRAWINGS.items():
    lift(n, b, o)

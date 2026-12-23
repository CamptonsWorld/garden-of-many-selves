"""Parts the Garden's fox (art/fox/guide.webp) so it can sit by the arch and beckon: art/fox/follow.webp

    pip install numpy pillow opencv-python-headless
    python tools/layers/fox.py

Six pictures side by side, each the size of the fox itself: body, tail, head, closed eyes, paw, key. Laid on top of one
another they are the painting again. ui/opening.css moves them (.fox).
"""
import os
import numpy as np, cv2
from PIL import Image

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "art", "fox")
src = np.array(Image.open(os.path.join(ART, "guide.webp")).convert("RGBA")).astype(np.float32) / 255
h, w = src.shape[:2]


def region(points, soft):
    """a hand-drawn outline, its edge feathered by `soft` px"""
    m = np.zeros((h * 4, w * 4), np.uint8)
    cv2.fillPoly(m, [np.int32(np.array(points) * 4)], 255, cv2.LINE_AA)
    m = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m


head = region([(130, -20), (337, -20), (337, 128), (285, 126), (262, 131), (236, 130), (212, 128), (196, 128), (186, 134), (172, 138), (150, 134), (140, 100)], 2.2)
tail = region([(20, 262), (62, 266), (84, 281), (112, 286), (142, 296), (166, 301), (184, 311), (197, 327), (205, 345), (211, 365), (214, 400), (20, 400)], 1.1)
paw = region([(232, 249), (243, 246), (256, 243), (276, 243), (276, 306), (232, 306), (232, 270), (240, 262)], 1.6)
key = region([(222, 303), (232, 304), (250, 303), (268, 303), (312, 326), (312, 356), (280, 356), (268, 346), (254, 346), (249, 344), (246, 339), (238, 338), (226, 332), (220, 322)], .8)


def part(mask):
    p = src.copy(); p[..., 3] *= mask
    return p


def fill(img, hole, radius):
    """carry the fur on under a part that moves"""
    rgb = cv2.inpaint((img[..., :3] * 255).astype(np.uint8), (hole > .02).astype(np.uint8) * 255, radius, cv2.INPAINT_TELEA).astype(np.float32) / 255
    out = img.copy(); t = np.clip(hole * 1.0, 0, 1)[..., None]
    out[..., :3] = img[..., :3] * (1 - t) + rgb * t
    return out


body = src.copy()
# without the head, the neck goes on a little way up behind it
neck = region([(166, 96), (214, 96), (262, 112), (266, 140), (160, 140)], 5)
body = fill(body, np.clip(head, 0, 1) * (src[..., 3] > .5), 5)
body[..., 3] = src[..., 3] * np.clip(1 - head + neck * head, 0, 1)
# and the haunch and the front leg go on a little way down behind the tail
under = region([(92, 270), (150, 288), (186, 306), (205, 340), (212, 366), (196, 366), (178, 338), (150, 322), (104, 312)], 6)
b2 = fill(body, np.clip(tail, 0, 1), 6)
b2[..., :3] *= (1 - .45 * np.clip(tail, 0, 1))[..., None]
b2[..., 3] = body[..., 3] * np.clip(1 - tail + under * tail, 0, 1)
body = b2
body[..., 3] *= (1 - paw) * (1 - key)

# closed eyes: the brow's own fur drawn down over each eye, with the lashes under it
lids = np.zeros_like(src)
for cx, cy, rx, ry, a, (bx, by) in ((230, 92.5, 11.5, 5.6, 6, (222, 80)), (264.5, 85, 5.6, 7.0, -62, (262, 72))):
    m = np.zeros((h * 4, w * 4), np.uint8); cv2.ellipse(m, (int(cx * 4), int(cy * 4)), (int(rx * 4), int(ry * 4)), a, 0, 360, 255, -1, cv2.LINE_AA)
    m = cv2.GaussianBlur(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, (0, 0), .8)
    fur = src[by - 3:by + 3, bx - 4:bx + 4, :3].reshape(-1, 3).mean(0) * .92
    l = np.zeros((h * 4, w * 4), np.uint8); cv2.ellipse(l, (int(cx * 4), int((cy - 1.5) * 4)), (int(rx * 3.7), int(ry * 3.2)), a, 12, 168, 255, 6, cv2.LINE_AA)
    l = cv2.resize(l, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    lids[..., :3] = np.where(m[..., None] > lids[..., 3:], fur, lids[..., :3]); lids[..., 3] = np.maximum(lids[..., 3], m)
    lids[..., :3] = lids[..., :3] * (1 - l[..., None]) + np.array([.16, .07, .03]) * l[..., None]

sheet = np.concatenate([body, part(tail), part(head), lids, part(paw), part(key)], axis=1)
p = os.path.join(ART, "follow.webp")
Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8), "RGBA").save(p, quality=86, alpha_quality=92, method=6)
print(sheet.shape[1], "x", sheet.shape[0], os.path.getsize(p) // 1024, "KB")

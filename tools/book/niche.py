"""Draws the hollow that a picture is set into, on the home page's two galleries: art/book/niche.webp.

    pip install numpy pillow opencv-python-headless
    python tools/book/niche.py                     # LOOK=/tmp/look.jpg also saves the frame laid over a painting

The page is thought of as thick dark paper with a window cut in it. Under the window lie three more sheets, each cut a little
smaller than the one above and each in its shadow, so the eye goes down by steps to the painting at the bottom. The ferns in the
corner are the site's own ornament (ui/orn/ferns-l.svg), cut from the page itself. The middle is clear: ui/gallery.css lays this
over a painting as a border-image, in nine parts.
"""
import os, re
import numpy as np, cv2
from PIL import Image
from bind import noise, rounded, over, C

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
W, H = 2000, 900                                                 # twice the size it is shown at
CUT = [8, 25, 41, 55]                                            # where the page and the three sheets under it end, px in from the side
TONE = ["0a1712", "10231b", "183228"]                            # the deeper the sheet, the more of the picture's light it has
PAGE = "07120e"                                                  # the home page's own colour, for the ferns cut from it


def fern(name, which, k, x, y, turn=0, flip=False):
    """one frond out of a drawing of ferns, as a mask: k times its size, turned, with its foot at x, y"""
    big = np.zeros((H, W), np.uint8); svg = open(os.path.join(ROOT, "ui", "orn", name + ".svg")).read(); n = -1; foot = None
    co, si = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    def put(p):
        p = (np.array(p, np.float64) - foot) * k; p[:, 0] *= -1 if flip else 1
        return np.stack([p[:, 0] * co - p[:, 1] * si + x, p[:, 0] * si + p[:, 1] * co + y], 1)
    for tag in re.findall(r"<path[^>]*>", svg):                  # every frond begins with its stem, which is a line
        n += 'fill="none"' in tag
        if n != which: continue
        d = re.findall(r"[MLQZ]|-?\d+\.?\d*", re.search(r' d="([^"]*)"', tag)[1]); pts = []; i = 0; c = "M"
        while i < len(d):
            if d[i] in "MLQZ": c = d[i]; i += 1; continue
            if c == "Q":
                a, b, e = np.array(pts[-1]), np.array([float(d[i]), float(d[i + 1])]), np.array([float(d[i + 2]), float(d[i + 3])]); i += 4
                pts += [tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * e) for t in np.linspace(.17, 1, 6)]
            else: pts.append((float(d[i]), float(d[i + 1]))); i += 2
        foot = np.array(pts[0]) if foot is None else foot; q = np.int32(put(pts) * 16); line = re.search(r'stroke-width="([\d.]+)"', tag)
        if 'fill="none"' in tag: cv2.polylines(big, [q], False, 255, max(1, round(float(line[1]) * k)), cv2.LINE_AA, 4)
        else: cv2.fillPoly(big, [q], 255, cv2.LINE_AA, 4)
    return big.astype(np.float32) / 255


def soft(m, s):
    """a wide blur at quarter size"""
    a = cv2.resize(m, (W // 4, H // 4), interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(a, (0, 0), s / 4, borderType=cv2.BORDER_REPLICATE), (W, H), interpolation=cv2.INTER_CUBIC)


def shade(m, dx, dy, near, wide):
    """the shadow of a sheet m on what lies below it, the light coming from the upper left"""
    s = cv2.warpAffine(m, np.float32([[1, 0, dx], [0, 1, dy]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
    return np.clip(soft(s, near) * .52 + soft(s, wide) * .50, 0, 1)


def draw():
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    d = rounded(X, Y, 0, 0, W, H, 58)
    # each sheet as a mask, 1 where there is paper: the first is the page itself, of which only the ferns are drawn
    edge = [np.clip(c + .5 - (d + noise(H, W, 210, 2) * 4.4 + noise(H, W, 70, 1) * 1.1), 0, 1) for c in CUT]
    ferns = np.maximum.reduce([fern("ferns-l", 4, .86, 84, H - 4, 7), fern("ferns-r", 0, .74, 150, H - 4, 16, True), fern("ferns-r", 0, .46, 60, H - 6, 62, True)])
    paper = [np.maximum(edge[0], ferns), *edge[1:]]
    base = np.zeros((H, W, 3), np.float32); a = np.zeros((H, W), np.float32)
    over(base, a, C("020604"), np.clip(shade(paper[3], 6, 11, 6, 26) * .85 + shade(paper[0], 9, 16, 9, 34) * .5, 0, .9))
    for k in (3, 2, 1):
        e = paper[k] - cv2.warpAffine(paper[k], np.float32([[1, 0, 1.4], [0, 1, 2.4]]), (W, H), borderMode=cv2.BORDER_REPLICATE)
        c = C(TONE[k - 1]) * (1 + .05 * noise(H, W, 3, 2) + .09 * noise(H, W, 170, 2))[..., None] + np.clip(e, 0, 1)[..., None] * C("6f9a7c") * .13
        over(base, a, np.clip(c * (1 - .88 * shade(paper[k - 1], 5, 10, 4, 15))[..., None], 0, 1), paper[k])
    out = 1 - edge[0]                                            # the page itself is really there, so nothing is drawn over it
    a *= np.maximum(out, 0)
    over(base, a, C(PAGE), ferns * out)
    # the lower and right-hand lips of the page catch a breath of light
    lip = edge[0] * np.clip(shade(1 - edge[0], 5, 9, 2.2, 7) - .02, 0, 1)
    over(base, a, C("dff0d8"), lip * .07)
    return base, a


if __name__ == "__main__":
    rgb, a = draw(); p = os.path.join(ROOT, "art", "book", "niche.webp")
    out = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)]); out[a < .004] = 0
    Image.fromarray((out * 255 + .5).astype(np.uint8), "RGBA").save(p, quality=80, alpha_quality=88, method=6)
    print("niche", W, "x", H, os.path.getsize(p) // 1024, "KB")
    if os.environ.get("LOOK"):
        bg = np.zeros((H + 160, W + 160, 3), np.float32) + C("07120e"); im = np.asarray(Image.open(os.path.join(ROOT, "art", "pool-path.webp")).convert("RGB").resize((1400, 788)), np.float32) / 255
        inner = np.zeros((H, W, 3), np.float32) + C("0c1f18"); inner[:, :1400] = cv2.resize(im, (1600, 900))[:, 100:1500]
        A = a[..., None]; mask = np.clip(rounded(*np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)), 16, 16, W - 16, H - 16, 46) + .5, 0, 1)[..., None]
        reg = bg[80:80 + H, 80:80 + W]; under = reg * (1 - mask) + inner * mask; reg[:] = under * (1 - A) + rgb * A
        Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8)).resize(((W + 160) * 2 // 3, (H + 160) * 2 // 3), Image.LANCZOS).save(os.environ["LOOK"], quality=90)

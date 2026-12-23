"""Draws the open book the Garden's pages sit in: art/book/*.webp

    pip install numpy pillow opencv-python-headless
    python tools/book/bind.py            # every picture
    python tools/book/bind.py wide       # just one

Nothing here is a photograph or a painting of ours: the paper, the page edges and the green cover are worked out from the
shape of an open book lit from above, so the book can be drawn again at any proportion.

wide, tall   the whole open book, for a short spread (the opening) and a deep one (the Atlas)
leaf         one right-hand page by itself, for the page that turns (mirrored for a left-hand page)
single       one page with a sliver of the page before it, for phones
cover        the front of the book while it is still closed (cover-tall: the map's own book, which is taller)
sheet        a loose sheet with torn edges, cut in nine by CSS (border-image) to make a paper panel of any size
wash, spot   brushed edges, wide and round: masks that make a painting look painted on to the page
"""
import os, sys
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "art", "book")
rng = np.random.default_rng(23)


def noise(h, w, cell, octaves=3):
    """soft cloudy noise, -1..1"""
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        c = max(2, cell / 2**o)
        g = rng.normal(size=(int(h / c) + 3, int(w / c) + 3)).astype(np.float32)
        out += amp * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); tot += amp; amp *= .55
    return out / (tot * 1.4)


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


C = lambda s: np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
PALE, PAPER, WARM, DEEP = C("f6e8cd"), C("e9d0a6"), C("c39560"), C("4a2c17")


def tooth(h, w, k=1.0):
    """the laid, brushed grain of old paper, lit from the upper left, with a few flecks in it; -1..1"""
    a = cv2.resize(rng.normal(size=(int(h / (3.2 * k)) + 3, int(w / (15 * k)) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    b = noise(h, w, 11 * k, 3)
    f = cv2.GaussianBlur(a * .55 + b * .8, (0, 0), .9 * k)
    e = f - cv2.warpAffine(f, np.float32([[1, 0, 1.6 * k], [0, 1, 1.9 * k]]), (w, h), borderMode=cv2.BORDER_REPLICATE)
    fl = np.zeros((h, w), np.float32)
    for x, y, l, t in zip(rng.uniform(0, w, w * h // 5200), rng.uniform(0, h, w * h // 5200), rng.exponential(4.2 * k, w * h // 5200) + 1, rng.uniform(0, 3.14, w * h // 5200)):
        cv2.line(fl, (int(x * 8), int(y * 8)), (int((x + np.cos(t) * l) * 8), int((y + np.sin(t) * l) * 8)), float(rng.uniform(.2, 1)), 1, cv2.LINE_AA, 3)
    return np.clip(e * 1.5, -1, 1), fl


def deckle(h, w, k=1.0):
    """how far a torn edge wanders, in px"""
    return noise(h, w, 34 * k, 2) * 1.9 * k + noise(h, w, 7 * k, 2) * 1.3 * k


def lift(u):
    """how high the page stands above the table at u, from the gutter (0) to its outer edge (1)"""
    return (1 - np.exp(-u / .062)) * (1 - .52 * np.power(u, 1.25))


def paper(u, v, grain, cloud, flecks):
    """the colour of a page at u (gutter to edge) and v (top to bottom)"""
    slope = np.gradient(lift(np.linspace(0, 1, 2048)), 1 / 2047)
    s = np.interp(u, np.linspace(0, 1, 2048), slope)
    turn = 1 / np.sqrt(1 + (s * .16) ** 2)                           # facing up is brightest
    light = .285 + .675 * turn
    light -= .40 * np.exp(-u / .018) + .20 * np.exp(-u / .075) + .05 * np.exp(-u / .2)   # the fold keeps its shadow
    light += .045 * np.exp(-((u - .30) / .15) ** 2)                     # the crest catches the light
    edge = np.minimum(np.minimum(v, 1 - v) * .9, (1 - u) * .8)
    age = np.exp(-edge / .05) * (.45 + .75 * cloud) + np.exp(-edge / .012) * .5   # older towards the edges
    light -= .115 * age + .055 * step(.25, 1, v) + .060 * step(.50, 1, u) + .03 * step(.5, 0, v) * step(.4, 1, u)
    light += .075 * (cloud - .45) + .030 * grain - .10 * flecks
    t = np.clip(light, 0, 1)
    c = mix(DEEP, WARM, np.clip(t / .46, 0, 1))
    c = c + (PAPER - WARM) * np.clip((t - .46) / .34, 0, 1)[..., None]
    c = c + (PALE - PAPER) * np.clip((t - .80) / .18, 0, 1)[..., None]
    return np.clip(c, 0, 1)


def cover(shape, d):
    """green leather; d is the distance inside its edge, in px"""
    h, w = shape
    g = noise(h, w, 9, 2); gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    y = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    lum = .30 - .13 * y + .020 * (gx + gy) + .30 * np.exp(-((d - 3.5) / 3.2) ** 2) * (1 - .65 * y)
    lum -= .22 * np.exp(-np.maximum(d, 0) / 1.6)
    return np.clip(mix(C("06120d"), C("4c8267"), np.clip(lum, 0, 1)), 0, 1)


def rounded(X, Y, x0, y0, x1, y1, r):
    """signed distance, positive inside"""
    dx = np.maximum(np.maximum(x0 + r - X, X - (x1 - r)), 0); dy = np.maximum(np.maximum(y0 + r - Y, Y - (y1 - r)), 0)
    inside = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y))
    return np.where((dx > 0) & (dy > 0), r - np.hypot(dx, dy), inside)


def over(base, alpha, rgb, a):
    a = np.clip(a, 0, 1)[..., None]
    out = alpha[..., None]
    na = a + out * (1 - a)
    base[:] = np.where(na > 0, (rgb * a + base * out * (1 - a)) / np.maximum(na, 1e-6), base)
    alpha[:] = na[..., 0]


def book(w, h, cx, pw, amp, pad, sheets=15, side=None, ribbon=True):
    """w x h picture; cx the gutter, pw a page's width, amp how high the pages rise, pad (left, top, right, bottom)"""
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    side = side or pw * .016
    base = np.zeros((h, w, 3), np.float32); alpha = np.zeros((h, w), np.float32)
    top, bot = pad[1] + amp, h - pad[3]
    u = np.abs(X - cx) / pw
    zu = lift(np.clip(u, 0, 1.03))
    m = pw * .020                                                        # how far the cover shows
    x0, x1 = cx - pw - side - m, cx + pw + side + m
    cy0, cy1 = top - amp * .30, bot + m * .95
    d = rounded(X, Y, x0, cy0, x1, cy1, pw * .022)
    # its shadow on whatever it lies on
    sh = np.clip(rounded(X, Y - pw * .022, x0, cy0, x1, cy1, pw * .03) + .5, 0, 1).astype(np.float32)
    small = cv2.resize(sh, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    soft = cv2.resize(cv2.GaussianBlur(small, (0, 0), pw * .030 / 4), (w, h)) * .55 + cv2.resize(cv2.GaussianBlur(small, (0, 0), pw * .009 / 4), (w, h)) * .42
    over(base, alpha, np.zeros(3, np.float32), np.clip(soft, 0, .86))
    over(base, alpha, cover((h, w), d), d + .5)
    grain, flecks = tooth(h, w); torn = deckle(h, w); cloud = np.clip(noise(h, w, pw * .20, 5) * .9 + .45, 0, 1)
    # the sheets, from the lowest up: each a little shorter and a little higher than the one beneath
    for k in range(sheets + 1):
        q = k / sheets
        lx = cx - pw - side * (1 - q); rx = cx + pw + side * (1 - q)
        yt = top - amp * zu * q; yb = bot - amp * zu * q
        r = pw * .012
        inside = np.minimum(np.minimum(X - lx, rx - X), np.minimum(Y - yt, yb - Y))
        cxx = np.maximum(np.maximum(lx + r - X, X - (rx - r)), 0); cyy = np.maximum(np.maximum(yt + r - Y, Y - (yb - r)), 0)
        dist = np.where((cxx > 0) & (cyy > 0), r - np.hypot(cxx, cyy), inside)
        dist = dist + (torn if k == sheets else np.roll(torn, (k * 37, k * 61), (0, 1)) * .55) * step(.03, .10, u)
        a = np.clip(dist + .5, 0, 1)
        # the shadow this sheet drops on the ones below
        if k:
            alpha_s = np.clip((dist + 5.0) / 6.0, 0, 1) * .20 * (alpha > .9)
            over(base, alpha, C("4a2f18"), alpha_s)
        if k < sheets:
            tone = .56 + .33 * q + (.10 if k % 2 else -.04) + .05 * noise(h, w, 40, 1)
            tone = tone - .42 * np.exp(-u / .045)
            c = mix(DEEP, C("f4dbab"), np.clip(tone, 0, 1))
        else:
            v = np.clip((Y - yt) / (yb - yt), 0, 1)
            c = paper(np.clip(u, 0, 1), v, grain, cloud, flecks)
            c = np.clip(c + (.10 * np.exp(-((dist - 1.4) / 1.1) ** 2))[..., None], 0, 1)          # its torn edge is paler
        over(base, alpha, c, a)
    # gilt corners on the cover, under the sheets' own edges
    gx, gy = np.minimum(X - x0, x1 - X), np.minimum(Y - cy0, cy1 - Y); cap = pw * .085
    lies = np.clip((-dist - 1) / 2, 0, 1) * np.clip(d - 1, 0, 1) * np.clip((cap - gx - gy * .9) / 1.5, 0, 1)
    sheets_here = np.where((X > cx - pw - side) & (X < cx + pw + side) & (Y > top - amp * 0 * zu) & (Y < bot), 0., 1.)
    gold = .60 + .30 * np.sin((X + Y) / (pw * .03)) * .35 + .28 * np.exp(-((d - 4) / 2.6) ** 2) - .30 * np.exp(-np.abs(cap - gx - gy * .9) / 2.2)
    over(base, alpha, mix(C("4a2d0c"), C("f8dc94"), np.clip(gold, 0, 1)), lies * sheets_here)
    if ribbon:
        rw = pw * .017; ln = m * .95 + pad[3] * .62
        yb0 = bot - amp * .10; yy = (Y - yb0) / (bot + ln - yb0)
        bend = np.sin(np.clip(yy, 0, 1) * 2.6) * rw * .55
        dx = X - cx - pw * .012 - bend
        tail = bot + ln - (rw * .9 - np.abs(dx)) * .9
        a = np.minimum(np.minimum(rw - np.abs(dx), Y - yb0), tail - Y) + .5
        lum = .62 + .25 * np.cos(dx / rw * 1.3 + .5) - .30 * step(0, .16, yy) * (1 - step(.16, .36, yy)) - .12 * yy
        over(base, alpha, C("0a1c13"), np.clip((np.minimum(np.minimum(rw - np.abs(dx - 4), Y - yb0), tail + 6 - Y) + 3) / 6, 0, 1) * .5)
        over(base, alpha, mix(C("0c2a1c"), C("5fa07c"), np.clip(lum, 0, 1)), a)
    return base, alpha


def leaf(w, h, amp):
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    u = X / (w - 1); zu = lift(u)
    yt, yb = amp - amp * zu, h - amp * zu
    grain, flecks = tooth(h, w); cloud = np.clip(noise(h, w, w * .20, 5) * .9 + .45, 0, 1)
    c = paper(u, np.clip((Y - yt) / (yb - yt), 0, 1), grain, cloud, flecks)
    r = w * .012
    inside = np.minimum(np.minimum(X + r * 2, w - X), np.minimum(Y - yt, yb - Y))
    cxx = np.maximum(X - (w - r), 0); cyy = np.maximum(np.maximum(yt + r - Y, Y - (yb - r)), 0)
    dist = np.where((cxx > 0) & (cyy > 0), r - np.hypot(cxx, cyy), inside) + deckle(h, w) * step(.03, .10, u)
    return np.clip(c + (.10 * np.exp(-((dist - 1.4) / 1.1) ** 2))[..., None], 0, 1), np.clip(dist + .5, 0, 1)


def board(w, h):
    """the front of the closed book: green leather, gilt corners"""
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    d = rounded(X, Y, 0, 0, w, h, w * .024)
    c = cover((h, w), d) * (1.12 - .30 * step(0, 1, Y / h))[..., None]
    c = c * (1 - .55 * np.exp(-((X - w * .060) / (w * .012)) ** 2) - .35 * np.exp(-X / (w * .02)))[..., None]     # the hinge by the spine
    c += (.05 * np.exp(-(((X - w * .5) / (w * .42)) ** 2 + ((Y - h * .40) / (h * .42)) ** 2)))[..., None] * C("bfe0b8")
    gx, gy = w - X, np.minimum(Y, h - Y); cap = w * .115; e = cap - gx - gy
    gold = .56 + .10 * np.sin((X + Y) / (w * .03)) + .32 * np.exp(-((d - 5) / 3) ** 2) - .34 * np.exp(-((e - 5) / 2.4) ** 2) + .22 * np.exp(-((e - 10) / 2.4) ** 2)
    base = np.clip(c, 0, 1); a = np.clip(e / 1.4, 0, 1)
    base = mix(base, base * .45, np.clip((e + 7) / 7, 0, 1) * (1 - a))
    return mix(base, mix(C("4a2d0c"), C("fbe3a2"), np.clip(gold, 0, 1)), a), np.clip(d + .5, 0, 1)


def wash(w, h, r, soft):
    """a brushed patch with ragged, watery edges: the mask that lets a painting look painted straight on to the page"""
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32); m = soft * 1.6
    d = rounded(X, Y, m, m, w - m, h - m, r)
    streak = cv2.resize(rng.normal(size=(h // 5 + 2, w // 60 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    d = d + noise(h, w, 70, 4) * soft * 1.1 + streak * soft * .28 + noise(h, w, 9, 2) * soft * .22
    a = step(0, soft * .8, d)
    a *= 1 - .16 * np.exp(-((d - soft * .9) / (soft * .5)) ** 2) * (noise(h, w, 40, 2) > 0)
    return np.ones((h, w, 3), np.float32), np.clip(a, 0, 1)


def sheet(w, h, m):
    """a loose sheet of the same paper, m px in from the picture's sides so its torn edge has room to wander"""
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32); grain, flecks = tooth(h, w); cloud = noise(h, w, 210, 3)
    d = np.minimum.reduce([X - m, Y - m, w - m - X, h - m - Y]) + deckle(h, w) * 1.25
    c = mix(np.broadcast_to(PAPER, (h, w, 3)), PALE, np.clip(.62 + cloud * .30, 0, 1)) * (1 + grain[..., None] * .020) - flecks[..., None] * .030
    c = mix(c, WARM, np.exp(-np.clip(d, 0, None) / 13) * .34)                # the edges have browned a little
    c = mix(c, C("fffaf0"), np.exp(-((d - 2.2) / 1.5) ** 2) * .6)             # and the tear shows its white
    return c, np.clip(d + .5, 0, 1)


def save(name, rgb, a, q=82):
    os.makedirs(OUT, exist_ok=True)
    im = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    p = os.path.join(OUT, name + ".webp")
    Image.fromarray((im * 255 + .5).astype(np.uint8), "RGBA").save(p, quality=q, alpha_quality=90, method=6)
    print(name, im.shape[1], "x", im.shape[0], os.path.getsize(p) // 1024, "KB")


# the frame each picture leaves round the pages is copied into ui/book.css as --bk-*
def draw(which):
    if which == "wide":
        w, h = 2000, 860; save(which, *book(w, h, w / 2, 930, 58, (0, 18, 0, 66)))
    if which == "tall":
        w, h = 2000, 1120; save(which, *book(w, h, w / 2, 930, 58, (0, 18, 0, 66)))
    if which == "leaf":
        save(which, *leaf(930, 776, 58))
    if which == "cover":
        save(which, *board(960, 790))
    if which == "cover-tall":
        save(which, *board(760, 1040))
    if which == "sheet":
        save(which, *sheet(760, 760, 14))
    if which == "wash":
        save(which, *wash(900, 600, 60, 26))
    if which == "spot":
        save(which, *wash(420, 420, 190, 13))
    if which == "single":
        w, h = 1000, 1240; save(which, *book(w, h, 62, 880, 44, (0, 16, 0, 56), ribbon=False))


if __name__ == "__main__":
    for n in sys.argv[1:] or ["wide", "tall", "leaf", "single", "cover", "cover-tall", "sheet", "wash", "spot"]:
        draw(n)

"""Builds the pictures of "Make it yours" on the home page that show what the page behind them really looks like:
art/yours/<name>.webp, and the same in four layers for ui/layers.js, art/layers/yours-<name>-<0..3>.webp.

    pip install numpy pillow opencv-python-headless
    python tools/layers/yours.py [wardrobe] [together] [familiar] [mirror]

Nothing is painted here; everything comes from the Garden itself:
  wardrobe   six of the Wardrobe's ready-made figures in the 3D Quiet Grove (world/places/vistas/grove.webp)
  together   three figures and a fox out for a walk on the island, on the path to the Tree of Self
             (world/places/vistas/path.webp, taken by tools/shots, set "home")
  familiar   the Moon Garden's room with a familiar made of light, as an AI familiar shows in the 3D Garden
  mirror     a photograph of the 3D Mirror Bower (art/yours/mirror.webp, tools/shots, set "home"), parted into layers by
             cut.py (scenes.json); the island from the air (art/yours/island.webp) is made the same way
The figures in tools/layers/figures/ were photographed on a clear ground: the people from tools/shots/avatars.html, the fox
from tools/shots/familiars.html, and the fox of light from familiarTexture() in world/src/together/familiars.js.
"""
import pathlib, sys
import cv2, numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).parent; ROOT = HERE.parent.parent; ART = ROOT / 'art'; W, H = 1440, 810


def picture(p, blur=0):
    im = np.asarray(Image.open(ROOT / p).convert('RGB').resize((W, H), Image.LANCZOS), 'f4')
    return cv2.GaussianBlur(im, (0, 0), blur) if blur else im.copy()


def clear(): return np.zeros((H, W, 4), 'f4')             # colour already multiplied by its cover, 0..255 and 0..1


def lay(under, over):
    """one layer over another, or over a picture"""
    if under.shape[2] == 3: return over[..., :3] + under * (1 - over[..., 3:])
    return over + under * (1 - over[..., 3:])


def figure(name, tall, x, feet, head, foot, haze=0, tint=(176, 158, 196), lift=1.22, light=False):
    """a figure 'tall' px high whose feet stand at x, feet (parts of the picture); head and foot say where it is in its photograph"""
    im = np.asarray(Image.open(HERE / 'figures' / (name + '.webp')).convert('RGBA'), 'f4'); im = np.dstack([im[..., :3] * im[..., 3:] / 255, im[..., 3] / 255])
    k = tall / (foot[1] - head); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    solid = im[..., 3:] > .8                                                       # the figure, not its shadow on the ground
    if not light: im[..., :3] = np.where(solid, np.clip(255 * np.power(np.clip(im[..., :3] / 255, 0, 1), 1 / lift), 0, 255) * (1 - haze) + np.array(tint, 'f4') * haze * im[..., 3:], im[..., :3])
    out = clear(); x0, y0 = round(x * W - foot[0] * k), round(feet * H - foot[1] * k); h, w = im.shape[:2]
    a, b, c, d = max(0, y0), min(H, y0 + h), max(0, x0), min(W, x0 + w); out[a:b, c:d] = im[a - y0:b - y0, c - x0:d - x0]
    return out


def motes(n, seed, low=.1, high=.9):
    """a few lights in the air, nearest of all"""
    rng = np.random.default_rng(seed); g = np.zeros((H, W), 'f4')
    for _ in range(n): cv2.circle(g, (int(rng.uniform(.12, .98) * W * 8), int(rng.uniform(low, high) * H * 8)), int(rng.uniform(1.2, 3) * 8), 1, -1, cv2.LINE_AA, 3)
    a = np.clip(cv2.GaussianBlur(g, (0, 0), 1) + cv2.GaussianBlur(g, (0, 0), 7) * 5.5, 0, 1) * .85
    return np.dstack([a * 255, a * 228, a * 158, a])


def save(name, layers):
    """back to front; the first is a whole picture"""
    whole = layers[0]
    for l in layers[1:]: whole = lay(whole, l)
    (ART / 'yours').mkdir(exist_ok=True); Image.fromarray(whole.clip(0, 255).astype('u1')).save(ART / 'yours' / f'{name}.webp', quality=80, method=6)
    for i, l in enumerate(layers):
        p = ART / 'layers' / f'yours-{name}-{i}.webp'
        if i == 0: Image.fromarray(l.clip(0, 255).astype('u1')).save(p, quality=80, method=6); continue
        a = l[..., 3]; rgb = l[..., :3] / np.maximum(a[..., None], 1e-3)
        Image.fromarray(np.dstack([rgb, a * 255]).clip(0, 255).astype('u1'), 'RGBA').save(p, quality=82, alpha_quality=86, method=6)
    print(name, [round((ART / 'layers' / f'yours-{name}-{i}.webp').stat().st_size / 1024) for i in range(4)], 'KB, whole', round((ART / 'yours' / f'{name}.webp').stat().st_size / 1024), 'KB')


HEAD, FOOT = 142, (520, 1030)                                # where a standing figure's head and feet are in its photograph


def wardrobe():
    ground = picture('world/places/vistas/grove.webp', 2.4)
    back = clear()
    for n, x in (('star-scholar', .45), ('herb-keeper', .655), ('tide-keeper', .865)): back = lay(back, figure(n, 372, x, .845, HEAD, FOOT, .10))
    front = clear()
    for n, x in (('grove-wanderer', .345), ('moon-seer', .555), ('petal-fae', .765)): front = lay(front, figure(n, 446, x, .935, HEAD, FOOT, .02))
    save('wardrobe', [ground, back, front, motes(16, 4)])


def together():
    ground = picture('world/places/vistas/path.webp', 1)
    mid = lay(figure('library-reader-walking', 306, .575, .865, HEAD, FOOT, .04, (150, 170, 150)), figure('gardener-walking', 330, .80, .885, HEAD, FOOT, .03, (150, 170, 150)))
    near = lay(figure('sun-dancer-walking', 368, .685, .925, HEAD, FOOT, 0), figure('fox', 122, .475, .945, 330, (440, 800), 0))
    save('together', [ground, mid, near, motes(12, 9, .2, .8)])


def familiar():
    layer = lambda i: (lambda a: np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3] / 255]))(np.asarray(Image.open(ART / 'layers' / f'moon-room-{i}.webp').convert('RGBA').resize((W, H), Image.LANCZOS), 'f4'))
    ground = lay(np.asarray(Image.open(ART / 'layers' / 'moon-room-0.webp').convert('RGB').resize((W, H), Image.LANCZOS), 'f4'), layer(1))
    Y, X = np.mgrid[0:H, 0:W].astype('f4'); x, y = .50, .845
    a = figure('fox-of-light', 196, x, y, 190, (450, 725), light=True)[..., 3]; body = cv2.GaussianBlur(np.clip((a - .55) / .35, 0, 1), (0, 0), 1.1)
    pool = np.exp(-(((X - x * W) / 210) ** 2 + ((Y - (y + .006) * H) / 34) ** 2)) * .42                          # its light on the path
    halo = np.clip(cv2.GaussianBlur(body, (0, 0), 13) * .55 + cv2.GaussianBlur(body, (0, 0), 46) * .62, 0, 1)
    glow = np.maximum(pool, halo); heart = np.exp(-(((X - (x + .035) * W) / 105) ** 2 + ((Y - (y - .13) * H) / 80) ** 2))      # brightest at the chest and head
    full = body * (.50 + .40 * heart); rim = np.clip(body - cv2.GaussianBlur(body, (0, 0), 5), 0, 1) * .55
    light = lay(np.dstack([glow * 255, glow * 184, glow * 88, glow]), np.dstack([full * 255, full * (206 + 40 * heart), full * (120 + 95 * heart), full]))
    save('familiar', [ground, layer(2), lay(light, np.dstack([rim * 255, rim * 246, rim * 216, rim])), layer(3)])


if __name__ == '__main__':
    for n in sys.argv[1:] or ['wardrobe', 'together', 'familiar']: globals()[n]()

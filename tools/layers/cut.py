"""Part the Garden's own paintings into soft layers, so they can drift a little against each other.

Each scene in scenes.json names an existing painting and rough outlines (in % of the picture) for what stands in
the middle, near, and at the very front, and where needed a hole through the middle or a far part to leave whole.
("hair": how far, in px of a 1440-wide picture, loose strands blow about round someone's head, or leaves round a tree.
"shade": how dark the shade behind a layer is, 0 where things stand far apart, as an island does against the sky.)
GrabCut moves every outline on to the painted edge. A layer then melts into the one behind it over a few dozen
pixels: no rim, no line. At rest the layers add up to the painting itself, with only a little shade where one painted
thing stands in front of another. No new imagery is made: what a nearer layer hides is only filled with the colours
beside it, so a small move shows no gap.

    pip install opencv-contrib-python-headless numpy pillow
    python tools/layers/cut.py [scene ...]        # writes art/layers/<scene>-<0..3>.webp
"""
import json, sys, pathlib
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).parent; ROOT = HERE.parent.parent; OUT = ROOT / 'art/layers'
MELT = .017; SHADE = .36                              # how far a layer melts (of the width), and how dark its shade is

def poly(shape, polys):
    h, w = shape; m = np.zeros(shape, 'u1')
    for p in polys: cv2.fillPoly(m, [np.int32([[x*w/100, y*h/100] for x, y in p])], 1)
    return m

def refine(small, rough):
    """Let the painting decide the edge inside a band round the rough outline."""
    if rough.all(): return rough                      # a layer as big as the picture has no edge to find
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
    pad = cv2.copyMakeBorder(rough, 20, 20, 20, 20, cv2.BORDER_REPLICATE)
    sure = cv2.erode(pad, k)[20:-20, 20:-20]; maybe = cv2.dilate(pad, k)[20:-20, 20:-20]
    m = np.where(rough > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype('u1'); m[sure > 0] = cv2.GC_FGD; m[maybe == 0] = cv2.GC_BGD
    cv2.setRNGSeed(7); cv2.grabCut(small, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    g = ((m == 1) | (m == 3)).astype('f4')
    g = (cv2.GaussianBlur(g*.75 + rough*.25, (0, 0), 3.2) > .5).astype('u1')          # steady curves, no confetti
    for v in (1, 0):
        n, lab, st, _ = cv2.connectedComponentsWithStats((g == v).astype('u1'))
        for i in range(1, n):
            if st[i, 4] < g.size*.004: g[lab == i] = 1 - v
    return g

def fill(img, hidden, hair=0):
    """Colours from beside the edge, carried under the nearer layer."""
    h, w = hidden.shape; s = (w//4, h//4)
    if hair: hidden = cv2.dilate(hidden, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*hair + 1, 2*hair + 1)))
    small = cv2.inpaint(cv2.resize(img, s, interpolation=cv2.INTER_AREA), cv2.dilate(cv2.resize(hidden, s, interpolation=cv2.INTER_NEAREST), np.ones((5, 5), 'u1')), 6, cv2.INPAINT_TELEA)
    big = cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(cv2.dilate(hidden, np.ones((3, 3), 'u1')).astype('f4'), (0, 0), 1.5)[..., None]
    return img*(1 - a) + big*a

def real(rgb, mask, pad):
    """1 where the edge is something painted (bark on sky), 0 where it only crosses open sky or water: no shade there."""
    h, w = mask.shape; s = (w//4, h//4); lab = cv2.cvtColor(cv2.resize(rgb/255, s, interpolation=cv2.INTER_AREA).astype('f4'), cv2.COLOR_RGB2LAB)
    m = cv2.resize(mask.astype('f4'), s, interpolation=cv2.INTER_AREA)[..., None]; blur = lambda x: cv2.GaussianBlur(x, (0, 0), w*.0035).reshape(*x.shape[:2], -1)
    gap = np.linalg.norm(blur(lab*m)/(blur(m) + 1e-3) - blur(lab*(1 - m))/(blur(1 - m) + 1e-3), axis=2)
    near = np.clip(blur(m)[..., 0]*blur(1 - m)[..., 0]*4, 0, 1)                    # only the edge itself knows the answer
    g = cv2.GaussianBlur(np.clip((gap - 7)/14, 0, 1)*near, (0, 0), w*.004)/(cv2.GaussianBlur(near, (0, 0), w*.004) + 1e-3)
    return cv2.copyMakeBorder(cv2.resize(np.clip(g, 0, 1), (w, h)), pad, pad, pad, pad, cv2.BORDER_REPLICATE)

def layer(rgb, mask, shade=SHADE):
    """What stands here, whole; round it, the picture easing away to nothing under a soft shade."""
    h, w = mask.shape; pad = 80; edge = cv2.copyMakeBorder(mask, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    dist = cv2.distanceTransform(1 - edge, cv2.DIST_L2, 5)
    t = np.clip(1 - (dist - 2)/(w*MELT), 0, 1); t = t*t*(3 - 2*t); e = edge.astype('f4')
    fall = cv2.warpAffine(cv2.GaussianBlur(e, (0, 0), w*.017), np.float32([[1, 0, -w*.003], [0, 1, w*.007]]), e.shape[::-1], borderMode=cv2.BORDER_REPLICATE)
    s = shade*fall*np.clip(1 - cv2.GaussianBlur(e, (0, 0), w*.005), 0, 1)*(1 - e)*real(rgb, mask, pad)
    t, s = (x[pad:-pad, pad:-pad, None] for x in (t, s)); a = t + s*(1 - t)
    c = (t*rgb*(1 - s) + s*np.array([5, 8, 12], 'f4'))/np.maximum(a, 1e-3); a[a < .012] = 0
    return Image.fromarray(np.dstack([c, a*255]).clip(0, 255).astype('u1'), 'RGBA')

def cut(name, spec):
    im = np.array(Image.open(ROOT / spec.get('src', f'art/{name}.webp')).convert('RGB')); h, w = im.shape[:2]
    small = cv2.resize(im, (640, round(h*640/w)), interpolation=cv2.INTER_AREA); sh = small.shape[:2]
    masks, nearer = [], np.zeros(sh, 'u1')
    for key in ('front', 'near', 'mid'):
        g = refine(small, poly(sh, spec[key]))
        if key == 'mid' and 'hole' in spec: g &= 1 - refine(small, poly(sh, spec['hole']))
        g &= 1 - poly(sh, spec.get('far', []))
        nearer = g | nearer; masks.insert(0, nearer)
    up = [(cv2.GaussianBlur(cv2.resize(m.astype('f4'), (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), 1.8) > .5).astype('u1') for m in masks]
    if hair := round(spec.get('hair', 0)*w/1440):     # loose strands of hair: taken along with the head, and off the layers behind it
        up = [cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (hair + 1, hair + 1))) for m in up]
    for i in range(4):
        rgb = fill(im, up[i], hair).astype('f4') if i < 3 else im.astype('f4')
        if i == 0: Image.fromarray(rgb.clip(0, 255).astype('u1')).save(OUT/f'{name}-0.webp', quality=80, method=6)
        else: layer(rgb, up[i-1], spec.get('shade', SHADE)).save(OUT/f'{name}-{i}.webp', quality=80, alpha_quality=82, method=6)
    return name

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); S = json.loads((HERE/'scenes.json').read_text()); cv2.setNumThreads(1)
    with ThreadPoolExecutor(4) as ex:
        for n in ex.map(lambda n: cut(n, S[n]), sys.argv[1:] or S): print(n)

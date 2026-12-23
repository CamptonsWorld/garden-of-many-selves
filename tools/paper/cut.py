"""Cut the Garden's own paintings into sheets of paper.

Each scene in scenes.json names an existing painting and rough outlines (in % of the picture) for its
sheets: mid, near, front (and an optional hole through mid). GrabCut moves every outline on to the painted
edge, then each sheet is given a cream paper rim and a soft shadow. No new imagery is made: what a nearer sheet
hides is only filled with the colours beside it, so a small move never shows a gap.

    pip install opencv-contrib-python-headless numpy pillow
    python tools/paper/cut.py [scene ...]        # writes art/paper/<scene>-<0..3>.webp
"""
import json, sys, pathlib
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).parent; ROOT = HERE.parent.parent; OUT = ROOT / 'art/paper'
W = 1280; RIM = 3; CREAM = np.array([246, 233, 204], 'f4'); SEA = np.array([23, 71, 80], 'f4')

def poly(shape, polys):
    h, w = shape; m = np.zeros(shape, 'u1')
    for p in polys: cv2.fillPoly(m, [np.int32([[x*w/100, y*h/100] for x, y in p])], 1)
    return m

def refine(small, rough):
    """Let the painting decide the edge inside a band round the rough outline."""
    if rough.all(): return rough                      # a sheet as big as the picture has no edge to find
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
    pad = cv2.copyMakeBorder(rough, 20, 20, 20, 20, cv2.BORDER_REPLICATE)
    sure = cv2.erode(pad, k)[20:-20, 20:-20]; maybe = cv2.dilate(pad, k)[20:-20, 20:-20]
    m = np.where(rough > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype('u1'); m[sure > 0] = cv2.GC_FGD; m[maybe == 0] = cv2.GC_BGD
    cv2.setRNGSeed(7); cv2.grabCut(small, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    g = ((m == 1) | (m == 3)).astype('f4')
    # a hand with scissors: steady curves, no confetti
    g = (cv2.GaussianBlur(g*.75 + rough*.25, (0, 0), 3.2) > .5).astype('u1')
    for v in (1, 0):
        n, lab, st, _ = cv2.connectedComponentsWithStats((g == v).astype('u1'))
        for i in range(1, n):
            if st[i, 4] < g.size*.004: g[lab == i] = 1 - v
    return g

def fill(img, hidden):
    """Colours from beside the cut, carried under the nearer sheet."""
    h, w = hidden.shape; s = (w//4, h//4)
    small = cv2.inpaint(cv2.resize(img, s, interpolation=cv2.INTER_AREA), cv2.dilate(cv2.resize(hidden, s, interpolation=cv2.INTER_NEAREST), np.ones((5, 5), 'u1')), 6, cv2.INPAINT_TELEA)
    big = cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(cv2.dilate(hidden, np.ones((5, 5), 'u1')).astype('f4'), (0, 0), 1.5)[..., None]
    return img*(1 - a) + big*a

def cut(name, spec):
    im = np.array(Image.open(ROOT / spec.get('src', f'art/{name}.webp')).convert('RGB'))
    h = round(im.shape[0]*W/im.shape[1]); im = cv2.resize(im, (W, h), interpolation=cv2.INTER_AREA)
    sw = 640; small = cv2.resize(im, (sw, round(h*sw/W)), interpolation=cv2.INTER_AREA); sh = small.shape[:2]
    masks, nearer = [], np.zeros(sh, 'u1')
    for key in ('front', 'near', 'mid'):
        g = refine(small, poly(sh, spec[key]))
        if key == 'mid' and 'hole' in spec: g &= 1 - refine(small, poly(sh, spec['hole']))
        nearer = g | nearer; masks.insert(0, nearer)
    up = [(cv2.GaussianBlur(cv2.resize(m.astype('f4'), (W, h), interpolation=cv2.INTER_CUBIC), (0, 0), 1.6)) for m in masks]
    rng = np.random.default_rng(3); fibre = cv2.GaussianBlur(rng.normal(size=(h, W)).astype('f4'), (0, 0), 1.1); fibre = fibre/fibre.std()*2.2
    for i in range(4):
        rgb = im.astype('f4')
        if i < 3: rgb = fill(im, (up[i] > .5).astype('u1')).astype('f4')
        rgb = rgb + fibre[..., None]
        if i == 0:
            Image.fromarray(rgb.clip(0, 255).astype('u1')).save(OUT/f'{name}-0.webp', quality=76, method=6); continue
        hard = (up[i-1] > .5).astype('u1'); dist = cv2.distanceTransform(1 - cv2.copyMakeBorder(hard, 1, 1, 1, 1, cv2.BORDER_REPLICATE), cv2.DIST_L2, 5)[1:-1, 1:-1]
        body = np.clip((up[i-1] - .5)*5 + .5, 0, 1); paper = np.clip(RIM + .5 - dist, 0, 1); paper = np.maximum(paper, body)
        c = rgb*body[..., None] + (CREAM + fibre[..., None]*2)*(1 - body[..., None])
        sha = cv2.warpAffine(cv2.GaussianBlur(paper, (0, 0), 9), np.float32([[1, 0, -5], [0, 1, 8]]), (W, h), borderMode=cv2.BORDER_REPLICATE)*.62
        a = paper + sha*(1 - paper); c = c*(paper/np.maximum(a, 1e-4))[..., None] + np.array([9, 8, 20], 'f4')*(1 - paper/np.maximum(a, 1e-4))[..., None]
        a[a < .02] = 0
        Image.fromarray(np.dstack([c, a*255]).clip(0, 255).astype('u1'), 'RGBA').save(OUT/f'{name}-{i}.webp', quality=78, alpha_quality=80, method=6)
    return name

def cut_map():
    """The painted map as an island of card on a paper sea. Same size and places, so every pin still fits."""
    im = np.array(Image.open(ROOT/'art/world-coastal-map.webp').convert('RGB')); h, w = im.shape[:2]
    H, S, V = cv2.split(cv2.cvtColor(im, cv2.COLOR_RGB2HSV))
    water = (((H > 82) & (H < 112) & (S > 70)) | ((V > 150) & (S < 90) & (H > 60) & (H < 120))).astype('u1')
    for op in (cv2.MORPH_CLOSE, cv2.MORPH_OPEN): water = cv2.morphologyEx(water, op, np.ones((5, 5), 'u1'))
    _, lab, st, _ = cv2.connectedComponentsWithStats(water)
    rim = {i for e in (lab[0], lab[-1], lab[:, 0], lab[:, -1]) for i in np.unique(e) if i and st[i, 4] > 3000}
    land = (~np.isin(lab, list(rim))).astype('u1'); land = (cv2.GaussianBlur(land.astype('f4'), (0, 0), 7) > .5).astype('u1')
    n, lab, st, _ = cv2.connectedComponentsWithStats(land); land = (lab == 1 + st[1:, 4].argmax()).astype('u1')
    out = im.astype('f4'); dist = cv2.distanceTransform(1 - land, cv2.DIST_L2, 5)
    sea = cv2.GaussianBlur(im, (0, 0), 5).astype('f4')*.45 + np.array([24, 74, 84], 'f4')*.55
    for reach, tint in ((74, 1.12), (44, 1.28), (20, 1.5)):           # three torn sheets of shallows
        wob = cv2.GaussianBlur(np.random.default_rng(reach).normal(size=(h, w)).astype('f4'), (0, 0), 24); wob = wob/wob.std()*5
        sheet = (dist + wob < reach).astype('f4'); sh = cv2.warpAffine(cv2.GaussianBlur(sheet, (0, 0), 6), np.float32([[1, 0, -2], [0, 1, 5]]), (w, h))
        sea *= (1 - .3*np.clip(sh - sheet, 0, 1))[..., None]
        e = cv2.GaussianBlur(sheet, (0, 0), .8)[..., None]; sea = sea*(1 - e) + (np.array([24, 74, 84], 'f4')*tint*.6 + sea*.4)*e
    paper = np.clip(4.5 - dist, 0, 1); shade = cv2.warpAffine(cv2.GaussianBlur(paper, (0, 0), 10), np.float32([[1, 0, -5], [0, 1, 10]]), (w, h))*.6
    # the sea runs out to the plain colour the page is painted in (ui/paper.css), so the sheet has no visible end
    yy, xx = np.mgrid[0:h, 0:w].astype('f4'); out_edge = np.clip(np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy])/34, 0, 1)
    sea *= (1 - shade)[..., None]; sea = sea*out_edge[..., None] + SEA*(1 - out_edge[..., None]); body = cv2.GaussianBlur(land.astype('f4'), (0, 0), .8)[..., None]
    out = (sea*(1 - paper[..., None]) + CREAM*paper[..., None])*(1 - body) + out*body
    # it has been folded and carried: three panels across, two down, each catching the light a little differently
    wear = cv2.GaussianBlur(np.random.default_rng(5).normal(size=(h, w)).astype('f4'), (0, 0), 2); wear = np.clip(.75 + wear/wear.std()*.25, 0, 1)
    light = np.ones((h, w), 'f4')
    for pos, size, n in ((xx, w, 3), (yy, h, 2)):
        t = pos/size*n; panel = np.floor(t); light += .11*(t - panel - .5)*np.where(panel % 2, -1, 1)
        for k in range(1, n):
            d = pos - size*k/n; side = 1 if k % 2 else -1
            light += wear*side*(.42*np.exp(-(d/1.4)**2) - .3*np.exp(-((d - 3.2*side)/2.6)**2))
    out *= (1 + (light - 1)*out_edge)[..., None]
    Image.fromarray(out.clip(0, 255).astype('u1')).save(OUT/'map.webp', quality=84, method=6); return 'map'

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); S = json.loads((HERE/'scenes.json').read_text()); cv2.setNumThreads(1)
    todo = sys.argv[1:] or [*S, 'map']
    with ThreadPoolExecutor(4) as ex:
        for n in ex.map(lambda n: cut_map() if n == 'map' else cut(n, S[n]), todo): print(n)

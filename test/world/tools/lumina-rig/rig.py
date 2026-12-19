# Rig Lumina on the game's skeleton (the Universal Animation Library bones the starter man uses),
# so every clip the game already has plays on her unchanged.
#
# The trick: each of her bones rests at B·S, where S is the starter bone's rest orientation and B is the
# shortest turn from the starter bone's direction to hers. Then a clip's local rotations, which give
# the starter's bones world orientations S(t), give hers exactly S(t) too: the clip moves her limbs to
# the same directions, with her own bone lengths, starting from the pose she was sculpted in.
import sys, io, json, numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.spatial import cKDTree
from scipy import sparse
sys.path.insert(0, '.')
import glb
from joints import J

SRC = 'C:/Users/campw/Desktop/garden-of-many-selves/world/figure/starter-man.glb'
sj, sb = glb.load(SRC)
nodes = sj['nodes']
skin = sj['skins'][0]
names = [nodes[i]['name'] for i in skin['joints']]
idx = {n: k for k, n in enumerate(names)}
parent = {}
for i in skin['joints']:
    for c in nodes[i].get('children', []):
        if nodes[c].get('name') in idx: parent[nodes[c]['name']] = nodes[i]['name']
# source world rest (Armature has no transform)
Sq, Sp = {}, {}
def walk(n, pq, pp):
    nd = nodes[skin['joints'][idx[n]]]
    lq = R.from_quat(nd.get('rotation', [0, 0, 0, 1])); lt = np.array(nd.get('translation', [0, 0, 0]))
    Sq[n] = pq * lq; Sp[n] = pp + pq.apply(lt)
    for c in nd.get('children', []):
        cn = nodes[c].get('name')
        if cn in idx: walk(cn, Sq[n], Sp[n])
walk('root', R.identity(), np.zeros(3))

# her joint positions
P = {k: np.array(v, float) for k, v in J.items()}
P['root'] = np.zeros(3)
P['ball_leaf_l'] = P['toe_l']; P['ball_leaf_r'] = P['toe_r']

def arc(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = np.dot(a, b)
    if c < -0.9999: return R.from_rotvec(np.pi * np.array([0, 0, 1.0]))
    s = np.linalg.norm(v)
    if s < 1e-9: return R.identity()
    return R.from_rotvec(v / s * np.arctan2(s, c))

aim = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'Head',
       'Head': 'head_top', 'thigh_l': 'calf_l', 'calf_l': 'foot_l', 'foot_l': 'ball_l', 'ball_l': 'toe_l',
       'thigh_r': 'calf_r', 'calf_r': 'foot_r', 'foot_r': 'ball_r', 'ball_r': 'toe_r'}
for s in 'lr':
    aim.update({f'clavicle_{s}': f'upperarm_{s}', f'upperarm_{s}': f'lowerarm_{s}', f'lowerarm_{s}': f'hand_{s}', f'hand_{s}': f'knuckle_{s}'})
B = {'root': R.identity()}
def bdir(n): return Sq[n].apply([0, 1, 0])   # starter bones point down their local +Y
for n in names:
    if n in aim: B[n] = arc(bdir(n), P[aim[n]] - P[n])
# fingers and leaves: carried with their hand / parent, scaled to her hand
for s in 'lr':
    h = f'hand_{s}'
    k = np.linalg.norm(P[f'knuckle_{s}'] - P[h]) / np.linalg.norm(Sp[f'middle_01_{s}'] - Sp[h])
    for n in names:
        if n.endswith(f'_{s}') and any(n.startswith(f) for f in ('index', 'middle', 'ring', 'pinky', 'thumb')):
            P[n] = P[h] + B[h].apply(Sp[n] - Sp[h]) * k
for n in names:
    if n not in B: B[n] = B[parent[n]]
T = {n: B[n] * Sq[n] for n in names}
T['root'] = Sq['root']

# --- mesh ---
lj, lb = glb.load('lumina-clean.glb')
prim = lj['meshes'][0]['primitives'][0]
POS = glb.acc(lj, lb, prim['attributes']['POSITION']).astype(np.float32)
NOR = glb.acc(lj, lb, prim['attributes']['NORMAL']).astype(np.float32)
UV = glb.acc(lj, lb, prim['attributes']['TEXCOORD_0']).astype(np.float32)
IDX = glb.acc(lj, lb, prim['indices']).ravel().astype(np.uint32)
nv = len(POS)

# --- feet: turned so her soles lie flat when his do ---------------------------------------------------------------
# The sculpt stands mid-stride on a display base: the base took the bottom of both feet with it (each forefoot ends in
# a flat cut on the floor) and both heels are raised, the left one high, as in a push-off. Matching bone directions
# (as for the other bones) left her standing on raised heels with her toes in the ground. Instead each foot turns
# so the line from the bottom of her heel to the bottom of her ball lies flat when his foot does (his feet are flat in
# his rest, and in the idle), and her toes, which lie flat on the floor in the sculpt, stay flat when his do.
def frame(h, up=np.array([0, 1.0, 0])):
    h = h * [1, 0, 1]; h = h / np.linalg.norm(h)
    x = np.cross(up, h)
    return R.from_matrix(np.column_stack([x, up, h])), x
def segd(X, a, b):
    ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(X - (a + t[:, None] * ab), axis=1)
SOLE = {}
for s in 'lr':
    f, bl, tp = P[f'foot_{s}'], P[f'ball_{s}'], P[f'toe_{s}']
    st, _ = frame(Sq[f'foot_{s}'].apply([0, 1, 0]))
    her, x = frame(tp - f)
    h = (tp - f) * [1, 0, 1]; h /= np.linalg.norm(h)
    near = (np.minimum(segd(POS, f, bl), segd(POS, bl, tp)) < 0.07) & (POS[:, 1] < f[1] + 0.02)
    X = POS[near]; u = (X - f) @ h; y = X[:, 1]
    ub = (bl - f) @ h
    yb = y[(u > ub - 0.03) & (u < ub + 0.01)].min()
    heel = (u > -0.07) & (u <= 0.0)
    # the sole line: from the ball's bottom, the steepest line that still passes under every point of the heel
    tilt = float(np.min(np.arctan2(y[heel] - yb, ub - u[heel])))
    sole = R.from_rotvec(x * tilt) * her
    B[f'foot_{s}'] = sole * st.inv()
    # toes: flat on the floor in the sculpt, flat in his rest
    tst, _ = frame(Sq[f'ball_{s}'].apply([0, 1, 0]))
    ther, _ = frame(tp - bl)
    B[f'ball_{s}'] = B[f'ball_leaf_{s}'] = ther * tst.inv()
    # how far below her ankle the sole lies once flat (for the hip height the clips are played at)
    n = sole.apply([0, 1.0, 0])  # the sole's up, in the sculpt
    pts = X[heel | ((u > ub - 0.03) & (u < ub + 0.01))]
    SOLE[s] = float(np.max((f - pts) @ n))
    print(f'foot_{s}: sole tilt {np.degrees(tilt):.1f} deg, sole {SOLE[s]:.3f} m below the ankle')
for n_ in names: T[n_] = B[n_] * Sq[n_]
T['root'] = Sq['root']
# In his rest (and idle) her legs take his directions with her own lengths, from her own hips: where her soles end up
# then, against his floor, is how far the game must lower her hips (figure/man.js reads it from the Armature's extras)
def tpose(n):
    if n == 'pelvis': return P['pelvis']
    q = parent[n]
    return tpose(q) + B[q].inv().apply(P[n] - P[q])
soles = [tpose(f'foot_{s}')[1] - SOLE[s] for s in 'lr']
GROUND = -float(np.mean(soles))
print('soles in his rest at', np.round(soles, 3), '-> hips move', round(GROUND, 3))

# vertex class from the colour map: 0 hair, 1 skin, 2 cloth
from PIL import Image
tex = lj['textures'][lj['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]
img = np.asarray(Image.open(io.BytesIO(glb.image(lj, lb, tex['extensions']['EXT_texture_webp']['source']))).convert('RGB')).astype(np.float32) / 255
Hh, Ww = img.shape[:2]
col = img[np.clip((UV[:, 1] * Hh).astype(int), 0, Hh - 1), np.clip((UV[:, 0] * Ww).astype(int), 0, Ww - 1)]
mx = col.max(1); mn = col.min(1); sat = (mx - mn) / (mx + 1e-5)
hair = (mx > 0.72) & (sat < 0.12) & (POS[:, 1] > 0.9)
skinc = (col[:, 0] > col[:, 1] + 0.04) & (col[:, 0] > col[:, 2]) & (mx > 0.45) & ~hair

# weld seams so weights match across them
key = np.round(POS / 1e-5).astype(np.int64)
_, weld, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
inv = inv.ravel(); nu = len(weld)
UP = POS[weld]
uh = np.zeros(nu, bool); np.logical_or.at(uh, inv, hair)
us = np.zeros(nu, bool); np.logical_or.at(us, inv, skinc)
us &= ~uh

def tipext(a, b, ext):
    d = P[b] - P[a]; return P[b] + d / np.linalg.norm(d) * ext
seg = {
    'pelvis': (np.array([0.037, 0.86, -0.01]), P['spine_01']),
    'spine_01': (P['spine_01'], P['spine_02']), 'spine_02': (P['spine_02'], P['spine_03']),
    'spine_03': (P['spine_03'], P['neck_01']), 'neck_01': (P['neck_01'], P['Head']), 'Head': (P['Head'], P['head_top']),
}
for s in 'lr':
    seg.update({f'clavicle_{s}': (P[f'clavicle_{s}'], P[f'upperarm_{s}']), f'upperarm_{s}': (P[f'upperarm_{s}'], P[f'lowerarm_{s}']),
                f'lowerarm_{s}': (P[f'lowerarm_{s}'], P[f'hand_{s}']), f'hand_{s}': (P[f'hand_{s}'], tipext(f'hand_{s}', f'knuckle_{s}', 0.08)),
                f'thigh_{s}': (P[f'thigh_{s}'], P[f'calf_{s}']), f'calf_{s}': (P[f'calf_{s}'], P[f'foot_{s}']),
                f'foot_{s}': (P[f'foot_{s}'], P[f'ball_{s}']), f'ball_{s}': (P[f'ball_{s}'], P[f'toe_{s}'])})
D = list(seg)
def segdist(X, a, b):
    ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(X - (a + t[:, None] * ab), axis=1)
dist = np.stack([segdist(UP, *seg[n]) for n in D], 1)
W = 1.0 / (dist + 0.012) ** 4
col_of = {n: i for i, n in enumerate(D)}
def allow(mask_rows, names_ok):
    keep = np.zeros(len(D), bool); keep[[col_of[n] for n in names_ok]] = True
    W[np.ix_(mask_rows, ~keep)] = 0
y = UP[:, 1]
arms = [f'{p}_{s}' for s in 'lr' for p in ('clavicle', 'upperarm', 'lowerarm', 'hand')]
legs = [f'{p}_{s}' for s in 'lr' for p in ('thigh', 'calf')]
feet = [f'{p}_{s}' for s in 'lr' for p in ('foot', 'ball')]
# hair rides the head and the upper back, never the arms
allow(uh, ['Head', 'neck_01', 'spine_03', 'spine_02', 'spine_01'])
# the head only takes what is above the collar
W[(y < 1.53), col_of['Head']] = 0
# feet: bare skin low down goes to the foot it is on; the robe's hem never rides a foot
footd = np.min(np.stack([dist[:, col_of[n]] for n in feet], 1), 1)
ug = np.zeros(nu, bool); np.logical_or.at(ug, inv, col[:, 1] > col[:, 0] + 0.015)   # robe-green
low_skin = (us & (y < 0.26)) | ((footd < 0.09) & (y < 0.2) & ~ug)
allow(low_skin, ['calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'])
for n in feet: W[~low_skin, col_of[n]] = 0
# each foot is a piece of the mesh of its own, and all of it follows its own leg: in the sculpt her right heel stands
# by her left toes, and by distance alone its back was given to the left foot (a spike off the heel as they part)
from scipy.sparse import csgraph
tri_ = inv[IDX].reshape(-1, 3)
e_ = np.concatenate([tri_[:, [0, 1]], tri_[:, [1, 2]], tri_[:, [2, 0]]])
e_ = e_[low_skin[e_[:, 0]] & low_skin[e_[:, 1]]]
_, piece = csgraph.connected_components(sparse.coo_matrix((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), shape=(nu, nu)), directed=False)
# (her heel too: a short bone of its own for this, from the ankle back and down to the bottom of the heel)
def heel_d(s_):
    f_ = P[f'foot_{s_}']; h_ = (P[f'toe_{s_}'] - f_) * [1, 0, 1]; h_ /= np.linalg.norm(h_)
    return segdist(UP, f_, np.array([f_[0], 0.02, f_[2]]) - h_ * 0.06)
side_d = {s_: np.minimum(np.min(dist[:, [col_of[f'calf_{s_}'], col_of[f'foot_{s_}'], col_of[f'ball_{s_}']]], 1), heel_d(s_)) for s_ in 'lr'}
near_l = side_d['l'] < side_d['r']
own_l = near_l.copy()
for pc in np.unique(piece[low_skin]):
    m = low_skin & (piece == pc)
    share = near_l[m].mean()
    if m.sum() >= 20 and (share > 0.97 or share < 0.03): own_l[m] = share > 0.5
for s_, mine in (('l', own_l), ('r', ~own_l)):
    for p_ in ('calf', 'foot', 'ball'): W[low_skin & ~mine, col_of[f'{p_}_{s_}']] = 0
# and only the foot itself rides the foot: brown bits of the hem low down read as skin by colour, and hung off a
# foot they stretched between it and the leg
off_foot = (np.minimum(side_d['l'], side_d['r']) > 0.085) | (~us & (y > 0.03) & (np.minimum(side_d['l'], side_d['r']) > 0.045))
for n in feet: W[off_foot, col_of[n]] = 0
print('feet pieces:', [(int(pc), int((low_skin & (piece == pc)).sum())) for pc in np.unique(piece[low_skin]) if (low_skin & (piece == pc)).sum() > 50])
# cloth near an arm follows it, fading out with distance so a sleeve's hanging edge is shared with the body
cloth = ~uh & ~us
cloth &= ~low_skin
# the long tatters that hang from her sleeves, out past the body: they hang from the arm, as a bell sleeve does
off = UP[:, 0] - 0.04
sleeve = {s_: cloth & ((off > 0.24) if s_ == 'l' else (off < -0.24)) & (y > 0.42) & (y < 1.35) for s_ in 'lr'}
for s_ in 'lr':
    allow(sleeve[s_], [f'upperarm_{s_}', f'lowerarm_{s_}', f'clavicle_{s_}', 'spine_03', 'spine_02'])
anysleeve = sleeve['l'] | sleeve['r']
for n in arms:
    d = dist[:, col_of[n]]
    if n.startswith('hand'):
        W[cloth, col_of[n]] = 0   # a sleeve's tatters never ride the hand
    else:
        m = cloth & ~anysleeve
        W[m, col_of[n]] *= np.clip((0.16 - d[m]) / 0.09, 0, 1)
for n in legs:
    W[anysleeve, col_of[n]] = 0
    d = dist[:, col_of[n]]
    W[cloth, col_of[n]] *= np.clip((0.26 - d[cloth]) / 0.16, 0, 1)
# ...but only partly: the far end of a tatter keeps some hold on her back, so a raised arm lifts it and it still hangs
for s_ in 'lr':
    m = sleeve[s_]
    ac = [col_of[f'upperarm_{s_}'], col_of[f'lowerarm_{s_}'], col_of[f'clavicle_{s_}']]
    darm = np.min(dist[:, ac[:2]], 1)
    f = np.clip(1.0 - (darm - 0.08) / 0.5, 0.45, 1.0)
    tot = W[m].sum(1, keepdims=True) + 1e-12
    armw = W[m][:, ac]; armw = armw / (armw.sum(1, keepdims=True) + 1e-12)
    W[m] = 0
    W[np.ix_(m, ac)] = armw * f[m, None]
    W[m, col_of['spine_03']] = (1 - f[m]) * 0.6
    W[m, col_of['spine_02']] = (1 - f[m]) * 0.4
bad = W.sum(1) <= 0
W[bad, col_of['pelvis']] = 1
W /= W.sum(1, keepdims=True)
# a long robe sways with the legs but doesn't wrap them like trousers
legcols = [col_of[n] for n in legs]
lw = W[:, legcols].sum(1)
share = np.where(cloth & (y < 0.9), 0.45, 0.0)
# and is pushed more by the thigh than the swinging shin
for s_ in 'lr':
    cc, tc = col_of[f'calf_{s_}'], col_of[f'thigh_{s_}']
    move = np.where(cloth, W[:, cc] * 0.7, 0); W[:, cc] -= move; W[:, tc] += move
# each bit of robe hangs from one leg only, so the cloth between them isn't torn two ways
lsum = W[:, [col_of['thigh_l'], col_of['calf_l']]].sum(1); rsum = W[:, [col_of['thigh_r'], col_of['calf_r']]].sum(1)
for s_, other in (('l', rsum), ('r', lsum)):
    mine = lsum if s_ == 'l' else rsum
    lose = cloth & (mine < other)
    for p_ in ('thigh', 'calf'):
        cc = col_of[f'{p_}_{s_}']; W[lose, col_of['pelvis']] += W[lose, cc]; W[lose, cc] = 0
W[:, legcols] *= (1 - share)[:, None]
W[:, col_of['pelvis']] += lw * share

# smooth along the mesh (welded), a few passes
tri = inv[IDX].reshape(-1, 3)
e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
A = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nu, nu)).tocsr()
A = ((A + A.T) > 0).astype(np.float32)
deg = np.asarray(A.sum(1)).ravel()
locked = low_skin | (us & (np.min(dist[:, [col_of[n] for n in arms if n.startswith(('lowerarm', 'hand'))]], 1) < 0.05))
for it in range(10):
    Wn = (W + A @ W) / (1 + deg)[:, None]
    W = np.where(locked[:, None], W, Wn)
# re-apply the hard rules after smoothing
W[uh][:, [col_of[n] for n in arms + legs + feet]] = 0
Wt = W.copy()
for n in arms + legs + feet: Wt[uh, col_of[n]] = 0
for n in feet: Wt[~low_skin, col_of[n]] = 0
for s_, mine in (('l', own_l), ('r', ~own_l)):
    for p_ in ('foot', 'ball'): Wt[low_skin & ~mine, col_of[f'{p_}_{s_}']] = 0
for n in feet: Wt[off_foot, col_of[n]] = 0
W = Wt
W /= W.sum(1, keepdims=True)

# --- hair and robe that swing: chains of short bones the game moves with springs ---------------------------------------
# The clips have no bones for her hair or robe, so on their own the long hair rode her back and the robe was split
# between her legs, torn two ways in a stride. Instead each hangs from chains of bones of its own: 12 round the robe
# from her hips to the hem (on the pelvis), and 7 round the back and sides of her head where the hair hangs (on the
# head). The game swings them with springs, gravity and the wind, and her legs, arms, back and head push them aside.
# Each chain bone points down its local +Y to the next (as the clips' bones do); the last joint is a tip with no weight.
from scipy.ndimage import uniform_filter1d
def chain_frame(d, out):
    d = d / np.linalg.norm(d); z = out - d * (out @ d); z /= np.linalg.norm(z)
    return R.from_matrix(np.stack([np.cross(d, z), d, z], 1))
CH = []   # (bone names in order, root parent)
def ring_radii(mask, centre, angs, heights, halfa, halfh, lo, hi):
    X = UP[mask]; dx = X[:, 0] - centre[0]; dz = X[:, 2] - centre[2]
    a = np.degrees(np.arctan2(dx, dz)); r = np.hypot(dx, dz); yy = X[:, 1]
    out = np.full((len(angs), len(heights)), np.nan)
    for i, th in enumerate(angs):
        da = (a - th + 180) % 360 - 180
        for k, h in enumerate(heights):
            m = (np.abs(da) < halfa) & (np.abs(yy - h) < halfh)
            if m.sum() > 8: out[i, k] = np.percentile(r[m], 45)
    # fill gaps from the neighbours round the ring, then smooth round it
    for k in range(len(heights)):
        col = out[:, k]
        if np.isnan(col).all(): col[:] = (lo + hi) / 2
        good = ~np.isnan(col); ii = np.arange(len(col))
        col[~good] = np.interp(ii[~good], ii[good], col[good], period=len(col))
        out[:, k] = np.clip(uniform_filter1d(col, 3, mode='wrap'), lo, hi)
    return out
def add_chain(prefix, k, base, joints, parent_name, centre):
    nm = [f'{prefix}_{k:02d}_{i}' for i in range(len(joints))]
    for i, n_ in enumerate(nm):
        P[n_] = joints[i]
        nxt = joints[i + 1] if i + 1 < len(joints) else joints[i] + (joints[i] - joints[i - 1])
        out_ = np.array([joints[i][0] - centre[0], 0, joints[i][2] - centre[2]])
        T[n_] = chain_frame(nxt - joints[i], out_ if np.linalg.norm(out_) > 1e-6 else np.array([0, 0, 1.0]))
        parent[n_] = parent_name if i == 0 else nm[i - 1]
        names.append(n_); idx[n_] = len(names) - 1
    CH.append(nm)
    return nm

# the robe: 12 chains from the hip line to the hem, each joint on the cloth where it hangs at that height
SK_A = np.arange(0, 360, 30.0); SK_A[SK_A > 180] -= 360
SK_H = np.array([0.92, 0.68, 0.44, 0.20, 0.02])
SC = np.array([P['pelvis'][0], 0, P['pelvis'][2] - 0.02])
skirt = cloth & ~anysleeve & (y < 0.97)
rad = ring_radii(skirt, SC, SK_A, SK_H, 22, 0.07, 0.11, 0.30)
skirt_names = []
for k, th in enumerate(SK_A):
    t_ = np.radians(th)
    js = [np.array([SC[0] + np.sin(t_) * rad[k, i], h, SC[2] + np.cos(t_) * rad[k, i]]) for i, h in enumerate(SK_H)]
    skirt_names.append(add_chain('skirt', k, None, js, 'pelvis', SC))
# the hair: 7 chains round the back and sides of her head, where it hangs below her ears
HC = np.array([P['Head'][0], 0, P['Head'][2] - 0.01])
HR_A = np.array([100.0, 125, 150, 180, -150, -125, -100])
HR_H = np.array([1.62, 1.49, 1.36, 1.22])
hrad = ring_radii(uh, HC, HR_A, HR_H, 16, 0.06, 0.07, 0.30)
hrad[:, 0] = np.minimum(hrad[:, 0], 0.11)
hair_names = []
for k, th in enumerate(HR_A):
    t_ = np.radians(th)
    js = [np.array([HC[0] + np.sin(t_) * hrad[k, i], h, HC[2] + np.cos(t_) * hrad[k, i]]) for i, h in enumerate(HR_H)]
    hair_names.append(add_chain('hair', k, None, js, 'Head', HC))
print('robe chain radii (rows round from the front, columns hip to hem)\n', np.round(rad, 2))
print('hair chain radii (rows her left round the back to her right, columns ear down)\n', np.round(hrad, 2))

def chain_weights(mask, centre, angs, heights, chains, maxgap):
    """Weights of the masked points on the chains: shared by the two chains either side of a point, and along each
    chain by the bone its height falls in, blended between neighbouring bones at their joints."""
    X = UP[mask]; dx = X[:, 0] - centre[0]; dz = X[:, 2] - centre[2]
    a = np.degrees(np.arctan2(dx, dz)); yy = X[:, 1]
    na = len(angs); nb = len(heights) - 1
    order_ = np.argsort(angs); A_ = angs[order_]
    # the chains either side of each point (round the ring; a gap wider than maxgap means "no chain here")
    Wc = np.zeros((len(X), na * nb)); cover = np.zeros(len(X))
    for i in range(len(X)):
        d = (A_ - a[i] + 180) % 360 - 180   # signed angle from the point to each chain
        right = np.where(d >= 0, d, np.inf); left = np.where(d < 0, -d, np.inf)
        r_, l_ = int(np.argmin(right)), int(np.argmin(left))
        dr, dl = right[r_], left[l_]
        pair = []
        if dr + dl <= maxgap * 2 and np.isfinite(dr) and np.isfinite(dl): pair = [(l_, dr / (dr + dl)), (r_, dl / (dr + dl))]
        else:
            m_, dm = (r_, dr) if dr < dl else (l_, dl)
            if dm <= maxgap: pair = [(m_, 1.0)]
        if not pair: continue
        cover[i] = 1
        # where along the chain: s = 0 at the root joint, 1 at the next, ...
        s_ = np.interp(-yy[i], -heights, np.arange(len(heights)))
        bw = np.array([max(0.0, 1 - abs(s_ - (b + 0.5))) for b in range(nb)])
        if s_ < 0.5: bw[0] = 1.0
        if s_ > nb - 0.5: bw[nb - 1] = 1.0
        bw /= bw.sum()
        for c_, cw in pair:
            Wc[i, order_[c_] * nb: order_[c_] * nb + nb] += cw * bw
    return Wc, cover

nbS = len(SK_H) - 1; nbH = len(HR_H) - 1
new_cols = [n_ for nm in skirt_names for n_ in nm[:nbS]] + [n_ for nm in hair_names for n_ in nm[:nbH]]
Wx = np.zeros((nu, len(new_cols)))
Ws, cs = chain_weights(skirt, SC, SK_A, SK_H, skirt_names, 30)
Wh, chv = chain_weights(uh & (y < 1.72), HC, HR_A, HR_H, hair_names, 24)
# the robe: all on the chains below the hips, blended into the body's weights over the hip line
ts = np.clip((0.95 - y[skirt]) / 0.12, 0, 1) * cs
Wx[np.ix_(np.where(skirt)[0], np.arange(Ws.shape[1]))] = Ws * ts[:, None]
W[skirt] *= (1 - ts)[:, None]
# the hair: on the chains below her ears, blended into the head over them
hm = uh & (y < 1.72)
th_ = np.clip((1.72 - y[hm]) / 0.12, 0, 1) * chv
Wx[np.ix_(np.where(hm)[0], Ws.shape[1] + np.arange(Wh.shape[1]))] = Wh * th_[:, None]
W[hm] *= (1 - th_)[:, None]
W = np.concatenate([W, Wx], 1)
D = D + new_cols
col_of = {n_: i for i, n_ in enumerate(D)}
W /= W.sum(1, keepdims=True)
print('robe points on the chains', int((ts > 0.5).sum()), 'of', int(skirt.sum()), '; hair points on the chains', int((th_ > 0.5).sum()), 'of', int(uh.sum()))
# top four
order = np.argsort(-W, 1)[:, :4]
tw = np.take_along_axis(W, order, 1); tw /= tw.sum(1, keepdims=True)
jidx = np.array([idx[D[c]] for c in range(len(D))])[order]
# drop the last scraps of the display base: flat bits on the ground that belong to no foot
vfoot = np.isin(jidx[:, 0], [idx[n] for n in feet])[inv]
t3 = IDX.reshape(-1, 3)
pale = sat < 0.14
scrap = (POS[t3, 1] < 0.02).all(1) & (~vfoot[t3].any(1) | pale[t3].all(1))
print('scrap triangles', scrap.sum())
IDX = t3[~scrap].ravel()
JOINTS = jidx[inv].astype(np.uint8)
WEIGHTS = tw[inv].astype(np.float32)

# --- the soles: where the display base met her feet, the points under each foot still carry the base's grey-white
# stone in the texture (a pale heel when she lifts a foot), and the cut left holes in the soles. Triangles touching
# the stone get points of their own painted with the skin of her own feet (a new point for each, so no triangle
# stretches across the texture from skin to stone), and each hole is closed with a fan from its middle, painted the same.
add = {'p': [], 'n': [], 'uv': [], 'j': [], 'w': []}
def new_points(src_idx, uv_, pos=None, nor=None):
    k = len(POS) + sum(len(x) for x in add['p'])
    add['p'].append((POS[src_idx] if pos is None else pos).astype(np.float32))
    add['n'].append((NOR[src_idx] if nor is None else nor).astype(np.float32))
    add['uv'].append(np.tile(uv_, (len(src_idx), 1)).astype(np.float32))
    add['j'].append(JOINTS[src_idx]); add['w'].append(WEIGHTS[src_idx])
    return np.arange(k, k + len(src_idx))
t3 = IDX.reshape(-1, 3).copy()
fans = []
for s_ in 'lr':
    f_, bl_, tp_ = P[f'foot_{s_}'], P[f'ball_{s_}'], P[f'toe_{s_}']
    sk_ = np.where((jidx[inv][:, 0] == idx[f'foot_{s_}']) & skinc)[0]
    med = np.median(col[sk_], 0); uv_ = UV[sk_[np.argmin(np.linalg.norm(col[sk_] - med, axis=1))]]
    d = np.minimum(segd(POS, f_, bl_), segd(POS, bl_, tp_))
    stone = (d < 0.07) & (POS[:, 1] < 0.15) & (sat < 0.08)
    hit = np.where(stone[IDX.reshape(-1, 3)].any(1))[0]
    for ti in hit: t3[ti] = new_points(IDX.reshape(-1, 3)[ti], uv_)
    # holes: closed loops of open edges, low on the foot
    dW = np.minimum(segd(UP, f_, bl_), segd(UP, bl_, tp_))
    t3w = inv[IDX].reshape(-1, 3)
    Ew = np.sort(np.concatenate([t3w[:, [0, 1]], t3w[:, [1, 2]], t3w[:, [2, 0]]]), axis=1)
    ue, ce = np.unique(Ew, axis=0, return_counts=True)
    be = ue[(ce == 1) & (dW[ue[:, 0]] < 0.07) & (dW[ue[:, 1]] < 0.07)]
    nb = {}
    for a_, b_ in be: nb.setdefault(a_, []).append(b_); nb.setdefault(b_, []).append(a_)
    seen = set(); closed = 0
    for v0 in list(nb):
        if v0 in seen or len(nb[v0]) != 2: continue
        loop = [v0]; prev, cur = None, v0; ok = True
        while True:
            seen.add(cur)
            if len(nb[cur]) != 2: ok = False; break
            nxt = nb[cur][0] if nb[cur][0] != prev else nb[cur][1]
            prev, cur = cur, nxt
            if cur == v0: break
            if cur in seen: ok = False; break
            loop.append(cur)
        if not ok or len(loop) < 3: continue
        L = UP[loop]
        if L[:, 1].max() > 0.06 or np.linalg.norm(L - np.roll(L, 1, 0), axis=1).sum() > 0.35: continue
        orig = np.array([weld[w_] for w_ in loop])
        nrm = NOR[orig].mean(0); nrm /= np.linalg.norm(nrm) + 1e-9
        ring = new_points(orig, uv_, nor=np.tile(nrm, (len(orig), 1)))
        c_ = new_points(orig[:1], uv_, pos=L.mean(0, keepdims=True), nor=nrm[None])[0]
        fan = np.stack([np.full(len(ring), c_), ring, np.roll(ring, -1)], 1)
        tri_n = np.cross(L - L.mean(0), np.roll(L, -1, 0) - L.mean(0)).sum(0)
        if tri_n @ nrm < 0: fan = fan[:, [0, 2, 1]]
        fans.append(fan); closed += 1
    print(f'sole {s_}: {len(hit)} triangles repainted from the base\'s stone to skin, {closed} holes closed')
IDX = np.concatenate([t3.ravel()] + [f.ravel() for f in fans]).astype(np.uint32)
POS = np.concatenate([POS] + add['p']); NOR = np.concatenate([NOR] + add['n']); UV = np.concatenate([UV] + add['uv'])
JOINTS = np.concatenate([JOINTS] + add['j']); WEIGHTS = np.concatenate([WEIGHTS] + add['w'])
# --- tears: where the swinging hair and robe meet what they don't hang from --------------------------------------------
# In the sculpt her robe is one surface with her legs where it lies on them, her right hand lies fused into its side, her
# sleeve tatters hang against it and her hair lies on the robe's collar. Once the chains swing, a triangle with a point
# on each side would stretch into a long strip between them. So where the points of a triangle hang from quite
# different bones and one of them hangs from a chain, the triangle goes with the majority of its points (new copies of
# the odd point, hanging as they do): the surface parts there, as a tattered robe and loose hair would.
nb_all = len(names); first_chain = nb_all - sum(len(c) for c in CH)
Wv = sparse.csr_matrix((WEIGHTS.ravel(), (np.repeat(np.arange(len(POS)), 4), JOINTS.astype(np.int64).ravel())), shape=(len(POS), nb_all))
on_chain = np.asarray(Wv[:, first_chain:].sum(1)).ravel()
t3 = IDX.reshape(-1, 3).copy()
def l1(a, b): return np.asarray(abs(Wv[a] - Wv[b]).sum(1)).ravel()
d01, d12, d20 = l1(t3[:, 0], t3[:, 1]), l1(t3[:, 1], t3[:, 2]), l1(t3[:, 2], t3[:, 0])
TEAR = 1.0
chainy = (on_chain[t3] > 0.25).any(1)
torn = chainy & (np.maximum(np.maximum(d01, d12), d20) > TEAR)
dup = {}
extra_src, extra_w = [], []
for f in np.where(torn)[0]:
    v = t3[f]; dd = {(0, 1): d01[f], (1, 2): d12[f], (0, 2): d20[f]}
    near = [sum(1 for o in range(3) if o != i and dd[tuple(sorted((i, o)))] <= TEAR) for i in range(3)]
    own = int(np.argmax([near[i] + 0.01 * on_chain[v[i]] for i in range(3)]))
    for i in range(3):
        if i == own or dd[tuple(sorted((i, own)))] <= TEAR: continue
        key = (int(v[i]), int(v[own]))
        if key not in dup:
            dup[key] = len(POS) + len(extra_src)
            extra_src.append(key)
        t3[f, i] = dup[key]
if extra_src:
    src_v = np.array([k[0] for k in extra_src]); own_v = np.array([k[1] for k in extra_src])
    POS = np.concatenate([POS, POS[src_v]]); NOR = np.concatenate([NOR, NOR[src_v]]); UV = np.concatenate([UV, UV[src_v]])
    JOINTS = np.concatenate([JOINTS, JOINTS[own_v]]); WEIGHTS = np.concatenate([WEIGHTS, WEIGHTS[own_v]])
IDX = t3.ravel().astype(np.uint32)
print(f'tears: {int(torn.sum())} triangles go with the majority of their points ({len(extra_src)} points copied)')
# --- her legs under the robe -------------------------------------------------------------------------------------------
# The sculpt has no legs inside the robe: where the robe hung over them, the robe's own surface was the leg's shape, and
# only her ankles and feet show. With the robe swinging free of them, a stride would leave her feet hanging below
# nothing. So each leg gets a simple tapered limb of her skin, thigh and calf, on its own bones, inside the robe's
# reach (the robe's chains are kept out of a slightly larger capsule round each, so they show only below its hem).
def tube(a, b, ra, rb, bone_w, uv_, n=14, rings=9, ext=0.03):
    ax = b - a; L = np.linalg.norm(ax); ax /= L
    a2 = a - ax * ext; b2 = b + ax * ext * 0.3
    side = np.cross(ax, [0, 0, 1.0]); side /= np.linalg.norm(side); up_ = np.cross(side, ax)
    pts, nrm, tri_ = [], [], []
    for i in range(rings):
        t_ = i / (rings - 1); c_ = a2 + (b2 - a2) * t_
        r_ = ra + (rb - ra) * t_ + 0.006 * np.sin(np.pi * min(1, t_ * 1.6))   # a little fuller below the knee or hip
        for k in range(n):
            ang = 2 * np.pi * k / n; d_ = side * np.cos(ang) + up_ * np.sin(ang)
            pts.append(c_ + d_ * r_); nrm.append(d_)
    for i in range(rings - 1):
        for k in range(n):
            a0 = i * n + k; a1 = i * n + (k + 1) % n; b0 = a0 + n; b1 = a1 + n
            tri_ += [[a0, b0, a1], [a1, b0, b1]]
    pts = np.array(pts, np.float32); nrm = np.array(nrm, np.float32)
    J4 = np.zeros((len(pts), 4), np.uint8); W4 = np.zeros((len(pts), 4), np.float32)
    for i in range(len(pts)):
        t_ = (i // n) / (rings - 1)
        ws = bone_w(t_)
        for k_, (bn, wv) in enumerate(ws): J4[i, k_] = idx[bn]; W4[i, k_] = wv
    W4 /= W4.sum(1, keepdims=True)
    return pts, nrm, np.array(tri_, np.int64), J4, W4
skin_uv = {}
for s_ in 'lr':
    f_ = P[f'foot_{s_}']; c_ = P[f'calf_{s_}']
    near = (us | (np.linalg.norm(UP - f_, axis=1) < 0.15)) & (UP[:, 1] > f_[1] + 0.04) & (UP[:, 1] < f_[1] + 0.12)
    d_ank = segdist(UP[near], c_, f_)
    r_ank = float(np.clip(np.percentile(d_ank, 30) * 0.9, 0.026, 0.036)) if near.sum() > 10 else 0.032
    # her skin's own colour, from the point of the foot nearest its middle tone
    fv = np.where((np.linalg.norm(POS[:nv] - f_, axis=1) < 0.12) & skinc)[0]
    med = np.median(col[fv], 0); uv_ = UV[fv[np.argmin(np.abs(col[fv] - med).sum(1))]]
    limbs = [
        (P[f'thigh_{s_}'], P[f'calf_{s_}'], 0.072, 0.05, lambda t_, s_=s_: [(f'thigh_{s_}', 1.0)] if t_ > 0.15 else [(f'thigh_{s_}', 0.6), ('pelvis', 0.4)]),
        (P[f'calf_{s_}'], P[f'foot_{s_}'], 0.05, r_ank, lambda t_, s_=s_: [(f'calf_{s_}', 1.0)] if t_ > 0.1 else [(f'calf_{s_}', 0.7), (f'thigh_{s_}', 0.3)]),
    ]
    for a_, b_, ra, rb, bw in limbs:
        pts, nrm, tri_, J4, W4 = tube(np.array(a_, float), np.array(b_, float), ra, rb, bw, uv_)
        base_ = len(POS)
        POS = np.concatenate([POS, pts]); NOR = np.concatenate([NOR, nrm]); UV = np.concatenate([UV, np.tile(uv_, (len(pts), 1)).astype(np.float32)])
        JOINTS = np.concatenate([JOINTS, J4]); WEIGHTS = np.concatenate([WEIGHTS, W4])
        IDX = np.concatenate([IDX, (tri_ + base_).ravel().astype(np.uint32)])
    print(f'leg {s_}: limbs added inside the robe, ankle radius {r_ank:.3f}')
print('verts', nv, 'welded', nu, 'hair', uh.sum(), 'skin', us.sum(), 'unassigned', bad.sum())
for n in D[:len(D) - len(new_cols)]: print(f'  {n:12s} {(W[:, col_of[n]] > 0.5).sum():6d} verts mostly')
np.save('weights_dom.npy', np.array([D[c] for c in order[:, 0]])[inv])

# --- write the rigged GLB ---
w = glb.Writer()
j = w.j
bone_node = {n: 1 + k for k, n in enumerate(names)}
mesh_node = 1 + len(names)
j['nodes'] = [{'name': 'Armature', 'children': [bone_node['root'], mesh_node],
               'extras': {'source': 'Lumina, rigged for the Garden of Many Selves on the Universal Animation Library skeleton',
                          'groundOffset': round(GROUND, 4),
                          'chains': {'robe': skirt_names, 'hair': hair_names}}}]
Tm = {}
for n in names:
    q = T[n]; p = P[n]
    nd = {'name': n}
    if n == 'root':
        lq, lt = q, p
    else:
        pq = T[parent[n]]; pp = P[parent[n]]
        lq = pq.inv() * q; lt = pq.inv().apply(p - pp)
    qa = lq.as_quat()
    if np.abs(qa[:3]).max() > 1e-7: nd['rotation'] = [float(x) for x in qa]
    if np.abs(lt).max() > 1e-7: nd['translation'] = [float(x) for x in lt]
    kids = [bone_node[c] for c in names if parent.get(c) == n]
    if kids: nd['children'] = kids
    j['nodes'].append(nd)
    M = np.eye(4); M[:3, :3] = q.as_matrix(); M[:3, 3] = p; Tm[n] = M
j['nodes'].append({'name': 'Lumina', 'mesh': 0, 'skin': 0})
j['scenes'] = [{'nodes': [0]}]; j['scene'] = 0
ibm = np.stack([np.linalg.inv(Tm[n]).T.astype(np.float32) for n in names])  # column-major
j['skins'] = [{'name': 'Lumina', 'joints': [bone_node[n] for n in names], 'skeleton': bone_node['root'],
               'inverseBindMatrices': w.accessor(ibm.reshape(-1, 16), 'MAT4')}]
attrs = {'POSITION': w.accessor(POS, 'VEC3', 34962, minmax=True), 'NORMAL': w.accessor(NOR, 'VEC3', 34962),
         'TEXCOORD_0': w.accessor(UV, 'VEC2', 34962), 'JOINTS_0': w.accessor(JOINTS, 'VEC4', 34962),
         'WEIGHTS_0': w.accessor(WEIGHTS, 'VEC4', 34962)}
j['meshes'] = [{'name': 'Lumina', 'primitives': [{'attributes': attrs, 'indices': w.accessor(IDX, 'SCALAR', 34963), 'material': 0}]}]
j['images'] = []
for im in lj['images']:
    j['images'].append({'bufferView': w.view(glb.image(lj, lb, lj['images'].index(im))), 'mimeType': im['mimeType'], 'name': im.get('name', '')})
j['textures'] = lj['textures']; j['samplers'] = lj['samplers']; j['materials'] = lj['materials']
j['materials'][0]['name'] = 'Lumina'
j['extensionsUsed'] = lj['extensionsUsed']; j['extensionsRequired'] = lj.get('extensionsRequired', [])
w.save(sys.argv[1] if len(sys.argv) > 1 else 'lumina-rigged.glb')
print('saved')

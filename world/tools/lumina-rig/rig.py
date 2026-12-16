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
W = Wt
W /= W.sum(1, keepdims=True)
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
print('verts', nv, 'welded', nu, 'hair', uh.sum(), 'skin', us.sum(), 'unassigned', bad.sum())
for n in D: print(f'  {n:12s} {(W[:, col_of[n]] > 0.5).sum():6d} verts mostly')
np.save('weights_dom.npy', np.array([D[c] for c in order[:, 0]])[inv])

# --- write the rigged GLB ---
w = glb.Writer()
j = w.j
bone_node = {n: 1 + k for k, n in enumerate(names)}
mesh_node = 1 + len(names)
j['nodes'] = [{'name': 'Armature', 'children': [bone_node['root'], mesh_node],
               'extras': {'source': 'Lumina, rigged for the Garden of Many Selves on the Universal Animation Library skeleton'}}]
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

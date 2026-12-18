# Writes Lumina's bubble figure: the decimated mesh on her own skeleton (copied from lumina.glb), with smaller
# textures; and a clips file with only the clips the bubble plays.
#   python build.py lumina.glb dec.npz starter-man-clips.glb out-figure.glb out-clips.glb
import sys, io, json, numpy as np
from PIL import Image
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import glb
src, dec, clips_src, out_fig, out_clips = sys.argv[1:6]
j, b = glb.load(src)
d = np.load(dec)
P, W, lv, luv = d['P'], d['W'], d['lv'], d['luv']
nt = len(lv) // 3
# a point per (vertex, uv) pair
key = np.concatenate([lv[:, None].astype(np.float64), np.round(luv * 4096)], 1)
uniq, inv = np.unique(key, axis=0, return_inverse=True)
inv = inv.ravel()
vi = uniq[:, 0].astype(int)
POS = P[vi].astype(np.float32)
UV = np.zeros((len(uniq), 2), np.float32); UV[inv] = luv
UV[:, 1] = UV[:, 1]  # glTF and the source share the convention (written straight through)
IDX = inv.reshape(-1, 3)
# smooth normals, shared by every point at the same place (so seams and tears don't show in the light)
tp = POS[IDX]
fn = np.cross(tp[:, 1] - tp[:, 0], tp[:, 2] - tp[:, 0])
pk = np.round(POS * 2000).astype(np.int64)
_, place = np.unique(pk, axis=0, return_inverse=True); place = place.ravel()
acc = np.zeros((place.max() + 1, 3))
for c in range(3): np.add.at(acc, place[IDX[:, c]], fn)
NOR = acc[place]; NOR /= np.maximum(np.linalg.norm(NOR, axis=1, keepdims=True), 1e-12); NOR = NOR.astype(np.float32)
# the four strongest bones of each point
Wv = W[vi]
top = np.argsort(-Wv, 1)[:, :4]
tw = np.take_along_axis(Wv, top, 1)
tw /= np.maximum(tw.sum(1, keepdims=True), 1e-9)
J4 = top.astype(np.uint8)
# weights as bytes (summing to 255 exactly), UVs as 16-bit: both plain glTF, a third of the size
W4 = np.round(tw * 255).astype(np.int32); W4[:, 0] += 255 - W4.sum(1); W4 = W4.astype(np.uint8)
assert UV.min() >= 0 and UV.max() <= 1, (UV.min(), UV.max())
UV16 = np.round(UV * 65535).astype(np.uint16)
print('points', len(POS), 'triangles', nt, 'unweighted', int((Wv.sum(1) < 1e-6).sum()))

w = glb.Writer(); o = w.j
for k in ('nodes', 'scenes', 'scene', 'materials', 'textures', 'samplers', 'extensionsUsed', 'extensionsRequired'):
    if k in j: o[k] = j[k]
ibm = glb.acc(j, b, j['skins'][0]['inverseBindMatrices'])
o['skins'] = [dict(j['skins'][0], inverseBindMatrices=w.accessor(ibm.astype(np.float32), 'MAT4'))]
attrs = {'POSITION': w.accessor(POS, 'VEC3', 34962, minmax=True), 'NORMAL': w.accessor(NOR, 'VEC3', 34962),
         'TEXCOORD_0': w.accessor(UV16, 'VEC2', 34962, normalized=True), 'JOINTS_0': w.accessor(J4, 'VEC4', 34962),
         'WEIGHTS_0': w.accessor(W4, 'VEC4', 34962, normalized=True)}
o['meshes'] = [{'name': 'Lumina', 'primitives': [{'attributes': attrs, 'indices': w.accessor(IDX.ravel().astype(np.uint16 if len(POS) < 65536 else np.uint32), 'SCALAR', 34963), 'material': 0}]}]
mat = j['materials'][0]
size_of = {}
size_of[j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['EXT_texture_webp']['source']] = (1024, 82)
size_of[j['textures'][mat['normalTexture']['index']]['extensions']['EXT_texture_webp']['source']] = (512, 80)
size_of[j['textures'][mat['pbrMetallicRoughness']['metallicRoughnessTexture']['index']]['extensions']['EXT_texture_webp']['source']] = (256, 80)
o['images'] = []
for i, im in enumerate(j['images']):
    pic = Image.open(io.BytesIO(glb.image(j, b, i)))
    s, q = size_of.get(i, (512, 80))
    print('image', i, pic.size, '->', s)
    pic = pic.convert('RGB').resize((s, s), Image.LANCZOS)
    bio = io.BytesIO(); pic.save(bio, 'WEBP', quality=q, method=6)
    o['images'].append({'bufferView': w.view(bio.getvalue()), 'mimeType': 'image/webp', 'name': im.get('name', '')})
o['asset']['generator'] = 'garden lumina bubble'
w.save(out_fig)

# the clips the bubble plays, and nothing else
KEEP = ['TPose', 'Idle', 'Idle_LookAround', 'Idle_Tired', 'Walk', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Turn90_L', 'Turn90_R']
cj, cb = glb.load(clips_src)
w2 = glb.Writer(); o2 = w2.j
o2['nodes'] = cj['nodes']; o2['scenes'] = cj['scenes']; o2['scene'] = cj.get('scene', 0)
remap = {}
def keep(i):
    if i not in remap:
        a = cj['accessors'][i]
        arr = glb.acc(cj, cb, i)
        remap[i] = w2.accessor(arr.astype(np.float32) if arr.dtype != np.float32 else arr, a['type'], minmax=(a.get('min') is not None))
    return remap[i]
o2['animations'] = []
for an in cj['animations']:
    if an['name'] not in KEEP: continue
    o2['animations'].append({'name': an['name'], 'channels': an['channels'],
                             'samplers': [dict(s, input=keep(s['input']), output=keep(s['output'])) for s in an['samplers']]})
w2.save(out_clips)
print('clips', [a['name'] for a in o2['animations']])

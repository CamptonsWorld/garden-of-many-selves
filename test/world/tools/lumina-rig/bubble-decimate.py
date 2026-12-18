# Blender (headless): Lumina's rigged mesh, decimated for the guide bubble, keeping each point's bone weights and UVs.
#   blender -b --factory-startup -P decimate.py -- lumina.glb out.npz 24000
import bpy, bmesh, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glb
src, out, target = sys.argv[sys.argv.index('--') + 1:][:3]
target = int(target)
j, b = glb.load(src)
p = j['meshes'][0]['primitives'][0]; a = p['attributes']
POS = glb.acc(j, b, a['POSITION']); UV = glb.acc(j, b, a['TEXCOORD_0'])
JO = glb.acc(j, b, a['JOINTS_0']).astype(int); WE = glb.acc(j, b, a['WEIGHTS_0'])
IDX = glb.acc(j, b, p['indices']).reshape(-1, 3).astype(int)
nj = len(j['skins'][0]['joints'])
me = bpy.data.meshes.new('L')
me.from_pydata(POS.tolist(), [], IDX.tolist())
me.update()
uvl = me.uv_layers.new(name='UV')
loops_v = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', loops_v)
uvl.data.foreach_set('uv', UV[loops_v].ravel())
ob = bpy.data.objects.new('L', me); bpy.context.scene.collection.objects.link(ob)
groups = [ob.vertex_groups.new(name=f'j{k}') for k in range(nj)]
for k in range(nj):
    for c in range(4):
        sel = np.where((JO[:, c] == k) & (WE[:, c] > 0))[0]
        for v in sel: groups[k].add([int(v)], float(WE[v, c]), 'ADD')
print('tris in', len(IDX))
bpy.context.view_layer.objects.active = ob
m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(IDX); m.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='d')
me = ob.data
print('tris out', len(me.polygons))
nv = len(me.vertices)
P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
W = np.zeros((nv, nj), np.float32)
for v in me.vertices:
    for g in v.groups: W[v.index, g.group] = g.weight
lv = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', lv)
luv = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', luv); luv = luv.reshape(-1, 2)
cn = np.zeros(len(me.loops) * 3); me.corner_normals.foreach_get('vector', cn) if hasattr(me, 'corner_normals') else None
cn = cn.reshape(-1, 3)
tri = np.zeros(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', tri)
ls = np.zeros(len(me.polygons), int); me.polygons.foreach_get('loop_start', ls)
np.savez(out, P=P, W=W, lv=lv, luv=luv, cn=cn, ls=ls)
print('saved', out)

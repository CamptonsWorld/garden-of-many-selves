# Clean LUMINA.glb for the game: drop the display plinth, stand her on the ground at the origin,
# bake the packed UV transform into the UVs, decimate for the web, export a plain GLB.
import bpy, bmesh, sys, numpy as np, math
argv = sys.argv[sys.argv.index('--')+1:]
src, out, target = argv[0], argv[1], int(argv[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me=o.data
# bake mapping nodes into UVs
mat=o.active_material; nt=mat.node_tree
maps=[n for n in nt.nodes if n.type=='MAPPING']
L=np.array(maps[0].inputs['Location'].default_value[:2]); S=np.array(maps[0].inputs['Scale'].default_value[:2]); R=maps[0].inputs['Rotation'].default_value[2]
print('MAP', L, S, R, [tuple(m.inputs['Scale'].default_value[:2]) for m in maps])
uv=me.uv_layers.active.data; a=np.empty(len(uv)*2,np.float32); uv.foreach_get('uv',a); a=a.reshape(-1,2)
a=a*S+L; uv.foreach_set('uv',a.ravel())
print('UV range', a.min(0), a.max(0))
for m in maps:
    m.inputs['Location'].default_value=(0,0,0); m.inputs['Scale'].default_value=(1,1,1)
    # drop node
    inp=m.inputs['Vector'].links[0].from_socket; outl=[l.to_socket for l in m.outputs[0].links]
    for s in outl: nt.links.new(inp, s)
    nt.nodes.remove(m)
# remove plinth
bm=bmesh.new(); bm.from_mesh(me)
cut=-0.9135
dead=[v for v in bm.verts if v.co.z<cut]
bmesh.ops.delete(bm, geom=dead, context='VERTS')
bm.to_mesh(me); bm.free()
co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
z0=co[:,2].min()
# centre on the torso (between z 0.9..1.3 above the soles)
band=co[(co[:,2]-z0>0.9)&(co[:,2]-z0<1.3)]
cx,cy=np.median(band[:,0]),np.median(band[:,1])
co-= [cx,cy,z0]
me.vertices.foreach_set('co',co.ravel()); me.update()
print('HEIGHT', co[:,2].max(), 'centre', cx, cy)
tris=sum(len(p.vertices)-2 for p in me.polygons)
mod=o.modifiers.new('dec','DECIMATE'); mod.ratio=target/tris; mod.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='dec')
print('TRIS after', sum(len(p.vertices)-2 for p in me.polygons), 'verts', len(me.vertices))
bpy.ops.object.shade_smooth()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT')

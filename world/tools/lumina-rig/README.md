# Lumina's rig

How `figure/lumina.glb` was made from the sculpted `LUMINA.glb` (2.3M triangles, no skeleton, standing mid-stride on a display base).

1. `prep.py` (Blender 5.1, headless): removes the base, stands her on the ground at the origin, bakes the packed UV transform into the UVs, decimates to 90k triangles, exports a plain GLB.
   `blender -b --factory-startup -P prep.py -- LUMINA.glb lumina-clean.glb 90000`
2. `joints.py`: her joint positions, read off the mesh and gridded front and side renders.
3. `rig.py` (Python 3 with numpy, scipy, Pillow): builds her skeleton on the starter man's bones (the Universal Animation Library names) and skins her.
   `python rig.py lumina-rigged.glb` (run beside `lumina-clean.glb`; it reads `../../figure/starter-man.glb` by the path at its top)

Each of her bones rests at B·S, where S is the starter bone's rest orientation and B the shortest turn from the starter bone's direction to hers. A clip's local rotations then give her bones exactly the starter's world orientations, so every clip in `starter-man-clips.glb` plays on her unchanged (`figure/man.js` only moves the hip track to her own hip height).

Skinning is by distance to each bone, with rules for what each part may follow: hair rides the head and upper back only; bare feet ride their own foot; the robe sways with one leg per side, more from the thigh than the shin; sleeve tatters hang from the arm but keep some hold on the back; and the result is smoothed along the welded mesh.

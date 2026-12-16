# Lumina's rig

How `figure/lumina.glb` was made from the sculpted `LUMINA.glb` (2.3M triangles, no skeleton, standing mid-stride on a display base).

1. `prep.py` (Blender 5.1, headless): removes the base, stands her on the ground at the origin, bakes the packed UV transform into the UVs, decimates to 90k triangles, exports a plain GLB.
   `blender -b --factory-startup -P prep.py -- LUMINA.glb lumina-clean.glb 90000`
2. `joints.py`: her joint positions, read off the mesh and gridded front and side renders.
3. `rig.py` (Python 3 with numpy, scipy, Pillow): builds her skeleton on the starter man's bones (the Universal Animation Library names) and skins her.
   `python rig.py lumina-rigged.glb` (run beside `lumina-clean.glb`; it reads `../../figure/starter-man.glb` by the path at its top)

Each of her bones rests at B·S, where S is the starter bone's rest orientation and B the shortest turn from the starter bone's direction to hers. A clip's local rotations then give her bones exactly the starter's world orientations, so every clip in `starter-man-clips.glb` plays on her unchanged. `figure/man.js` fits only the hips and the travel: each clip's hip track is moved to sit round her own hips, and it and the clip's travel are scaled to her legs (her hip joints stand at 93% of his), so her stride covers the ground her feet do. The animator measures the spine's bend from the clips' T-pose, not from her sculpted rest.

Skinning is by distance to each bone, with rules for what each part may follow: hair rides the head and upper back only; bare feet ride their own foot; the robe sways with one leg per side, more from the thigh than the shin; sleeve tatters hang from the arm but keep some hold on the back; and the result is smoothed along the welded mesh.

Her feet. The sculpt stands mid-stride on its base: both heels are raised (the left one 5 to 9 cm, pushing off) and cutting the base away sliced the forefeet flat at the floor. So each foot bone is not turned the shortest way to hers but to a flat sole: B[foot] turns the starter's foot so that the line from her ball back along her heel lies level (26° on the left, 10° on the right), and the toe bones are turned the same way, flat. With his feet then flat in his rest and idle, her heels come down and her toes stop digging in. The rig measures how far her soles sit above his floor in his rest pose and writes it to the Armature's extras as `groundOffset` (-0.014 m); `figure/man.js` adds it to the hip track so her soles meet the ground.

What the base left on her soles is cleaned too: triangles under the feet painted with the base's grey stone get copies of their points with her skin's UV, and the small closed holes in each sole are filled. In the game the shader paints anything pale and grey below her shins (as sculpted) with her foot's skin colour, for what is left. Each foot's skin is a piece of the mesh of its own, and every point of it follows only that leg (in the sculpt her right heel stands by her left toes, and by distance alone its back went to the wrong foot); robe points more than a few centimetres from a foot never ride it.


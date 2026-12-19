# The flight clips

The animation in these files is **CC0 1.0** (public domain dedication). It comes from **Mesh2Motion** (by Scott
Petrovic, mesh2motion.org; source github.com/scottpetrovic/mesh2motion-app, the human rig's clips). Its README,
"Licenses": "The art assets (3d models, rigs, animations) are all licensed under CC0."

Only the motion is used. Each clip was baked onto the starter man's skeleton (the one Lumina stands on) at 30 frames
a second and packed (rotations as 16-bit integers, the hips' travel in millimetres) for Flint Engine, and is used
here as Flint packs it.

| File | Mesh2Motion clip | Used for |
| --- | --- | --- |
| `levitate-idle.json` | Levitate Idle | hovering |
| `levitate-entrance.json` | Levitate Entrance | taking off |
| `flying-forward.json` | Flying Forward | gliding, banking, diving |
| `flying-forward-super.json` | Flying Forward Super | flying fast |
| `glide.json` | Glide | climbing |
| `freefall.json` | Freefall | a long fall |
| `jump-land.json`, `land-three-point.json` | Jump_Land, Land_Three_Point | landing after a flight |

`skeleton.json` is the starter man's rest pose (bone names, parents, rest rotations): CC0, as the figure is.

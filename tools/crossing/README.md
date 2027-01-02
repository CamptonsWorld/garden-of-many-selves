# Tools for The Crossing (`world/crossing.html`)

Serve the repository at `127.0.0.1:8123` with a server that answers range requests (films can't be wound back without it), then from this folder:

- `node try-hands.cjs 1280 720` and `node try-hands.cjs 390 844`: presses, drags, holds and keys at every stop, then a whole flight left alone. Each line says ok or FAIL.
- `node stills.cjs out 1280 720 "title,lift:3,space:12,lull:10"`: pictures of a stop at a second. Add `"&calm"` at the end for the calmer flight.
- `python3 score.py`: writes the score again (`world/places/crossing/sound/`). Needs `fluidsynth`, `ffmpeg` and the Ubuntu package `musescore-general-soundfont`.
- `node film-garden.cjs lift 0 1` (and `liftT`, `top`): films the lift-off from the real island. `node film-lull.cjs wide 0 1` (and `tall`): films the way in to Lull; its first
  60 frames are left out, because Lull draws its ground only from nearer. Both write numbered pictures into `fr/`. The films are those, at 30 a second:
  `ffmpeg -framerate 30 -start_number 60 -i fr/wide/%04d.jpg -c:v libx264 -preset slow -crf 27 -maxrate 6M -bufsize 12M -g 30 -pix_fmt yuv420p -movflags +faststart lull.mp4`

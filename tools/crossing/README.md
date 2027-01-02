# Tools for The Crossing (`world/crossing.html`)

Serve the repository at `127.0.0.1:8123` with a server that answers range requests (films can't be wound back without it), then from this folder:

- `node try-hands.cjs 1280 720` and `node try-hands.cjs 390 844`: presses, drags, holds and keys at every stop, then the whole way left alone. Each line says ok or FAIL.
- `node stills.cjs out 1280 720 "title,garden:9,space:12,lull:10"`: pictures of a stop at a second. Add `"&calm"` at the end for the calmer way.
- `python3 score.py`: writes the score again (`world/places/crossing/sound/`). Needs `fluidsynth`, `ffmpeg` and the Ubuntu package `musescore-general-soundfont`.
- `node film-lull.cjs wide 0 1` (and `tall`): films the way in to Lull as numbered pictures in `fr/`. Its first 60 frames are left out, because Lull draws its ground only from nearer. Then:
  `ffmpeg -framerate 30 -start_number 60 -i fr/wide/%04d.jpg -c:v libx264 -preset slow -crf 27 -maxrate 6M -bufsize 12M -g 30 -pix_fmt yuv420p -movflags +faststart lull.mp4`

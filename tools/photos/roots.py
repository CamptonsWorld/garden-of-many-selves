"""The five photographs beside the explainers in roots.html.

python3 tools/photos/roots.py <folder with the five originals, under the names below>

Real stock photographs of other people's work and places, free to use under the Pexels licence
(https://www.pexels.com/license/); the page says they aren't the Garden's, and the credits are in world/CREDITS.md.
Each is cut to 4:3 and toned a little darker towards its edges (tone() in sessions.py). Nothing in it is changed.
  servers.jpg   https://www.pexels.com/photo/server-racks-on-data-center-4508751/                    Brett Sayles
  charcoal.jpg  https://www.pexels.com/photo/backdrop-of-burnt-coal-with-rugged-surface-7138969/     Julia Filirovska
  bee.jpg       https://www.pexels.com/photo/macro-photography-of-bee-on-a-flower-672479/            Ionescu Roxana
  seeds.jpg     https://www.pexels.com/photo/close-up-shot-of-a-person-holding-beans-14251410/        Joice Rivas
  wetland.jpg   https://www.pexels.com/photo/marsh-reed-swamp-photo-11686229/                        Ozartedit
"""
import sys
from pathlib import Path
from PIL import Image
from sessions import H, OUT, W, tone

# name: where the 4:3 cut sits in the original, across and down (0 to 1)
CUTS = {"servers": (0.6, 0.5), "charcoal": (0.5, 0.5), "bee": (0.35, 0.5), "seeds": (0.5, 0.88), "wetland": (0.5, 0.72)}


def main(folder):
    for name, (across, down) in CUTS.items():
        photo = Image.open(Path(folder) / f"{name}.jpg").convert("RGB")
        w = min(photo.width, photo.height * W // H)
        h = w * H // W
        left, top = int((photo.width - w) * across), int((photo.height - h) * down)
        cut = tone(photo.crop((left, top, left + w, top + h)).resize((W, H), Image.LANCZOS), 0.97, 0.76)
        cut.save(OUT / f"{name}.webp", quality=78, method=6)
        cut.resize((W // 2, H // 2), Image.LANCZOS).save(OUT / f"{name}-small.webp", quality=78, method=6)


if __name__ == "__main__":
    main(sys.argv[1])

"""The two photographs beside the sessions, on the home page and in services.html.

python3 tools/photos/sessions.py <folder with the two originals>

Real stock photographs, chosen without faces so that nobody is taken for Dani. Free to use under the Pexels licence
(https://www.pexels.com/license/); the credits are in world/CREDITS.md. Download the originals under these names:
  reading.jpg   https://www.pexels.com/photo/hands-touching-the-tarot-cards-on-the-table-6014324/   Anastasia Shuraeva
  reiki.jpg     https://www.pexels.com/photo/lady-enjoying-massage-from-masseur-in-room-5240738/    Anete Lusina

Each is cut to 4:3 and toned a little darker towards its edges, so it sits in the Garden's night. Nothing in it is changed.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "art" / "photos"
W, H = 1440, 1080
# name: left, top and width of the cut in the original, how bright it stays in the middle and at the corners
CUTS = {
    "reading": ((0, 2150, 4000), 1.0, 0.8),
    "reiki": ((680, 1990, 3336), 0.93, 0.66),
}


def tone(photo, middle, corners):
    y, x = np.mgrid[-1:1:H * 1j, -1:1:W * 1j]
    away = np.clip((np.hypot(x, y) - 0.45) / 0.95, 0, 1) ** 1.5
    light = (middle + (corners - middle) * away)[..., None]
    return Image.fromarray(np.clip(np.asarray(photo) * light + 0.5, 0, 255).astype(np.uint8))


def main(folder):
    OUT.mkdir(parents=True, exist_ok=True)
    for name, ((left, top, width), middle, corners) in CUTS.items():
        photo = Image.open(Path(folder) / f"{name}.jpg").convert("RGB")
        cut = photo.crop((left, top, left + width, top + width * H // W)).resize((W, H), Image.LANCZOS)
        cut = tone(cut, middle, corners)
        cut.save(OUT / f"{name}.webp", quality=80, method=6)
        cut.resize((W // 2, H // 2), Image.LANCZOS).save(OUT / f"{name}-small.webp", quality=80, method=6)


if __name__ == "__main__":
    main(sys.argv[1])

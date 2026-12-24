"""The nine small pictures on the Atlas's dashboard, each a close look at one thing in the Garden's own paintings:
art/book/tiles.webp, three by three in the order of TILES in atlas-sheet.js.

    pip install pillow
    python tools/book/tiles.py
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, "..", "..", "art"); W, H = 340, 170
# painting, then the middle of the picture and its width, as parts of the painting's own width
CLOSE = [
    ("sheets/character-family.webp", .245, .444, .245),      # the kitten in a friend's arms
    None,                                                    # dawn and dusk, side by side
    ("sheets/ch-pool.webp", .195, .418, .34),                # the golden fox by the water
    ("sheets/ch-quests.webp", .330, .408, .48),              # a quill, and a garden rising out of the map
    ("sheets/ch-herbarium.webp", .450, .398, .48),           # a pressed violet and a fern
    ("sheets/ch-plot.webp", .390, .400, .46),                # seedlings under a watering can
    ("world-coastal-map.webp", .660, .270, .52),             # paths, the labyrinth and the falls
    ("grove-room.webp", .330, .290, .60),                    # the mossy bench in the morning light
    ("fox/borrowed-key.webp", .600, .235, .44),              # the fox and the sun key
]


def close(name, x, y, w):
    im = Image.open(os.path.join(ART, name)).convert("RGB"); a = w * im.width; b = a * H / W
    l = min(max(0, x * im.width - a / 2), im.width - a); t = min(max(0, y * im.width - b / 2), im.height - b)
    return im.crop((round(l), round(t), round(l + a), round(t + b))).resize((W, H), Image.LANCZOS)


sheet = Image.new("RGB", (W * 3, H * 3))
for i, c in enumerate(CLOSE):
    if c:
        im = close(*c)
    else:  # the sun stands a quarter of the way across, the moon three quarters
        dawn, dusk = close("sheets/tending-dawn.webp", .420, .078, .21), close("sheets/tending-dusk.webp", .312, .100, .21)
        fade = Image.new("L", (W, H)); fade.putdata([max(0, min(255, round((x + (y - H / 2) * .3 - W / 2) * 6 + 128))) for y in range(H) for x in range(W)])
        im = Image.composite(dusk, dawn, fade)
    sheet.paste(im, (i % 3 * W, i // 3 * H))
p = os.path.join(ART, "book", "tiles.webp"); sheet.save(p, quality=84, method=6); print(sheet.size, os.path.getsize(p) // 1024, "KB")

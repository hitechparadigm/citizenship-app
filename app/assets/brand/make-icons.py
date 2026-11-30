# Renders the app icons and splash image from the brand maple leaf and colours (app/src/brand.json).
# Placeholder artwork until a designed icon exists. Run: python3 app/assets/brand/make-icons.py (needs Pillow).
import json, os
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__)); assets = os.path.dirname(here)
B = json.load(open(os.path.join(assets, "..", "src", "brand.json")))["brand"]
rgb = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
# Same 64x64 leaf as landing/og.py and landing/build.mjs.
right = [(35,10),(40,8),(38,21),(46,13),(48,17),(57,15),(53,26),(60,29),(46,39),(48,44),(34,41.5),(33.3,58)]
LEAF = [(32,2)] + right + [(64-x,y) for x,y in reversed(right)]
SS = 4  # supersample for smooth edges
def leaf(draw, size, scale, fill):
    s = size * scale / 64; o = (size - 64 * s) / 2
    draw.polygon([(o + x*s, o + y*s + s) for x, y in LEAF], fill=fill)
def gradient(size):
    a, b = rgb(B["gradient"]["from"]), rgb(B["gradient"]["to"])
    im = Image.new("RGB", (size, size)); px = im.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    return im
def save(im, name, size):
    im.resize((size, size), Image.LANCZOS).save(os.path.join(assets, name), optimize=True); print("wrote", name)
N = 1024 * SS
# iOS / store icon: full-bleed gradient, white leaf, no transparency.
im = gradient(1024).resize((N, N)); leaf(ImageDraw.Draw(im), N, 0.62, (255, 255, 255)); save(im, "icon.png", 1024)
# Android adaptive icon foreground: transparent, leaf inside the 66% safe zone.
im = Image.new("RGBA", (N, N), (0, 0, 0, 0)); leaf(ImageDraw.Draw(im), N, 0.42, (255, 255, 255, 255)); save(im, "adaptive-icon.png", 1024)
# Android 13+ themed (monochrome) icon: same shape, single colour.
save(im, "adaptive-icon-mono.png", 1024)
# Splash: brand-coloured leaf on transparency (background colour set in app.json).
im = Image.new("RGBA", (N, N), (0, 0, 0, 0)); leaf(ImageDraw.Draw(im), N, 0.8, rgb(B["primary"]) + (255,)); save(im, "splash-icon.png", 1024)

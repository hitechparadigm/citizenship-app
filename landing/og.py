# Renders the 1200x630 social-share images (og-en.png, og-fr.png) into app/public/landing/.
# python3 landing/og.py   (needs Pillow and the Inter Display fonts)
from PIL import Image, ImageDraw, ImageFont
import os
root = os.path.join(os.path.dirname(__file__), "..")
F = "/usr/share/fonts/opentype/inter/InterDisplay-{}.otf"
import json
B = json.load(open(os.path.join(root, "app/src/brand.json")))["brand"]
hexrgb = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
MAPLE, INK, WHITE, SOFT = hexrgb(B["primary"]), (24, 33, 47), (255, 255, 255), hexrgb(B["soft"])
right = [(35,10),(40,8),(38,21),(46,13),(48,17),(57,15),(53,26),(60,29),(46,39),(48,44),(34,41.5),(33.3,58)]
leaf = [(32,2)] + right + [(64-x,y) for x,y in reversed(right)]
T = {
  "en": ("Pass your Canadian\ncitizenship test", "Practice questions based on Discover Canada.\nEnglish or French. 3 free tests, no sign-up."),
  "fr": ("Réussissez votre examen\nde citoyenneté canadienne", "Questions fondées sur Découvrir le Canada.\nFrançais ou anglais. 3 tests gratuits."),
}
for lang, (h, sub) in T.items():
    # pomegranate gradient, lighter top-left to deeper bottom-right
    a, b = hexrgb(B["gradient"]["from"]), hexrgb(B["gradient"]["to"])
    im = Image.new("RGB", (1200, 630)); px = im.load()
    for y in range(630):
        for x in range(0, 1200, 4):
            t = (x / 1200 + y / 630) / 2
            col = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
            for k in range(4): px[x + k, y] = col
    d = ImageDraw.Draw(im)
    s, ox, oy = 7.2, 760, 130
    d.polygon([(ox + x*s, oy + y*s) for x, y in leaf], fill=tuple(min(255, v + 28) for v in hexrgb(B["primary"])))
    d.polygon([(70 + x*0.9, 64 + y*0.9) for x, y in leaf], fill=WHITE)
    d.text((136, 66), "True North Pass · " + ("Citizenship Test Prep" if lang == "en" else "Préparation à l’examen de citoyenneté"), font=ImageFont.truetype(F.format("Medium"), 30), fill=WHITE)
    size = 76 if lang == "en" else 64
    d.multiline_text((70, 190), h, font=ImageFont.truetype(F.format("Black"), size), fill=WHITE, spacing=6)
    d.multiline_text((70, 430), sub, font=ImageFont.truetype(F.format("Medium"), 32), fill=SOFT, spacing=10)
    im.save(os.path.join(root, f"app/public/landing/og-{lang}.png"), optimize=True)
print("ok")

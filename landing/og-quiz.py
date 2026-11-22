# Share images for the "How Canadian are you?" quiz: og-quiz-{en,fr}-{0..10,x}.png (1200x630).
# python3 landing/og-quiz.py   (needs Pillow and the Inter fonts, like og.py)
from PIL import Image, ImageDraw, ImageFont
import os
root = os.path.join(os.path.dirname(__file__), "..")
F = "/usr/share/fonts/opentype/inter/InterDisplay-{}.otf"
MAPLE, WHITE, SOFT, DEEP = (200, 16, 46), (255, 255, 255), (251, 231, 234), (214, 52, 78)
right = [(35,10),(40,8),(38,21),(46,13),(48,17),(57,15),(53,26),(60,29),(46,39),(48,44),(34,41.5),(33.3,58)]
leaf = [(32,2)] + right + [(64-x,y) for x,y in reversed(right)]
TIERS = {
  "en": [(10, "True North Legend"), (8, "Maple Leaf All-Star"), (6, "Honorary Canuck"), (4, "Double-Double in Training"), (0, "Rookie Season")],
  "fr": [(10, "Légende du Grand Nord"), (8, "Étoile de la feuille d’érable"), (6, "Cœur d’érable"), (4, "Double-double en formation"), (0, "Saison recrue")],
}
T = {
  "en": ("How Canadian are you?", "10 questions · about 2 minutes", "Can you beat my score?", "Take the free quiz and share your score."),
  "fr": ("À quel point êtes-vous canadien ?", "10 questions · environ 2 minutes", "Pouvez-vous faire mieux ?", "Faites le quiz gratuit et partagez votre résultat."),
}
font = lambda w, s: ImageFont.truetype(F.format(w), s)
def fit(d, text, weight, size, width):
    while d.textlength(text, font=font(weight, size)) > width and size > 20: size -= 2
    return font(weight, size)
out = os.path.join(root, "app/public/landing")
for lang, (title, meta, beat, cta) in T.items():
    for n in list(range(11)) + ["x"]:
        im = Image.new("RGB", (1200, 630), MAPLE); d = ImageDraw.Draw(im)
        s, ox, oy = 7.2, 760, 130
        d.polygon([(ox + x*s, oy + y*s) for x, y in leaf], fill=DEEP)
        d.polygon([(70 + x*0.9, 60 + y*0.9) for x, y in leaf], fill=WHITE)
        top = "Citizenship Test Prep" if n == "x" else title
        d.text((136, 64), top, font=fit(d, top, "Bold", 34, 900), fill=WHITE)
        if n == "x":
            d.multiline_text((70, 200), title.replace(" êtes", "\nêtes").replace(" Canadian", "\nCanadian"), font=font("Black", 84), fill=WHITE, spacing=4)
            d.text((70, 470), meta, font=font("Medium", 34), fill=SOFT)
            d.text((70, 520), cta, font=font("Medium", 34), fill=SOFT)
        else:
            tier = next(t for m, t in TIERS[lang] if n >= m)
            big = font("Black", 230)
            d.text((62, 150), str(n), font=big, fill=WHITE)
            w = d.textlength(str(n), font=big)
            d.text((62 + w + 10, 290), "/10", font=font("Black", 90), fill=SOFT)
            d.text((70, 420), tier, font=fit(d, tier, "Black", 64, 1060), fill=WHITE)
            d.text((70, 515), beat, font=font("Medium", 36), fill=SOFT)
        im.save(os.path.join(out, f"og-quiz-{lang}-{n}.png"), optimize=True)
print("ok")

# Share images for the "How Canadian are you?" quiz: og-quiz-{en,fr}-{0..10,x}.png (1200x630).
# Each card is laid out in HTML and screenshotted with headless Chrome (fonts: Anton, Archivo Black, Inter,
# Noto Color Emoji). Design: deep night-blue with gold, a gold contour map of Canada, a medallion with the
# rank's mascot, and the score drawn as 10 maple leaves.
#   python3 landing/og-quiz.py
# canada.geo.json: Natural Earth (public domain), via github.com/johan/world.geo.json.
import html, json, math, os, subprocess, tempfile

here = os.path.dirname(__file__)
out = os.path.join(here, "..", "app/public/landing")
CHROME = os.environ.get("CHROME", "google-chrome")
B = json.load(open(os.path.join(here, "..", "app/src/brand.json")))["brand"]

# ── Canada outline → SVG path (Lambert conformal conic, like Statistics Canada maps) ──
def canada_path(w, h):
    polys = json.load(open(os.path.join(here, "canada.geo.json")))["features"][0]["geometry"]["coordinates"]
    p1, p2, l0, f0 = map(math.radians, (49, 77, -96, 49))
    n = math.log(math.cos(p1) / math.cos(p2)) / math.log(math.tan(math.pi/4 + p2/2) / math.tan(math.pi/4 + p1/2))
    F = math.cos(p1) * math.tan(math.pi/4 + p1/2) ** n / n
    rho = lambda p: F / math.tan(math.pi/4 + p/2) ** n
    r0 = rho(f0)
    rings = []
    for poly in polys:
        ring = []
        for lon, lat in poly[0]:
            r = rho(math.radians(lat)); t = n * (math.radians(lon) - l0)
            ring.append((r * math.sin(t), -(r0 - r * math.cos(t))))
        rings.append(ring)
    xs = [x for r in rings for x, _ in r]; ys = [y for r in rings for _, y in r]
    s = min(w / (max(xs) - min(xs)), h / (max(ys) - min(ys)))
    return " ".join("M" + " L".join(f"{(x - min(xs)) * s:.1f},{(y - min(ys)) * s:.1f}" for x, y in r) + "Z" for r in rings)

MAP = canada_path(700, 560)

right = [(35,10),(40,8),(38,21),(46,13),(48,17),(57,15),(53,26),(60,29),(46,39),(48,44),(34,41.5),(33.3,58)]
pts = [(32,2)] + right + [(64-x,y) for x,y in reversed(right)]
LEAF = " ".join(f"{x},{y}" for x, y in pts)
leaf = lambda cls: f'<svg class="{cls}" viewBox="0 0 64 64"><polygon points="{LEAF}"/></svg>'

# min score, title, mascot (emoji)
TIERS = {
  "en": [(10, "True North Legend", "🫎"), (8, "Maple Leaf All-Star", "🏒"), (6, "Honorary Canuck", "🦫"), (4, "Double-Double in Training", "☕"), (0, "Rookie Season", "⛸️")],
  "fr": [(10, "Légende du Grand Nord", "🫎"), (8, "Étoile de la feuille d’érable", "🏒"), (6, "Cœur d’érable", "🦫"), (4, "Double-double en formation", "☕"), (0, "Saison recrue", "⛸️")],
}
T = {
  "en": dict(brand="True North Pass · Citizenship Test Prep", q="How Canadian are you?", head=("How Canadian", "are you?"), beat="Can you beat my score?", meta="10 questions · 2 minutes · free", cta="Take the quiz"),
  "fr": dict(brand="True North Pass · Préparation à l’examen de citoyenneté", q="À quel point êtes-vous canadien ?", head=("À quel point êtes-", "vous canadien ?"), beat="Pouvez-vous faire mieux ?", meta="10 questions · 2 minutes · gratuit", cta="Faites le quiz"),
}

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{position:relative;color:#fff;font-family:Inter,sans-serif;
  background:radial-gradient(ellipse 75% 95% at 80% 45%,#16305A 0%,#0B1C38 55%,#060F20 100%)}
body:after{content:"";position:absolute;inset:14px;border:1.5px solid rgba(255,255,255,.22);border-radius:18px;pointer-events:none}
.map{position:absolute;left:478px;top:38px;width:700px;height:560px;fill:none;stroke-linejoin:round}
.map .glow{stroke:rgba(255,255,255,.05);stroke-width:14}
.map .c3{stroke:rgba(255,255,255,.08);stroke-width:1;transform:translate(-14px,10px)}
.map .c2{stroke:rgba(255,255,255,.16);stroke-width:1;transform:translate(-7px,5px)}
.map .c1{stroke:rgba(255,255,255,.7);stroke-width:1.6;fill:rgba(255,255,255,.035)}
.medal{position:absolute;left:850px;top:160px;width:270px;height:270px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#24467E,#0E2244 70%);
  box-shadow:0 0 0 6px #081830,0 0 0 9px #fff,0 0 0 16px rgba(255,255,255,.12),0 30px 60px rgba(0,0,0,.55);
  display:grid;place-items:center;font-family:'Noto Color Emoji';font-size:140px;line-height:1}
.l{position:absolute;left:68px;top:52px;width:700px}
.q{display:flex;align-items:center;gap:14px;font:800 36px/1 Inter;color:#E6C470}
.q svg{width:40px;height:40px;fill:%(primaryLight)s}
.score{display:flex;align-items:baseline;gap:8px;font-family:Anton;line-height:.86;margin-top:22px}
.score b{font-weight:400;font-size:250px;letter-spacing:-2px;
  background:linear-gradient(180deg,#F6DE97 0%,#D4AF5A 55%,#A9812F 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.score i{font-style:normal;font-size:96px;color:rgba(255,255,255,.45)}
.tier{font-family:'Archivo Black';font-size:50px;line-height:1.05;margin-top:16px;white-space:nowrap;max-width:720px}
.leaves{display:flex;gap:10px;margin-top:22px}
.leaves svg{width:46px;height:46px}
.leaves .on{fill:%(primaryLight)s;filter:drop-shadow(0 0 6px %(primaryLight)s88)}
.leaves .off{fill:none;stroke:rgba(255,255,255,.4);stroke-width:2.6;stroke-linejoin:round}
.cta{position:absolute;left:68px;bottom:50px;display:flex;align-items:center;gap:18px}
.cta span{background:linear-gradient(135deg,%(gfrom)s,%(gto)s);color:#fff;font:800 24px/1 Inter;padding:15px 22px;border-radius:12px}
.cta small{font:600 23px/1 Inter;color:rgba(255,255,255,.78)}
.head{font-family:'Archivo Black';font-size:72px;line-height:1.02;letter-spacing:-.01em;margin-top:34px;max-width:720px}
.meta{font:600 26px/1 Inter;color:#E6C470;margin-top:26px}
"""
_dark = json.load(open(os.path.join(here, "..", "app/src/brand.json")))["dark"]["brand"]
for k, v in {"%(primary)s": B["primary"], "%(primaryLight)s": _dark, "%(gfrom)s": B["gradient"]["from"], "%(gto)s": B["gradient"]["to"]}.items():
    CSS = CSS.replace(k, v)

def card(lang, n):
    t = T[lang]
    if n == "x":
        left = f'''<div class="q">{leaf("")}{html.escape(t["brand"])}</div>
          <div class="head">{html.escape(t["head"][0])}<br>{html.escape(t["head"][1])}</div>
          <div class="leaves" style="margin-top:30px">{"".join(leaf("off") for _ in range(10))}</div>
          <div class="meta">{html.escape(t["meta"])}</div>'''
        mascot, cta, sub = "🍁", t["cta"], ""
    else:
        _, tier, mascot = next(x for x in TIERS[lang] if n >= x[0])
        left = f'''<div class="q">{leaf("")}{html.escape(t["q"])}</div>
          <div class="score"><b>{n}</b><i>/10</i></div>
          <div class="tier" id="tier">{html.escape(tier)}</div>
          <div class="leaves">{"".join(leaf("on" if i < n else "off") for i in range(10))}</div>'''
        cta, sub = t["beat"], t["brand"]
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
      <svg class="map" viewBox="0 0 700 560"><path class="glow" d="{MAP}"/><path class="c3" d="{MAP}"/><path class="c2" d="{MAP}"/><path class="c1" d="{MAP}"/></svg>
      <div class="medal">{mascot}</div>
      <div class="l">{left}</div>
      <div class="cta"><span>{html.escape(cta)}</span><small>{html.escape(sub)}</small></div>
      <script>var e=document.getElementById("tier");if(e){{var s=50;while(e.scrollWidth>720&&s>30){{s-=2;e.style.fontSize=s+"px"}}}}</script>
      </body></html>'''

PASS = {
  "en": dict(q="Practice citizenship test", title="Practice test passed", beat="Practise free", brand=T["en"]["brand"]),
  "fr": dict(q="Examen blanc de citoyenneté", title="Examen blanc réussi", beat="Exercez-vous gratuitement", brand=T["fr"]["brand"]),
}

def pass_card(lang, n):
    t = PASS[lang]
    left = f'''<div class="q">{leaf("")}{html.escape(t["q"])}</div>
      <div class="score"><b>{n}</b><i>/20</i></div>
      <div class="tier">{html.escape(t["title"])} ✓</div>
      <div class="leaves small">{"".join(leaf("on" if i < n else "off") for i in range(20))}</div>'''
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{CSS}.leaves.small{{gap:5px}}.leaves.small svg{{width:31px;height:31px}}</style></head><body>
      <svg class="map" viewBox="0 0 700 560"><path class="glow" d="{MAP}"/><path class="c3" d="{MAP}"/><path class="c2" d="{MAP}"/><path class="c1" d="{MAP}"/></svg>
      <div class="medal">🎓</div>
      <div class="l">{left}</div>
      <div class="cta"><span>{html.escape(t["beat"])}</span><small>{html.escape(t["brand"])}</small></div>
      </body></html>'''

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        for lang in T:
            for n in list(range(11)) + ["x"]:
                src = os.path.join(tmp, f"{lang}-{n}.html")
                open(src, "w").write(card(lang, n))
                dst = os.path.join(out, f"og-quiz-{lang}-{n}.png")
                subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1",
                                "--window-size=1200,630", f"--screenshot={dst}", "file://" + src], check=True, capture_output=True)
            for n in range(15, 21):
                src = os.path.join(tmp, f"pass-{lang}-{n}.html")
                open(src, "w").write(pass_card(lang, n))
                subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1",
                                "--window-size=1200,630", f"--screenshot={os.path.join(out, f'og-pass-{lang}-{n}.png')}", "file://" + src], check=True, capture_output=True)
        # Link previews use a JPEG copy: WhatsApp drops preview images over ~300 KB, and these PNGs are ~500 KB.
        # The PNGs stay for "Save image" (Instagram/Snapchat), where quality matters more than size.
        from PIL import Image
        for f in os.listdir(out):
            if f.startswith(("og-quiz-", "og-pass-")) and f.endswith(".png"):
                Image.open(os.path.join(out, f)).convert("RGB").save(os.path.join(out, f[:-4] + ".jpg"), "JPEG", quality=85, optimize=True, progressive=True)
    print("ok")

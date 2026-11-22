# Share images for the "How Canadian are you?" quiz: og-quiz-{en,fr}-{0..10,x}.png (1200x630).
# Each card is laid out in HTML and screenshotted with headless Chrome (fonts: Anton, Archivo Black, Inter).
#   python3 landing/og-quiz.py
# The score is drawn as a row of 10 maple leaves, filled for each right answer.
import html, os, subprocess, tempfile

root = os.path.join(os.path.dirname(__file__), "..")
out = os.path.join(root, "app/public/landing")
CHROME = os.environ.get("CHROME", "google-chrome")

right = [(35,10),(40,8),(38,21),(46,13),(48,17),(57,15),(53,26),(60,29),(46,39),(48,44),(34,41.5),(33.3,58)]
pts = [(32,2)] + right + [(64-x,y) for x,y in reversed(right)]
LEAF = " ".join(f"{x},{y}" for x, y in pts)
leaf = lambda cls: f'<svg class="{cls}" viewBox="0 0 64 64"><polygon points="{LEAF}"/></svg>'

TIERS = {
  "en": [(10, "True North Legend"), (8, "Maple Leaf All-Star"), (6, "Honorary Canuck"), (4, "Double-Double in Training"), (0, "Rookie Season")],
  "fr": [(10, "Légende du Grand Nord"), (8, "Étoile de la feuille d’érable"), (6, "Cœur d’érable"), (4, "Double-double en formation"), (0, "Saison recrue")],
}
T = {
  "en": dict(title=("How Canadian", "are you?"), beat="Can you beat my score?", meta="10 questions · 2 minutes · free",
             cta="Take the quiz", brand="Citizenship Test Prep", scored="My score"),
  "fr": dict(title=("À quel point", "êtes-vous canadien ?"), beat="Pouvez-vous faire mieux ?", meta="10 questions · 2 minutes · gratuit",
             cta="Faites le quiz", brand="Citizenship Test Prep", scored="Mon résultat"),
}

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{background:#F3F5F6;color:#18212F;font-family:Inter,sans-serif;display:grid;grid-template-columns:1fr 420px}
.l{position:relative;padding:58px 0 0 72px}
.r{position:relative;background:#C8102E;overflow:hidden;padding:56px 44px}
.r .big{position:absolute;width:560px;height:560px;right:-150px;bottom:-170px;fill:#fff;transform:rotate(-12deg)}
.r .t{position:relative;font-family:'Archivo Black';color:#fff;font-size:46px;line-height:1.02;letter-spacing:-.01em}
.r .cta{position:absolute;left:44px;bottom:48px;background:#18212F;color:#fff;font:800 24px/1 Inter;padding:16px 22px;border-radius:12px}
.score{display:flex;align-items:baseline;gap:6px;font-family:Anton;line-height:.86}
.score b{font-weight:400;font-size:300px;color:#18212F;letter-spacing:-2px}
.score i{font-style:normal;font-size:116px;color:#8A93A0}
.tier{font-family:'Archivo Black';color:#C8102E;font-size:54px;line-height:1.05;margin-top:18px;white-space:nowrap;max-width:660px}
.leaves{display:flex;gap:10px;margin-top:26px}
.leaves svg{width:54px;height:54px}
.leaves .on{fill:#C8102E}
.leaves .off{fill:none;stroke:#B9C1CB;stroke-width:2.6;stroke-linejoin:round}
.foot{position:absolute;left:72px;bottom:44px;display:flex;align-items:center;gap:10px;font:600 22px/1 Inter;color:#566070}
.foot svg{width:24px;height:24px;fill:#C8102E}
.head{font-family:'Archivo Black';font-size:92px;line-height:.98;letter-spacing:-.02em;margin-top:20px;max-width:660px}
.meta{font:600 28px/1 Inter;color:#566070;margin-top:30px}
.label{font:700 26px/1 Inter;color:#566070;margin-bottom:6px}
"""

def card(lang, n):
    t = T[lang]
    if n == "x":
        left = f'''<div class="head">{html.escape(t["title"][0])}<br>{html.escape(t["title"][1])}</div>
          <div class="leaves" style="margin-top:34px">{"".join(leaf("off") for _ in range(10))}</div>
'''
        cta = t["cta"]
        right_text = "<br>".join(html.escape(x) for x in t["meta"].split(" · "))
    else:
        tier = next(name for m, name in TIERS[lang] if n >= m)
        left = f'''<div class="score"><b>{n}</b><i>/10</i></div>
          <div class="tier" id="tier">{html.escape(tier)}</div>
          <div class="leaves">{"".join(leaf("on" if i < n else "off") for i in range(10))}</div>'''
        cta = t["beat"]
        right_text = f'{html.escape(t["title"][0])}<br>{html.escape(t["title"][1])}'
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
      <div class="l">{left}<div class="foot">{leaf("")}{html.escape(t["brand"])}</div></div>
      <div class="r">{leaf("big")}<div class="t">{right_text}</div><div class="cta">{html.escape(cta)}</div></div>
      <script>var e=document.getElementById("tier");if(e){{var s=54;while(e.scrollWidth>660&&s>30){{s-=2;e.style.fontSize=s+"px"}}}}</script>
      </body></html>'''

with tempfile.TemporaryDirectory() as tmp:
    for lang in T:
        for n in list(range(11)) + ["x"]:
            src = os.path.join(tmp, f"{lang}-{n}.html")
            open(src, "w").write(card(lang, n))
            dst = os.path.join(out, f"og-quiz-{lang}-{n}.png")
            subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1",
                            "--window-size=1200,630", f"--screenshot={dst}", "file://" + src], check=True, capture_output=True)
print("ok")

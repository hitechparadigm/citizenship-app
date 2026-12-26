// "How Canadian are you?" — a free, shareable 10-question quiz (5 from the study guide, 5 just for fun).
// Pages: /how-canadian/ and /fr/quiz-canadien/, plus one page per score (/how-canadian/7/) whose
// Open Graph tags carry that score's share image, so a shared result previews nicely on Facebook.
import fun from "../content/source/fun.mjs";
import { readFileSync } from "node:fs";
import { legalLinks } from "./legal.mjs";
const BRAND = JSON.parse(readFileSync(new URL("../app/src/brand.json", import.meta.url), "utf8")).brand;

// Canada outline for the result card (Lambert conformal conic, as in og-quiz.py).
// PROJECT(lon, lat) places a point in the same 700×560 frame (used for the Montreal marker on the home page).
export let PROJECT = () => [0, 0];
export const MAP = (() => {
  const polys = JSON.parse(readFileSync(new URL("./canada.geo.json", import.meta.url), "utf8")).features[0].geometry.coordinates;
  const rad = (d) => (d * Math.PI) / 180, [p1, p2, l0, f0] = [49, 77, -96, 49].map(rad);
  const n = Math.log(Math.cos(p1) / Math.cos(p2)) / Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
  const F = (Math.cos(p1) * Math.tan(Math.PI / 4 + p1 / 2) ** n) / n, rho = (p) => F / Math.tan(Math.PI / 4 + p / 2) ** n, r0 = rho(f0);
  const rings = polys.map((poly) => poly[0].map(([lo, la]) => { const r = rho(rad(la)), t = n * (rad(lo) - l0); return [r * Math.sin(t), -(r0 - r * Math.cos(t))]; }));
  const xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), k = Math.min(700 / (Math.max(...xs) - x0), 560 / (Math.max(...ys) - y0));
  PROJECT = (lo, la) => { const r = rho(rad(la)), t = n * (rad(lo) - l0), x = r * Math.sin(t), y = -(r0 - r * Math.cos(t)); return [+((x - x0) * k).toFixed(1), +((y - y0) * k).toFixed(1)]; };
  return rings.map((r) => "M" + r.map(([x, y]) => `${((x - x0) * k).toFixed(1)},${((y - y0) * k).toFixed(1)}`).join("L") + "Z").join("");
})();

export const QUIZ = {
  en: {
    path: "/how-canadian/", nav: "How Canadian are you?",
    title: "How Canadian are you? Free 10-question quiz",
    h1: "How Canadian are you?",
    intro: "10 quick questions: half from the official citizenship study guide, half just for fun. It takes about 2 minutes.",
    eyebrow: "True North Pass · Canadian citizenship test prep",
    aboutH: "What is True North Pass?", aboutP: "A study app for the Canadian citizenship test. Practise with questions based on the official guide, Discover Canada, in English or French, with an explanation after every answer. Three full practice tests are free, no sign-up needed.",
    start: "Start the quiz", next: "Next question",
    pills: ["10 questions", "About 2 minutes", "Free, no sign-up"], ranksH: "Which rank will you get?",
    friendBeat: (n, tier) => `A friend scored ${n}/10 and earned ${tier}. Can you beat it?`,
    inside: [["🍁", "5 from the official guide", "Real citizenship-test topics: rights, history, government, symbols."], ["🏒", "5 just for fun", "Poutine, Timbits, tuques, hockey legends and more, from a bank of over 100."], ["🏆", "A rank to share", "Get your rank and challenge friends on WhatsApp, Facebook or Instagram."]], see: "See my result", of: "of",
    tagGuide: "From the study guide", tagFun: "Just for fun",
    correct: "Correct!", wrong: "Not quite. The answer is",
    youScored: "You scored", again: "Try again", fb: "Share on Facebook", share: "Share…", copy: "Copy link", copied: "Link copied", shareH: "Share your score", saveImg: "Save image", saveHint: "For Instagram or Snapchat: save the image, then post it with the link.",
    friend: "Someone shared a score of __N__/10. Can you beat it?",
    ctaH: "Applying for citizenship?", ctaP: "The real test has 20 questions from Discover Canada, and you need 15 right to pass. Practise for free, with explanations.",
    ctaBtn: "Take a free practice test",
    stripH: "Prepare for the Canadian citizenship test: Premium for {price} (regular {base})", stripP: "Launch offer. All {q} practice questions, timed exams like the real test, lessons and flashcards. Code {c} · until {d}.", stripGo: "Get {p}% off",
    stripH2: "Prepare for the Canadian citizenship test: try Premium free for {n} days", stripP2: "All {q} practice questions, timed exams like the real test, lessons and flashcards. No card needed.", stripTrialGo: "Try it free",
    offer: "Launch offer: Premium for {price} instead of {base} with code {c}.", offerUntil: "Until {d}.", offerBtn: "Get {p}% off Premium",
    trialLine: "New accounts can also try Premium free for {n} days, no card needed.",
    note: "The “just for fun” questions are not on the citizenship test.",
    shareText: (n, tier) => `I scored ${n}/10 on “How Canadian are you?” — ${tier} 🍁`,
    ogDesc: "Take the free 10-question quiz and share your score.",
    tiers: [
      [10, "True North Legend", "A perfect score. You could teach this.", "🫎"],
      [8, "Maple Leaf All-Star", "You know your Canada, eh.", "🏒"],
      [6, "Honorary Canuck", "Solid. Grab a double-double, you’ve earned it.", "🦫"],
      [4, "Double-Double in Training", "Halfway there. One more try?", "☕"],
      [0, "Rookie Season", "Every Canadian starts somewhere.", "⛸️"],
    ],
  },
  fr: {
    path: "/fr/quiz-canadien/", nav: "À quel point êtes-vous canadien ?",
    title: "À quel point êtes-vous canadien ? Quiz gratuit de 10 questions",
    h1: "À quel point êtes-vous canadien ?",
    intro: "10 questions rapides : la moitié tirées du guide officiel d’étude pour la citoyenneté, l’autre moitié juste pour le plaisir. Environ 2 minutes.",
    eyebrow: "True North Pass · Préparation à l’examen de citoyenneté",
    aboutH: "Qu’est-ce que True North Pass ?", aboutP: "Une application pour préparer l’examen de citoyenneté canadienne. Exercez-vous avec des questions fondées sur le guide officiel, Découvrir le Canada, en français ou en anglais, avec une explication après chaque réponse. Trois examens blancs complets sont gratuits, sans inscription.",
    start: "Commencer le quiz", next: "Question suivante",
    pills: ["10 questions", "Environ 2 minutes", "Gratuit, sans inscription"], ranksH: "Quel rang obtiendrez-vous ?",
    friendBeat: (n, tier) => `Un ami a obtenu ${n}/10 et le rang « ${tier} ». Pouvez-vous faire mieux ?`,
    inside: [["🍁", "5 tirées du guide officiel", "Les sujets du vrai examen : droits, histoire, gouvernement, symboles."], ["🏒", "5 pour le plaisir", "La poutine, les Timbits, les tuques, les légendes du hockey et plus, parmi plus de 100 questions."], ["🏆", "Un rang à partager", "Obtenez votre rang et défiez vos amis sur WhatsApp, Facebook ou Instagram."]], see: "Voir mon résultat", of: "sur",
    tagGuide: "Tirée du guide d’étude", tagFun: "Pour le plaisir",
    correct: "Bonne réponse !", wrong: "Pas tout à fait. La réponse :",
    youScored: "Votre résultat", again: "Recommencer", fb: "Partager sur Facebook", share: "Partager…", copy: "Copier le lien", copied: "Lien copié", shareH: "Partagez votre résultat", saveImg: "Enregistrer l’image", saveHint: "Pour Instagram ou Snapchat : enregistrez l’image, puis publiez-la avec le lien.",
    friend: "Quelqu’un a obtenu __N__/10. Pouvez-vous faire mieux ?",
    ctaH: "Vous demandez la citoyenneté ?", ctaP: "Le vrai examen compte 20 questions tirées de Découvrir le Canada, et il faut 15 bonnes réponses pour réussir. Exercez-vous gratuitement, avec explications.",
    ctaBtn: "Faire un test gratuit",
    stripH: "Préparez l’examen de citoyenneté canadienne : Premium à {price} (au lieu de {base})", stripP: "Offre de lancement. Les {q} questions d’entraînement, des examens chronométrés comme le vrai, des leçons et des cartes mémoire. Code {c} · jusqu’au {d}.", stripGo: "{p} % de rabais",
    stripH2: "Préparez l’examen de citoyenneté canadienne : essayez Premium gratuitement pendant {n} jours", stripP2: "Les {q} questions d’entraînement, des examens chronométrés comme le vrai, des leçons et des cartes mémoire. Sans carte.", stripTrialGo: "Essayer gratuitement",
    offer: "Offre de lancement : Premium à {price} au lieu de {base} avec le code {c}.", offerUntil: "Jusqu’au {d}.", offerBtn: "Obtenir {p} % de rabais",
    trialLine: "Les nouveaux comptes peuvent aussi essayer Premium gratuitement pendant {n} jours, sans carte.",
    note: "Les questions « pour le plaisir » ne font pas partie de l’examen de citoyenneté.",
    shareText: (n, tier) => `J’ai obtenu ${n}/10 au quiz « À quel point êtes-vous canadien ? » : ${tier} 🍁`,
    ogDesc: "Faites le quiz gratuit de 10 questions et partagez votre résultat.",
    tiers: [
      [10, "Légende du Grand Nord", "Un sans-faute. Vous pourriez donner le cours.", "🫎"],
      [8, "Étoile de la feuille d’érable", "Vous connaissez votre Canada sur le bout des doigts.", "🏒"],
      [6, "Cœur d’érable", "Solide ! Vous méritez bien un double-double.", "🦫"],
      [4, "Double-double en formation", "À mi-chemin. On réessaie ?", "☕"],
      [0, "Saison recrue", "Tout le monde commence quelque part.", "⛸️"],
    ],
  },
};

export const tierFor = (lang, n) => QUIZ[lang].tiers.find(([min]) => n >= min);

export function quizPages({ S, CSS, esc, leaf, appUrl, apiUrl, free, GUIDE }) {
  const guide = free.questions.filter((q) => !q.type && q.options.length === 4);
  const data = (lang) => ({
    fun: fun.map(([pe, pf, opts, [fe, ff]]) => ({ p: lang === "fr" ? pf : pe, a: opts.map(([e, f]) => (lang === "fr" ? f : e)), f: lang === "fr" ? ff : fe })),
    guide: guide.map((q) => ({ p: q.prompt[lang], a: [q.options[q.correct][lang], ...q.options.filter((_, i) => i !== q.correct).map((o) => o[lang])], f: q.explanation?.[lang] ?? "" })),
  });

  const page = (lang, score) => {
    const t = S[lang], q = QUIZ[lang], other = QUIZ[t.other];
    const base = appUrl + q.path;
    const url = score == null ? base : `${base}${score}/`;
    const tier = score == null ? null : tierFor(lang, score);
    const ogTitle = score == null ? q.title : q.shareText(score, tier[1]);
    const ogImg = `${appUrl}/landing/og-quiz-${lang}-${score ?? "x"}.jpg`;
    const appHref = `/?app=1&lang=${lang}&src=quiz`;
    const T = { ...q, shareText: undefined, tiers: q.tiers, base, lang, api: apiUrl, nq: free.counts?.questions ?? free.questions.length, img: `/landing/og-quiz-${lang}-__N__.png` };
    return `<!doctype html>
<html lang="${t.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(ogTitle)}</title>
<meta name="description" content="${esc(q.intro)}">
<link rel="canonical" href="${base}">
<link rel="alternate" hreflang="en-CA" href="${appUrl}${QUIZ.en.path}">
<link rel="alternate" hreflang="fr-CA" href="${appUrl}${QUIZ.fr.path}">
${score == null ? "" : '<meta name="robots" content="noindex,follow">'}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(q.ogDesc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg"><meta property="og:image:alt" content="${esc(ogTitle)}">
<meta property="og:locale" content="${t.locale.replace("-", "_")}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#08111F">
<link rel="icon" href="/favicon.ico">
<link rel="preload" href="/landing/fonts/dmsans.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/landing/fonts/archivoblack.woff" as="font" type="font/woff" crossorigin>
<style>${CSS}
.qz{max-width:640px;margin:0 auto;padding:16px 0 72px}
.qz section{padding:0}
.qz h1{font-size:clamp(38px,6vw,64px);margin-bottom:16px}
.qz .lede{margin-bottom:28px}
.friend{background:var(--paper);border-left:4px solid var(--maple);border-radius:10px;padding:14px 16px;margin:0 0 24px;font-weight:700}
.bar{height:6px;background:var(--frost);border-radius:6px;overflow:hidden;margin:0 0 18px}
.bar i{display:block;height:100%;background:var(--maple);transition:width .3s}
.meta{display:flex;justify-content:space-between;gap:12px;font-size:15px;color:var(--slate);margin:0 0 10px}
.tag{font-weight:700;color:var(--ink)}
.tag.fun{color:var(--gold)}
.fb{min-height:0}
.fact{display:block;margin-top:6px;color:var(--slate)}
.actions{margin-top:20px;display:flex;gap:10px;flex-wrap:wrap}
/* result card: same night-blue design as the share images */
.rc{position:relative;overflow:hidden;border-radius:22px;padding:30px 32px 32px;margin:8px 0 20px;color:#fff;min-height:300px;
  background:radial-gradient(ellipse 75% 95% at 80% 45%,#16305A 0%,#0B1C38 55%,#060F20 100%);box-shadow:0 28px 56px -28px rgba(6,15,32,.7)}
.rc:after{content:"";position:absolute;inset:10px;border:1.5px solid rgba(255,255,255,.18);border-radius:15px;pointer-events:none}
.rc .map{position:absolute;right:-30px;top:6px;width:460px;height:368px;fill:rgba(255,255,255,.035);stroke:rgba(255,255,255,.55);stroke-width:1.4;stroke-linejoin:round}
.rc .medal{position:absolute;right:42px;top:50%;margin-top:-72px;width:144px;height:144px;border-radius:50%;display:grid;place-items:center;font-size:72px;line-height:1;
  background:radial-gradient(circle at 35% 30%,#24467E,#0E2244 70%);box-shadow:0 0 0 5px #081830,0 0 0 8px #fff,0 0 0 14px rgba(255,255,255,.12),0 24px 48px rgba(0,0,0,.5)}
.rc .body{position:relative;max-width:62%}
.rc .lbl{display:flex;align-items:flex-start;gap:8px;line-height:1.35;margin:0;font-weight:800;color:#E6C470}
.rc .lbl svg{width:20px;height:20px;flex-shrink:0;margin-top:1px;color:#E8506A}
.score{font-weight:900;font-size:clamp(84px,14vw,132px);line-height:.95;letter-spacing:-.04em;margin:8px 0 4px;
  background:linear-gradient(180deg,#F6DE97 0%,#D4AF5A 55%,#A9812F 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.score small{font-size:.38em;letter-spacing:0;-webkit-text-fill-color:rgba(255,255,255,.5)}
.tier{font-size:clamp(26px,3.6vw,36px);font-weight:900;letter-spacing:-.02em;margin:0 0 6px;color:#fff}
.rc .blurb{margin:0 0 16px;color:rgba(255,255,255,.82);font-size:18px}
.leaves{display:flex;gap:6px;flex-wrap:wrap}
.leaves svg{width:30px;height:30px}
.leaves .on{fill:#E8506A;filter:drop-shadow(0 0 5px rgba(232,80,106,.6));animation:pop .35s both}
.leaves .off{fill:none;stroke:rgba(255,255,255,.4);stroke-width:2.6;stroke-linejoin:round}
@keyframes pop{from{transform:scale(.2);opacity:0}to{transform:scale(1);opacity:1}}
.confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.confetti i{position:absolute;top:-12px;width:10px;height:10px;animation:fall 1.8s ease-in forwards}
@keyframes fall{to{transform:translateY(360px) rotate(540deg);opacity:0}}
@media (max-width:640px){.rc{padding:24px 22px 26px}.rc .body{max-width:none}.rc .medal{width:88px;height:88px;font-size:44px;right:18px;top:24px;margin-top:0}.rc .map{width:340px;height:272px;right:-90px;opacity:.6}.score{margin-top:18px}}
@media (prefers-reduced-motion:reduce){.leaves .on{animation:none}.confetti{display:none}}
.shareh{font-size:20px;margin:4px 0 10px}
.qz:has(#intro:not([hidden])){max-width:1040px}
.friend{display:flex;align-items:center;gap:12px;font-size:17px}
.friend .fm{font-size:30px;line-height:1}
.hero-q{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.9fr);gap:28px;align-items:center;padding:40px}
.hero-q .map{right:auto;left:30%;width:640px;height:512px;top:-20px;opacity:.75}
.hero-q h1{color:#fff;font-size:clamp(40px,6vw,64px);margin:10px 0 12px}
.hero-q .blurb{font-size:19px;max-width:30em}
.hq-text,.ranks{position:relative}
.pills{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0 0 24px;padding:0}
.pills li{padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);font-weight:600;font-size:14px}
.btn.big{min-height:56px;padding:0 30px;font-size:19px;box-shadow:0 10px 24px -10px rgba(232,80,106,.8)}
.ranks{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:18px 18px 10px;backdrop-filter:blur(2px)}
.ranksh{margin:0 0 10px;font-weight:800;color:#E6C470}
.ranks ol{list-style:none;margin:0;padding:0}
.ranks li{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid rgba(255,255,255,.1)}
.ranks li:first-child{border-top:0}
.ranks .rm{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:22px;background:radial-gradient(circle at 35% 30%,#24467E,#0E2244 70%);box-shadow:0 0 0 2px #fff}
.ranks .rn{flex:1;font-weight:700}
.ranks .rs{color:#E6C470;font-weight:800;font-variant-numeric:tabular-nums}
.inside{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:8px 0 16px}
.inside div{background:var(--paper);border-radius:16px;padding:18px;box-shadow:0 1px 0 var(--frost)}
.inside span{font-size:28px}
.inside h2{font-size:18px;margin:8px 0 4px}
.inside p{margin:0;color:var(--slate);font-size:15px}
@media (max-width:760px){.hero-q{grid-template-columns:1fr;padding:26px 22px}.hero-q .map{left:10%;width:480px;height:384px}.inside{grid-template-columns:1fr}}
.actions.share{margin-top:0}
.btn.sb{color:#fff;background:#1B1B1F}
.btn.sb.s-fb{background:#1877F2}.btn.sb.s-wa{background:#128C4A}.btn.sb.s-tg{background:#1F7DB8}.btn.sb.s-x{background:#000}
.btn.sb:hover{filter:brightness(.92)}
@media (max-width:640px){.leaves svg{width:24px;height:24px}.leaves{gap:4px}}
.cta{margin-top:40px;padding:26px;background:var(--paper);border-radius:20px;box-shadow:0 1px 0 var(--frost)}
.cta h2{margin:0 0 6px;font-size:24px;letter-spacing:-.01em}
.cta p{margin:0 0 18px;color:var(--slate)}
.offer{margin-top:22px;padding-top:18px;border-top:1px dashed var(--frost)}
.ostrip{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0 20px;padding:14px 18px;border-radius:14px;background:#FFF4D6;border:1px solid #E9C46A;color:#3D2B05;text-decoration:none;font-weight:600;line-height:1.35}
.ostrip .oi{font-size:24px;align-self:flex-start}.ostrip .ot{flex:1;min-width:220px;display:flex;flex-direction:column;gap:3px}
.ostrip .ot b{font-size:17px;font-weight:800}.ostrip .ot small{font-size:14px;font-weight:500;color:#5A4410}
.ostrip .go{white-space:nowrap;background:var(--maple);color:#fff;border-radius:999px;padding:9px 18px;font-weight:800}
.ostrip:hover .go,.ostrip:focus-visible .go{filter:brightness(1.1)}
.offer p{margin:0 0 12px;color:var(--ink);font-weight:600}
.small-note{font-size:14px;color:var(--slate);margin-top:20px}
[hidden]{display:none!important}
@media (prefers-reduced-motion:reduce){.bar i{transition:none}}
</style>
</head>
<body>
<header><div class="wrap">
  <a class="brand" href="${t.path}">${leaf}<span class="bt"><b>${t.brand}</b><small>${t.tagShort ?? t.tag}</small></span></a>
  <nav><a class="lang" href="${other.path}" hreflang="${t.other}" lang="${t.other}">${t.otherName}</a><a class="btn small" href="${appHref}">${t.open}</a></nav>
</div></header>
<main id="main"><div class="wrap"><div class="qz">
  <section id="intro">
    ${score == null ? "" : `<p class="friend"><span class="fm" aria-hidden="true">${tierFor(lang, score)[3]}</span>${esc(q.friendBeat(score, tierFor(lang, score)[1]))}</p>`}
    <div class="rc hero-q">
      <svg class="map" viewBox="0 0 700 560" aria-hidden="true"><path d="${MAP}"></path></svg>
      <div class="hq-text">
        <p class="lbl">${leaf}${esc(q.eyebrow)}</p>
        <h1>${esc(q.h1)}</h1>
        <p class="blurb">${esc(q.intro)}</p>
        <ul class="pills">${q.pills.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <button class="btn big" id="start" type="button">${esc(q.start)}</button>
      </div>
      <div class="ranks" aria-labelledby="ranksh">
        <p class="ranksh" id="ranksh">${esc(q.ranksH)}</p>
        <ol>${q.tiers.map(([min, name, , em], i, a) => `<li><span class="rm" aria-hidden="true">${em}</span><span class="rn">${esc(name)}</span><span class="rs">${i === 0 ? "10/10" : `${min}–${a[i - 1][0] - 1}`}</span></li>`).join("")}</ol>
      </div>
    </div>
    <div class="inside">${q.inside.map(([em, h, p]) => `<div><span aria-hidden="true">${em}</span><h2>${esc(h)}</h2><p>${esc(p)}</p></div>`).join("")}</div>
    <div class="cta about"><h2>${esc(q.aboutH)}</h2><p>${esc(q.aboutP)}</p><a class="btn" href="${appHref}">${esc(q.ctaBtn)}</a></div>
    <p class="small-note">${esc(q.note)}</p>
  </section>

  <section id="play" hidden aria-live="polite">
    <div class="bar"><i id="bar" style="width:0"></i></div>
    <p class="meta"><span id="count"></span><span class="tag" id="tag"></span></p>
    <div class="slip"><div class="slip-body">
      <p class="q" id="q"></p>
      <ol class="opts" id="opts"></ol>
      <p class="fb" id="fb"></p>
      <div class="actions"><button class="btn" id="next" type="button" hidden></button></div>
    </div></div>
  </section>

  <section id="done" hidden>
    <div class="rc" id="rc" role="group" aria-label="${esc(q.youScored)}">
      <svg class="map" viewBox="0 0 700 560" aria-hidden="true"><path d="${MAP}"></path></svg>
      <div class="medal" id="medal" aria-hidden="true"></div>
      <div class="body">
        <p class="lbl">${leaf}${esc(q.h1)}</p>
        <p class="score" id="score"></p>
        <p class="tier" id="tier"></p>
        <p class="blurb" id="blurb"></p>
        <div class="leaves" id="leaves" role="img"></div>
      </div>
      <div class="confetti" id="confetti" aria-hidden="true"></div>
    </div>
    <a class="ostrip" id="ostrip" hidden><span class="oi" aria-hidden="true">🎁</span><span class="ot"><b id="ostripH"></b><small id="ostripP"></small></span><span class="go" id="ostripGo"></span></a>
    <h2 class="shareh">${esc(q.shareH)}</h2>
    <div class="actions share">
      <button class="btn" id="nativeShare" type="button" hidden>${esc(q.share)}</button>
      <a class="btn sb s-fb" id="fbShare" target="_blank" rel="noopener">Facebook</a>
      <a class="btn sb s-wa" id="waShare" target="_blank" rel="noopener">WhatsApp</a>
      <a class="btn sb s-tg" id="tgShare" target="_blank" rel="noopener">Telegram</a>
      <a class="btn sb s-x" id="xShare" target="_blank" rel="noopener">X</a>
      <button class="btn quiet" id="copy" type="button">${esc(q.copy)}</button>
      <a class="btn quiet" id="saveImg" download>${esc(q.saveImg)}</a>
    </div>
    <p class="small-note" style="margin-top:8px">${esc(q.saveHint)}</p>
    <div class="actions"><button class="btn quiet" id="again" type="button">${esc(q.again)}</button></div>
    <div class="cta"><h2>${esc(q.ctaH)}</h2><p>${esc(q.ctaP)}</p><a class="btn" href="${appHref}">${esc(q.ctaBtn)}</a>
      <div class="offer" id="offer" hidden><p id="offerTxt"></p><a class="btn quiet" id="offerBtn"></a></div></div>
    <p class="small-note">${esc(q.note)}</p>
  </section>
</div></div></main>
<footer><div class="wrap"><p>© ${new Date().getFullYear()} ${t.brand}. ${t.foot}</p>
  <nav><a href="${t.path}">${t.home}</a><a href="${t.qaPath}">${t.qaNav}</a>${legalLinks(lang)}<a href="${GUIDE[lang]}" rel="noopener">${t.guide}</a></nav></div></footer>
<script>
(function(){
  var D=${JSON.stringify(data(lang))}, T=${JSON.stringify(T)}, SHARE=${JSON.stringify(Object.fromEntries(Array.from({ length: 11 }, (_, n) => [n, q.shareText(n, tierFor(lang, n)[1])])))};
  var L="ABCD", $=function(id){return document.getElementById(id)}, LEAF=${JSON.stringify(leaf.replace(' aria-hidden="true"', '').replace(' fill="currentColor"', ''))};
  var esc=function(s){var d=document.createElement("div");d.textContent=s;return d.innerHTML};
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var x=a[i];a[i]=a[j];a[j]=x}return a}
  var qs=[], k=0, right=0, cur=null, order=[];
  function begin(){
    var g=shuffle(D.guide).slice(0,5), f=shuffle(D.fun).slice(0,5);
    qs=[];for(var i=0;i<5;i++){qs.push({q:g[i],fun:false});qs.push({q:f[i],fun:true})}
    k=0;right=0;$("intro").hidden=true;$("done").hidden=true;$("play").hidden=false;show();
  }
  function show(){
    cur=qs[k];order=shuffle([0,1,2,3]);
    $("bar").style.width=(k*10)+"%";
    $("count").textContent=(k+1)+" "+T.of+" 10";
    $("tag").textContent=cur.fun?T.tagFun:T.tagGuide;$("tag").className="tag"+(cur.fun?" fun":"");
    $("q").textContent=cur.q.p;$("fb").innerHTML="";$("next").hidden=true;
    $("opts").innerHTML=order.map(function(o,i){return '<li><button class="opt" type="button" data-o="'+o+'"><span class="k">'+L[i]+'</span><span>'+esc(cur.q.a[o])+'</span></button></li>'}).join("");
    [].forEach.call($("opts").querySelectorAll(".opt"),function(b){b.onclick=function(){answer(+b.dataset.o)}});
    var b=$("opts").querySelector(".opt");if(b&&k>0)b.focus();
  }
  function answer(o){
    var ok=o===0;if(ok)right++;
    [].forEach.call($("opts").querySelectorAll(".opt"),function(b){b.disabled=true;var x=+b.dataset.o;if(x===0)b.classList.add("right");else if(x===o)b.classList.add("wrong")});
    $("fb").innerHTML="<strong>"+(ok?esc(T.correct):esc(T.wrong)+" "+esc(cur.q.a[0])+".")+"</strong>"+(cur.q.f?'<span class="fact">'+esc(cur.q.f)+"</span>":"");
    $("bar").style.width=((k+1)*10)+"%";
    $("next").textContent=k===9?T.see:T.next;$("next").hidden=false;$("next").focus();
  }
  function finish(){
    var n=right, tier=T.tiers.filter(function(t){return n>=t[0]})[0], url=T.base+n+"/";
    $("play").hidden=true;$("done").hidden=false;
    $("score").innerHTML=n+"<small>/10</small>";$("tier").textContent=tier[1];$("blurb").textContent=tier[2];$("medal").textContent=tier[3];
    var lv="";for(var i=0;i<10;i++)lv+=LEAF.replace("<svg",'<svg class="'+(i<n?"on":"off")+'" style="animation-delay:'+(i*90)+'ms"');
    $("leaves").innerHTML=lv;$("leaves").setAttribute("aria-label",n+" / 10");
    // a short burst of confetti for good scores (skipped when the visitor prefers reduced motion)
    var cf=$("confetti");cf.innerHTML="";
    if(n>=6){var cols=["#E8506A","#F6DE97","#FFFFFF","#D4AF5A"];for(var j=0;j<40;j++){var e=document.createElement("i");e.style.left=(Math.random()*100)+"%";e.style.background=cols[j%4];e.style.animationDelay=(Math.random()*.6)+"s";e.style.borderRadius=j%3?"2px":"50%";cf.appendChild(e)}}
    // each shared link names its network (?src=wa-share…), so Admin → Channels shows which shares bring people
    var at=function(s){return url+"?src="+s}, tx=encodeURIComponent(SHARE[n]);
    $("fbShare").href="https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(at("fb-share"));
    $("waShare").href="https://api.whatsapp.com/send?text="+encodeURIComponent(SHARE[n]+" "+at("wa-share"));
    $("tgShare").href="https://t.me/share/url?url="+encodeURIComponent(at("tg-share"))+"&text="+tx;
    $("xShare").href="https://twitter.com/intent/tweet?text="+tx+"&url="+encodeURIComponent(at("x-share"));
    $("saveImg").href=T.img.replace("__N__",n);$("saveImg").setAttribute("download","true-north-pass-"+n+"-of-10.png");
    // phones: the system share sheet reaches Instagram, Snapchat, Messenger, SMS and the rest
    if(navigator.share){$("nativeShare").hidden=false;$("nativeShare").onclick=function(){navigator.share({title:T.h1,text:SHARE[n],url:at("app-share")}).catch(function(){})}}
    $("copy").onclick=function(){var s=SHARE[n]+" "+at("link-share");(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(function(){$("copy").textContent=T.copied}).catch(function(){prompt("",s)})};
    $("copy").textContent=T.copy;
    showOffer();
    window.scrollTo(0,0);
  }
  // Launch offer and free trial, as set in Admin → Pricing (shown only while the code is valid)
  function showOffer(){
    if(!T.api||!window.fetch)return;
    fetch(T.api+"/pricing").then(function(r){return r.json()}).then(function(o){
      var lines=[],q=o&&o.quizOffer,loc=T.lang==="fr"?"fr-CA":"en-CA";
      var money=function(v){try{return new Intl.NumberFormat(loc,{style:"currency",currency:o.currency||"CAD"}).format(v)}catch(e){return "$"+v}};
      var base=o&&o.basePrice,sale=q&&base?Math.round(base*(100-q.percentOff))/100:null;
      var until=q&&q.expiresAt?new Date(q.expiresAt).toLocaleDateString(loc,{day:"numeric",month:"long"}):"";
      if(q){lines.push(T.offer.replace("{price}",money(sale)).replace("{base}",money(base)).replace("{c}",q.code));
        if(q.expiresAt)lines.push(T.offerUntil.replace("{d}",new Date(q.expiresAt).toLocaleDateString(T.lang==="fr"?"fr-CA":"en-CA",{day:"numeric",month:"long"})));
        $("offerBtn").textContent=T.offerBtn.replace("{p}",q.percentOff);$("offerBtn").href="/premium?code="+encodeURIComponent(q.code)+"&src=quiz&lang="+T.lang}
      if(o&&o.trialDays>0){lines.push(T.trialLine.replace("{n}",o.trialDays));if(!q){$("offerBtn").textContent=T.ctaBtn;$("offerBtn").hidden=true}}
      if(lines.length){$("offerTxt").textContent=lines.join(" ");$("offer").hidden=false}
      // the same offer as a slim bar right under the score card, so it's seen without scrolling
      if(q&&base){$("ostripH").textContent=T.stripH.replace("{price}",money(sale)).replace("{base}",money(base));
        $("ostripP").textContent=T.stripP.replace("{q}",T.nq).replace("{c}",q.code).replace(until?"{d}":" · until {d}",until).replace(" · jusqu’au {d}",until?" · jusqu’au "+until:"");
        $("ostripGo").textContent=T.stripGo.replace("{p}",q.percentOff);$("ostrip").href=$("offerBtn").href;$("ostrip").hidden=false}
      else if(o&&o.trialDays>0){$("ostripH").textContent=T.stripH2.replace("{n}",o.trialDays);$("ostripP").textContent=T.stripP2.replace("{q}",T.nq);$("ostripGo").textContent=T.stripTrialGo;$("ostrip").href="/premium?src=quiz&lang="+T.lang;$("ostrip").hidden=false}
    }).catch(function(){});
  }
  $("start").onclick=begin;$("again").onclick=begin;
  $("next").onclick=function(){if(k===9)finish();else{k++;show()}};
})();
</script>
</body>
</html>
`;
  };

  const out = [];
  for (const lang of ["en", "fr"]) {
    out.push([QUIZ[lang].path, page(lang, null)]);
    for (let n = 0; n <= 10; n++) out.push([`${QUIZ[lang].path}${n}/`, page(lang, n)]);
  }
  return out;
}

// Share pages for a passed 20-question practice test: /passed/15/ … /passed/20/ (French: /fr/reussi/N/).
// Each has its own preview image (og-pass-<lang>-<n>.png, made by og-quiz.py). Only the score is shared.
import { readFileSync } from "node:fs";
import { QUIZ } from "./quiz.mjs";
import { legalLinks } from "./legal.mjs";
const BRAND = JSON.parse(readFileSync(new URL("../app/src/brand.json", import.meta.url), "utf8")).brand;

export const PASSED = {
  en: {
    path: "/passed/",
    title: (n) => `I passed a practice Canadian citizenship test: ${n}/20`,
    desc: "Free practice tests for the Canadian citizenship test, in English or French. 20 questions, like the real test.",
    banner: (n) => `Someone passed a practice citizenship test with ${n}/20. Your turn?`,
    h1: "Practise for your Canadian citizenship test",
    p: "Three free 20-question practice tests based on Discover Canada, with an explanation after every answer. No sign-up.",
    cta: "Take a free practice test",
    quiz: "Or try the fun quiz: How Canadian are you?",
  },
  fr: {
    path: "/fr/reussi/",
    title: (n) => `J’ai réussi un examen blanc de citoyenneté canadienne : ${n}/20`,
    desc: "Tests d’entraînement gratuits pour l’examen de citoyenneté canadienne, en français ou en anglais. 20 questions, comme le vrai examen.",
    banner: (n) => `Quelqu’un a réussi un examen blanc de citoyenneté avec ${n}/20. À votre tour ?`,
    h1: "Préparez votre examen de citoyenneté canadienne",
    p: "Trois tests d’entraînement gratuits de 20 questions fondés sur Découvrir le Canada, avec une explication après chaque réponse. Sans inscription.",
    cta: "Faire un test gratuit",
    quiz: "Ou essayez le quiz amusant : À quel point êtes-vous canadien ?",
  },
};

export function passedPages({ S, CSS, esc, leaf, appUrl }) {
  const out = [];
  for (const lang of ["en", "fr"]) {
    const t = S[lang], P = PASSED[lang];
    for (let n = 15; n <= 20; n++) {
      const url = `${appUrl}${P.path}${n}/`;
      out.push([`${P.path}${n}/`, `<!doctype html>
<html lang="${t.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(P.title(n))} | ${t.brand}</title>
<meta name="description" content="${esc(P.desc)}">
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="${appUrl}${t.path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(P.title(n))} 🇨🇦">
<meta property="og:description" content="${esc(P.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${appUrl}/landing/og-pass-${lang}-${n}.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg"><meta property="og:image:alt" content="${esc(P.title(n))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#08111F">
<link rel="icon" href="/favicon.ico">
<link rel="preload" href="/landing/fonts/dmsans.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/landing/fonts/archivoblack.woff" as="font" type="font/woff" crossorigin>
<style>${CSS}
.ps{max-width:640px;margin:0 auto;padding:24px 0 80px}
.ps h1{font-size:clamp(36px,6vw,60px);margin-bottom:16px}
.friend{background:var(--paper);border-left:4px solid var(--maple);border-radius:10px;padding:14px 16px;margin:0 0 24px;font-weight:700}
.ps .more{margin-top:20px}
</style>
</head>
<body>
<header><div class="wrap">
  <a class="brand" href="${t.path}">${leaf}<span class="bt"><b>${t.brand}</b><small>${t.tagShort ?? t.tag}</small></span></a>
</div></header>
<main id="main"><div class="wrap"><div class="ps">
  <p class="friend">${esc(P.banner(n))}</p>
  <h1>${esc(P.h1)}</h1>
  <p class="lede">${esc(P.p)}</p>
  <a class="btn" href="/?app=1&amp;lang=${lang}">${esc(P.cta)}</a>
  <p class="more"><a href="${QUIZ[lang].path}">${esc(P.quiz)}</a></p>
</div></div></main>
<footer><div class="wrap"><p>© ${new Date().getFullYear()} ${t.brand}. ${t.foot}</p>
  <nav><a href="${t.path}">${t.home}</a><a href="${QUIZ[lang].path}">${QUIZ[lang].nav}</a>${legalLinks(lang)}</nav></div></footer>
</body>
</html>
`]);
    }
  }
  return out;
}

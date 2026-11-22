#!/usr/bin/env node
// Builds the static, bilingual landing page into app/public/landing/ (copied into the web build by `expo export`).
//   node landing/build.mjs <AppUrl> [ApiUrl]
// "/" serves landing/index.html to new visitors, "/fr/" serves landing/fr/index.html (see the CloudFront function in infra).
// Chapter list and question count come from the bundled free.json; the live price, sale and sample questions
// are fetched in the browser so the page never shows a stale price.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appUrl = (process.argv[2] || "https://d31t6jtzgsj844.cloudfront.net").replace(/\/$/, "");
const apiUrl = (process.argv[3] || "").replace(/\/$/, "");
const free = JSON.parse(readFileSync(join(root, "app/src/data/free.json"), "utf8"));
const chapters = [...free.chapters].sort((a, b) => a.order - b.order);
const nQ = free.counts?.questions ?? free.questions.length;
const nL = free.counts?.lessons ?? 16;
const sample = free.questions.find((q) => q.chapter === "symbols") ?? free.questions[0];

const GUIDE = {
  en: "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/discover-canada.html",
  fr: "https://www.canada.ca/fr/immigration-refugies-citoyennete/organisation/publications-guides/decouvrir-canada.html",
};
const RULES = {
  en: "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-citizenship/test/study.html",
  fr: "https://www.canada.ca/fr/immigration-refugies-citoyennete/services/citoyennete-canadienne/examen/etudier.html",
};

const S = {
  en: {
    locale: "en-CA", other: "fr", otherName: "Français", path: "/",
    title: "Canadian Citizenship Test Practice in English and French | Citizenship Test Prep",
    desc: `Practise for the Canadian citizenship test with ${nQ} questions based on Discover Canada. Three free 20-question tests, no sign-up. Study in English or French.`,
    brand: "Citizenship Test Prep", open: "Open the app",
    h1: "Pass your Canadian citizenship test",
    lede: "Practice questions and short lessons based on Discover Canada, the official study guide. Study in English or French, on your phone or computer.",
    cta: "Start a free test", ctaNote: "3 tests of 20 questions. No sign-up.",
    tryHead: "Try one now", correct: "Correct.", wrong: "Not quite. The answer is", another: "Another question", answerAria: "Answer",
    testH: "Know what you’re walking into",
    testP: "The real test is short and the rules are fixed. The exam simulator in the app uses the same rules, so test day feels familiar.",
    facts: [["20", "questions, multiple choice or true or false"], ["45", "minutes to finish"], ["15", "correct answers needed to pass"], ["EN / FR", "you choose the language"]],
    gridLabel: "15 of 20 correct to pass", rulesLink: "Test rules from Immigration, Refugees and Citizenship Canada",
    plansH: "Start free. Unlock everything when you’re ready.",
    plansP: "No subscription. Pay once and keep Premium.",
    free: "Free", premium: "Premium", once: "one-time",
    rows: [
      ["Practice tests", "3 tests of 20 questions", `All ${nQ} questions, with explanations`],
      ["Exam simulator", false, "Unlimited: 20 random questions, 45 minutes"],
      ["Lessons", "Lesson titles", `${nL} lessons across every chapter, with audio`],
      ["Progress", "Not saved", "Every attempt saved, with your weak chapters"],
      ["Review of mistakes", false, "Tests built from the questions you missed"],
      ["English and French", true, true],
    ],
    yes: "Included", no: "Not included",
    unlockBtn: "See Premium in the app",
    covH: "Covers the whole guide",
    covP: "Questions and lessons follow the chapters of Discover Canada.",
    faqH: "Questions",
    faq: [
      ["Is this the official test?", "No. This is an independent study app. It isn’t affiliated with Immigration, Refugees and Citizenship Canada (IRCC) or the Government of Canada. The only official study guide is Discover Canada, which is free on canada.ca."],
      ["Where do the questions come from?", "Every question is written from Discover Canada. The French questions are written from Découvrir le Canada, the guide’s official French edition, using its own wording. They aren’t machine translations."],
      ["Can I switch between English and French?", "Yes, at any time. The app starts in your phone or browser language, and one tap switches it."],
      ["Do I need an account?", "Not for the free tests. Premium needs an account so your purchase and progress follow you to other devices."],
      ["What does Premium cost?", "__PRICE__, paid once. There is no subscription."],
      ["Does it work on my phone?", "Yes. It runs in any phone or computer browser today. iPhone and Android apps are on the way."],
    ],
    finalH: "Take your first practice test",
    finalP: "Twenty questions, then a full review of every answer.",
    foot: "Independent study app. Not affiliated with the Government of Canada. Study notes and questions are original works based on Discover Canada (IRCC).",
    guide: "Read Discover Canada", saleEnds: "Ends",
  },
  fr: {
    locale: "fr-CA", other: "en", otherName: "English", path: "/fr/",
    title: "Examen de citoyenneté canadienne : tests d’entraînement en français et en anglais | Citizenship Test Prep",
    desc: `Préparez l’examen de citoyenneté canadienne avec ${nQ} questions fondées sur Découvrir le Canada. Trois tests gratuits de 20 questions, sans inscription. En français ou en anglais.`,
    brand: "Citizenship Test Prep", open: "Ouvrir l’application",
    h1: "Réussissez votre examen de citoyenneté canadienne",
    lede: "Des questions d’entraînement et de courtes leçons fondées sur Découvrir le Canada, le guide d’étude officiel. Étudiez en français ou en anglais, sur votre téléphone ou votre ordinateur.",
    cta: "Commencer un test gratuit", ctaNote: "3 tests de 20 questions. Sans inscription.",
    tryHead: "Essayez une question", correct: "Bonne réponse.", wrong: "Pas tout à fait. La bonne réponse est", another: "Autre question", answerAria: "Réponse",
    testH: "Sachez à quoi vous attendre",
    testP: "Le vrai examen est court et ses règles sont fixes. Le simulateur d’examen de l’application suit les mêmes règles : le jour venu, rien ne vous surprendra.",
    facts: [["20", "questions à choix multiple ou vrai ou faux"], ["45", "minutes pour terminer"], ["15", "bonnes réponses pour réussir"], ["FR / EN", "vous choisissez la langue"]],
    gridLabel: "15 bonnes réponses sur 20 pour réussir", rulesLink: "Règles de l’examen selon Immigration, Réfugiés et Citoyenneté Canada",
    plansH: "Commencez gratuitement. Débloquez tout quand vous êtes prêt.",
    plansP: "Aucun abonnement. Un seul paiement et Premium est à vous.",
    free: "Gratuit", premium: "Premium", once: "paiement unique",
    rows: [
      ["Tests d’entraînement", "3 tests de 20 questions", `Les ${nQ} questions, avec explications`],
      ["Simulateur d’examen", false, "Illimité : 20 questions au hasard, 45 minutes"],
      ["Leçons", "Titres des leçons", `${nL} leçons couvrant tous les chapitres, avec audio`],
      ["Progrès", "Non enregistrés", "Chaque tentative enregistrée, avec vos chapitres faibles"],
      ["Révision des erreurs", false, "Des tests créés à partir de vos erreurs"],
      ["Français et anglais", true, true],
    ],
    yes: "Inclus", no: "Non inclus",
    unlockBtn: "Voir Premium dans l’application",
    covH: "Tout le guide, chapitre par chapitre",
    covP: "Les questions et les leçons suivent les chapitres de Découvrir le Canada.",
    faqH: "Questions fréquentes",
    faq: [
      ["Est-ce l’examen officiel?", "Non. Il s’agit d’une application d’étude indépendante, sans lien avec Immigration, Réfugiés et Citoyenneté Canada (IRCC) ni avec le gouvernement du Canada. Le seul guide d’étude officiel est Découvrir le Canada, offert gratuitement sur canada.ca."],
      ["D’où viennent les questions?", "Chaque question est rédigée à partir de Découvrir le Canada, l’édition française officielle du guide, avec ses propres termes. Ce ne sont pas des traductions automatiques."],
      ["Puis-je passer du français à l’anglais?", "Oui, en tout temps. L’application s’ouvre dans la langue de votre téléphone ou de votre navigateur, et un seul geste suffit pour changer."],
      ["Faut-il créer un compte?", "Pas pour les tests gratuits. Premium demande un compte pour que votre achat et vos progrès vous suivent sur vos autres appareils."],
      ["Combien coûte Premium?", "__PRICE__, en un seul paiement. Il n’y a pas d’abonnement."],
      ["Est-ce que ça fonctionne sur mon téléphone?", "Oui. L’application fonctionne dès maintenant dans le navigateur de tout téléphone ou ordinateur. Les applications iPhone et Android s’en viennent."],
    ],
    finalH: "Faites votre premier test d’entraînement",
    finalP: "Vingt questions, puis la révision complète de chaque réponse.",
    foot: "Application d’étude indépendante, sans lien avec le gouvernement du Canada. Les notes d’étude et les questions sont des œuvres originales fondées sur Découvrir le Canada (IRCC).",
    guide: "Lire Découvrir le Canada", saleEnds: "Se termine le",
  },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const L = "ABCD";

const leafPts = (() => {
  const right = [[35, 10], [40, 8], [38, 21], [46, 13], [48, 17], [57, 15], [53, 26], [60, 29], [46, 39], [48, 44], [34, 41.5], [33.3, 58]];
  const left = right.map(([x, y]) => [64 - x, y]).reverse();
  return [[32, 2], ...right, ...left].map((p) => p.join(",")).join(" ");
})();
const leaf = `<svg viewBox="0 0 64 64" aria-hidden="true"><polygon fill="currentColor" points="${leafPts}"/></svg>`;

function page(lang) {
  const t = S[lang];
  const appHref = `/?app=1&lang=${lang}`;
  const otherHref = S[t.other].path;
  const canonical = appUrl + t.path;
  const priceSpan = `<span data-price>${lang === "fr" ? "14,99 $" : "$14.99"}</span>`;
  const cell = (v) => v === true ? `<span class="yes" aria-label="${t.yes}">✓</span>` : v === false ? `<span class="no" aria-label="${t.no}">—</span>` : esc(v);
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace("__PRICE__", "$14.99 CAD") } })) };
  const appLd = { "@context": "https://schema.org", "@type": "WebApplication", name: t.brand, url: canonical, inLanguage: ["en-CA", "fr-CA"], applicationCategory: "EducationalApplication", operatingSystem: "Web", description: t.desc };

  return `<!doctype html>
<html lang="${t.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en-CA" href="${appUrl}/">
<link rel="alternate" hreflang="fr-CA" href="${appUrl}/fr/">
<link rel="alternate" hreflang="x-default" href="${appUrl}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.h1)}">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="${t.locale.replace("-", "_")}">
<meta property="og:image" content="${appUrl}/landing/og-${lang}.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#C8102E">
<link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(appLd)}</script>
<script type="application/ld+json">${JSON.stringify(faqLd)}</script>
<style>
:root{
  --snow:#F3F5F6; --paper:#FFFFFF; --ink:#18212F; --slate:#566070; --frost:#DCE1E6;
  --maple:#C8102E; --maple-deep:#A10C24; --maple-soft:#FBE7EA; --pass:#1E7F52; --pass-soft:#E3F2EA;
  --f:"Schibsted Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--snow);color:var(--ink);font:400 17px/1.6 var(--f);font-kerning:normal}
a{color:inherit}
img,svg{display:block}
.wrap{width:min(1120px,100% - 40px);margin-inline:auto}
:focus-visible{outline:3px solid var(--maple);outline-offset:3px;border-radius:6px}
.skip{position:absolute;left:-999px;top:8px;background:var(--ink);color:#fff;padding:8px 12px;border-radius:6px;z-index:9}
.skip:focus{left:8px}

/* sale strip (shown only when a sale is live in Admin → Pricing) */
.sale{display:none;background:var(--maple);color:#fff;font-weight:500;font-size:15px}
.sale.on{display:block}
.sale .wrap{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 0;text-align:center}
.sale b{font-weight:800}
.sale s{opacity:.75}

header{padding:18px 0}
header .wrap{display:flex;align-items:center;gap:16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px;text-decoration:none;letter-spacing:-.01em}
.brand svg{width:26px;height:26px;color:var(--maple)}
header nav{margin-left:auto;display:flex;align-items:center;gap:6px}
.lang{padding:8px 12px;border-radius:999px;text-decoration:none;font-weight:500;color:var(--slate)}
.lang:hover{color:var(--ink);background:var(--paper)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:12px;border:0;
  background:var(--maple);color:#fff;font:700 17px/1 var(--f);text-decoration:none;cursor:pointer}
.btn:hover{background:var(--maple-deep)}
.btn.small{min-height:40px;padding:0 16px;font-size:15px;border-radius:10px}
.btn.quiet{background:var(--paper);color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--frost)}
.btn.quiet:hover{box-shadow:inset 0 0 0 1.5px var(--ink)}

/* hero */
.hero{padding:40px 0 88px}
.hero .wrap{display:grid;grid-template-columns:1.05fr .95fr;gap:64px;align-items:center}
h1{font-weight:900;font-size:clamp(40px,6.4vw,76px);line-height:.98;letter-spacing:-.035em;margin:0 0 24px;text-wrap:balance}
.lede{font-size:20px;line-height:1.5;color:var(--slate);max-width:34em;margin:0 0 32px}
.note{margin:12px 0 0;font-size:15px;color:var(--slate)}

/* the exam slip: a live question from the free bank */
.slip{background:var(--paper);border-radius:20px;box-shadow:0 1px 0 var(--frost),0 24px 48px -28px rgba(24,33,47,.35);overflow:hidden}
.slip-top{display:flex;align-items:center;gap:12px;padding:16px 22px;border-bottom:1px solid var(--frost);font-size:15px;color:var(--slate)}
.slip-top strong{color:var(--ink);font-weight:700}
.slip-top .ch{margin-left:auto;text-align:right}
.slip-body{padding:22px}
.q{font-weight:700;font-size:22px;line-height:1.3;letter-spacing:-.01em;margin:0 0 18px;min-height:2.6em}
.opts{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.opt{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;border-radius:12px;border:1.5px solid var(--frost);
  background:var(--paper);color:var(--ink);font:500 17px/1.35 var(--f);cursor:pointer}
.opt:hover:not([disabled]){border-color:var(--ink)}
.opt .k{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--snow);font-weight:700;font-size:14px}
.opt.right{border-color:var(--pass);background:var(--pass-soft)}
.opt.right .k{background:var(--pass);color:#fff}
.opt.wrong{border-color:var(--maple);background:var(--maple-soft)}
.opt.wrong .k{background:var(--maple);color:#fff}
.opt[disabled]{cursor:default}
.fb{margin:16px 0 0;font-size:16px;line-height:1.5}
.fb:empty{display:none}
.fb strong{display:block}
.next{margin-top:16px}
.next[hidden]{display:none}

/* sections */
section{padding:88px 0}
section.band{background:var(--paper)}
h2{font-weight:800;font-size:clamp(30px,3.8vw,44px);line-height:1.08;letter-spacing:-.025em;margin:0 0 16px;max-width:20em;text-wrap:balance}
.sub{font-size:19px;color:var(--slate);max-width:36em;margin:0 0 48px}

/* the test, in numbers: a 20-cell grid makes 15/20 visible */
.test{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:start}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:28px 32px;margin:0}
.facts div{border-top:2px solid var(--ink);padding-top:12px}
.facts dt{font-weight:900;font-size:44px;line-height:1;letter-spacing:-.03em}
.facts dd{margin:8px 0 0;color:var(--slate)}
.grid20{display:grid;grid-template-columns:repeat(10,1fr);gap:8px;max-width:440px}
.grid20 i{aspect-ratio:1;border-radius:6px;background:var(--maple)}
.grid20 i.x{background:transparent;box-shadow:inset 0 0 0 2px var(--frost)}
.gridcap{margin:14px 0 0;font-weight:700}
.src{display:inline-block;margin-top:28px;font-size:15px;color:var(--slate)}

/* plans */
.plans{width:100%;border-collapse:collapse;background:var(--paper);border-radius:20px;overflow:hidden;box-shadow:0 1px 0 var(--frost)}
.plans th,.plans td{padding:18px 22px;text-align:left;vertical-align:top;border-bottom:1px solid var(--frost)}
.plans thead th{vertical-align:bottom;border-bottom:2px solid var(--ink)}
.plans thead td{width:24%;border-bottom:2px solid var(--ink)}
.plans thead th:nth-child(2){width:30%}
.plans tbody th{font-weight:700}
.plans tbody tr:last-child>*{border-bottom:0}
.plans .col-p{background:#FDF5F6}
.plan-name{font-weight:800;font-size:20px}
.plan-price{display:block;margin-top:4px;font-weight:900;font-size:32px;letter-spacing:-.02em;line-height:1.1}
.plan-price s{font-size:18px;font-weight:500;color:var(--slate);margin-left:6px}
.plan-price small{display:block;font-size:14px;font-weight:500;color:var(--slate);letter-spacing:0}
.yes{color:var(--pass);font-weight:800}
.no{color:var(--slate)}
.plans-cta{margin-top:28px;display:flex;gap:12px;flex-wrap:wrap}

/* chapters */
.chapters{display:grid;grid-template-columns:repeat(2,1fr);gap:0 48px;margin:0;padding:0;list-style:none;counter-reset:ch}
.chapters li{display:flex;align-items:center;gap:16px;padding:16px 0;border-bottom:1px solid var(--frost);font-size:19px;font-weight:500}
.chapters li:before{counter-increment:ch;content:counter(ch);flex:none;width:2ch;font-weight:800;color:var(--maple);font-variant-numeric:tabular-nums}
.chapters .ic{margin-left:auto;font-size:22px}

/* faq */
.faq{max-width:760px}
.faq details{border-bottom:1px solid var(--frost)}
.faq summary{list-style:none;cursor:pointer;padding:20px 40px 20px 0;font-weight:700;font-size:19px;position:relative}
.faq summary::-webkit-details-marker{display:none}
.faq summary:after{content:"+";position:absolute;right:4px;top:16px;font-size:26px;font-weight:500;color:var(--maple)}
.faq details[open] summary:after{content:"–"}
.faq p{margin:0 0 22px;color:var(--slate);max-width:40em}

.final{background:var(--ink);color:#fff;text-align:center}
.final h2{margin-inline:auto}
.final p{color:#C5CCD6;font-size:19px;margin:0 0 32px}

footer{padding:40px 0 56px;font-size:15px;color:var(--slate)}
footer .wrap{display:flex;gap:24px;flex-wrap:wrap;align-items:baseline}
footer p{margin:0;max-width:52em}
footer nav{margin-left:auto;display:flex;gap:18px}

@media (max-width:900px){
  .hero{padding:20px 0 64px}
  .hero .wrap,.test{grid-template-columns:1fr;gap:40px}
  section{padding:64px 0}
  .chapters{grid-template-columns:1fr}
}
@media (max-width:640px){
  body{font-size:16px}
  .lede{font-size:18px}
  header .open{display:none}
  .q{font-size:20px}
  .facts dt{font-size:36px}
  /* the comparison table becomes stacked rows */
  .plans thead td{display:none}
  .plans thead th{width:auto!important;padding:16px}
  .plans,.plans thead,.plans tbody{display:block}
  .plans thead tr,.plans tbody tr{display:grid;grid-template-columns:1fr 1fr}
  .plans tbody th{grid-column:1/-1;border-bottom:0;padding:16px 16px 4px}
  .plans tbody td{padding:4px 16px 16px;font-size:15px}
  footer nav{margin-left:0}
}
@media (prefers-reduced-motion:no-preference){
  .slip{animation:rise .6s cubic-bezier(.2,.7,.2,1) .1s both}
  @keyframes rise{from{opacity:0;transform:translateY(16px) rotate(-.6deg)}to{opacity:1;transform:none}}
}
</style>
</head>
<body>
<a class="skip" href="#main">${lang === "fr" ? "Aller au contenu" : "Skip to content"}</a>
<div class="sale" id="sale" role="region" aria-label="${lang === "fr" ? "Promotion" : "Sale"}"><div class="wrap"></div></div>
<header>
  <div class="wrap">
    <a class="brand" href="${t.path}">${leaf}<span>${t.brand}</span></a>
    <nav>
      <a class="lang" href="${otherHref}" hreflang="${t.other}" lang="${t.other}">${t.otherName}</a>
      <a class="btn small open" href="${appHref}">${t.open}</a>
    </nav>
  </div>
</header>

<main id="main">
<div class="hero">
  <div class="wrap">
    <div>
      <h1>${esc(t.h1)}</h1>
      <p class="lede">${esc(t.lede)}</p>
      <a class="btn" href="${appHref}">${t.cta}</a>
      <p class="note">${t.ctaNote}</p>
    </div>
    <div class="slip" id="slip" aria-labelledby="slipq">
      <div class="slip-top"><strong>${t.tryHead}</strong><span class="ch" id="slipch">${esc(chapters.find((c) => c.id === sample.chapter)?.title[lang] ?? "")}</span></div>
      <div class="slip-body">
        <p class="q" id="slipq">${esc(sample.prompt[lang])}</p>
        <ol class="opts" id="opts">${sample.options.map((o, i) => `<li><button class="opt" type="button" data-i="${i}"><span class="k">${L[i]}</span><span>${esc(o[lang])}</span></button></li>`).join("")}</ol>
        <p class="fb" id="fb" aria-live="polite"></p>
        <button class="btn quiet small next" id="next" type="button" hidden>${t.another}</button>
      </div>
    </div>
  </div>
</div>

<section class="band" aria-labelledby="h-test">
  <div class="wrap test">
    <div>
      <h2 id="h-test">${t.testH}</h2>
      <p class="sub">${t.testP}</p>
      <div class="grid20" role="img" aria-label="${esc(t.gridLabel)}">${Array.from({ length: 20 }, (_, i) => `<i${i >= 15 ? ' class="x"' : ""}></i>`).join("")}</div>
      <p class="gridcap">${t.gridLabel}</p>
    </div>
    <div>
      <dl class="facts">${t.facts.map(([n, d]) => `<div><dt>${n}</dt><dd>${d}</dd></div>`).join("")}</dl>
      <a class="src" href="${RULES[lang]}" rel="noopener">${t.rulesLink}</a>
    </div>
  </div>
</section>

<section aria-labelledby="h-plans">
  <div class="wrap">
    <h2 id="h-plans">${t.plansH}</h2>
    <p class="sub">${t.plansP}</p>
    <table class="plans">
      <thead><tr><td></td>
        <th scope="col"><span class="plan-name">${t.free}</span><span class="plan-price">${lang === "fr" ? "0 $" : "$0"}</span></th>
        <th scope="col" class="col-p"><span class="plan-name">${t.premium}</span><span class="plan-price" id="pp">${priceSpan}<small>${t.once}</small></span></th></tr></thead>
      <tbody>${t.rows.map(([k, a, b]) => `<tr><th scope="row">${k}</th><td>${cell(a)}</td><td class="col-p">${cell(b)}</td></tr>`).join("")}</tbody>
    </table>
    <div class="plans-cta"><a class="btn" href="${appHref}">${t.cta}</a><a class="btn quiet" href="/premium?app=1&lang=${lang}">${t.unlockBtn}</a></div>
  </div>
</section>

<section class="band" aria-labelledby="h-cov">
  <div class="wrap">
    <h2 id="h-cov">${t.covH}</h2>
    <p class="sub">${t.covP}</p>
    <ol class="chapters">${chapters.map((c) => `<li>${esc(c.title[lang])}<span class="ic" aria-hidden="true">${c.icon}</span></li>`).join("")}</ol>
    <a class="src" href="${GUIDE[lang]}" rel="noopener">${t.guide}</a>
  </div>
</section>

<section aria-labelledby="h-faq">
  <div class="wrap">
    <h2 id="h-faq">${t.faqH}</h2>
    <div class="faq">${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a).replace("__PRICE__", priceSpan)}</p></details>`).join("")}</div>
  </div>
</section>

<section class="final" aria-labelledby="h-final">
  <div class="wrap">
    <h2 id="h-final">${t.finalH}</h2>
    <p>${t.finalP}</p>
    <a class="btn" href="${appHref}">${t.cta}</a>
  </div>
</section>
</main>

<footer>
  <div class="wrap">
    <p>© ${new Date().getFullYear()} ${t.brand}. ${t.foot}</p>
    <nav><a href="${otherHref}" hreflang="${t.other}" lang="${t.other}">${t.otherName}</a><a href="${GUIDE[lang]}" rel="noopener">${t.guide}</a></nav>
  </div>
</footer>

<script>
(function(){
  var LANG=${JSON.stringify(lang)}, API=${JSON.stringify(apiUrl)}, T=${JSON.stringify({ correct: t.correct, wrong: t.wrong, saleEnds: t.saleEnds, once: t.once })};
  var L="ABCD", $=function(id){return document.getElementById(id)};
  var money=function(n,c){return new Intl.NumberFormat(LANG+"-CA",{style:"currency",currency:c||"CAD"}).format(n)};
  var tx=function(o){return o&&(o[LANG]||o.en)||""};
  var esc=function(s){var d=document.createElement("div");d.textContent=s;return d.innerHTML};

  // Sample questions: answer in place, then draw another from the free bank.
  var pool=[], chapters={}, cur={correct:${sample.correct},explanation:${JSON.stringify(sample.explanation)}};
  function bind(){
    [].forEach.call($("opts").querySelectorAll(".opt"),function(b){b.onclick=function(){answer(+b.dataset.i)}});
  }
  function answer(i){
    var bs=$("opts").querySelectorAll(".opt");
    [].forEach.call(bs,function(b,j){b.disabled=true;if(j===cur.correct)b.classList.add("right");else if(j===i)b.classList.add("wrong")});
    var ok=i===cur.correct, right=bs[cur.correct].textContent.slice(1).trim();
    $("fb").innerHTML="<strong>"+(ok?T.correct:T.wrong+" "+esc(right)+".")+"</strong>"+esc(tx(cur.explanation));
    if(pool.length)$("next").hidden=false;
  }
  function show(q){
    cur=q;$("slipq").textContent=tx(q.prompt);$("slipch").textContent=tx(chapters[q.chapter]);$("fb").innerHTML="";$("next").hidden=true;
    $("opts").innerHTML=q.options.map(function(o,i){return '<li><button class="opt" type="button" data-i="'+i+'"><span class="k">'+L[i]+'</span><span>'+esc(tx(o))+'</span></button></li>'}).join("");
    bind();
  }
  bind();
  $("next").onclick=function(){if(pool.length){show(pool[Math.floor(Math.random()*pool.length)]);var b=$("opts").querySelector(".opt");if(b)b.focus()}};
  fetch("/free.json").then(function(r){return r.ok?r.json():null}).then(function(j){
    if(!j)return; j.chapters.forEach(function(c){chapters[c.id]=c.title});
    pool=j.questions.filter(function(q){return q.prompt&&q.prompt[LANG]&&q.options.every(function(o){return o[LANG]})});
  }).catch(function(){});

  // Live price and sale, as set in Admin → Pricing.
  if(API)fetch(API+"/pricing").then(function(r){return r.ok?r.json():null}).then(function(p){
    if(!p)return;
    var now=money(p.price,p.currency), was=money(p.basePrice,p.currency);
    [].forEach.call(document.querySelectorAll("[data-price]"),function(e){e.textContent=now});
    if(p.sale&&p.price<p.basePrice){
      $("pp").innerHTML=esc(now)+"<s>"+esc(was)+"</s><small>"+esc(T.once)+"</small>";
      var end=p.sale.endsAt?" "+T.saleEnds+" "+new Date(p.sale.endsAt).toLocaleDateString(LANG+"-CA",{month:"long",day:"numeric"})+".":"";
      var s=$("sale"); s.firstChild.innerHTML="<b>"+esc(tx(p.sale.title)||("-"+p.sale.percentOff+"%"))+"</b><span>"+esc(tx(p.sale.message))+" "+esc(now)+" <s>"+esc(was)+"</s>"+esc(end)+"</span>";
      s.classList.add("on");
    }
  }).catch(function(){});
})();
</script>
</body>
</html>
`;
}

const outDir = join(root, "app/public/landing");
mkdirSync(join(outDir, "fr"), { recursive: true });
writeFileSync(join(outDir, "index.html"), page("en"));
writeFileSync(join(outDir, "fr/index.html"), page("fr"));
writeFileSync(join(root, "app/public/robots.txt"), `User-agent: *\nAllow: /\nDisallow: /purchase/\nDisallow: /auth\nSitemap: ${appUrl}/sitemap.xml\n`);
writeFileSync(join(root, "app/public/sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  ["/", "/fr/"].map((p) => `  <url><loc>${appUrl}${p}</loc><xhtml:link rel="alternate" hreflang="en-CA" href="${appUrl}/"/><xhtml:link rel="alternate" hreflang="fr-CA" href="${appUrl}/fr/"/></url>`).join("\n") +
  `\n</urlset>\n`);
console.log(`Landing page built for ${appUrl} (${nQ} questions, ${chapters.length} chapters)${apiUrl ? "" : " — no API URL, price will show the default"}`);

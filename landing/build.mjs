#!/usr/bin/env node
// Builds the static, bilingual landing page into app/public/landing/ (copied into the web build by `expo export`).
//   node landing/build.mjs <AppUrl> [ApiUrl]
// "/" serves landing/index.html to new visitors, "/fr/" serves landing/fr/index.html (see the CloudFront function in infra).
// Chapter list and question count come from the bundled free.json; the live price, sale and sample questions
// are fetched in the browser so the page never shows a stale price.
import { readFileSync, writeFileSync as writeRaw, mkdirSync } from "node:fs";
// Every page remembers ?src= (which channel sent the visitor; first visit wins) and ?code= (a discount code) in
// localStorage; the app (same site) reads both. See app/src/lib/attribution.ts.
const CAPTURE = `<script>try{var q=new URLSearchParams(location.search),s=(q.get("src")||q.get("utm_source")||"").toLowerCase(),c=(q.get("code")||"").toUpperCase();if(/^[a-z0-9_-]{1,30}$/.test(s)&&!localStorage.getItem("tnp_src"))localStorage.setItem("tnp_src",s);if(/^[A-Z0-9_-]{3,30}$/.test(c))localStorage.setItem("tnp_code",c)}catch(e){}</script>`;
const writeFileSync = (f, data) => writeRaw(f, typeof data === "string" && f.endsWith(".html") ? data.replace("</head>", CAPTURE + "</head>") : data);
import { QUIZ, quizPages, MAP, PROJECT } from "./quiz.mjs";
const MTL = PROJECT(-73.5673, 45.5017); // Montreal, where the data is stored (AWS ca-central-1)
export const BRAND = JSON.parse(readFileSync(new URL("../app/src/brand.json", import.meta.url), "utf8")).brand;
import { LEGAL, legalPages, legalReady } from "./legal.mjs";
import { passedPages } from "./passed.mjs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appUrl = (process.argv[2] || "https://d31t6jtzgsj844.cloudfront.net").replace(/\/$/, "");
const apiUrl = (process.argv[3] || "").replace(/\/$/, "");
const free = JSON.parse(readFileSync(join(root, "app/src/data/free.json"), "utf8"));
const chapters = [...free.chapters].sort((a, b) => a.order - b.order);
const nQ = free.counts?.questions ?? free.questions.length;
const nL = free.counts?.lessons ?? 16;
const seed = JSON.parse(readFileSync(join(root, "content/dist/seed.json"), "utf8"));
const QA = (() => {
  const pool = seed.questions.filter((q) => !q.freeSet && q.status !== "draft" && q.prompt.fr && q.options.every((o) => o.fr));
  const by = {}; pool.sort((a, b) => a.id.localeCompare(b.id)).forEach((q) => (by[q.chapter] ??= []).push(q));
  const out = []; let i = 0;
  while (out.length < 50 && chapters.some((c) => by[c.id]?.[i])) { for (const c of chapters) if (by[c.id]?.[i] && out.length < 50) out.push(by[c.id][i]); i++; }
  return out;
})();
const sample = free.questions.find((q) => q.chapter === "symbols") ?? free.questions[0];
// Opening questions: one per chapter, each with a story, so visitors see a different one on each visit.
const HOOKS = chapters.map((c) => free.questions.find((q) => q.chapter === c.id && q.story && !q.type && q.options.length === 4)).filter(Boolean)
  .map((q) => ({ chapter: q.chapter, prompt: q.prompt, options: q.options, correct: q.correct, explanation: q.explanation, story: q.story }));
const CH = Object.fromEntries(chapters.map((c) => [c.id, c.title]));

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
    title: "True North Pass — Canadian Citizenship Test Prep in English and French",
    desc: `Practise for the Canadian citizenship test with ${nQ} questions based on Discover Canada. Three free 20-question tests, no sign-up. Study in English or French.`,
    brand: "True North Pass", tag: "Citizenship Test Prep", open: "Open the app",
    h1: "Pass your Canadian citizenship test",
    lede: "Practice questions and short lessons based on Discover Canada, the official study guide. Study in English or French, on your phone or computer.",
    cta: "Start a free test", ctaNote: "3 tests of 20 questions. No sign-up.",
    tryHead: "Try one now", correct: "Correct.", wrong: "Not quite. The answer is", another: "Another question", answerAria: "Answer",
    testH: "Know what you’re walking into",
    testP: "The real test is short and the rules are fixed. The exam simulator in the app uses the same rules, so test day feels familiar.",
    facts: [["20", "questions, multiple choice or true or false"], ["45", "minutes to finish"], ["15", "correct answers needed to pass"], ["EN / FR", "you choose the language"]],
    gridLabel: "15 of 20 correct to pass", rulesLink: "Test rules from Immigration, Refugees and Citizenship Canada",
    plansH: "Start free. Unlock everything when you’re ready.",
    plansP: "No subscription. Pay once for 12 months of Premium, which is plenty of time to pass.",
    free: "Free", premium: "Premium", once: "one-time · 12 months",
    rows: [
      ["Practice tests", "3 tests of 20 questions", `All ${nQ} questions, with explanations`],
      ["Exam simulator", false, "Unlimited: 20 random questions, 45 minutes"],
      ["Lessons", "The whole first chapter, plus a preview of every other lesson", `${nL} lessons across every chapter, with audio`],
      ["Progress", "Not saved", "Every attempt saved, with your weak chapters"],
      ["Review of mistakes", "Retry up to __N__ missed questions after each test", "Every mistake, across all your tests"],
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
      ["What does Premium cost?", "__PRICE__, paid once for 12 months. There is no subscription and nothing renews automatically."],
      ["Can I use it on more than one device?", "Yes. Premium works on up to 3 devices at a time: phone, tablet or computer, on the web, iPhone and Android."],
      ["What if I don’t pass the test?", "You get 3 chances to pass. Use the exam simulator to find your weak chapters before you try again."],
      ["Where is my data stored?", "In Canada. Your account, study progress and purchase records are stored on servers in Montreal (Amazon Web Services, Canada Central region). Card payments are handled by Stripe or PayPal, and we never see your card number. Questions you ask the AI study coach are answered by Anthropic in the United States; we send no name or email with them and keep no copy."],
      ["Does it work on my phone?", "Yes. It runs in any phone or computer browser today. iPhone and Android apps are on the way."],
    ],
    finalH: "Take your first practice test",
    eyebrow: "Citizenship test prep in English and French",
    trust: ["Made in Canada", "Your data stays in Canada", "No ads, no trackers"],
    homeH: "Made in Canada. Your data stays here.",
    homeP: "Built in Canada, by Canadians, for people about to become Canadian.",
    stamp: "Built and hosted in Canada",
    pillars: [
      ["Stored in Canada", "Your account, progress and purchase records are kept on servers in Montreal (Amazon Web Services, Canada Central region)."],
      ["No ads, no trackers", "No advertising, no selling your information, and no analytics that follow you around the web. That’s why there’s no cookie banner."],
      ["English and French", "Every question, lesson and explanation in both official languages, written from each edition of the guide."],
      ["Your card stays private", "Payments go through Stripe or PayPal. We never see or store your card number."],
    ],
    privacyMore: "Read exactly what we collect", made: "Made in Canada", dataHere: "Your data lives here", signIn: "Sign in",
    finalP: "Twenty questions, then a full review of every answer.",
    foot: "Independent study app. Not affiliated with the Government of Canada. Study notes and questions are original works based on Discover Canada (IRCC).",
    guide: "Read Discover Canada", saleEnds: "Ends",
    launchH: "Launch offer: {p}% off Premium", launchMsg: "{now} instead of {was} with code {c}.", launchGo: "Get it",
    stepsH: "How to prepare",
    steps: [["Learn the guide", "Short lessons cover each chapter of Discover Canada. You can listen to them on the go."],
      ["Practise by chapter", "Answer questions chapter by chapter. Every answer comes with an explanation from the guide."],
      ["Take the exam simulator", "20 questions in 45 minutes, like the real test. When you pass it again and again, you’re ready."]],
    qaNav: "Practice questions", qaPath: "/practice-questions/",
    qaH1: "Canadian citizenship test practice questions with answers",
    qaIntro: "These questions are written from Discover Canada, the official study guide, in the same style as the real test. Pick an answer, then open it to check. The full bank and timed exam simulator are in the app.",
    qaDesc: "Free Canadian citizenship test practice questions with answers and explanations, based on Discover Canada. Updated for the current test: 20 questions, 45 minutes, 15 to pass.",
    show: "Show answer", answer: "Answer", qaMore: "Want more? The app has every question, lessons with audio and a timed exam simulator.",
    home: "Home",
  },
  fr: {
    locale: "fr-CA", other: "en", otherName: "English", path: "/fr/",
    title: "True North Pass — Préparation à l’examen de citoyenneté canadienne, en français et en anglais",
    desc: `Préparez l’examen de citoyenneté canadienne avec ${nQ} questions fondées sur Découvrir le Canada. Trois tests gratuits de 20 questions, sans inscription. En français ou en anglais.`,
    brand: "True North Pass", tag: "Préparation à l’examen de citoyenneté", tagShort: "Préparation à la citoyenneté", open: "Ouvrir l’application",
    h1: "Réussissez votre examen de citoyenneté canadienne",
    lede: "Des questions d’entraînement et de courtes leçons fondées sur Découvrir le Canada, le guide d’étude officiel. Étudiez en français ou en anglais, sur votre téléphone ou votre ordinateur.",
    cta: "Commencer un test gratuit", ctaNote: "3 tests de 20 questions. Sans inscription.",
    tryHead: "Essayez une question", correct: "Bonne réponse.", wrong: "Pas tout à fait. La bonne réponse est", another: "Autre question", answerAria: "Réponse",
    testH: "Sachez à quoi vous attendre",
    testP: "Le vrai examen est court et ses règles sont fixes. Le simulateur d’examen de l’application suit les mêmes règles : le jour venu, rien ne vous surprendra.",
    facts: [["20", "questions à choix multiple ou vrai ou faux"], ["45", "minutes pour terminer"], ["15", "bonnes réponses pour réussir"], ["FR / EN", "vous choisissez la langue"]],
    gridLabel: "15 bonnes réponses sur 20 pour réussir", rulesLink: "Règles de l’examen selon Immigration, Réfugiés et Citoyenneté Canada",
    plansH: "Commencez gratuitement. Débloquez tout quand vous êtes prêt.",
    plansP: "Aucun abonnement. Un seul paiement pour 12 mois de Premium, amplement le temps de réussir.",
    free: "Gratuit", premium: "Premium", once: "paiement unique · 12 mois",
    rows: [
      ["Tests d’entraînement", "3 tests de 20 questions", `Les ${nQ} questions, avec explications`],
      ["Simulateur d’examen", false, "Illimité : 20 questions au hasard, 45 minutes"],
      ["Leçons", "Tout le premier chapitre, plus un aperçu de chaque autre leçon", `${nL} leçons couvrant tous les chapitres, avec audio`],
      ["Progrès", "Non enregistrés", "Chaque tentative enregistrée, avec vos chapitres faibles"],
      ["Révision des erreurs", "Reprenez jusqu’à __N__ questions manquées après chaque test", "Toutes vos erreurs, dans tous vos tests"],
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
      ["Combien coûte Premium?", "__PRICE__, en un seul paiement pour 12 mois. Il n’y a pas d’abonnement et rien ne se renouvelle automatiquement."],
      ["Puis-je l’utiliser sur plusieurs appareils?", "Oui. Premium fonctionne sur 3 appareils à la fois au maximum : téléphone, tablette ou ordinateur, sur le Web, iPhone et Android."],
      ["Que se passe-t-il si j’échoue à l’examen?", "Vous avez 3 chances de réussir. Le simulateur d’examen vous aide à repérer vos chapitres faibles avant de réessayer."],
      ["Où sont stockées mes données?", "Au Canada. Votre compte, vos progrès et vos dossiers d’achat sont conservés sur des serveurs à Montréal (Amazon Web Services, région Canada-Centre). Les paiements par carte sont traités par Stripe ou PayPal, et nous ne voyons jamais votre numéro de carte. Les questions posées à l’assistant d’étude IA sont traitées par Anthropic aux États-Unis; nous n’y joignons ni nom ni courriel et n’en gardons aucune copie."],
      ["Est-ce que ça fonctionne sur mon téléphone?", "Oui. L’application fonctionne dès maintenant dans le navigateur de tout téléphone ou ordinateur. Les applications iPhone et Android s’en viennent."],
    ],
    finalH: "Faites votre premier test d’entraînement",
    eyebrow: "Préparation à l’examen de citoyenneté, en français et en anglais",
    trust: ["Fait au Canada", "Vos données restent au Canada", "Ni publicité, ni pisteurs"],
    homeH: "Fait au Canada. Vos données restent ici.",
    homeP: "Conçu au Canada, par des Canadiens, pour les futurs Canadiens.",
    stamp: "Conçu et hébergé au Canada",
    pillars: [
      ["Stockées au Canada", "Votre compte, vos progrès et vos dossiers d’achat sont conservés sur des serveurs à Montréal (Amazon Web Services, région Canada-Centre)."],
      ["Ni publicité, ni pisteurs", "Aucune publicité, aucune vente de vos renseignements, aucun outil d’analyse qui vous suit sur le Web. C’est pourquoi il n’y a pas de bandeau de témoins."],
      ["Français et anglais", "Chaque question, leçon et explication dans les deux langues officielles, rédigée à partir de chaque édition du guide."],
      ["Votre carte reste privée", "Les paiements passent par Stripe ou PayPal. Nous ne voyons ni ne conservons jamais votre numéro de carte."],
    ],
    privacyMore: "Voir exactement ce que nous recueillons", made: "Fait au Canada", dataHere: "Vos données sont ici", signIn: "Connexion",
    finalP: "Vingt questions, puis la révision complète de chaque réponse.",
    foot: "Application d’étude indépendante, sans lien avec le gouvernement du Canada. Les notes d’étude et les questions sont des œuvres originales fondées sur Découvrir le Canada (IRCC).",
    guide: "Lire Découvrir le Canada", saleEnds: "Se termine le",
    launchH: "Offre de lancement : {p} % de rabais sur Premium", launchMsg: "{now} au lieu de {was} avec le code {c}.", launchGo: "J’en profite",
    stepsH: "Comment se préparer",
    steps: [["Apprenez le guide", "De courtes leçons couvrent chaque chapitre de Découvrir le Canada. Vous pouvez les écouter partout."],
      ["Pratiquez par chapitre", "Répondez aux questions chapitre par chapitre. Chaque réponse est accompagnée d’une explication tirée du guide."],
      ["Passez le simulateur d’examen", "20 questions en 45 minutes, comme le vrai examen. Quand vous le réussissez régulièrement, vous êtes prêt."]],
    qaNav: "Questions d’entraînement", qaPath: "/fr/questions-pratique/",
    qaH1: "Questions d’entraînement pour l’examen de citoyenneté canadienne, avec réponses",
    qaIntro: "Ces questions sont rédigées à partir de Découvrir le Canada, le guide d’étude officiel, dans le même style que le vrai examen. Choisissez une réponse, puis ouvrez-la pour vérifier. Toutes les questions et le simulateur d’examen chronométré se trouvent dans l’application.",
    qaDesc: "Questions d’entraînement gratuites pour l’examen de citoyenneté canadienne, avec réponses et explications, fondées sur Découvrir le Canada. Examen actuel : 20 questions, 45 minutes, 15 bonnes réponses pour réussir.",
    show: "Voir la réponse", answer: "Réponse", qaMore: "Vous en voulez plus? L’application offre toutes les questions, des leçons audio et un simulateur d’examen chronométré.",
    home: "Accueil",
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
const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  leaf,
  shield: ico('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>'),
  noeye: ico('<path d="M3 3l18 18"/><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c5 0 9 5 9 7 0 .8-.6 2-1.6 3.2"/><path d="M6.2 6.2C4.1 7.7 3 9.9 3 12c0 2 4 7 9 7 1.6 0 3.1-.5 4.4-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  lang: ico('<path d="M4 5h10v7H9l-5 3z"/><path d="M14 9h6v7l-3-2h-5v-2"/>'),
  card: ico('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/><path d="M7 15h3"/>'),
};

// "Northern night": deep navy surfaces, snow text, pomegranate actions, aurora-gold accents.
// Fonts are served from our own site (no Google Fonts), so visiting the website contacts no third party.
const CSS = `@font-face{font-family:"DM Sans";src:url(/landing/fonts/dmsans.woff) format("woff");font-weight:100 1000;font-style:normal;font-display:swap}
@font-face{font-family:"Archivo Black";src:url(/landing/fonts/archivoblack.woff) format("woff");font-weight:100 1000;font-style:normal;font-display:swap}
:root{
  --night:#08111F; --deep:#0B1729; --snow:#08111F; --paper:#0F1B2E; --paper-2:#14243C; --ink:#EEF2F8; --slate:#A3AFC2; --frost:rgba(255,255,255,.12);
  --maple:${BRAND.primary}; --maple-deep:${BRAND.hover}; --maple-hi:#E8506A; --maple-soft:rgba(232,80,106,.16); --maple-grad:linear-gradient(${BRAND.gradient.angle}deg,${BRAND.gradient.from},${BRAND.gradient.to});
  --gold:#E6C470; --aurora:#3FC1A5; --pass:#4CC38A; --pass-soft:rgba(76,195,138,.15);
  --f:"DM Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; --fd:"Archivo Black","DM Sans",system-ui,sans-serif;
  --line:rgba(255,255,255,.08); --line-strong:rgba(255,255,255,.35); --quiet-bg:rgba(255,255,255,.04); --quiet-ring:rgba(255,255,255,.22); --plan-p:linear-gradient(180deg,rgba(232,80,106,.14),rgba(232,80,106,.06));
  color-scheme:dark;
}
/* daylight: the reading sections between the night hero and the night finale */
.day{--ink:#14213A; --slate:#4E5A6D; --paper:#FFFFFF; --paper-2:#F2F5F9; --frost:rgba(20,33,58,.13); --line:rgba(20,33,58,.10); --line-strong:rgba(20,33,58,.55);
  --maple-hi:#B81B3B; --maple-soft:#FBE9EC; --gold:#8C6210; --pass:#1E7F52; --pass-soft:#E3F2EA; --quiet-bg:#FFFFFF; --quiet-ring:rgba(20,33,58,.2); --plan-p:#FDF3F5;
  color:var(--ink);color-scheme:light;
  background:radial-gradient(760px 420px at 0 0,rgba(63,193,165,.09),transparent 62%),radial-gradient(760px 420px at 100% 100%,rgba(232,80,106,.07),transparent 62%),linear-gradient(180deg,#FFFFFF,#F2F6FA)}
/* ice sections: a faint surveyor's dot grid over a cool gradient */
section.day.band{border-color:rgba(20,33,58,.06);
  background:radial-gradient(rgba(20,33,58,.09) 1px,transparent 1.3px) 0 0/24px 24px,radial-gradient(700px 400px at 100% 0,rgba(63,193,165,.10),transparent 62%),linear-gradient(180deg,#EEF3F8,#E3EAF2)}
/* where night meets day: a straight edge with a fine maple-to-gold line */
.nightband,.final{position:relative}
.nightband>.wrap,.final>.wrap{position:relative}
.nightband::before,.nightband::after,.final::before{content:"";position:absolute;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(232,80,106,.7) 30%,rgba(230,196,112,.8) 70%,transparent);pointer-events:none}
.nightband::before,.final::before{top:0}.nightband::after{bottom:0}
/* the Canada outline again, in faint navy, behind the chapter list */
.covmap{position:relative;overflow:hidden}
.covmap .ghost{position:absolute;right:max(-8%,calc(50% - 560px - 220px));bottom:-12%;width:min(720px,66vw);height:auto;fill:rgba(20,33,58,.025);stroke:rgba(20,33,58,.10);stroke-width:1.3;stroke-linejoin:round;pointer-events:none}
.covmap>.wrap{position:relative}
/* one night band mid-page, for the made-in-Canada statement */
.nightband{background:radial-gradient(520px 300px at 18% 45%,rgba(63,193,165,.10),transparent 70%),radial-gradient(560px 320px at 85% 60%,rgba(232,80,106,.12),transparent 70%),linear-gradient(180deg,#0B1729,#0D1C35);color:var(--ink)}
.day .facts dt{color:var(--ink)}
.day .stamp{background:#FFF6DF;border-color:#E9C46A}
.day .pillars li{box-shadow:0 1px 2px rgba(20,33,58,.06)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--night);color:var(--ink);font:400 17px/1.6 var(--f);font-kerning:normal;-webkit-font-smoothing:antialiased}
a{color:inherit}
img,svg{display:block}
.wrap{width:min(1120px,100% - 40px);margin-inline:auto}
:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:6px}
.skip{position:absolute;left:-999px;top:8px;background:var(--ink);color:var(--night);padding:8px 12px;border-radius:6px;z-index:9}
.skip:focus{left:8px}

/* sale strip (shown only when a sale is live in Admin → Pricing) */
.sale{display:none;background:var(--maple-grad);color:#fff;font-weight:500;font-size:15px}
.sale.on{display:block}
.sale .wrap{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 0;text-align:center}
.sale b{font-weight:800}
.sale s{opacity:.75}
.sale .sgo{background:#fff;color:var(--maple);font-weight:800;text-decoration:none;border-radius:999px;padding:6px 14px;white-space:nowrap}

header{padding:18px 0}
header .wrap{display:flex;align-items:center;gap:16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px;text-decoration:none;letter-spacing:-.01em}
.brand b{font-family:var(--fd);font-weight:400;letter-spacing:-.005em}
.brand svg{width:26px;height:26px;color:var(--maple-hi);flex:none}
.brand .bt{display:flex;flex-direction:column;line-height:1.1}
.brand .bt small{font-weight:600;font-size:13px;color:var(--slate);letter-spacing:0;white-space:nowrap}
header nav{margin-left:auto;display:flex;align-items:center;gap:6px}
header .btn{white-space:nowrap}
@media (max-width:520px){header .wrap{gap:8px}.brand .bt small{font-size:12px}.brand b{white-space:nowrap}header .btn.small{display:none}.lang{padding:8px 6px}}
.lang{padding:8px 12px;border-radius:999px;text-decoration:none;font-weight:500;color:var(--slate);white-space:nowrap}
.lang.signin{color:var(--ink);font-weight:700}
.lang .short{display:none}
@media (max-width:520px){.lang .full{display:none}.lang .short{display:inline}}
@media (max-width:400px){header .wrap{gap:4px}.brand{gap:8px;font-size:16px}.brand svg{width:22px;height:22px}.brand .bt small{font-size:11px}.lang{padding:8px 4px}}
.lang:hover{color:var(--ink);background:rgba(255,255,255,.07)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:12px;border:0;
  background:var(--maple);color:#fff;font:700 17px/1 var(--f);text-decoration:none;cursor:pointer}
.btn:not(.quiet){background:var(--maple-grad)}
.btn:hover{background:var(--maple-deep)}
.btn.small{min-height:40px;padding:0 16px;font-size:15px;border-radius:10px}
.btn:not(.quiet):not(.small){box-shadow:0 12px 28px -12px rgba(232,80,106,.65)}
.btn.quiet{background:var(--quiet-bg);color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--quiet-ring)}
.btn.quiet:hover{box-shadow:inset 0 0 0 1.5px var(--ink)}

/* hero */
/* the page opens on a northern night: the Canada outline in faint white, a maple glow and a trace of aurora */
body{position:relative;overflow-x:hidden;background:radial-gradient(900px 520px at 88% 0,rgba(232,80,106,.20),transparent 62%) no-repeat,radial-gradient(760px 460px at 4% 160px,rgba(63,193,165,.11),transparent 60%) no-repeat,linear-gradient(180deg,#0D1C35 0,var(--night) 960px) no-repeat,var(--night)}
.topclip{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
.topmap{position:absolute;right:max(-4%,calc(50% - 560px - 160px));top:60px;width:min(940px,78vw);height:auto;fill:rgba(255,255,255,.02);stroke:rgba(255,255,255,.15);stroke-width:1.2;stroke-linejoin:round;pointer-events:none;z-index:0}
header,main,footer,.sale{position:relative;z-index:1}
.hero{padding:40px 0 96px}
.hero .wrap{display:grid;grid-template-columns:1.05fr .95fr;gap:64px;align-items:center}
.eyebrow{display:flex;align-items:center;gap:8px;margin:0 0 18px;color:var(--gold);font-weight:700;font-size:16px}
.eyebrow svg{width:18px;height:18px;color:var(--maple-hi)}
h1{font-family:var(--fd);font-weight:400;font-size:clamp(36px,4.9vw,62px);line-height:1.02;letter-spacing:-.025em;margin:0 0 24px;text-wrap:balance}
h1 .soft{color:var(--slate)}
.trust{display:flex;flex-wrap:wrap;gap:10px 22px;margin:28px 0 0;padding:0;list-style:none;font-size:15px;color:var(--slate)}
.trust li{display:flex;align-items:center;gap:8px}
.trust svg{width:18px;height:18px;flex:none;color:var(--gold)}
.lede{font-size:20px;line-height:1.5;color:var(--slate);max-width:34em;margin:0 0 32px}
.note{margin:12px 0 0;font-size:15px;color:var(--slate)}

/* the exam slip: a live question from the free bank */
.slip{background:linear-gradient(180deg,rgba(20,36,60,.92),rgba(15,27,46,.96));border:1px solid rgba(255,255,255,.12);border-radius:20px;box-shadow:0 30px 60px -30px rgba(0,0,0,.8);overflow:hidden;backdrop-filter:blur(6px)}
.slip-top{display:flex;align-items:center;gap:12px;padding:16px 22px;border-bottom:1px solid var(--frost);font-size:15px;color:var(--slate)}
.slip-top strong{color:var(--ink);font-weight:700}
.slip-top .ch{margin-left:auto;text-align:right}
.slip-body{padding:22px}
.q{font-weight:700;font-size:22px;line-height:1.3;letter-spacing:-.01em;margin:0 0 18px;min-height:2.6em}
.opts{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.opt{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;border-radius:12px;border:1.5px solid var(--frost);
  background:rgba(255,255,255,.03);color:var(--ink);font:500 17px/1.35 var(--f);cursor:pointer}
.opt:hover:not([disabled]){border-color:rgba(255,255,255,.5);background:rgba(255,255,255,.06)}
.opt .k{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.09);font-weight:700;font-size:14px}
.opt.right{border-color:var(--pass);background:var(--pass-soft)}
.opt.right .k{background:var(--pass);color:#fff}
.opt.wrong{border-color:var(--maple);background:var(--maple-soft)}
.opt.wrong{border-color:var(--maple-hi)}
.opt.wrong .k{background:var(--maple-hi);color:#fff}
.opt[disabled]{cursor:default}
.fb{margin:16px 0 0;font-size:16px;line-height:1.5}
.fb:empty{display:none}
.fb strong{display:block}
.fb .story{display:block;margin-top:12px;padding:12px 14px;border-left:3px solid var(--gold);background:rgba(230,196,112,.08);border-radius:8px;font-size:15px}
.fb .story b{display:block;color:var(--gold);margin-bottom:2px}
.next{margin-top:16px}
.next[hidden]{display:none}

/* sections */
section{padding:96px 0}
section.band{background:linear-gradient(180deg,var(--deep),#0A1526);border-top:1px solid rgba(255,255,255,.05);border-bottom:1px solid rgba(255,255,255,.05)}
h2{font-family:var(--fd);font-weight:400;font-size:clamp(28px,3.4vw,42px);line-height:1.1;letter-spacing:-.02em;margin:0 0 16px;max-width:20em;text-wrap:balance}
.sub{font-size:19px;color:var(--slate);max-width:36em;margin:0 0 48px}

/* the test, in numbers: a 20-cell grid makes 15/20 visible */
.test{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:start}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:28px 32px;margin:0}
.facts div{border-top:2px solid var(--ink);padding-top:12px}
.facts div{border-top-color:var(--line-strong)}
.facts dt{font-family:var(--fd);font-weight:400;font-size:44px;line-height:1;letter-spacing:-.02em;color:#fff}
.facts dd{margin:8px 0 0;color:var(--slate)}
.grid20{display:grid;grid-template-columns:repeat(10,1fr);gap:8px;max-width:440px}
.grid20 i{aspect-ratio:1;border-radius:6px;background:var(--maple-grad);box-shadow:0 0 12px -2px rgba(232,80,106,.55)}
.grid20 i.x{background:transparent;box-shadow:inset 0 0 0 2px var(--frost)}
.gridcap{margin:14px 0 0;font-weight:700}
.src{display:inline-block;margin-top:28px;font-size:15px;color:var(--slate)}

/* how to prepare: a real sequence, so it's numbered */
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:32px;margin:40px 0 0;padding:0;list-style:none;counter-reset:st}
.steps li{position:relative;padding-top:64px}
.steps li:before{counter-increment:st;content:counter(st);position:absolute;top:0;left:0;width:44px;height:44px;border-radius:50%;
  display:grid;place-items:center;background:var(--maple);color:#fff;font-weight:800;font-size:20px}
.steps li:before{background:var(--maple-grad);box-shadow:0 0 0 6px rgba(232,80,106,.12)}
.steps li:not(:last-child):after{content:"";position:absolute;top:22px;left:56px;right:-20px;height:2px;background:linear-gradient(90deg,rgba(232,80,106,.55),var(--line))}
.steps h3{margin:0 0 8px;font-size:22px;font-weight:800;letter-spacing:-.01em}
.steps p{margin:0;color:var(--slate)}

/* plans */
.plans{width:100%;border-collapse:collapse;background:var(--paper);border-radius:20px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--frost)}
.plans th,.plans td{padding:18px 22px;text-align:left;vertical-align:top;border-bottom:1px solid var(--frost)}
.plans thead th{vertical-align:bottom;border-bottom:2px solid var(--line-strong)}
.plans thead td{width:24%;border-bottom:2px solid var(--line-strong)}
.plans thead th:nth-child(2){width:30%}
.plans tbody th{font-weight:700}
.plans tbody tr:last-child>*{border-bottom:0}
.plans .col-p{background:var(--plan-p)}
.plan-name{font-weight:800;font-size:20px}
.plan-price{display:block;margin-top:4px;font-family:var(--fd);font-weight:400;font-size:32px;letter-spacing:-.01em;line-height:1.1}
.plan-price s{font-size:18px;font-weight:500;color:var(--slate);margin-left:6px}
.plan-price small{font-family:var(--f);display:block;font-size:14px;font-weight:500;color:var(--slate);letter-spacing:0}
.yes{color:var(--pass);font-weight:800}
.no{color:var(--slate)}
.plans-cta{margin-top:28px;display:flex;gap:12px;flex-wrap:wrap}

/* chapters */
.chapters{display:grid;grid-template-columns:repeat(2,1fr);gap:0 48px;margin:0;padding:0;list-style:none;counter-reset:ch}
.chapters li{display:flex;align-items:center;gap:16px;padding:16px 0;border-bottom:1px solid var(--frost);font-size:19px;font-weight:500}
.chapters li:before{counter-increment:ch;content:counter(ch);flex:none;width:2ch;font-weight:800;color:var(--maple-hi);font-variant-numeric:tabular-nums}
.chapters .ic{margin-left:auto;font-size:22px}

/* faq */
.faqgrid{display:grid;grid-template-columns:.8fr 1.6fr;gap:64px;align-items:start}
.faqgrid h2{position:sticky;top:32px}
.faq{max-width:760px}
.faq details{border-bottom:1px solid var(--frost)}
.faq summary{list-style:none;cursor:pointer;padding:20px 40px 20px 0;font-weight:700;font-size:19px;position:relative}
.faq summary::-webkit-details-marker{display:none}
.faq summary:after{content:"+";position:absolute;right:4px;top:16px;font-size:26px;font-weight:500;color:var(--maple-hi)}
.faq details[open] summary:after{content:"–"}
.faq p{margin:0 0 22px;color:var(--slate);max-width:40em}

.final{background:radial-gradient(560px 240px at 50% 62%,rgba(232,80,106,.24),transparent 72%),linear-gradient(180deg,#0B1729,#0D1C35);color:#fff;text-align:center;border-top:1px solid rgba(255,255,255,.06)}
.final h2{margin-inline:auto}
.final p{color:var(--slate);font-size:19px;margin:0 0 32px}

/* made in Canada, kept in Canada */
.home{display:grid;grid-template-columns:.9fr 1.1fr;gap:64px;align-items:start}
.home .sub{margin-bottom:24px}
.home .stamp{display:inline-flex;align-items:center;gap:10px;padding:10px 16px 10px 12px;border-radius:999px;background:rgba(230,196,112,.1);border:1px solid rgba(230,196,112,.35);color:var(--gold);font-weight:700}
.home .stamp svg{width:22px;height:22px;color:var(--maple-hi)}
.pillars{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:0;padding:0;list-style:none}
.pillars li{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:22px}
.pillars h3{margin:0 0 6px;font-size:19px;font-weight:700;display:flex;align-items:flex-start;gap:10px;line-height:1.3}
.pillars h3 svg{width:22px;height:22px;flex:none;color:var(--gold);margin-top:1px}
.pillars p{margin:0;color:var(--slate);font-size:16px}
.home .fine{margin:18px 0 0;font-size:14px;color:var(--slate)}
.datamap{position:relative;margin:32px 0 0;max-width:330px}
.datamap svg{width:100%;height:auto;display:block;overflow:visible}
.datamap .land{fill:rgba(255,255,255,.03);stroke:rgba(255,255,255,.32);stroke-width:1.3;stroke-linejoin:round}
.datamap .pin{fill:var(--gold)}
.datamap .halo{fill:none;stroke:var(--gold);stroke-width:2;opacity:.55;transform-origin:var(--px) var(--py);transform-box:view-box}
.datamap figcaption{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:15px;color:var(--slate)}
.datamap figcaption b{color:var(--ink);font-weight:700}
.datamap figcaption i{width:10px;height:10px;border-radius:50%;background:var(--gold);box-shadow:0 0 10px var(--gold)}
@media (prefers-reduced-motion:no-preference){.datamap .halo{animation:ping 2.4s ease-out infinite}}
@keyframes ping{0%{transform:scale(.4);opacity:.8}100%{transform:scale(2.4);opacity:0}}

footer{padding:40px 0 56px;font-size:15px;color:var(--slate);border-top:1px solid rgba(255,255,255,.06)}
footer .made{display:inline-flex;align-items:center;gap:6px;color:var(--ink);font-weight:600}
footer .made svg{width:16px;height:16px;color:var(--maple-hi)}
footer .wrap{display:flex;gap:24px;flex-wrap:wrap;align-items:baseline}
footer p{margin:0;max-width:52em}
footer nav{margin-left:auto;display:flex;gap:18px;flex-wrap:wrap}

@media (max-width:900px){
  header .wrap{flex-wrap:wrap;row-gap:8px}header nav{flex-wrap:wrap;justify-content:flex-end;min-width:0}
  .hero{padding:20px 0 64px}
  .hero .wrap,.test,.home,.faqgrid{grid-template-columns:1fr;gap:40px}
  .faqgrid{gap:8px}.faqgrid h2{position:static}
  .topmap{right:-35%;top:90px;width:160vw;opacity:.6}
  section{padding:64px 0}
  .chapters{grid-template-columns:1fr}
  .steps{grid-template-columns:1fr;gap:28px}
  .steps li{padding:0 0 0 64px}
  .steps li:after{display:none}
}
@media (max-width:640px){
  body{font-size:16px}
  .lede{font-size:18px}
  header .open,header .qa{display:none}
  .q{font-size:20px}
  .facts dt{font-size:36px}
  .pillars{grid-template-columns:1fr}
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
`;

function page(lang) {
  const t = S[lang];
  const appHref = `/?app=1&lang=${lang}`;
  const otherHref = S[t.other].path;
  const canonical = appUrl + t.path;
  const priceSpan = `<span data-price>${lang === "fr" ? "14,99 $" : "$14.99"}</span>`;
  const cell = (v) => v === true ? `<span class="yes" aria-label="${t.yes}">✓</span>` : v === false ? `<span class="no" aria-label="${t.no}">—</span>` : esc(v).replace("__N__", '<span data-free-mistakes>5</span>');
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
<meta name="theme-color" content="#08111F">
<link rel="icon" href="/favicon.ico">
<link rel="preload" href="/landing/fonts/dmsans.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/landing/fonts/archivoblack.woff" as="font" type="font/woff" crossorigin>
<script type="application/ld+json">${JSON.stringify(appLd)}</script>
<script type="application/ld+json">${JSON.stringify(faqLd)}</script>
<style>
${CSS}</style>
</head>
<body>
<a class="skip" href="#main">${lang === "fr" ? "Aller au contenu" : "Skip to content"}</a>
<div class="sale" id="sale" role="region" aria-label="${lang === "fr" ? "Promotion" : "Sale"}"><div class="wrap"></div></div>
<div class="topclip" aria-hidden="true"><svg class="topmap" viewBox="0 0 700 560" aria-hidden="true"><path d="${MAP}"/></svg></div>
<header>
  <div class="wrap">
    <a class="brand" href="${t.path}">${leaf}<span class="bt"><b>${t.brand}</b><small>${t.tagShort ?? t.tag}</small></span></a>
    <nav>
      <a class="lang qa" href="${t.qaPath}">${t.qaNav}</a>
      <a class="lang qa" href="${QUIZ[lang].path}">${lang === "fr" ? "Quiz canadien" : "Fun quiz"}</a>
      <a class="lang" href="${otherHref}" hreflang="${t.other}" lang="${t.other}" aria-label="${t.other.toUpperCase()} ${t.otherName}"><span class="full">${t.otherName}</span><span class="short" aria-hidden="true">${t.other.toUpperCase()}</span></a>
      <a class="lang signin" href="/signin?app=1&lang=${lang}">${t.signIn}</a>
      <a class="btn small open" href="${appHref}">${t.open}</a>
    </nav>
  </div>
</header>

<main id="main">
<div class="hero">
  <div class="wrap">
    <div>
      <p class="eyebrow">${leaf}${esc(t.eyebrow)}</p>
      <h1>${esc(t.h1)}</h1>
      <p class="lede">${esc(t.lede)}</p>
      <a class="btn" href="${appHref}">${t.cta}</a>
      <p class="note">${t.ctaNote}</p>
      <ul class="trust">${t.trust.map((x, i) => `<li>${[ICON.leaf, ICON.shield, ICON.noeye][i]}${esc(x)}</li>`).join("")}</ul>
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

<section class="day band" aria-labelledby="h-test">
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

<section class="day" aria-labelledby="h-steps">
  <div class="wrap">
    <h2 id="h-steps">${t.stepsH}</h2>
    <ol class="steps">${t.steps.map(([h, d]) => `<li><h3>${h}</h3><p>${d}</p></li>`).join("")}</ol>
  </div>
</section>

<section class="nightband" aria-labelledby="h-home">
  <div class="wrap home">
    <div>
      <h2 id="h-home">${esc(t.homeH)}</h2>
      <p class="sub">${esc(t.homeP)}</p>
      <p class="stamp">${leaf}${esc(t.stamp)}</p>
      <figure class="datamap">
        <svg viewBox="0 0 700 560" role="img" aria-label="${esc(t.dataHere)}" style="--px:${MTL[0]}px;--py:${MTL[1]}px">
          <path class="land" d="${MAP}"/>
          <circle class="halo" cx="${MTL[0]}" cy="${MTL[1]}" r="12"/>
          <circle class="pin" cx="${MTL[0]}" cy="${MTL[1]}" r="7"/>
        </svg>
        <figcaption><i aria-hidden="true"></i><span>${esc(t.dataHere)}: <b>Montréal</b></span></figcaption>
      </figure>
    </div>
    <div>
      <ul class="pillars">${t.pillars.map(([h, d], i) => `<li><h3>${[ICON.shield, ICON.noeye, ICON.lang, ICON.card][i]}${esc(h)}</h3><p>${esc(d)}</p></li>`).join("")}</ul>
      ${legalReady ? `<p class="fine"><a href="${LEGAL[lang].privacy}">${esc(t.privacyMore)}</a></p>` : ""}
    </div>
  </div>
</section>

<section class="day" aria-labelledby="h-plans">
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

<section class="day band covmap" aria-labelledby="h-cov">
  <svg class="ghost" viewBox="0 0 700 560" aria-hidden="true"><path d="${MAP}"/></svg>
  <div class="wrap">
    <h2 id="h-cov">${t.covH}</h2>
    <p class="sub">${t.covP}</p>
    <ol class="chapters">${chapters.map((c) => `<li>${esc(c.title[lang])}<span class="ic" aria-hidden="true">${c.icon}</span></li>`).join("")}</ol>
    <a class="src" href="${GUIDE[lang]}" rel="noopener">${t.guide}</a>
  </div>
</section>

<section class="day" id="faq" aria-labelledby="h-faq">
  <div class="wrap faqgrid">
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
    <p><span class="made">${leaf}${esc(t.made)}</span> · © ${new Date().getFullYear()} ${t.brand}. ${t.foot}</p>
    <nav><a href="${t.qaPath}">${t.qaNav}</a><a href="${QUIZ[lang].path}">${QUIZ[lang].nav}</a>${legalReady ? `<a href="${LEGAL[lang].privacy}">${LEGAL[lang].privacyNav}</a><a href="${LEGAL[lang].terms}">${LEGAL[lang].termsNav}</a>` : ""}<a href="${otherHref}" hreflang="${t.other}" lang="${t.other}">${t.otherName}</a><a href="${GUIDE[lang]}" rel="noopener">${t.guide}</a></nav>
  </div>
</footer>

<script>
(function(){
  var LANG=${JSON.stringify(lang)}, API=${JSON.stringify(apiUrl)}, T=${JSON.stringify({ correct: t.correct, wrong: t.wrong, saleEnds: t.saleEnds, once: t.once, launchH: t.launchH, launchMsg: t.launchMsg, launchGo: t.launchGo, story: lang === "fr" ? "📜 L’histoire" : "📜 The story" })};
  var L="ABCD", $=function(id){return document.getElementById(id)};
  var money=function(n,c){return new Intl.NumberFormat(LANG+"-CA",{style:"currency",currency:c||"CAD"}).format(n)};
  var tx=function(o){return o&&(o[LANG]||o.en)||""};
  var esc=function(s){var d=document.createElement("div");d.textContent=s;return d.innerHTML};

  // Sample questions: answer in place, then draw another from the free bank.
  var pool=[], chapters={}, cur={correct:${sample.correct},explanation:${JSON.stringify(sample.explanation)},story:${JSON.stringify(sample.story ?? null)}};
  function bind(){
    [].forEach.call($("opts").querySelectorAll(".opt"),function(b){b.onclick=function(){answer(+b.dataset.i)}});
  }
  function answer(i){
    var bs=$("opts").querySelectorAll(".opt");
    [].forEach.call(bs,function(b,j){b.disabled=true;if(j===cur.correct)b.classList.add("right");else if(j===i)b.classList.add("wrong")});
    var ok=i===cur.correct, right=bs[cur.correct].textContent.slice(1).trim();
    $("fb").innerHTML="<strong>"+(ok?T.correct:T.wrong+" "+esc(right)+".")+"</strong>"+esc(tx(cur.explanation))+(cur.story&&tx(cur.story)?'<span class="story"><b>'+esc(T.story)+'</b>'+esc(tx(cur.story))+'</span>':"");
    if(pool.length)$("next").hidden=false;
  }
  function show(q){
    // Shuffle the answers each time so the right one isn't always in the same place.
    var ord=q.options.map(function(_,i){return i});for(var i=ord.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=ord[i];ord[i]=ord[j];ord[j]=x}
    cur={correct:ord.indexOf(q.correct),explanation:q.explanation,story:q.story};
    $("slipq").textContent=tx(q.prompt);$("slipch").textContent=tx(chapters[q.chapter]||CH[q.chapter]);$("fb").innerHTML="";$("next").hidden=true;
    $("opts").innerHTML=ord.map(function(k,i){return '<li><button class="opt" type="button" data-i="'+i+'"><span class="k">'+L[i]+'</span><span>'+esc(tx(q.options[k]))+'</span></button></li>'}).join("");
    bind();
  }
  var HOOKS=${JSON.stringify(HOOKS)}, CH=${JSON.stringify(CH)};
  if(HOOKS.length)show(HOOKS[Math.floor(Math.random()*HOOKS.length)]);else bind();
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
    if(typeof p.freeMistakes==="number")[].forEach.call(document.querySelectorAll("[data-free-mistakes]"),function(e){e.textContent=p.freeMistakes});
    if(p.sale&&p.price<p.basePrice){
      $("pp").innerHTML=esc(now)+"<s>"+esc(was)+"</s><small>"+esc(T.once)+"</small>";
      var end=p.sale.endsAt?" "+T.saleEnds+" "+new Date(p.sale.endsAt).toLocaleDateString(LANG+"-CA",{month:"long",day:"numeric"})+".":"";
      var s=$("sale"); s.firstChild.innerHTML="<b>"+esc(tx(p.sale.title)||("-"+p.sale.percentOff+"%"))+"</b><span>"+esc(tx(p.sale.message))+" "+esc(now)+" <s>"+esc(was)+"</s>"+esc(end)+"</span>";
      s.classList.add("on");
    }
    // No sale running, but a launch code is set (Admin → Pricing → Promotion): show it in the same strip.
    else if(p.quizOffer&&p.quizOffer.percentOff<100){
      var q=p.quizOffer, off=money(Math.round(p.basePrice*(100-q.percentOff))/100,p.currency);
      var until=q.expiresAt?" "+T.saleEnds+" "+new Date(q.expiresAt).toLocaleDateString(LANG+"-CA",{month:"long",day:"numeric"})+".":"";
      var href="/premium?code="+encodeURIComponent(q.code)+"&src=home-banner&lang="+LANG;
      var s2=$("sale"); s2.firstChild.innerHTML="<b>🎁 "+esc(T.launchH.replace("{p}",q.percentOff))+"</b><span>"+esc(T.launchMsg.replace("{now}",off).replace("{was}",was).replace("{c}",q.code))+esc(until)+"</span><a class='sgo' href='"+href+"'>"+esc(T.launchGo)+"</a>";
      s2.classList.add("on");
    }
  }).catch(function(){});
})();
</script>
</body>
</html>
`;
}

function qaPage(lang) {
  const t = S[lang], other = S[t.other];
  const canonical = appUrl + t.qaPath;
  const appHref = `/?app=1&lang=${lang}`;
  const ld = { "@context": "https://schema.org", "@type": "Quiz", name: t.qaH1, inLanguage: t.locale, about: "Canadian citizenship test",
    hasPart: QA.map((q) => ({ "@type": "Question", name: q.prompt[lang], acceptedAnswer: { "@type": "Answer", text: q.options[q.correct][lang] } })) };
  const byCh = chapters.map((c) => [c, QA.filter((q) => q.chapter === c.id)]).filter(([, qs]) => qs.length);
  let n = 0;
  return `<!doctype html>
<html lang="${t.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`${QA.length} ${t.qaH1.charAt(0).toLowerCase() + t.qaH1.slice(1)}`.replace(/^./, (c) => c.toUpperCase()))} | ${t.brand}</title>
<meta name="description" content="${esc(t.qaDesc)}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en-CA" href="${appUrl}${S.en.qaPath}">
<link rel="alternate" hreflang="fr-CA" href="${appUrl}${S.fr.qaPath}">
<meta property="og:title" content="${esc(t.qaH1)}">
<meta property="og:description" content="${esc(t.qaDesc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${appUrl}/landing/og-${lang}.png">
<meta name="theme-color" content="#08111F">
<link rel="icon" href="/favicon.ico">
<link rel="preload" href="/landing/fonts/dmsans.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/landing/fonts/archivoblack.woff" as="font" type="font/woff" crossorigin>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>${CSS}
.qa-h1{font-size:clamp(34px,5vw,56px);line-height:1.02;margin-bottom:20px}
.qa-list{list-style:none;margin:0;padding:0;max-width:760px}
.qa-ch{font-size:26px;font-weight:800;margin:56px 0 8px;letter-spacing:-.015em}
.qa-item{padding:24px 0;border-bottom:1px solid var(--frost)}
.qa-item h3{margin:0 0 12px;font-size:20px;line-height:1.35;font-weight:700}
.qa-item h3 span{color:var(--maple);margin-right:8px;font-variant-numeric:tabular-nums}
.qa-item ol{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:6px}
.qa-item ol li{display:flex;gap:10px}
.qa-item ol li b{flex:none;width:22px;color:var(--slate)}
.qa-item details summary{cursor:pointer;font-weight:700;color:var(--maple);width:max-content}
.qa-item details p{margin:8px 0 0;padding:12px 14px;background:var(--pass-soft);border-radius:10px}
.qa-more{margin:56px 0 0;max-width:760px;padding:28px;background:var(--paper);border-radius:20px;box-shadow:0 1px 0 var(--frost)}
.qa-more p{margin:0 0 18px;font-size:19px}
</style>
</head>
<body>
<header><div class="wrap">
  <a class="brand" href="${t.path}">${leaf}<span class="bt"><b>${t.brand}</b><small>${t.tagShort ?? t.tag}</small></span></a>
  <nav><a class="lang" href="${other.qaPath}" hreflang="${t.other}" lang="${t.other}">${t.otherName}</a><a class="btn small open" href="${appHref}">${t.open}</a></nav>
</div></header>
<main id="main" class="day"><div class="wrap" style="padding:32px 0 88px">
  <h1 class="qa-h1">${esc(t.qaH1)}</h1>
  <p class="sub" style="margin-bottom:0">${esc(t.qaIntro)}</p>
  ${byCh.map(([c, qs]) => `<h2 class="qa-ch">${esc(c.title[lang])}</h2><ol class="qa-list">${qs.map((q) => { n++; return `<li class="qa-item"><h3><span>${n}.</span>${esc(q.prompt[lang])}</h3><ol>${q.options.map((o, i) => `<li><b>${L[i]}</b>${esc(o[lang])}</li>`).join("")}</ol><details><summary>${t.show}</summary><p><strong>${t.answer}: ${L[q.correct]}. ${esc(q.options[q.correct][lang])}</strong><br>${esc(q.explanation[lang])}</p></details></li>`; }).join("")}</ol>`).join("")}
  <div class="qa-more"><p>${esc(t.qaMore)}</p><a class="btn" href="${appHref}">${t.cta}</a></div>
</div></main>
<footer><div class="wrap"><p>© ${new Date().getFullYear()} ${t.brand}. ${t.foot}</p>
  <nav><a href="${t.path}">${t.home}</a><a href="${QUIZ[lang].path}">${QUIZ[lang].nav}</a>${legalReady ? `<a href="${LEGAL[lang].privacy}">${LEGAL[lang].privacyNav}</a><a href="${LEGAL[lang].terms}">${LEGAL[lang].termsNav}</a>` : ""}<a href="${GUIDE[lang]}" rel="noopener">${t.guide}</a></nav></div></footer>
</body>
</html>
`;
}

// LANDING_PUBLIC_DIR writes into a build folder instead of the committed app/public (used for non-production deploys).
const publicDir = process.env.LANDING_PUBLIC_DIR || join(root, "app/public");
const outDir = join(publicDir, "landing");
mkdirSync(join(outDir, "fr"), { recursive: true });
writeFileSync(join(outDir, "index.html"), page("en"));
writeFileSync(join(outDir, "fr/index.html"), page("fr"));
mkdirSync(join(outDir, "practice-questions"), { recursive: true }); mkdirSync(join(outDir, "fr/questions-pratique"), { recursive: true });
writeFileSync(join(outDir, "practice-questions/index.html"), qaPage("en"));
writeFileSync(join(outDir, "fr/questions-pratique/index.html"), qaPage("fr"));
if (!legalReady) console.warn("⚠ Legal pages skipped: fill in landing/legal.config.json (operator, contactEmail, province).");
for (const [p, html] of [...quizPages({ S, CSS, esc, leaf, appUrl, apiUrl, free, GUIDE }), ...legalPages({ S, CSS, esc, leaf, appUrl }), ...passedPages({ S, CSS, esc, leaf, appUrl })]) {
  mkdirSync(join(outDir, p), { recursive: true });
  writeFileSync(join(outDir, p, "index.html"), html);
}
writeFileSync(join(publicDir, "robots.txt"), process.env.LANDING_NOINDEX
  ? "User-agent: *\nDisallow: /\n" // test environments stay out of search results
  : `User-agent: *\nAllow: /\nDisallow: /purchase/\nDisallow: /auth\nSitemap: ${appUrl}/sitemap.xml\n`);
writeFileSync(join(publicDir, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  [["/", "/", "/fr/"], ["/fr/", "/", "/fr/"], [S.en.qaPath, S.en.qaPath, S.fr.qaPath], [S.fr.qaPath, S.en.qaPath, S.fr.qaPath], [QUIZ.en.path, QUIZ.en.path, QUIZ.fr.path], [QUIZ.fr.path, QUIZ.en.path, QUIZ.fr.path]]
    .map(([p, en, fr]) => `  <url><loc>${appUrl}${p}</loc><xhtml:link rel="alternate" hreflang="en-CA" href="${appUrl}${en}"/><xhtml:link rel="alternate" hreflang="fr-CA" href="${appUrl}${fr}"/></url>`).join("\n") +
  `\n</urlset>\n`);
console.log(`Landing page built for ${appUrl} (${nQ} questions, ${chapters.length} chapters, ${QA.length} on the practice page)${apiUrl ? "" : " — no API URL, price will show the default"}`);

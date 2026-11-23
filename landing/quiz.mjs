// "How Canadian are you?" — a free, shareable 10-question quiz (5 from the study guide, 5 just for fun).
// Pages: /how-canadian/ and /fr/quiz-canadien/, plus one page per score (/how-canadian/7/) whose
// Open Graph tags carry that score's share image, so a shared result previews nicely on Facebook.
import fun from "../content/source/fun.mjs";
import { readFileSync } from "node:fs";
const BRAND = JSON.parse(readFileSync(new URL("../app/src/brand.json", import.meta.url), "utf8")).brand;

export const QUIZ = {
  en: {
    path: "/how-canadian/", nav: "How Canadian are you?",
    title: "How Canadian are you? Free 10-question quiz",
    h1: "How Canadian are you?",
    intro: "10 quick questions: half from the official citizenship study guide, half just for fun. It takes about 2 minutes.",
    start: "Start the quiz", next: "Next question", see: "See my result", of: "of",
    tagGuide: "From the study guide", tagFun: "Just for fun",
    correct: "Correct!", wrong: "Not quite. The answer is",
    youScored: "You scored", again: "Try again", fb: "Share on Facebook", share: "Share", copy: "Copy link", copied: "Link copied",
    friend: "Someone shared a score of __N__/10. Can you beat it?",
    ctaH: "Applying for citizenship?", ctaP: "The real test has 20 questions from Discover Canada, and you need 15 right to pass. Practise for free, with explanations.",
    ctaBtn: "Take a free practice test",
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
    start: "Commencer le quiz", next: "Question suivante", see: "Voir mon résultat", of: "sur",
    tagGuide: "Tirée du guide d’étude", tagFun: "Pour le plaisir",
    correct: "Bonne réponse !", wrong: "Pas tout à fait. La réponse :",
    youScored: "Votre résultat", again: "Recommencer", fb: "Partager sur Facebook", share: "Partager", copy: "Copier le lien", copied: "Lien copié",
    friend: "Quelqu’un a obtenu __N__/10. Pouvez-vous faire mieux ?",
    ctaH: "Vous demandez la citoyenneté ?", ctaP: "Le vrai examen compte 20 questions tirées de Découvrir le Canada, et il faut 15 bonnes réponses pour réussir. Exercez-vous gratuitement, avec explications.",
    ctaBtn: "Faire un test gratuit",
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

export function quizPages({ S, CSS, esc, leaf, appUrl, free, GUIDE }) {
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
    const ogImg = `${appUrl}/landing/og-quiz-${lang}-${score ?? "x"}.png`;
    const appHref = `/?app=1&lang=${lang}`;
    const T = { ...q, shareText: undefined, tiers: q.tiers, base };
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
<meta property="og:locale" content="${t.locale.replace("-", "_")}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${BRAND.primary}">
<link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<style>${CSS}
.qz{max-width:640px;margin:0 auto;padding:24px 0 72px}
.qz h1{font-size:clamp(38px,6vw,64px);margin-bottom:16px}
.qz .lede{margin-bottom:28px}
.friend{background:var(--paper);border-left:4px solid var(--maple);border-radius:10px;padding:14px 16px;margin:0 0 24px;font-weight:700}
.bar{height:6px;background:var(--frost);border-radius:6px;overflow:hidden;margin:0 0 18px}
.bar i{display:block;height:100%;background:var(--maple);transition:width .3s}
.meta{display:flex;justify-content:space-between;gap:12px;font-size:15px;color:var(--slate);margin:0 0 10px}
.tag{font-weight:700;color:var(--ink)}
.tag.fun{color:#8A5A12}
.fb{min-height:0}
.fact{display:block;margin-top:6px;color:var(--slate)}
.actions{margin-top:20px;display:flex;gap:10px;flex-wrap:wrap}
.score{font-weight:900;font-size:clamp(84px,16vw,144px);line-height:.9;letter-spacing:-.04em;color:var(--maple);margin:6px 0 8px}
.score small{font-size:.35em;color:var(--slate);letter-spacing:0}
.tier{font-size:clamp(28px,4vw,40px);font-weight:900;letter-spacing:-.02em;margin:0 0 6px}
.cta{margin-top:40px;padding:26px;background:var(--paper);border-radius:20px;box-shadow:0 1px 0 var(--frost)}
.cta h2{margin:0 0 6px;font-size:24px;letter-spacing:-.01em}
.cta p{margin:0 0 18px;color:var(--slate)}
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
    ${score == null ? "" : `<p class="friend">${esc(q.friend.replace("__N__", score))}</p>`}
    <h1>${esc(q.h1)}</h1>
    <p class="lede">${esc(q.intro)}</p>
    <button class="btn" id="start" type="button">${esc(q.start)}</button>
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
    <p class="meta">${esc(q.youScored)}</p>
    <p class="score" id="score"></p>
    <p class="tier" id="tier"></p>
    <p class="lede" id="blurb" style="margin-bottom:20px"></p>
    <div class="actions">
      <a class="btn" id="fbShare" target="_blank" rel="noopener">${esc(q.fb)}</a>
      <button class="btn quiet" id="nativeShare" type="button" hidden>${esc(q.share)}</button>
      <button class="btn quiet" id="copy" type="button">${esc(q.copy)}</button>
      <button class="btn quiet" id="again" type="button">${esc(q.again)}</button>
    </div>
    <div class="cta"><h2>${esc(q.ctaH)}</h2><p>${esc(q.ctaP)}</p><a class="btn" href="${appHref}">${esc(q.ctaBtn)}</a></div>
    <p class="small-note">${esc(q.note)}</p>
  </section>
</div></div></main>
<footer><div class="wrap"><p>© ${new Date().getFullYear()} ${t.brand}. ${t.foot}</p>
  <nav><a href="${t.path}">${t.home}</a><a href="${t.qaPath}">${t.qaNav}</a><a href="${GUIDE[lang]}" rel="noopener">${t.guide}</a></nav></div></footer>
<script>
(function(){
  var D=${JSON.stringify(data(lang))}, T=${JSON.stringify(T)}, SHARE=${JSON.stringify(Object.fromEntries(Array.from({ length: 11 }, (_, n) => [n, q.shareText(n, tierFor(lang, n)[1])])))};
  var L="ABCD", $=function(id){return document.getElementById(id)};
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
    $("score").innerHTML=n+"<small>/10</small>";$("tier").textContent=tier[3]+" "+tier[1];$("blurb").textContent=tier[2];
    $("fbShare").href="https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(url);
    if(navigator.share){$("nativeShare").hidden=false;$("nativeShare").onclick=function(){navigator.share({title:T.h1,text:SHARE[n],url:url}).catch(function(){})}}
    $("copy").onclick=function(){var s=SHARE[n]+" "+url;(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(function(){$("copy").textContent=T.copied}).catch(function(){prompt("",s)})};
    $("copy").textContent=T.copy;
    window.scrollTo(0,0);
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

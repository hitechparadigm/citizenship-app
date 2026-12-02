// Which language the AI coach answers in. Rule: French when the question is written in French, or when the learner
// chose French in the app (or the phone/browser is French: the app resolves "Automatic" and sends the result as `lang`).
// English only when both the app and the question are English. A question in another language is answered in that
// language, with the key terms in the app's language, because the test itself is in English or French.
export type AppLang = "en" | "fr";
export type Written = "en" | "fr" | "other" | "unknown";

const OTHER_SCRIPT = /[\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
// Words that mark a language. Words shared by languages (la, de, un, que, en, on, me, a, no) are left out on purpose.
const FR = new Set("le les une des du au aux et ou est sont qui quoi quel quelle quels quelles pourquoi comment quand dans pour avec sur ce cette ces il elle ils elles nous vous leur pas ne ça cela oui non être avoir fait ont suis sommes très aussi mais donc alors expliquez explique dites dis moi pouvez peux veux voudrais où à été était étaient signifie signifient seconde première après avant entre chez selon lors depuis peut peuvent doit doivent nombreux nombreuses lequel laquelle lesquels combien quoi".split(" "));
const EN = new Set("the of and to is are was were what who whom which when where how why does did do can could would should you your my it its this that these those in for with about explain tell please between from by not or if there their they have has had will am been".split(" "));
// Spanish, Portuguese and Italian markers, so "de la carta" isn't mistaken for French.
const OTHER = new Set("el los las del una uno unos unas qué cuál cuáles cómo dónde por para es está están son con sus más pero muy y não são você uma pelo pela dos das como onde quem é che sono per della dei gli di il lo cosa come perché quale quali".split(" "));

export function writtenLanguage(text: string): Written {
  const t = text.toLowerCase().normalize("NFC");
  if (OTHER_SCRIPT.test(t)) return "other";
  const words = t.match(/[\p{L}]+(?:['’][\p{L}]+)?/gu) ?? [];
  const elisions = (t.match(/\b(?:l|d|j|qu|c|n|s)['’]\p{L}/gu) ?? []).length; // l'habeas, qu'est-ce, c'est, d'un
  // French-only forms: inversion with -t-on / -il / -elle, and « guillemets »
  const inversions = (t.match(/-t-(?:on|il|elle)\b|\p{L}-(?:vous|nous|ils|elles)\b/gu) ?? []).length + (/[«»]/.test(t) ? 1 : 0);
  let fr = elisions + inversions, en = 0, other = 0;
  for (const w of words) {
    const base = w.replace(/['’].*$/, "");
    if (FR.has(w) || FR.has(base)) fr++;
    if (EN.has(w) || EN.has(base)) en++;
    if (OTHER.has(w)) other++;
  }
  if (other > fr && other > en) return "other";
  if (fr > en) return "fr";
  if (en > fr) return "en";
  if (fr === 0 && en === 0) return words.length >= 4 ? "other" : "unknown"; // no known word in a real sentence
  return /[éèêëàâçùûîïôœ]/.test(t) ? "fr" : "unknown";
}

/** `reply`: the language of the answer. `guide`: the language of the study material sent with the question. */
export function replyLanguage(app: AppLang, question: string): { reply: AppLang | "other"; guide: AppLang } {
  const w = writtenLanguage(question);
  if (w === "fr") return { reply: "fr", guide: "fr" };
  if (w === "other") return { reply: "other", guide: app };
  return { reply: app, guide: app }; // English or unclear: the app language decides, so a French app always answers in French
}

/** Messages the learner can see, in both languages (the app translates its own statuses; these are the server's). */
const MESSAGES = {
  ask: { en: "Ask a question", fr: "Posez une question" },
  tooLong: { en: "Please keep questions under {n} characters", fr: "Veuillez limiter vos questions à {n} caractères" },
  unavailable: { en: "The coach is not available right now.", fr: "L’assistant d’étude n’est pas disponible pour le moment." },
  busy: { en: "The coach is very busy right now. Please try again later.", fr: "L’assistant d’étude est très sollicité en ce moment. Réessayez plus tard." },
  noAnswer: { en: "The coach couldn't answer — try again", fr: "L’assistant n’a pas pu répondre. Réessayez." },
  offTopic: {
    en: "I can only help with the official study guide for the Canadian citizenship test. Try asking about Canada's history, government, rights and responsibilities, symbols or regions.",
    fr: "Je peux seulement vous aider avec le guide d’étude officiel pour l’examen de citoyenneté canadienne. Posez-moi une question sur l’histoire, le gouvernement, les droits et responsabilités, les symboles ou les régions du Canada.",
  },
} as const;
export const message = (key: keyof typeof MESSAGES, lang: AppLang, vars: Record<string, string | number> = {}) =>
  MESSAGES[key][lang].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

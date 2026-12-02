// Picks the lessons (and glossary entries) that are relevant to a learner's question, so the AI coach sends a few
// thousand tokens instead of the whole guide with every question. Plain keyword scoring (TF-IDF); no extra service.
// When the question has few words in common with our text (typically another language), the caller falls back to the
// whole guide: correctness first, cost second.
export interface Part { id: string; title: string; text: string }
export interface Index { parts: Part[]; tf: Map<string, number>[]; titleTerms: Set<string>[]; df: Map<string, number> }
export interface Hit { part: Part; score: number }

const STOP = new Set(("the a an of and or to in on for by is are was were be been with as at it its from that this these those their they there which who whom what when where how why does did do not no yes can may will has have had " +
  "about after before into than then also only more most one two each any all some such other what which " +
  "le la les un une des du de et ou a au aux en dans sur pour par est sont etait ete avec ce cette ces leurs ils elle elles qui que quoi quand ou comment pourquoi ne pas oui peut peuvent plus " +
  "canada canadian canadians canadien canadiens canadienne " +
  // words of study chat itself, which say nothing about the topic
  "explain explained explaining answer answers wrong correct incorrect right mistake mistakes question questions tell help please understand mean means meaning " +
  "matter matters important importance significant significance special famous known happen happened " +
  "expliquer explique expliquez reponse reponses erreur erreurs faux mauvaise bonne question questions dites aide aidez comprendre signifie pourquoi").split(" "));
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ");
const stem = (w: string) => (w.length > 4 ? w.replace(/(ations?|ements?|ing|ed|es|s|ly|x)$/, "") : w);
export const tokens = (s: string) => norm(s).split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);

export function buildIndex(parts: Part[]): Index {
  const tf = parts.map((p) => { const m = new Map<string, number>(); for (const t of tokens(p.text)) m.set(t, (m.get(t) ?? 0) + 1); return m; });
  const titleTerms = parts.map((p) => new Set(tokens(p.title)));
  const df = new Map<string, number>();
  for (const m of tf) for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  return { parts, tf, titleTerms, df };
}

/** Best parts for a query, best first, plus how many of the query's terms occur in the text at all. */
export function search(idx: Index, query: string, k: number): { hits: Hit[]; known: number; terms: number } {
  const terms = [...new Set(tokens(query))];
  const N = idx.parts.length;
  const known = terms.filter((t) => idx.df.has(t));
  const scores = idx.parts.map((part, i) => {
    let score = 0;
    for (const t of known) {
      const idf = Math.log(1 + N / (idx.df.get(t) ?? 1));
      const f = idx.tf[i].get(t) ?? 0;
      if (f) score += idf * (1 + Math.log(f));
      if (idx.titleTerms[i].has(t)) score += 2 * idf;
    }
    return { part, score };
  });
  return { hits: scores.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, k), known: known.length, terms: terms.length };
}

/** True when the question shares too few words with our text for keyword matching to be trusted. */
export const needsWholeGuide = (r: { hits: Hit[]; known: number; terms: number }) => r.hits.length === 0 || r.terms === 0 || r.known / r.terms < 0.5;

/** Picks lessons for the newest question first, so a switch of topic mid-session finds the new topic; earlier messages and
 *  the practice question being reviewed (`context`) only fill in when the newest message has too little to go on (a
 *  follow-up such as "why?"), or add one extra lesson. Returns null when matching isn't reliable: send the whole guide. */
export function retrieve(idx: Index, latest: string, context: string, k: number): Part[] | null {
  const primary = search(idx, latest, k);
  const ctx = context.trim() ? search(idx, context, k) : null;
  if (!needsWholeGuide(primary) && primary.known >= 2) {
    const picked = primary.hits.slice(0, k - 1).map((h) => h.part);
    const extra = ctx?.hits.find((h) => !picked.some((p) => p.id === h.part.id));
    if (extra) picked.push(extra.part); else if (primary.hits[k - 1]) picked.push(primary.hits[k - 1].part);
    return picked;
  }
  // The newest message says little (or nothing we know): lean on the conversation and the practice question.
  if (ctx && !needsWholeGuide(ctx)) return [...new Map([...ctx.hits, ...primary.hits].map((h) => [h.part.id, h.part])).values()].slice(0, k);
  if (!needsWholeGuide(primary)) return primary.hits.slice(0, k).map((h) => h.part);
  return null;
}

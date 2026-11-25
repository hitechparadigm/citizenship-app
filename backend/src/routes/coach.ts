// AI study coach: answers questions about the citizenship test using ONLY our study material (every lesson and the
// glossary: the whole guide, sent with each question and cached by the model), in the learner's language.
// Model: the Anthropic API or Amazon Bedrock (see lib/llm.ts).
//
// Limits (cost + abuse): sign-in required; free accounts get FREE_QUESTIONS in total, Premium gets PREMIUM_DAILY per day.
// Nothing personal is sent to the model: only the learner's question and our content.
import { get, increment, queryAll } from "../lib/db";
import { premiumHere } from "../lib/devices";
import { Event, HttpError, body, json, userId } from "../lib/http";
import { LlmUnavailable, chat, coachAvailable } from "../lib/llm";

export const FREE_QUESTIONS = 3;
export const PREMIUM_DAILY = 50;
const MAX_INPUT = 600;      // characters per user message
const MAX_TURNS = 6;        // conversation messages kept as context
const MAX_REVIEW = 10;      // practice questions explained in one request ("Explain my mistakes")

type L10n = Record<string, string | undefined>;
const pick = (v: L10n | string | undefined, lang: string) => (typeof v === "string" ? v : v?.[lang] || v?.en || "");
const day = () => new Date().toISOString().slice(0, 10);

// The whole study guide (every published lesson + the glossary), per language. It changes only on publish,
// so it is rebuilt at most every 5 minutes per warm Lambda, and the identical text lets the model cache it.
let guide: { at: number; text: Record<string, string> } | undefined;
async function guideText(lang: string) {
  if (!guide || Date.now() - guide.at > 5 * 60_000) {
    const [chapters, lessons, glossary] = await Promise.all([queryAll("CHAPTER"), queryAll("LESSON"), queryAll("GLOSSARY")]);
    const order = new Map(chapters.map((c: any) => [c.id, c.order ?? 99]));
    const live = lessons.filter((l: any) => l.status !== "draft")
      .sort((a: any, b: any) => (order.get(a.chapter) ?? 99) - (order.get(b.chapter) ?? 99) || (a.order ?? 0) - (b.order ?? 0));
    const build = (lg: string) => [
      ...live.map((l: any) => `## ${pick(l.title, lg)}\n${pick(l.body, lg)}`),
      `## Glossary\n${glossary.map((g: any) => `- ${pick(g.term, lg)}: ${pick(g.def, lg)}`).join("\n")}`,
    ].join("\n\n");
    guide = { at: Date.now(), text: { en: build("en"), fr: build("fr") } };
  }
  return guide.text[lang] ?? guide.text.en;
}

/** GET /coach — whether the coach works, and (signed in) how many questions this user has left. */
export async function status(ev: Event) {
  const available = await coachAvailable();
  let sub: string | undefined;
  try { sub = userId(ev); } catch { /* signed out: availability only */ }
  return json(200, { available, ...(sub ? await allowance(ev, sub) : {}) });
}

async function allowance(ev: Event, sub: string) {
  const premium = (await premiumHere(ev, sub)).premium;
  if (premium) {
    const d = await get<any>(`USER#${sub}`, `COACH#${day()}`);
    return { premium, limit: PREMIUM_DAILY, used: Number(d?.n ?? 0), left: Math.max(0, PREMIUM_DAILY - Number(d?.n ?? 0)), per: "day" as const };
  }
  const t = await get<any>(`USER#${sub}`, "COACH");
  return { premium, limit: FREE_QUESTIONS, used: Number(t?.n ?? 0), left: Math.max(0, FREE_QUESTIONS - Number(t?.n ?? 0)), per: "total" as const };
}

/** POST /coach { messages: [{ role: "user"|"assistant", text }], lang, questionId? } → { reply, left } */
export async function ask(ev: Event) {
  const sub = userId(ev);
  const { messages = [], lang: rawLang = "en", questionId, questionIds } = body<{ messages: { role: string; text: string }[]; lang?: string; questionId?: string; questionIds?: string[] }>(ev);
  const lang = rawLang === "fr" ? "fr" : "en";
  if (!Array.isArray(messages)) throw new HttpError(400, "Ask a question");
  // Every message is capped (earlier turns too), so a client can't send a huge history to run up the bill.
  const history = messages.filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
    .slice(-MAX_TURNS).map((m) => ({ role: m.role, text: m.text.slice(0, 1500) }));
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || !last.text.trim()) throw new HttpError(400, "Ask a question");
  if (last.text.length > MAX_INPUT) throw new HttpError(400, `Please keep questions under ${MAX_INPUT} characters`);

  const a = await allowance(ev, sub);
  if (a.left <= 0) return json(429, { error: "limit", ...a });

  const ids = [...new Set([questionId, ...(Array.isArray(questionIds) ? questionIds : [])].filter((x): x is string => typeof x === "string"))].slice(0, MAX_REVIEW);
  const qs = (await Promise.all(ids.map((id) => get<any>("Q", id)))).filter(Boolean);
  const reviewing = qs.map((q, n) => [
    qs.length > 1 ? `Practice question ${n + 1}:` : "The learner is reviewing this practice question:",
    `Question: ${pick(q.prompt, lang)}`,
    `Options: ${(q.options ?? []).map((o: any, i: number) => `${"ABCD"[i]}) ${pick(o, lang)}`).join("  ")}`,
    `Correct answer: ${pick(q.options?.[q.correct], lang)}`,
    q.explanation ? `Explanation: ${pick(q.explanation, lang)}` : "",
    q.story ? `Background: ${pick(q.story, lang)}` : "",
  ].filter(Boolean).join("\n")).join("\n\n");

  const appLang = lang === "fr" ? "Canadian French" : "Canadian English";
  const guideName = lang === "fr" ? "« Découvrir le Canada »" : "“Discover Canada”";
  // Block 1 (cached): instructions + the whole guide. Identical for every learner in this language.
  const rules = `You are the study coach in True North Pass, an independent app that helps people prepare for the Canadian citizenship test. It is not affiliated with the Government of Canada.
Language: reply in the language the learner writes in. If that is not English or French, still give the key terms, names and answers in ${appLang} in parentheses, because the test itself is in English or French. Otherwise use ${appLang} and the wording of the official guide ${guideName}.
Use ONLY the study guide below and the practice questions (if any). If the answer is not in them, say you can only help with what is in the official study guide.
Be accurate, warm and brief: at most 120 words for one question, about 40 words per item when explaining several practice questions. Plain sentences, no headings, no tables. When helpful, end with one short memory tip.
Do not give immigration, legal or application advice (eligibility, documents, timelines, fees, test-day rules for a specific person): say that IRCC (canada.ca) is the official source.
Never invent facts, dates or names.

STUDY GUIDE
${await guideText(lang)}`;
  const system = [{ text: rules, cache: true }, ...(reviewing ? [{ text: reviewing }] : [])];

  let r;
  try {
    r = await chat({ system, messages: history.map((h) => ({ role: h.role as "user" | "assistant", text: h.text.slice(0, MAX_INPUT * 2) })), maxTokens: qs.length > 1 ? 900 : 450 });
  } catch (e) {
    if (e instanceof LlmUnavailable) throw new HttpError(503, "The coach is not available right now.");
    throw e;
  }
  const reply = r.text;
  if (!reply) throw new HttpError(502, "The coach couldn't answer — try again");

  // Count only answered questions.
  if (a.premium) await increment(`USER#${sub}`, `COACH#${day()}`, { n: 1 });
  else await increment(`USER#${sub}`, "COACH", { n: 1 });
  await increment("STATS", `COACH#${day()}`, { questions: 1, inputTokens: r.usage.input, outputTokens: r.usage.output, cacheReadTokens: r.usage.cacheRead, cacheWriteTokens: r.usage.cacheWrite, [a.premium ? "premium" : "free"]: 1 });

  return json(200, { reply, left: a.left - 1, limit: a.limit, per: a.per, premium: a.premium });
}

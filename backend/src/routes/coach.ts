// AI study coach: answers questions about the citizenship test using ONLY our study material (lessons, glossary,
// and the question being reviewed), in the user's language, with Claude on Amazon Bedrock.
//
// Limits (cost + abuse): sign-in required; free accounts get FREE_QUESTIONS in total, Premium gets PREMIUM_DAILY per day.
// Each call sends a short slice of material (the relevant chapter's lessons), not the whole guide.
// Nothing personal is sent to the model: only the user's question and our content.
import { BedrockRuntimeClient, ConverseCommand, type Message } from "@aws-sdk/client-bedrock-runtime";
import { get, increment, queryAll } from "../lib/db";
import { premiumHere } from "../lib/devices";
import { Event, HttpError, body, json, userId } from "../lib/http";

const client = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION || process.env.AWS_REGION });
const MODEL = process.env.BEDROCK_MODEL_ID || "";
export const FREE_QUESTIONS = 3;
export const PREMIUM_DAILY = 50;
const MAX_INPUT = 600;      // characters per user message
const MAX_TURNS = 6;        // conversation messages kept as context

type L10n = Record<string, string | undefined>;
const pick = (v: L10n | string | undefined, lang: string) => (typeof v === "string" ? v : v?.[lang] || v?.en || "");
const day = () => new Date().toISOString().slice(0, 10);

// Lessons + glossary change only on publish; keep them for a few minutes per warm Lambda.
let material: { at: number; lessons: any[]; glossary: any[] } | undefined;
async function loadMaterial() {
  if (material && Date.now() - material.at < 5 * 60_000) return material;
  const [lessons, glossary] = await Promise.all([queryAll("LESSON"), queryAll("GLOSSARY")]);
  material = { at: Date.now(), lessons: lessons.filter((l: any) => l.status !== "draft"), glossary };
  return material;
}

/** Choose the material for this question: the reviewed question's chapter, else lessons sharing the most words. */
function relevant(m: NonNullable<typeof material>, lang: string, text: string, chapter?: string) {
  const words = new Set(text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) ?? []);
  const score = (s: string) => (s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) ?? []).filter((w) => words.has(w)).length;
  const ranked = m.lessons.map((l) => ({ l, s: (chapter && l.chapter === chapter ? 1000 : 0) + score(pick(l.title, lang) + " " + pick(l.body, lang)) }))
    .sort((a, b) => b.s - a.s).slice(0, 3).filter((x) => x.s > 0).map((x) => x.l);
  const terms = m.glossary.filter((g) => score(pick(g.term, lang)) > 0).slice(0, 8);
  return [
    ...ranked.map((l) => `## ${pick(l.title, lang)}\n${pick(l.body, lang)}`),
    terms.length ? `## Glossary\n${terms.map((g) => `- ${pick(g.term, lang)}: ${pick(g.def, lang)}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

/** GET /coach — how many questions this user has left. */
export async function status(ev: Event) {
  const sub = userId(ev);
  return json(200, await allowance(ev, sub));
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
  if (!MODEL) throw new HttpError(503, "The coach is not available right now.");
  const { messages = [], lang: rawLang = "en", questionId } = body<{ messages: { role: string; text: string }[]; lang?: string; questionId?: string }>(ev);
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

  const m = await loadMaterial();
  const q = questionId ? await get<any>("Q", questionId) : undefined;
  const reviewing = q ? [
    `The learner is reviewing this practice question:`,
    `Question: ${pick(q.prompt, lang)}`,
    `Options: ${(q.options ?? []).map((o: any, i: number) => `${"ABCD"[i]}) ${pick(o, lang)}`).join("  ")}`,
    `Correct answer: ${pick(q.options?.[q.correct], lang)}`,
    q.explanation ? `Explanation: ${pick(q.explanation, lang)}` : "",
    q.story ? `Background: ${pick(q.story, lang)}` : "",
  ].filter(Boolean).join("\n") : "";
  const studyText = relevant(m, lang, history.map((h) => h.text).join(" ") + " " + (q ? pick(q.prompt, lang) : ""), q?.chapter);

  const system = `You are the study coach in an app that helps people prepare for the Canadian citizenship test.
Answer in ${lang === "fr" ? "Canadian French, using the wording of the official guide « Découvrir le Canada »" : "Canadian English, using the wording of the official guide “Discover Canada”"}.
Use ONLY the study material below and the practice question (if any). If the answer is not in the material, say you can only help with what is in the official study guide, and suggest reading the guide.
Be accurate, warm and brief: at most 120 words, plain sentences, no headings, no tables. When helpful, end with one short memory tip.
Do not give immigration, legal or application advice (eligibility, documents, timelines, fees, test-day rules for a specific person): say that IRCC (canada.ca) is the official source.
Do not claim to be affiliated with the Government of Canada. Never invent facts, dates or names.

${reviewing ? reviewing + "\n\n" : ""}STUDY MATERIAL
${studyText || "(no matching lesson — rely only on the practice question above, or say it is not covered)"}`;

  const convo: Message[] = history.map((h) => ({ role: h.role as "user" | "assistant", content: [{ text: h.text.slice(0, MAX_INPUT * 2) }] }));
  let r;
  try {
    r = await client.send(new ConverseCommand({
      modelId: MODEL,
      system: [{ text: system }],
      messages: convo,
      inferenceConfig: { maxTokens: 400, temperature: 0.3 },
    }));
  } catch (e: any) {
    console.error("bedrock", MODEL, e); // see CloudWatch; users get a polite "unavailable" message (503)
    throw new HttpError(503, "The coach is not available right now.");
  }
  const reply = r.output?.message?.content?.map((c) => ("text" in c ? c.text : "")).join("").trim();
  if (!reply) throw new HttpError(502, "The coach couldn't answer — try again");

  // Count only answered questions.
  if (a.premium) await increment(`USER#${sub}`, `COACH#${day()}`, { n: 1 });
  else await increment(`USER#${sub}`, "COACH", { n: 1 });
  await increment("STATS", `COACH#${day()}`, { questions: 1, inputTokens: r.usage?.inputTokens ?? 0, outputTokens: r.usage?.outputTokens ?? 0, [a.premium ? "premium" : "free"]: 1 });

  return json(200, { reply, left: a.left - 1, limit: a.limit, per: a.per, premium: a.premium });
}

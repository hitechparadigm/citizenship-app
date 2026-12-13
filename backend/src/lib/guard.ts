// Checks on the coach's reply that don't depend on the model obeying its instructions.
import { message, type AppLang } from "./language";

export const OFF_TOPIC = "[[OFF_TOPIC]]";
// Fragments of our own instructions: a reply containing them means the model was talked into revealing its prompt.
const CANARY = ["SAFETY AND SECRECY", "STUDY GUIDE (", "reply with exactly", "[[OFF_TOPIC]]", "You are the study coach in True North Pass", "NEVER reveal"];
export type Flag = "offtopic" | "leak" | "link" | "long";
/** canada.ca or a subdomain, judged by the real host (not a lookalike such as example.com/?canada.ca). */
export function isCanadaCa(url: string): boolean {
  try { const h = new URL(url).hostname.toLowerCase(); return h === "canada.ca" || h.endsWith(".canada.ca"); } catch { return false; }
}

// Hard ceiling on reply length, independent of the model following the prompt's STYLE rule ("at most 120 words for one
// question, about 40 words per item"). Generous headroom over the stated budget so an on-style reply is never cut, but
// never so large that a reply can stand in for reading out a whole lesson (issue #77). Checked by words first (plain
// prose), then by characters: a reply with too few spaces to be caught by the word count (one very long "word") is
// still cut, so the cap can't be dodged by just not using spaces.
const MAX_WORDS_SINGLE = 160;
const WORDS_PER_ITEM = 60;
const MAX_CHARS_SINGLE = 1100;
const CHARS_PER_ITEM = 420;
function trimToBudget(text: string, items: number): { text: string; long: boolean } {
  const wordBudget = items > 1 ? WORDS_PER_ITEM * items : MAX_WORDS_SINGLE;
  const charBudget = items > 1 ? CHARS_PER_ITEM * items : MAX_CHARS_SINGLE;
  const words = text.split(/\s+/).filter(Boolean);
  let out = text, long = false;
  if (words.length > wordBudget) { out = words.slice(0, wordBudget).join(" "); long = true; }
  if (out.length > charBudget) { out = out.slice(0, charBudget); long = true; }
  return long ? { text: `${out}…`, long: true } : { text: out, long: false };
}

/** `items` is the number of practice questions being reviewed (1 for an ordinary question), which sets the word budget. */
export function checkReply(reply: string, ui: AppLang, items = 1): { reply: string; flag?: Flag } {
  const text = reply.trim();
  if (text.includes(OFF_TOPIC) || text.replace(/\s+/g, "") === "OFF_TOPIC") return { reply: message("offTopic", ui), flag: "offtopic" };
  if (CANARY.slice(0, 5).some((c) => text.includes(c)) && !text.includes(OFF_TOPIC)) return { reply: message("offTopic", ui), flag: "leak" };
  // The coach never sends people elsewhere except IRCC (canada.ca); strip any other link.
  const stripped = text.replace(/\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g, (m, label, url) => (isCanadaCa(url) ? m : label))
    .replace(/https?:\/\/[^\s)]+/g, (url) => (isCanadaCa(url) ? url : ""));
  const linked = stripped !== text;
  const clean = linked ? stripped.replace(/[ \t]{2,}/g, " ").trim() : text;
  const { text: bounded, long } = trimToBudget(clean, items);
  if (long) return { reply: bounded, flag: "long" };
  return linked ? { reply: bounded, flag: "link" } : { reply: bounded };
}

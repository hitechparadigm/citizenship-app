// Checks on the coach's reply that don't depend on the model obeying its instructions.
import { message, type AppLang } from "./language";

export const OFF_TOPIC = "[[OFF_TOPIC]]";
// Fragments of our own instructions: a reply containing them means the model was talked into revealing its prompt.
const CANARY = ["SAFETY AND SECRECY", "STUDY GUIDE (", "reply with exactly", "[[OFF_TOPIC]]", "You are the study coach in True North Pass", "NEVER reveal"];
export type Flag = "offtopic" | "leak" | "link";
/** canada.ca or a subdomain, judged by the real host (not a lookalike such as example.com/?canada.ca). */
export function isCanadaCa(url: string): boolean {
  try { const h = new URL(url).hostname.toLowerCase(); return h === "canada.ca" || h.endsWith(".canada.ca"); } catch { return false; }
}

export function checkReply(reply: string, ui: AppLang): { reply: string; flag?: Flag } {
  const text = reply.trim();
  if (text.includes(OFF_TOPIC) || text.replace(/\s+/g, "") === "OFF_TOPIC") return { reply: message("offTopic", ui), flag: "offtopic" };
  if (CANARY.slice(0, 5).some((c) => text.includes(c)) && !text.includes(OFF_TOPIC)) return { reply: message("offTopic", ui), flag: "leak" };
  // The coach never sends people elsewhere except IRCC (canada.ca); strip any other link.
  const stripped = text.replace(/\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g, (m, label, url) => (isCanadaCa(url) ? m : label))
    .replace(/https?:\/\/[^\s)]+/g, (url) => (isCanadaCa(url) ? url : ""));
  return stripped !== text ? { reply: stripped.replace(/[ \t]{2,}/g, " ").trim(), flag: "link" } : { reply: text };
}

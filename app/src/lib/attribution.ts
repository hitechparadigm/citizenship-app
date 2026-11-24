// Remembers where a visitor came from (?src=telegram, or utm_source) and a discount code from the link (?code=QUIZ30).
// Web only. The landing pages save the same keys, so a visitor who arrives on the quiz and opens the app later keeps both.
// The channel is sent once, when the account is first created; the code pre-fills the Premium screen.
import { Platform } from "react-native";

const SRC = "tnp_src", CODE = "tnp_code";
const store = () => { try { return Platform.OS === "web" ? window.localStorage : null; } catch { return null; } };
const clean = (v: string | null, re: RegExp) => { const s = (v ?? "").trim(); return re.test(s) ? s : null; };

/** Call once at start-up on web. The first channel wins; a newer code replaces an older one. */
export function captureFromUrl() {
  const ls = store();
  if (!ls) return;
  try {
    const q = new URLSearchParams(window.location.search);
    const src = clean((q.get("src") || q.get("utm_source") || "").toLowerCase(), /^[a-z0-9_-]{1,30}$/);
    if (src && !ls.getItem(SRC)) ls.setItem(SRC, src);
    const code = clean((q.get("code") || "").toUpperCase(), /^[A-Z0-9_-]{3,30}$/);
    if (code) ls.setItem(CODE, code);
  } catch {}
}

export const getSrc = () => store()?.getItem(SRC) ?? null;
export const getCode = () => store()?.getItem(CODE) ?? null;
export const clearCode = () => { try { store()?.removeItem(CODE); } catch {} };

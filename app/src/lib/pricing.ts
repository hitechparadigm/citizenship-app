import { config, demoMode } from "../config";
import type { Localized } from "../i18n";

export interface Offer {
  currency: string; basePrice: number; price: number; percentOff: number;
  source: "sale" | "code" | null; code: string | null; codeStatus: "valid" | "invalid" | null;
  sale: { title?: Localized; message?: Localized; endsAt: string | null; percentOff: number } | null;
  description: Localized | null;
  /** Story cards a free user can open per free test (-1 = all). Set in Admin → Pricing. */
  freeStories?: number;
  /** Missed questions a free user can retry after each free test. */
  freeMistakes?: number;
  /** Web checkouts that are set up on the server (missing = assume both, for older servers). */
  methods?: { card: boolean; paypal: boolean };
  /** The AI coach has a model configured (Anthropic API or Bedrock). Missing/false = hide the coach. */
  coach?: boolean;
  /** Free trial length for new accounts (0 = none). */
  trialDays?: number;
  /** Discount advertised on the fun-quiz result page, while its code is valid. */
  quizOffer?: { code: string; percentOff: number; expiresAt: string | null } | null;
}

const fallback = (): Offer => {
  const base = Number((config.priceLabel.match(/[\d.]+/) ?? ["14.99"])[0]);
  return { currency: "CAD", basePrice: base, price: base, percentOff: 0, source: null, code: null, codeStatus: null, sale: null, description: null, freeStories: 4, freeMistakes: 5 };
};

/** Current price and live sale; pass a code to validate it. Public endpoint, no sign-in needed. */
export async function fetchOffer(code?: string): Promise<Offer> {
  if (demoMode) return fallback();
  try {
    const r = await fetch(`${config.apiUrl}/pricing${code ? `?code=${encodeURIComponent(code)}` : ""}`);
    return r.ok ? ((await r.json()) as Offer) : fallback();
  } catch { return fallback(); }
}

export const money = (n: number, lang: string, currency = "CAD") =>
  new Intl.NumberFormat(`${lang}-CA`, { style: "currency", currency, minimumFractionDigits: 2 }).format(n);

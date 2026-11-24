// Pricing, sales and discount codes — edited in Admin → Pricing, stored in DynamoDB (pk "CONFIG", sk "pricing").
// The server is the single source of truth: checkout amounts are always computed here.
import { get, put } from "./db";

type L10n = { en?: string; fr?: string };
export interface Sale {
  active: boolean;
  percentOff: number;          // e.g. 40
  startsAt?: string | null;    // ISO; null = now
  endsAt?: string | null;      // ISO; null = until switched off
  title?: L10n;                // banner headline, e.g. "Black Friday"
  message?: L10n;              // banner text
}
export interface Coupon {
  code: string;                // stored upper-case
  percentOff: number;
  expiresAt?: string | null;
  maxUses?: number | null;
  uses?: number;
  active: boolean;
  note?: string;
}
export interface Pricing {
  currency: string;            // "CAD"
  basePrice: number;           // 14.99
  description?: L10n;          // text on the Premium screen
  sale?: Sale;
  coupons: Coupon[];
  /** Story cards a free user can open per free test (-1 = all). */
  freeStories?: number;
  /** Missed questions a free user can retry after each free test. */
  freeMistakes?: number;
  /** Free Premium trial length for new accounts, in days (0 = no trial). One trial per account and per email. */
  trialDays?: number;
  /** Discount code advertised on the fun-quiz result page (must be one of the coupons; empty = no offer shown). */
  quizCode?: string | null;
  updatedAt?: string;
}

const KEY = { pk: "CONFIG", sk: "pricing" };
export const DEFAULT_FREE_STORIES = 4;
export const DEFAULT_FREE_MISTAKES = 5;
export const DEFAULT_TRIAL_DAYS = 7;
let cache: { at: number; value: Pricing } | undefined;

export async function getPricing(fresh = false): Promise<Pricing> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.value;
  const item = await get<Pricing & { pk: string; sk: string }>(KEY.pk, KEY.sk);
  const value: Pricing = item
    ? { currency: item.currency, basePrice: Number(item.basePrice), description: item.description, sale: item.sale, coupons: item.coupons ?? [], freeStories: item.freeStories ?? DEFAULT_FREE_STORIES, freeMistakes: item.freeMistakes ?? DEFAULT_FREE_MISTAKES, trialDays: item.trialDays ?? DEFAULT_TRIAL_DAYS, quizCode: item.quizCode ?? null, updatedAt: item.updatedAt }
    : { currency: process.env.PRICE_CURRENCY || "CAD", basePrice: Number(process.env.PRICE_AMOUNT || "14.99"), coupons: [], freeStories: DEFAULT_FREE_STORIES, freeMistakes: DEFAULT_FREE_MISTAKES, trialDays: DEFAULT_TRIAL_DAYS, quizCode: null };
  cache = { at: Date.now(), value };
  return value;
}

export async function savePricing(p: Pricing) {
  if (!(p.basePrice > 0 && p.basePrice < 1000)) throw new Error("basePrice must be between 0 and 1000");
  if (p.sale && !(p.sale.percentOff >= 0 && p.sale.percentOff < 100)) throw new Error("sale.percentOff must be 0–99");
  if (p.freeStories !== undefined && !(Number.isInteger(p.freeStories) && p.freeStories >= -1 && p.freeStories <= 20)) throw new Error("freeStories must be -1 (all) or 0–20");
  if (p.freeMistakes !== undefined && !(Number.isInteger(p.freeMistakes) && p.freeMistakes >= 0 && p.freeMistakes <= 20)) throw new Error("freeMistakes must be 0–20");
  if (p.trialDays !== undefined && !(Number.isInteger(p.trialDays) && p.trialDays >= 0 && p.trialDays <= 30)) throw new Error("trialDays must be 0–30 (0 = no trial)");
  if (p.quizCode) p.quizCode = p.quizCode.trim().toUpperCase();
  if (p.quizCode && !(p.coupons ?? []).some((c) => c.code.toUpperCase() === p.quizCode)) throw new Error(`Quiz offer code ${p.quizCode} must be one of the discount codes below`);
  if (!p.quizCode) p.quizCode = null;
  for (const c of p.coupons ?? []) {
    if (!/^[A-Z0-9_-]{3,30}$/.test(c.code)) throw new Error(`Invalid code "${c.code}" (3–30 letters/digits)`);
    if (!(c.percentOff > 0 && c.percentOff <= 100)) throw new Error(`Code ${c.code}: percentOff must be 1–100`);
  }
  const value = { ...p, coupons: (p.coupons ?? []).map((c) => ({ ...c, code: c.code.toUpperCase() })), updatedAt: new Date().toISOString() };
  await put({ ...KEY, ...value });
  cache = { at: Date.now(), value };
  return value;
}

export function saleIsLive(s: Sale | undefined, now = Date.now()) {
  if (!s?.active || !s.percentOff) return false;
  if (s.startsAt && Date.parse(s.startsAt) > now) return false;
  if (s.endsAt && Date.parse(s.endsAt) < now) return false;
  return true;
}

function couponIsValid(c: Coupon | undefined, now = Date.now()) {
  if (!c?.active) return false;
  if (c.expiresAt && Date.parse(c.expiresAt) < now) return false;
  if (c.maxUses && (c.uses ?? 0) >= c.maxUses) return false;
  return true;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** The offer a customer sees / pays. A code and a sale don't stack: the bigger discount wins. */
export function computeOffer(p: Pricing, code?: string) {
  const sale = saleIsLive(p.sale) ? p.sale! : undefined;
  const coupon = code ? p.coupons.find((c) => c.code === code.trim().toUpperCase()) : undefined;
  const couponOk = couponIsValid(coupon);
  const salePct = sale?.percentOff ?? 0;
  const codePct = couponOk ? coupon!.percentOff : 0;
  const percentOff = Math.max(salePct, codePct);
  const price = Math.max(0, round(p.basePrice * (1 - percentOff / 100)));
  return {
    currency: p.currency,
    basePrice: p.basePrice,
    price,
    percentOff,
    source: percentOff === 0 ? null : codePct >= salePct && couponOk ? "code" : "sale",
    code: couponOk ? coupon!.code : null,
    codeStatus: !code ? null : couponOk ? "valid" : "invalid",
    sale: sale ? { title: sale.title, message: sale.message, endsAt: sale.endsAt ?? null, percentOff: salePct } : null,
    description: p.description ?? null,
    freeStories: p.freeStories ?? DEFAULT_FREE_STORIES,
    freeMistakes: p.freeMistakes ?? DEFAULT_FREE_MISTAKES,
    trialDays: p.trialDays ?? DEFAULT_TRIAL_DAYS,
    quizOffer: quizOffer(p),
  };
}

/** The discount shown on the fun-quiz result page, only while its code is valid (active, not expired, uses left). */
function quizOffer(p: Pricing) {
  const c = p.quizCode ? p.coupons.find((x) => x.code === p.quizCode) : undefined;
  if (!c || !couponIsValid(c) || c.percentOff >= 100) return null;
  return { code: c.code, percentOff: c.percentOff, expiresAt: c.expiresAt ?? null };
}

export async function recordCouponUse(code: string | null | undefined) {
  if (!code) return;
  const p = await getPricing(true);
  const c = p.coupons.find((x) => x.code === code);
  if (!c) return;
  c.uses = (c.uses ?? 0) + 1;
  await savePricing(p);
}

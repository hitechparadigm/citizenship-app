// Pricing, sales and discount codes — edited in Admin → Pricing, stored in DynamoDB (pk "CONFIG", sk "pricing").
// The server is the single source of truth: checkout amounts are always computed here.
import { get, increment, put, queryAll, release, reserve } from "./db";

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

/** How often each code has been used. One record per code, changed only by atomic updates (see redeemCoupon), so counts are
 *  exact under parallel payments and never overwrite an admin's edit of the pricing document. */
const USES_PK = "COUPONUSE";
async function withUses<T extends { coupons: Coupon[] }>(p: T): Promise<T> {
  if (!p.coupons.length) return p;
  const counts = new Map((await queryAll<{ sk: string; n?: number }>(USES_PK)).map((r) => [r.sk, Number(r.n ?? 0)]));
  return { ...p, coupons: p.coupons.map((c) => ({ ...c, uses: counts.get(c.code) ?? 0 })) };
}

export async function getPricing(fresh = false): Promise<Pricing> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.value;
  const item = await get<Pricing & { pk: string; sk: string }>(KEY.pk, KEY.sk);
  const stored: Pricing = item
    ? { currency: item.currency, basePrice: Number(item.basePrice), description: item.description, sale: item.sale, coupons: item.coupons ?? [], freeStories: item.freeStories ?? DEFAULT_FREE_STORIES, freeMistakes: item.freeMistakes ?? DEFAULT_FREE_MISTAKES, trialDays: item.trialDays ?? DEFAULT_TRIAL_DAYS, quizCode: item.quizCode ?? null, updatedAt: item.updatedAt }
    : { currency: process.env.PRICE_CURRENCY || "CAD", basePrice: Number(process.env.PRICE_AMOUNT || "14.99"), coupons: [], freeStories: DEFAULT_FREE_STORIES, freeMistakes: DEFAULT_FREE_MISTAKES, trialDays: DEFAULT_TRIAL_DAYS, quizCode: null };
  const value = await withUses(stored);
  cache = { at: Date.now(), value };
  return value;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);
const l10n = (v: unknown, max: number): L10n | undefined => (v && typeof v === "object" ? { en: text((v as L10n).en, max), fr: text((v as L10n).fr, max) } : undefined);
const isoOrNull = (v: unknown, what: string): string | null => {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || v.length > 40 || !Number.isFinite(Date.parse(v))) throw new Error(`${what} must be a date`);
  return v;
};

/** Validates the admin's pricing and stores only the fields we know. The key is set last, so nothing in the request can
 *  point the write at another record. Use counts are not stored here (see USES_PK). */
export async function savePricing(input: Pricing) {
  const p: any = input && typeof input === "object" ? input : {};
  const currency = String(p.currency ?? "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("currency must be a 3-letter code such as CAD");
  const basePrice = typeof p.basePrice === "number" ? p.basePrice : Number.NaN;
  if (!(basePrice > 0 && basePrice < 1000)) throw new Error("basePrice must be a number between 0 and 1000");
  if (p.sale !== undefined && p.sale !== null && typeof p.sale !== "object") throw new Error("sale must be an object");
  if (p.sale && !(Number(p.sale.percentOff) >= 0 && Number(p.sale.percentOff) < 100)) throw new Error("sale.percentOff must be 0–99");
  if (p.freeStories !== undefined && !(Number.isInteger(p.freeStories) && p.freeStories >= -1 && p.freeStories <= 20)) throw new Error("freeStories must be -1 (all) or 0–20");
  if (p.freeMistakes !== undefined && !(Number.isInteger(p.freeMistakes) && p.freeMistakes >= 0 && p.freeMistakes <= 20)) throw new Error("freeMistakes must be 0–20");
  if (p.trialDays !== undefined && !(Number.isInteger(p.trialDays) && p.trialDays >= 0 && p.trialDays <= 30)) throw new Error("trialDays must be 0–30 (0 = no trial)");
  if (p.coupons !== undefined && !Array.isArray(p.coupons)) throw new Error("coupons must be a list");
  const rawCoupons: any[] = p.coupons ?? [];
  if (rawCoupons.length > 200) throw new Error("At most 200 discount codes");
  const seen = new Set<string>();
  const coupons: Coupon[] = rawCoupons.map((c) => {
    const code = String(c?.code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Error(`Invalid code "${String(c?.code ?? "").slice(0, 40)}" (3–30 letters/digits)`);
    if (seen.has(code)) throw new Error(`Code ${code} appears twice`);
    seen.add(code);
    if (!(Number(c.percentOff) > 0 && Number(c.percentOff) <= 100)) throw new Error(`Code ${code}: percentOff must be 1–100`);
    const maxUses = c.maxUses === undefined || c.maxUses === null ? null : c.maxUses;
    if (maxUses !== null && !(Number.isInteger(maxUses) && maxUses >= 1 && maxUses <= 1_000_000)) throw new Error(`Code ${code}: maxUses must be a whole number of at least 1, or empty`);
    return { code, percentOff: Number(c.percentOff), expiresAt: isoOrNull(c.expiresAt, `Code ${code}: expiresAt`), maxUses, active: !!c.active, note: text(c.note, 200) };
  });
  let quizCode: string | null = typeof p.quizCode === "string" && p.quizCode.trim() ? p.quizCode.trim().toUpperCase() : null;
  if (quizCode && !seen.has(quizCode)) throw new Error(`Quiz offer code ${quizCode} must be one of the discount codes below`);
  const sale: Sale | undefined = p.sale ? { active: !!p.sale.active, percentOff: Number(p.sale.percentOff), startsAt: isoOrNull(p.sale.startsAt, "sale.startsAt"), endsAt: isoOrNull(p.sale.endsAt, "sale.endsAt"), title: l10n(p.sale.title, 120), message: l10n(p.sale.message, 400) } : undefined;
  const value: Pricing = { currency, basePrice, description: l10n(p.description, 600), sale, coupons, freeStories: p.freeStories, freeMistakes: p.freeMistakes, trialDays: p.trialDays, quizCode, updatedAt: new Date().toISOString() };
  await put({ ...value, pk: KEY.pk, sk: KEY.sk });
  const shown = await withUses(value);
  cache = { at: Date.now(), value: shown };
  return shown;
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

/** Counts one redemption. With a limit, takes it only while the code still has uses left (one atomic conditional write) and
 *  returns false when it is used up: for codes that grant Premium without a payment, that is the whole check. */
export async function redeemCoupon(code: string, maxUses?: number | null): Promise<boolean> {
  if (maxUses) return reserve(USES_PK, code, maxUses);
  await increment(USES_PK, code, { n: 1 });
  return true;
}
/** Gives a counted use back (the grant did not happen). */
export async function releaseCoupon(code: string): Promise<void> {
  await release(USES_PK, code);
}
/** After a payment: count the use of a code that exists. A paid use cannot be refused once the money has moved, so it is not capped here. */
export async function recordCouponUse(code: string | null | undefined) {
  if (!code) return;
  const p = await getPricing(true);
  if (!p.coupons.some((c) => c.code === code)) return;
  await redeemCoupon(code);
}

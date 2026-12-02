// Web: Stripe Checkout or PayPal, both via redirect. The backend grants premium
// (Stripe webhook / PayPal capture) and the app re-reads /me on return.
import { api } from "./api";

export async function initPurchases(_userId: string) {}
export async function storePrice(): Promise<string | null> { return null; }
export async function buyPremium(): Promise<boolean> { throw new Error("Use webCheckout on web"); }
export async function restore(): Promise<boolean> { return false; }
export async function storeHasPremium(): Promise<boolean> { return false; }
export async function logOutPurchases() {}

/** Only ever send the browser to the payment providers (or back to our own site), whatever the server returns. */
function go(url?: string) {
  const u = url ? new URL(url, window.location.origin) : null;
  const ok = !!u && u.protocol === "https:" && (u.hostname === window.location.hostname || /(^|\.)(stripe\.com|paypal\.com)$/.test(u.hostname));
  if (!ok) throw new Error("Unexpected checkout address");
  window.location.assign(u!.toString());
}
export const webCheckout = {
  /** Returns "granted" for 100%-off codes (no payment page), otherwise redirects to Stripe. */
  async stripe(lang: string, code?: string) {
    const r = await api<{ url?: string; granted?: boolean }>("/pay/stripe/checkout", { method: "POST", auth: true, body: { lang, code } });
    if (r.granted) return "granted";
    go(r.url);
  },
  async paypal(lang: string, code?: string) {
    const r = await api<{ url?: string; granted?: boolean }>("/pay/paypal/order", { method: "POST", auth: true, body: { lang, code } });
    if (r.granted) return "granted";
    go(r.url);
  },
  async capturePaypal(orderId: string) {
    return api<{ premium: boolean }>("/pay/paypal/capture", { method: "POST", auth: true, body: { orderId } });
  },
};

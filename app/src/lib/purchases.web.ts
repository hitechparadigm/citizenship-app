// Web: Stripe Checkout or PayPal, both via redirect. The backend grants premium
// (Stripe webhook / PayPal capture) and the app re-reads /me on return.
import { api } from "./api";

export async function initPurchases(_userId: string) {}
export async function storePrice(): Promise<string | null> { return null; }
export async function buyPremium(): Promise<boolean> { throw new Error("Use webCheckout on web"); }
export async function restore(): Promise<boolean> { return false; }
export async function storeHasPremium(): Promise<boolean> { return false; }
export async function logOutPurchases() {}

export const webCheckout = {
  async stripe(lang: string) {
    const { url } = await api<{ url: string }>("/pay/stripe/checkout", { method: "POST", auth: true, body: { lang } });
    window.location.assign(url);
  },
  async paypal(lang: string) {
    const { url } = await api<{ url: string }>("/pay/paypal/order", { method: "POST", auth: true, body: { lang } });
    window.location.assign(url);
  },
  async capturePaypal(orderId: string) {
    return api<{ premium: boolean }>("/pay/paypal/capture", { method: "POST", auth: true, body: { orderId } });
  },
};

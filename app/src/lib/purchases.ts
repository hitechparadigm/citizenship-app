// Native (iOS / Android): Apple / Google in-app purchase through RevenueCat.
// Required by App Store & Google Play rules for unlocking digital content in Canada.
// The RevenueCat webhook (backend) grants the same "premium" entitlement used on the web.
import { Platform } from "react-native";
import Purchases, { LOG_LEVEL } from "react-native-purchases";
import { config } from "../config";

let configuredFor: string | null = null;

export async function initPurchases(userId: string) {
  const apiKey = Platform.OS === "ios" ? config.rcIosKey : config.rcAndroidKey;
  if (!apiKey) return;
  if (!configuredFor) {
    Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey, appUserID: userId });
  } else if (configuredFor !== userId) {
    await Purchases.logIn(userId);
  }
  configuredFor = userId;
}

export async function storePrice(): Promise<string | null> {
  try {
    const o = await Purchases.getOfferings();
    return o.current?.availablePackages[0]?.product.priceString ?? null;
  } catch { return null; }
}

/** Returns true when the "premium" entitlement is active after purchase. */
export async function buyPremium(): Promise<boolean> {
  const o = await Purchases.getOfferings();
  const pkg = o.current?.availablePackages[0];
  if (!pkg) throw new Error("Product not available yet");
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return !!customerInfo.entitlements.active["premium"];
}

export async function restore(): Promise<boolean> {
  const info = await Purchases.restorePurchases();
  return !!info.entitlements.active["premium"];
}

export async function storeHasPremium(): Promise<boolean> {
  if (!configuredFor) return false;
  try { return !!(await Purchases.getCustomerInfo()).entitlements.active["premium"]; } catch { return false; }
}

export async function logOutPurchases() {
  if (configuredFor) { try { await Purchases.logOut(); } catch {} configuredFor = null; }
}

// Web checkout lives in purchases.web.ts; native builds have none. Typed so shared screens type-check.
export const webCheckout: typeof import("./purchases.web").webCheckout | null = null;

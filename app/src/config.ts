export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "",
  contentUrl: process.env.EXPO_PUBLIC_CONTENT_URL ?? "",
  authDomain: process.env.EXPO_PUBLIC_AUTH_DOMAIN ?? "",
  clientId: process.env.EXPO_PUBLIC_CLIENT_ID ?? "",
  rcIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? "",
  rcAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? "",
  priceLabel: process.env.EXPO_PUBLIC_PRICE_LABEL ?? "$14.99 CAD",
  /** Public website (landing, legal pages). Defaults to where free.json is served. */
  webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? (process.env.EXPO_PUBLIC_CONTENT_URL ?? "").replace(/\/free\.json$/, ""),
};

/** Real test rules (IRCC): 20 questions, 15 correct to pass. Online test: 45 minutes. */
export const TEST = { questions: 20, passMark: 15, minutes: 45 };

/** Demo mode: no backend configured → app runs fully offline on the bundled free content. */
export const demoMode = !config.apiUrl;

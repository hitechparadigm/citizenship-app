// Sharing a result: the system share sheet on phones (and browsers that have one), else Facebook.
// Links point at public pages with a preview image (e.g. /passed/18/), never at the user's data.
import { Platform, Share } from "react-native";
import { config } from "../config";

export const site = () => config.webUrl || "https://truenorthpass.ca";
export const passedUrl = (lang: string, score: number) => `${site()}${lang === "fr" ? "/fr/reussi" : "/passed"}/${score}/`;
export const quizUrl = (lang: string) => `${site()}${lang === "fr" ? "/fr/quiz-canadien/" : "/how-canadian/"}`;
export const facebookShare = (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;

export async function shareLink(url: string, text: string) {
  if (Platform.OS === "web") {
    const nav: any = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav?.share) { try { await nav.share({ text, url }); } catch { /* cancelled */ } return; }
    window.open(facebookShare(url), "_blank", "noopener");
    return;
  }
  await Share.share({ message: `${text}\n${url}`, url }).catch(() => {});
}

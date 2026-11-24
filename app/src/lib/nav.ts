import { router, type Href } from "expo-router";

/** Back to the previous screen, or to `fallback` when there is none — e.g. a test or lesson opened straight from
 *  the website or a shared link, where the app has no history and router.back() would do nothing. */
export function goBack(fallback: Href = "/") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

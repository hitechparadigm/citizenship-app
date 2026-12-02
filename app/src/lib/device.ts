// A random id per app install / browser, plus a readable label, sent with every API call.
// The server allows Premium on up to 3 devices at a time (see backend/src/lib/devices.ts).
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { load, save } from "./storage";

let cached: Promise<{ id: string; name: string }> | null = null;

function label(): string {
  if (Platform.OS === "web" && typeof navigator !== "undefined") {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
      : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
    const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android"
      : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
    return os ? `${browser} · ${os}` : browser;
  }
  const model = (Platform as any).constants?.Model as string | undefined;
  if (Platform.OS === "ios") return `App · ${Platform.isPad ? "iPad" : "iPhone"}`;
  return `App · ${model || "Android"}`;
}

export function device() {
  cached ??= (async () => {
    let id = await load<string | null>("deviceId", null);
    if (!id) {
      id = Crypto.randomUUID(); // 36 characters of cryptographic randomness (the server accepts letters, digits and dashes)
      await save("deviceId", id);
    }
    return { id, name: label().replace(/[^\w .,()·+-]/g, "") };
  })();
  return cached;
}

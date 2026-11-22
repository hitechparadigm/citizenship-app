// Content loading strategy (offline-first):
// 1. bundled free.json is always available (works offline, works with no backend)
// 2. cached bundle from AsyncStorage (free or full) is used next
// 3. in the background, refresh from CloudFront (free) or a signed S3 URL (premium full bundle)
import bundled from "../data/free.json";
import type { Content } from "../types";
import { config, demoMode } from "../config";
import { api } from "./api";
import { load, save } from "./storage";

const FREE_KEY = "content.free";
const FULL_KEY = "content.full";

export const bundledContent = bundled as unknown as Content;

export async function cachedContent(premium: boolean): Promise<Content> {
  if (premium) {
    const full = await load<Content | null>(FULL_KEY, null);
    if (full) return full;
  }
  const free = await load<Content | null>(FREE_KEY, null);
  return free && free.version >= bundledContent.version ? free : bundledContent;
}

export async function refreshContent(premium: boolean): Promise<Content | null> {
  if (demoMode) return null;
  try {
    if (premium) {
      const { url } = await api<{ url: string }>("/content/full", { auth: true });
      const full = (await (await fetch(url)).json()) as Content;
      await save(FULL_KEY, full);
      return full;
    }
    const r = await fetch(config.contentUrl, { cache: "no-cache" } as RequestInit);
    if (!r.ok) return null;
    const free = (await r.json()) as Content;
    await save(FREE_KEY, free);
    return free;
  } catch {
    return null; // offline — keep what we have
  }
}

export async function clearPremiumContent() { await save(FULL_KEY, null); }

import { config } from "../config";
import { getIdToken } from "./auth";
import { device } from "./device";

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

export async function api<T = any>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (init.auth !== false) {
    const d = await device();
    headers["x-device-id"] = d.id;
    headers["x-device-name"] = d.name;
    const token = await getIdToken();
    if (token) headers.authorization = `Bearer ${token}`;
    else if (init.auth) throw new ApiError(401, "Sign in required");
  }
  const r = await fetch(`${config.apiUrl}${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, data?.error ?? r.statusText);
  return data as T;
}

import type { APIGatewayProxyEventV2WithJWTAuthorizer as Ev, APIGatewayProxyResultV2 as Res, APIGatewayProxyStructuredResultV2 } from "aws-lambda";

export type Event = Ev;
export type Result = Res;

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const json = (status: number, body: unknown): APIGatewayProxyStructuredResultV2 => ({
  statusCode: status,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export function rawBody(ev: Event): string {
  if (!ev.body) return "";
  return ev.isBase64Encoded ? Buffer.from(ev.body, "base64").toString("utf8") : ev.body;
}

export function body<T = any>(ev: Event): T {
  const raw = rawBody(ev);
  if (!raw) return {} as T;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new HttpError(400, "Invalid JSON"); }
  // Every endpoint reads fields from the body: `null`, a number or an array would crash it (a 500 and a false alarm).
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new HttpError(400, "Expected a JSON object");
  return parsed as T;
}
/** The signed-in user must have a verified email from an ID token (an access token has no email; an unverified address
 *  could be anyone's). Used wherever the email decides something, such as the one-per-person free trial. */
export function verifiedEmail(ev: Event): string {
  const c = claims(ev);
  const verified = c?.email_verified === true || String(c?.email_verified) === "true";
  if (c?.token_use !== "id" || !c?.email || !verified) throw new HttpError(403, "Verify your email address to continue");
  return String(c.email);
}

/** Claims from the Cognito JWT authorizer (undefined on public routes). */
export function claims(ev: Event): Record<string, any> | undefined {
  return (ev.requestContext as any)?.authorizer?.jwt?.claims;
}

export function userId(ev: Event): string {
  const c = claims(ev);
  if (!c?.sub) throw new HttpError(401, "Sign in required");
  return String(c.sub);
}

export function requireAdmin(ev: Event): string {
  const sub = userId(ev);
  // The claim arrives as "[admin other]" or "admin,other": match the exact group name, not a substring.
  const groups = String(claims(ev)?.["cognito:groups"] ?? "").replace(/[\[\]]/g, "").split(/[\s,]+/);
  if (!groups.includes("admin")) throw new HttpError(403, "Admins only");
  return sub;
}

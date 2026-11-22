// Single Lambda behind API Gateway (HTTP API). Routes requiring sign-in are protected by a
// Cognito JWT authorizer in the CDK stack; admin routes additionally check the "admin" group.
import * as content from "./routes/content";
import * as me from "./routes/me";
import * as pay from "./routes/payments";
import * as admin from "./routes/admin";
import { Event, HttpError, Result, json, requireAdmin } from "./lib/http";

type Handler = (ev: Event, ...params: string[]) => Promise<Result>;
const routes: [string, RegExp, Handler, boolean?][] = [
  ["GET", /^\/content\/free$/, content.getFree],
  ["GET", /^\/content\/full$/, content.getFull],
  ["GET", /^\/me$/, me.getMe],
  ["DELETE", /^\/me$/, me.deleteMe],
  ["GET", /^\/me\/progress$/, me.getProgress],
  ["PUT", /^\/me\/progress$/, me.putProgress],
  ["POST", /^\/pay\/stripe\/checkout$/, pay.stripeCheckout],
  ["POST", /^\/pay\/stripe\/webhook$/, pay.stripeWebhook],
  ["POST", /^\/pay\/paypal\/order$/, pay.paypalCreate],
  ["POST", /^\/pay\/paypal\/capture$/, pay.paypalCapture],
  ["POST", /^\/pay\/revenuecat\/webhook$/, pay.revenuecatWebhook],
  // admin (third element true = admin only)
  ["GET", /^\/admin\/stats$/, admin.stats, true],
  ["POST", /^\/admin\/publish$/, content.publish, true],
  ["POST", /^\/admin\/import$/, admin.importBundle, true],
  ["GET", /^\/admin\/users$/, admin.users, true],
  ["GET", /^\/admin\/users\/([^/]+)$/, admin.userDetail, true],
  ["PUT", /^\/admin\/users\/([^/]+)\/premium$/, admin.setPremium, true],
  ["GET", /^\/admin\/purchases$/, admin.purchases, true],
  ["GET", /^\/admin\/c\/([a-z]+)$/, admin.list, true],
  ["PUT", /^\/admin\/c\/([a-z]+)$/, admin.upsert, true],
  ["DELETE", /^\/admin\/c\/([a-z]+)\/([^/]+)$/, admin.remove, true],
];

export const handler = async (ev: Event): Promise<Result> => {
  const method = ev.requestContext.http.method;
  const path = ev.rawPath.replace(/\/+$/, "") || "/";
  try {
    for (const [m, re, fn, adminOnly] of routes) {
      if (m !== method) continue;
      const match = path.match(re);
      if (!match) continue;
      if (adminOnly) requireAdmin(ev);
      return await fn(ev, ...match.slice(1).map(decodeURIComponent));
    }
    return json(404, { error: "Not found" });
  } catch (e: any) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: "Internal error" });
  }
};

// Single Lambda behind API Gateway (HTTP API). Routes requiring sign-in are protected by a
// Cognito JWT authorizer in the CDK stack; admin routes additionally check the "admin" group.
import * as content from "./routes/content";
import * as me from "./routes/me";
import * as pay from "./routes/payments";
import * as admin from "./routes/admin";
import * as ai from "./routes/ai";
import * as coach from "./routes/coach";
import { getPricing, savePricing } from "./lib/pricing";
import { body, json as j } from "./lib/http";
import { Event, HttpError, Result, json, requireAdmin } from "./lib/http";

type Handler = (ev: Event, ...params: string[]) => Promise<Result>;
const routes: [string, RegExp, Handler, boolean?][] = [
  ["GET", /^\/content\/free$/, content.getFree],
  ["GET", /^\/pricing$/, pay.pricing],
  ["GET", /^\/content\/full$/, content.getFull],
  ["GET", /^\/me$/, me.getMe],
  ["DELETE", /^\/me$/, me.deleteMe],
  ["DELETE", /^\/me\/devices\/([^/]+)$/, me.deleteDevice],
  ["POST", /^\/me\/trial$/, me.postTrial],
  ["GET", /^\/me\/progress$/, me.getProgress],
  ["PUT", /^\/me\/progress$/, me.putProgress],
  ["GET", /^\/coach$/, coach.status],
  ["POST", /^\/coach$/, coach.ask],
  ["POST", /^\/pay\/stripe\/checkout$/, pay.stripeCheckout],
  ["POST", /^\/pay\/stripe\/webhook$/, pay.stripeWebhook],
  ["POST", /^\/pay\/paypal\/order$/, pay.paypalCreate],
  ["POST", /^\/pay\/paypal\/capture$/, pay.paypalCapture],
  ["POST", /^\/pay\/paypal\/webhook$/, pay.paypalWebhook],
  ["POST", /^\/pay\/revenuecat\/webhook$/, pay.revenuecatWebhook],
  // admin (third element true = admin only)
  ["GET", /^\/admin\/stats$/, admin.stats, true],
  ["POST", /^\/admin\/publish$/, content.publish, true],
  ["POST", /^\/admin\/import$/, admin.importBundle, true],
  ["GET", /^\/admin\/users$/, admin.users, true],
  ["GET", /^\/admin\/users\/([^/]+)$/, admin.userDetail, true],
  ["PUT", /^\/admin\/users\/([^/]+)\/premium$/, admin.setPremium, true],
  ["GET", /^\/admin\/purchases$/, admin.purchases, true],
  ["GET", /^\/admin\/flags$/, admin.flags, true],
  ["GET", /^\/admin\/channels$/, admin.channels, true],
  ["DELETE", /^\/admin\/users\/([^/]+)\/devices$/, admin.clearDevices, true],
  ["GET", /^\/admin\/pricing$/, async () => j(200, await getPricing(true)), true],
  ["PUT", /^\/admin\/pricing$/, async (ev) => { try { return j(200, await savePricing(body(ev))); } catch (e: any) { return j(400, { error: e.message }); } }, true],
  ["POST", /^\/admin\/ai\/write$/, ai.write, true],
  ["GET", /^\/admin\/officials$/, admin.getOfficials, true],
  ["PUT", /^\/admin\/officials$/, admin.saveOfficials, true],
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
      let params: string[];
      try { params = match.slice(1).map(decodeURIComponent); } catch { throw new HttpError(400, "Bad request"); }
      return await fn(ev, ...params);
    }
    return json(404, { error: "Not found" });
  } catch (e: any) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: "Internal error" });
  }
};

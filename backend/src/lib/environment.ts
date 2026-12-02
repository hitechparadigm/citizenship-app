// A test payment must never grant Premium in production, and production must never trust a store's sandbox purchase.
// ENV_NAME is set by the stack ("dev" or "prod").
export const envName = () => process.env.ENV_NAME ?? "prod";
const isProd = (name = envName()) => name === "prod";

/** Stripe events carry `livemode`. Production accepts live events only; other environments accept test events only. */
export const acceptStripeEvent = (event: { livemode?: boolean }, name = envName()) => (isProd(name) ? event.livemode === true : event.livemode === false);
/** RevenueCat marks sandbox purchases with environment "SANDBOX". Production ignores them. */
export const acceptRevenueCatEvent = (event: { environment?: string }, name = envName()) => (isProd(name) ? event.environment === "PRODUCTION" : true);
/** The checkout button is offered only when the Stripe key matches the environment (live in prod, test elsewhere). */
export const stripeKeyMatchesEnv = (key: string | undefined, name = envName()) => !!key && (isProd(name) ? /^(sk|rk)_live_/.test(key) : /^(sk|rk)_test_/.test(key));
/** PayPal sandbox credentials must never take part in production (a sandbox buyer's "payment" would grant real Premium),
 *  and live credentials must never be used outside production. */
export const paypalEnvMatches = (paypalEnv: string | undefined, name = envName()) => (isProd(name) ? paypalEnv === "live" : paypalEnv !== "live");

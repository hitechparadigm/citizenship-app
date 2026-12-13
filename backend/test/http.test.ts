import { test } from "node:test";
import assert from "node:assert/strict";
import { HttpError, body, verifiedEmail } from "../src/lib/http";

const ev = (b: unknown, claims?: Record<string, unknown>) => ({ body: b === undefined ? undefined : JSON.stringify(b), isBase64Encoded: false, requestContext: { authorizer: { jwt: { claims } } } }) as any;

test("a request body must be a JSON object (null, arrays and numbers are a 400, not a crash)", () => {
  for (const bad of [null, [], 7, "x", [null]]) assert.throws(() => body(ev(bad)), (e: any) => e instanceof HttpError && e.status === 400, JSON.stringify(bad));
  assert.deepEqual(body(ev({ a: 1 })), { a: 1 });
  assert.deepEqual(body(ev(undefined)), {});
});

test("a request body over the byte cap is rejected before JSON.parse runs, with the caller's own cap honoured", () => {
  const big = ev({ text: "x".repeat(20_000) });
  assert.throws(() => body(big), (e: any) => e instanceof HttpError && e.status === 413);
  assert.deepEqual(body(big, 1_000_000), { text: "x".repeat(20_000) });
});

test("a trial needs an ID token with a verified email", () => {
  assert.equal(verifiedEmail(ev({}, { token_use: "id", email: "a@b.ca", email_verified: "true" })), "a@b.ca");
  assert.equal(verifiedEmail(ev({}, { token_use: "id", email: "a@b.ca", email_verified: true })), "a@b.ca");
  for (const claims of [
    { token_use: "access", sub: "x" },                                          // an access token has no email
    { token_use: "id", email: "a@b.ca", email_verified: "false" },              // unverified (e.g. after changing the address)
    { token_use: "id", email: "a@b.ca" },                                       // no verification claim
    { token_use: "id", email_verified: "true" },                                // no email
  ]) assert.throws(() => verifiedEmail(ev({}, claims)), (e: any) => e instanceof HttpError && e.status === 403, JSON.stringify(claims));
});

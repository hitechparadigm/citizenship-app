// The 3-device limit (Premium) must hold under parallel first sign-ins. checkDevice is exercised through the real
// getMe route with the in-memory table, the same way coach-route.test.ts exercises the coach's limits: a read-modify-write
// race in lib/devices.ts would otherwise let concurrent requests each add a device, growing the list past DEVICE_LIMIT.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { rows } from "./helpers/fake-db";
import { getMe } from "../src/routes/me";
import { DEVICE_LIMIT } from "../src/lib/devices";

const SUB = "66666666-6666-4666-8666-666666666666";

function premium(sub: string, days = 300) {
  rows.set(`USER#${sub}|ENT#premium`, {
    pk: `USER#${sub}`, sk: "ENT#premium", active: true, source: "stripe", ref: "pay_1",
    grantedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
  });
}

const event = (sub: string, deviceId: string) => ({
  rawPath: "/me",
  headers: { "x-device-id": deviceId, "x-device-name": "Phone" },
  requestContext: {
    http: { method: "GET" },
    authorizer: { jwt: { claims: { sub, token_use: "access", email: `${sub}@example.com` } } },
  },
}) as any;

const list = (sub: string) => [...rows.values()].filter((r) => r.pk === `USER#${sub}` && String(r.sk).startsWith("DEVICE#")) as { id: string }[];

beforeEach(() => { rows.clear(); });

test("AC1: 10 parallel first sign-ins from different devices: at most DEVICE_LIMIT are accepted, the rest hit the device limit", async () => {
  premium(SUB);
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => getMe(event(SUB, `device-${i}`))));
  const bodies = results.map((r: any) => JSON.parse(r.body));
  const accepted = bodies.filter((b) => b.premium && !b.deviceLimit);
  const limited = bodies.filter((b) => b.deviceLimit);
  assert.equal(accepted.length, DEVICE_LIMIT, `expected exactly ${DEVICE_LIMIT} accepted, got ${accepted.length}`);
  assert.equal(limited.length, 10 - DEVICE_LIMIT);
  assert.equal(list(SUB).length, DEVICE_LIMIT, "the stored device list never grows past the limit");
});

test("AC2: an account with 2 devices already registered: 5 parallel new devices add exactly 1", async () => {
  premium(SUB);
  const now = new Date().toISOString();
  rows.set(`USER#${SUB}|DEVICE#existing-1`, { pk: `USER#${SUB}`, sk: "DEVICE#existing-1", id: "existing-1", name: "A", first: now, last: now });
  rows.set(`USER#${SUB}|DEVICE#existing-2`, { pk: `USER#${SUB}`, sk: "DEVICE#existing-2", id: "existing-2", name: "B", first: now, last: now });
  rows.set(`USER#${SUB}|DEVICECOUNT`, { pk: `USER#${SUB}`, sk: "DEVICECOUNT", n: 2 });
  await Promise.all(Array.from({ length: 5 }, (_, i) => getMe(event(SUB, `new-device-${i}`))));
  assert.equal(list(SUB).length, DEVICE_LIMIT, "exactly one of the 5 new devices was added, not more");
});

test("AC3: the same device id sent in parallel is registered once, not duplicated", async () => {
  premium(SUB);
  const results = await Promise.all(Array.from({ length: 8 }, () => getMe(event(SUB, "same-device"))));
  const bodies = results.map((r: any) => JSON.parse(r.body));
  assert.equal(list(SUB).filter((d) => d.id === "same-device").length, 1, "one device id registered once");
  assert.ok(bodies.every((b) => b.premium && !b.deviceLimit), "the same device is always let in, never told the limit is reached");
});

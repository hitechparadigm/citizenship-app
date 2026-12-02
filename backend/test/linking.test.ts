// Account linking hands one account's Premium to another sign-in, so it must need proof of who owns the address.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideLink } from "../src/lib/linking";

test("a verified email links to the confirmed account with the same email", () => {
  assert.deepEqual(decideLink("true", [{ Username: "abc", UserStatus: "CONFIRMED" }]), { action: "link", target: "abc" });
});

test("a provider email that is unverified or missing never links (Facebook may not say)", () => {
  for (const v of ["false", undefined, "", null]) {
    assert.equal(decideLink(v, [{ Username: "abc", UserStatus: "CONFIRMED" }]).action, "separate", String(v));
  }
});

test("never link to an account whose owner has not confirmed the address (pre-hijacking)", () => {
  assert.equal(decideLink("true", [{ Username: "attacker-made", UserStatus: "UNCONFIRMED" }]).action, "separate");
  assert.deepEqual(decideLink("true", [{ Username: "a", UserStatus: "UNCONFIRMED" }, { Username: "b", UserStatus: "CONFIRMED" }]), { action: "link", target: "b" });
});

test("no email account yet: create one and link; earlier social identities don't count as email accounts", () => {
  assert.deepEqual(decideLink("true", []), { action: "create" });
  assert.deepEqual(decideLink("true", [{ Username: "Google_123", UserStatus: "EXTERNAL_PROVIDER" }]), { action: "create" });
});

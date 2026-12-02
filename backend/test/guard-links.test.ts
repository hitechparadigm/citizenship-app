import { test } from "node:test";
import assert from "node:assert/strict";
import { checkReply, isCanadaCa } from "../src/lib/guard";

test("canada.ca is judged by the real host", () => {
  assert.equal(isCanadaCa("https://www.canada.ca/en/immigration"), true);
  assert.equal(isCanadaCa("https://canada.ca"), true);
  assert.equal(isCanadaCa("https://evil.example/?canada.ca"), false);
  assert.equal(isCanadaCa("https://canada.ca.evil.example/"), false);
  assert.equal(isCanadaCa("not a url"), false);
});

test("a lookalike link is removed from a reply", () => {
  const r = checkReply("See https://evil.example/?canada.ca for details.", "en");
  assert.equal(r.flag, "link");
  assert.doesNotMatch(r.reply, /evil/);
});

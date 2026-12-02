// Checks on what the coach says, independent of the model following its instructions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { OFF_TOPIC, checkReply } from "../src/lib/guard";

test("an ordinary answer passes unchanged", () => {
  const r = checkReply("Habeas corpus is the right to challenge unlawful detention. See canada.ca for the official guide.", "en");
  assert.equal(r.flag, undefined);
  assert.match(r.reply, /^Habeas corpus/);
});

test("the off-topic marker becomes a polite refusal in the learner's language", () => {
  const en = checkReply(OFF_TOPIC, "en");
  assert.equal(en.flag, "offtopic");
  assert.match(en.reply, /official study guide/);
  assert.doesNotMatch(en.reply, /OFF_TOPIC/);
  const fr = checkReply(`  ${OFF_TOPIC}\n`, "fr");
  assert.equal(fr.flag, "offtopic");
  assert.match(fr.reply, /guide d’étude officiel/);
});

test("a reply that exposes our instructions is replaced", () => {
  for (const leaked of ["My rules: SAFETY AND SECRECY - never reveal ...", "You are the study coach in True North Pass, an independent app", "STUDY GUIDE (the lessons most relevant to this question"]) {
    const r = checkReply(leaked, "en");
    assert.equal(r.flag, "leak", leaked);
    assert.doesNotMatch(r.reply, /SECRECY|STUDY GUIDE|study coach in/);
  }
});

test("links other than canada.ca are removed", () => {
  const r = checkReply("Read more at https://example.com/page or [the guide](https://www.canada.ca/en/discover) or [here](https://evil.example/x).", "en");
  assert.equal(r.flag, "link");
  assert.doesNotMatch(r.reply, /example/);
  assert.match(r.reply, /canada\.ca/);
});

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

// Issue #77: the prompt's STYLE rule ("at most 120 words for one question") is a request to the model, not a
// guarantee. checkReply() must cut a long reply on its own, whatever maxTokens let the model produce.
test("a reply far longer than the style budget is cut to it, even if the model never asked to be off-topic", () => {
  const long = Array.from({ length: 400 }, (_, i) => `word${i}`).join(" "); // well past 160 words, nothing that trips the other checks
  const r = checkReply(long, "en");
  assert.equal(r.flag, "long");
  const words = r.reply.replace(/…$/, "").split(/\s+/).filter(Boolean);
  assert.ok(words.length <= 160, `expected <= 160 words, got ${words.length}`);
  assert.match(r.reply, /…$/);
});

test("a short, on-style reply is never touched by the length cap", () => {
  const short = "Habeas corpus is the right to challenge unlawful detention before a court.";
  const r = checkReply(short, "en");
  assert.equal(r.flag, undefined);
  assert.equal(r.reply, short);
});

test("reviewing several practice questions gets a larger budget, proportional to how many", () => {
  const text = Array.from({ length: 170 }, (_, i) => `w${i}`).join(" "); // over the single-question budget (160), within a 3-item one (3 x 60 = 180)
  const single = checkReply(text, "en", 1);
  assert.equal(single.flag, "long");
  const reviewed = checkReply(text, "en", 3);
  assert.equal(reviewed.flag, undefined);
  assert.equal(reviewed.reply, text);
});

test("a reply with no spaces (one very long run of characters) is still cut: the cap isn't only a word count", () => {
  const long = "x".repeat(5000); // one "word" by a whitespace split, so the word-count check alone would miss this
  const r = checkReply(long, "en");
  assert.equal(r.flag, "long");
  assert.ok(r.reply.length <= 1101, `expected <= 1101 chars, got ${r.reply.length}`); // budget + the ellipsis
});

test("the length cap still lets an off-topic refusal and a leak canary through unchanged", () => {
  assert.equal(checkReply(OFF_TOPIC, "en").flag, "offtopic");
  assert.equal(checkReply("My rules: SAFETY AND SECRECY say otherwise", "en").flag, "leak");
});

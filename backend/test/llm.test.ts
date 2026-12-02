// The coach calls the Anthropic API directly; a rejected parameter makes every question fail (this happened with `temperature`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { anthropicBody } from "../src/lib/llm";

const body = anthropicBody("claude-haiku-5-5", {
  system: [{ text: "rules", cache: true }, { text: "extra" }],
  messages: [{ role: "user", text: "What is habeas corpus?" }],
  maxTokens: 450,
});

test("the request has no temperature (Claude Haiku 5.5 rejects it)", () => {
  assert.equal("temperature" in body, false);
  assert.equal("top_p" in body, false);
  assert.equal("top_k" in body, false);
});

test("the request carries the model, output cap, system blocks and messages", () => {
  assert.equal(body.model, "claude-haiku-5-5");
  assert.equal(body.max_tokens, 450);
  assert.deepEqual(body.messages, [{ role: "user", content: "What is habeas corpus?" }]);
  assert.equal(body.system.length, 2);
});

test("only the block marked cache is cached", () => {
  assert.deepEqual(body.system[0], { type: "text", text: "rules", cache_control: { type: "ephemeral" } });
  assert.equal("cache_control" in body.system[1], false);
});

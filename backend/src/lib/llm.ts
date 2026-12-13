// One way to call Claude for the coach (and admin drafting): the Anthropic API when ANTHROPIC_API_KEY is in the
// PaymentSecrets JSON (add it in the Secrets Manager console; never in the repo), otherwise Amazon Bedrock when
// BEDROCK_MODEL_ID is set. Neither → coachAvailable() is false and the app hides the coach.
//
// Anthropic API: called with fetch (no SDK). The system block marked `cache` is cached by Anthropic for ~5 minutes,
// so the whole study guide is billed at the cached rate on repeat questions.
// Data: only our study material and the learner's question are sent, never names, emails or account ids.
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { secrets } from "./secrets";

const BEDROCK_MODEL = process.env.BEDROCK_MODEL_ID || "";
const ANTHROPIC_MODEL = process.env.COACH_MODEL || "claude-haiku-5-5";
const bedrock = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION || process.env.AWS_REGION });

export type ChatBlock = { text: string; cache?: boolean };
export type ChatMsg = { role: "user" | "assistant"; text: string };
export type ChatResult = { text: string; usage: { input: number; output: number; cacheRead: number; cacheWrite: number }; provider: string; model?: string };

async function anthropicKey(): Promise<string | undefined> {
  try {
    const k = (await secrets()).ANTHROPIC_API_KEY;
    return k && k.startsWith("sk-ant-") ? k : undefined;
  } catch (e) {
    // Any failure reading or parsing the secret (never the value itself) falls back to Bedrock — log it, so a bad
    // secret doesn't look identical to "no key configured" (issue #83).
    console.error("anthropic key unavailable", e);
    return undefined;
  }
}

/** True when a model is configured (so the app can show the coach). */
export async function coachAvailable(): Promise<boolean> {
  return !!(await anthropicKey()) || !!BEDROCK_MODEL;
}

export class LlmUnavailable extends Error {}
/** The Messages API request for a chat. No `temperature`: newer Claude models reject it (400 invalid_request_error). */
export function anthropicBody(model: string, opts: { system: ChatBlock[]; messages: ChatMsg[]; maxTokens: number }) {
  return {
    model,
    max_tokens: opts.maxTokens,
    // Haiku 5.5 thinks by default, and thinking tokens count against max_tokens: with a 450-token budget it sometimes
    // used all of it on reasoning and returned no text (stop_reason max_tokens). Looking up and explaining the guide needs none.
    // Only for models known to accept it: other models reject "disabled" (400) or use another value, and a rejected
    // parameter fails every question. Add a model here after trying it with scripts/coach-eval.mjs.
    ...(/^claude-haiku-5/.test(model) ? { thinking: { type: "disabled" as const } } : {}),
    system: opts.system.map((b) => ({ type: "text", text: b.text, ...(b.cache ? { cache_control: { type: "ephemeral" } } : {}) })),
    messages: opts.messages.map((m) => ({ role: m.role, content: m.text })),
  };
}

export async function chat(opts: { system: ChatBlock[]; messages: ChatMsg[]; maxTokens: number; temperature?: number }): Promise<ChatResult> {
  const key = await anthropicKey();
  if (key) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(anthropicBody(ANTHROPIC_MODEL, opts)),
      signal: AbortSignal.timeout(18_000),
    });
    const data: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("anthropic", ANTHROPIC_MODEL, r.status, data?.error?.type, data?.error?.message); // CloudWatch; never the key
      throw new LlmUnavailable(`anthropic ${r.status}`);
    }
    const u = data.usage ?? {};
    if (!(data.content ?? []).some((c: any) => c.type === "text" && c.text)) console.error("anthropic empty reply", ANTHROPIC_MODEL, data.stop_reason, (data.content ?? []).map((c: any) => c.type).join(","));
    return {
      text: (data.content ?? []).map((c: any) => (c.type === "text" ? c.text : "")).join("").trim(),
      usage: { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 },
      provider: "anthropic",
      model: ANTHROPIC_MODEL,
    };
  }
  if (BEDROCK_MODEL) {
    try {
      const r = await bedrock.send(new ConverseCommand({
        modelId: BEDROCK_MODEL,
        system: opts.system.map((b) => ({ text: b.text })),
        messages: opts.messages.map((m) => ({ role: m.role, content: [{ text: m.text }] })),
        inferenceConfig: { maxTokens: opts.maxTokens, temperature: opts.temperature ?? 0.3 },
      }));
      return {
        text: (r.output?.message?.content ?? []).map((c: any) => ("text" in c ? c.text : "")).join("").trim(),
        usage: { input: r.usage?.inputTokens ?? 0, output: r.usage?.outputTokens ?? 0, cacheRead: 0, cacheWrite: 0 },
        provider: "bedrock",
        model: BEDROCK_MODEL,
      };
    } catch (e) {
      console.error("bedrock", BEDROCK_MODEL, e);
      throw new LlmUnavailable("bedrock");
    }
  }
  throw new LlmUnavailable("not configured");
}

// Admin helper: draft promo / pricing copy in English and French with Amazon Bedrock.
// BEDROCK_MODEL_ID = the *inference profile ID* of the model (e.g. Claude Haiku 5.5, cross-region inference),
// copied from Bedrock console → Model catalog → model → "Inference profile ID". Set at deploy:
//   npm run deploy:prod -- -c bedrockModel=<inference-profile-id>
// Only the admin's brief and prices are sent — no user data. Cost: a fraction of a cent per draft.
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { Event, HttpError, body, json } from "../lib/http";

const client = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION || process.env.AWS_REGION });
const MODEL = process.env.BEDROCK_MODEL_ID || "";

const KINDS = {
  banner: "a short sale banner for the home screen: a title of at most 4 words and a message of at most 18 words",
  description: "the text on the Premium purchase screen: 2–3 short sentences explaining what Premium includes and why it helps pass the test",
  coupon: "a one-sentence note announcing a discount code (include the code verbatim)",
} as const;

export async function write(ev: Event) {
  const { kind = "banner", brief = "", percentOff, basePrice, price, code, endsAt } = body<any>(ev);
  if (!MODEL) throw new HttpError(503, "AI writing is not configured: deploy with -c bedrockModel=<inference profile ID> (see README)");
  if (!(kind in KINDS)) throw new HttpError(400, "kind must be banner, description or coupon");
  if (String(brief).length > 1000) throw new HttpError(400, "brief too long");
  const facts = [
    "Product: a study app for the Canadian citizenship test, based on the official guide Discover Canada / Découvrir le Canada.",
    "Free: 3 practice tests. Premium (one-time payment, 12 months, no auto-renewal): full question bank, exam simulator, lessons with audio, progress tracking.",
    basePrice ? `Regular price: $${basePrice} CAD.` : "",
    price ? `Price during the offer: $${price} CAD.` : "",
    percentOff ? `Discount: ${percentOff}% off.` : "",
    code ? `Discount code: ${code}.` : "",
    endsAt ? `Offer ends: ${endsAt}.` : "",
  ].filter(Boolean).join("\n");
  const prompt = `Write ${KINDS[kind as keyof typeof KINDS]}.
Facts (do not invent other facts, prices or dates):
${facts}
Brief from the owner: ${brief || "(none)"}

Rules: friendly and clear, no exaggeration, no claims of government affiliation, no guaranteed pass.
Write a natural Canadian English version and a natural Canadian French version (not a literal translation).
Reply with JSON only: {"title":{"en":"","fr":""},"message":{"en":"","fr":""}} — use "title" only for a banner (otherwise empty strings).`;

  let r;
  try {
    r = await client.send(new ConverseCommand({
      modelId: MODEL,
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens: 600, temperature: 0.6 },
    }));
  } catch (e: any) {
    // Admin-only route: show the Bedrock error so setup problems (model access, IAM, region) are visible.
    console.error("bedrock", MODEL, e);
    throw new HttpError(503, `Bedrock: ${e?.name ?? "Error"} — ${e?.message ?? ""} (model ${MODEL})`);
  }
  const text = r.output?.message?.content?.map((c) => ("text" in c ? c.text : "")).join("") ?? "";
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new HttpError(502, "AI returned no draft — try again");
  try { return json(200, JSON.parse(match[0])); } catch { throw new HttpError(502, "AI draft was not valid JSON — try again"); }
}

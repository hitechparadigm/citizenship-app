// Which channel brought each customer: a link like truenorthpass.ca/how-canadian/?src=telegram is remembered
// in the browser (first visit wins) and sent once, when the account is first seen. Counts are kept per channel in
// pk "STATS", sk "src#<channel>": signups, trials, purchases, revenue (cents) and free-code grants.
import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, get } from "./db";

const TABLE = process.env.TABLE_NAME!;
export type Metric = "signups" | "trials" | "purchases" | "revenueCents" | "codes";

/** Channel names are short and plain (letters, digits, - and _); anything else counts as "direct". */
export function cleanSrc(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return /^[a-z0-9_-]{1,30}$/.test(s) ? s : null;
}

export async function bump(src: string | null | undefined, add: Partial<Record<Metric, number>>) {
  const names: Record<string, string> = {}, values: Record<string, number> = {};
  const parts = Object.entries(add).filter(([, n]) => n).map(([k, n], i) => { names[`#m${i}`] = k; values[`:v${i}`] = n!; return `#m${i} :v${i}`; });
  if (!parts.length) return;
  try {
    await ddb.send(new UpdateCommand({
      TableName: TABLE, Key: { pk: "STATS", sk: `src#${src || "direct"}` },
      UpdateExpression: `ADD ${parts.join(", ")} SET updatedAt = :at`,
      ExpressionAttributeNames: names, ExpressionAttributeValues: { ...values, ":at": new Date().toISOString() },
    }));
  } catch (e) { console.error("stats", e); } // stats must never break a purchase or sign-up
}

/** The channel recorded on the user's profile when the account was created. */
export async function userSrc(sub: string): Promise<string | null> {
  return (await get<{ src?: string }>(`USER#${sub}`, "PROFILE"))?.src ?? null;
}

// Linking a Google/Facebook sign-in to an existing email account (one account per person). The decision is separate from the
// Cognito calls so it can be tested. Linking hands over the existing account's Premium and progress, so it needs proof that the
// person owns the address: a verified email from the provider, and an existing account whose own email was confirmed.
export interface PoolUser { Username?: string; UserStatus?: string }
export type LinkDecision =
  | { action: "separate"; reason: string }            // don't link: Cognito creates a separate account for the social identity
  | { action: "link"; target: string }                // link to this confirmed email account
  | { action: "create" };                             // nobody has this email yet: create the email account, then link

export function decideLink(emailVerified: unknown, users: PoolUser[]): LinkDecision {
  if (String(emailVerified) !== "true") return { action: "separate", reason: "email not verified by the provider" }; // missing counts as not verified
  const native = users.filter((u) => u.UserStatus !== "EXTERNAL_PROVIDER");
  const confirmed = native.find((u) => u.UserStatus === "CONFIRMED" && u.Username);
  if (confirmed) return { action: "link", target: confirmed.Username! };
  // An email account exists but its owner never confirmed the address: it may have been registered by someone else
  // (pre-hijacking), so never link to it.
  if (native.length) return { action: "separate", reason: "existing account is unconfirmed" };
  return { action: "create" };
}

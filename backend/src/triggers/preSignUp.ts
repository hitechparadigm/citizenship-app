// Cognito Pre sign-up trigger: one account per email, whatever the sign-in method.
// When someone signs in with Google or Facebook, link that identity to the email/password user with the
// same email (creating one if needed). Premium, progress and devices then follow the person, not the button.
import {
  AdminCreateUserCommand, AdminLinkProviderForUserCommand, AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient, ListUsersCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { randomBytes } from "node:crypto";
import type { PreSignUpTriggerEvent } from "aws-lambda";

const cognito = new CognitoIdentityProviderClient({});

export async function handler(event: PreSignUpTriggerEvent) {
  if (event.triggerSource !== "PreSignUp_ExternalProvider") return event;
  const email = String(event.request.userAttributes.email ?? "").trim().toLowerCase();
  // Google says whether the address is verified; Facebook only shares confirmed addresses.
  const verified = event.request.userAttributes.email_verified !== "false";
  if (!email || !verified) return event; // no usable email: keep it as a separate account

  const i = event.userName.indexOf("_");
  const provider = event.userName.slice(0, i);          // "Google" / "Facebook" (as configured)
  const providerUserId = event.userName.slice(i + 1);
  const pool = event.userPoolId;

  const found = await cognito.send(new ListUsersCommand({ UserPoolId: pool, Filter: `email = "${email.replace(/"/g, "")}"`, Limit: 10 }));
  let target = found.Users?.find((u) => u.UserStatus !== "EXTERNAL_PROVIDER")?.Username;
  if (!target) {
    const r = await cognito.send(new AdminCreateUserCommand({
      UserPoolId: pool, Username: email, MessageAction: "SUPPRESS",
      UserAttributes: [{ Name: "email", Value: email }, { Name: "email_verified", Value: "true" }],
    }));
    target = r.User!.Username!;
    // A random password the person never needs; they can still set one with "Forgot password".
    await cognito.send(new AdminSetUserPasswordCommand({ UserPoolId: pool, Username: target, Password: `${randomBytes(18).toString("base64url")}a1A!`, Permanent: true }));
  }
  await cognito.send(new AdminLinkProviderForUserCommand({
    UserPoolId: pool,
    DestinationUser: { ProviderName: "Cognito", ProviderAttributeValue: target },
    SourceUser: { ProviderName: provider, ProviderAttributeName: "Cognito_Subject", ProviderAttributeValue: providerUserId },
  }));
  console.log(JSON.stringify({ linked: provider, existing: !!found.Users?.length }));
  return event;
}

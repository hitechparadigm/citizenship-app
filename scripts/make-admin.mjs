#!/usr/bin/env node
// Invites an admin to the separate admin user pool (two-factor required).
// Cognito emails them a temporary password; at first sign-in they choose a password and
// scan a QR code with an authenticator app (Google Authenticator, 1Password, Authy, Microsoft Authenticator).
// Usage: node scripts/make-admin.mjs you@example.com --env dev|prod [--profile citizenship-<env>]
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const email = args.find((a) => a.includes("@"));
const env = args.includes("--env") ? args[args.indexOf("--env") + 1] : undefined;
if (!email || !/^[^\s"'`$\\]+@[^\s"'`$\\]+$/.test(email) || !["dev", "prod"].includes(env)) { console.error("Usage: node scripts/make-admin.mjs you@example.com --env dev|prod"); process.exit(1); }
const profile = ` --profile ${args.includes("--profile") ? args[args.indexOf("--profile") + 1] : `citizenship-${env}`}`;
const pool = JSON.parse(readFileSync(join(root, `cdk-outputs.${env}.json`), "utf8")).CitizenshipApp.AdminPoolId;
const aws = (c) => execSync(`aws ${c}${profile}`, { encoding: "utf8" }).trim();

let username = aws(`cognito-idp list-users --user-pool-id ${pool} --filter "email = \\"${email}\\"" --query "Users[0].Username" --output text`);
if (!username || username === "None") {
  username = aws(`cognito-idp admin-create-user --user-pool-id ${pool} --username ${email} --user-attributes Name=email,Value=${email} Name=email_verified,Value=true --desired-delivery-mediums EMAIL --query "User.Username" --output text`);
  console.log(`✓ Invitation sent to ${email} (temporary password by email).`);
}
aws(`cognito-idp admin-add-user-to-group --user-pool-id ${pool} --username ${username} --group-name admin`);
console.log(`✓ ${email} is an admin. Open the admin page, sign in, then set up the authenticator app when asked.`);

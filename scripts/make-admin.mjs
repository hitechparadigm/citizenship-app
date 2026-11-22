#!/usr/bin/env node
// Adds a user (who already signed up) to the Cognito "admin" group.
// Usage: node scripts/make-admin.mjs you@example.com --profile citizenship-prod
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const email = args.find((a) => a.includes("@"));
if (!email) { console.error("Usage: node scripts/make-admin.mjs you@example.com --profile citizenship-prod"); process.exit(1); }
const profile = args.includes("--profile") ? ` --profile ${args[args.indexOf("--profile") + 1]}` : "";
const pool = JSON.parse(readFileSync(join(root, "cdk-outputs.json"), "utf8")).CitizenshipApp.UserPoolId;
const aws = (c) => execSync(`aws ${c}${profile}`, { encoding: "utf8" }).trim();

const username = aws(`cognito-idp list-users --user-pool-id ${pool} --filter "email = \\"${email}\\"" --query "Users[0].Username" --output text`);
if (!username || username === "None") { console.error(`No user with email ${email}. Sign up in the admin page first.`); process.exit(1); }
aws(`cognito-idp admin-add-user-to-group --user-pool-id ${pool} --username ${username} --group-name admin`);
console.log(`✓ ${email} is now an admin. Sign out of the admin page and sign in again.`);

#!/usr/bin/env node
// Builds the Expo web app + admin panel and uploads them to S3/CloudFront.
// Usage (from repo root):  node scripts/deploy-frontends.mjs --profile citizenship-prod [--skip-app] [--skip-admin]
// Needs: cdk-outputs.json (written by `npm run deploy` in infra/), AWS CLI, Node 20+.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const profile = args.includes("--profile") ? args[args.indexOf("--profile") + 1] : process.env.AWS_PROFILE;
const awsArgs = profile ? ` --profile ${profile}` : "";
const out = JSON.parse(readFileSync(join(root, "cdk-outputs.json"), "utf8")).CitizenshipApp;
const run = (cmd, cwd = root) => { console.log("$ " + cmd); execSync(cmd, { cwd, stdio: "inherit", shell: true }); };

// app/.env — keep any RevenueCat / price lines you added yourself
const envPath = join(root, "app", ".env");
const keep = existsSync(envPath) ? readFileSync(envPath, "utf8").split("\n").filter((l) => /^EXPO_PUBLIC_(RC_|PRICE)/.test(l)) : [];
writeFileSync(envPath, [
  `EXPO_PUBLIC_API_URL=${out.ApiUrl}`,
  `EXPO_PUBLIC_CONTENT_URL=${out.AppUrl}/free.json`,
  `EXPO_PUBLIC_AUTH_DOMAIN=${out.AuthDomain}`,
  `EXPO_PUBLIC_CLIENT_ID=${out.AppClientId}`,
  ...keep, "",
].join("\n"));
// Admin colours from the shared brand file (app/src/brand.json).
const B = JSON.parse(readFileSync(join(root, "app", "src", "brand.json"), "utf8")).brand;
writeFileSync(join(root, "admin", "theme.css"), `:root{--brand:${B.primary};--brand-deep:${B.hover};--brand-soft:${B.soft}}\n`);
writeFileSync(join(root, "admin", "config.js"),
  `window.ADMIN_CONFIG = { apiUrl: "${out.ApiUrl}", authDomain: "${out.AdminAuthDomain}", clientId: "${out.AdminClientId}" };\n`);

if (!args.includes("--skip-app")) {
  if (!existsSync(join(root, "app", "node_modules"))) run("npm install", join(root, "app"));
  run(`node landing/build.mjs ${out.AppUrl} ${out.ApiUrl}`); // landing page at / and /fr/ (copied from app/public by expo export)
  run("npx expo export --platform web", join(root, "app"));
  run(`aws s3 sync dist s3://${out.WebBucketName} --delete${awsArgs}`, join(root, "app"));
  run(`aws cloudfront create-invalidation --distribution-id ${out.WebDistributionId} --paths "/*"${awsArgs}`);
}
if (!args.includes("--skip-admin")) {
  run(`aws s3 sync admin s3://${out.AdminBucketName} --delete --exclude config.example.js${awsArgs}`);
  run(`aws cloudfront create-invalidation --distribution-id ${out.AdminDistributionId} --paths "/*"${awsArgs}`);
}
console.log(`\n✓ App:   ${out.AppUrl}\n✓ Admin: ${out.AdminUrl}`);

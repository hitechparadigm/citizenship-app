#!/usr/bin/env node
// Builds the Expo web app, the website and the admin panel for one environment and uploads them to S3/CloudFront.
// Usage (from repo root):  node scripts/deploy-frontends.mjs --env dev|prod [--profile citizenship-dev] [--skip-app] [--skip-admin]
// Needs: cdk-outputs.<env>.json (written by `npm run deploy:<env>` in infra/), AWS CLI, Node 20+.
// The profile defaults to citizenship-<env>; in CI, omit it and use the job's credentials.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const env = opt("--env");
const environments = JSON.parse(readFileSync(join(root, "infra", "cdk.json"), "utf8")).context.environments;
if (!env || !environments[env]) { console.error(`Pick an environment: --env ${Object.keys(environments).join("|")}`); process.exit(1); }
const cfg = environments[env];
const profile = opt("--profile") ?? (process.env.CI ? process.env.AWS_PROFILE : `citizenship-${env}`);
const awsArgs = profile ? ` --profile ${profile}` : "";
const run = (cmd, cwd = root, extraEnv = {}) => { console.log("$ " + cmd); execSync(cmd, { cwd, stdio: "inherit", shell: true, env: { ...process.env, ...extraEnv } }); };

// Refuse to upload one environment's build into another environment's account.
const account = execSync(`aws sts get-caller-identity --query Account --output text${awsArgs}`, { encoding: "utf8" }).trim();
if (account !== cfg.account) { console.error(`--env ${env} belongs in account ${cfg.account}, but these credentials are for ${account}.`); process.exit(1); }

const outputsFile = join(root, `cdk-outputs.${env}.json`);
if (!existsSync(outputsFile)) { console.error(`Missing ${outputsFile}. Run: cd infra && npm run deploy:${env}`); process.exit(1); }
const out = JSON.parse(readFileSync(outputsFile, "utf8")).CitizenshipApp;

// Admin colours from the shared brand file (app/src/brand.json), and the admin panel's connection settings.
const B = JSON.parse(readFileSync(join(root, "app", "src", "brand.json"), "utf8")).brand;
writeFileSync(join(root, "admin", "theme.css"), `:root{--brand:${B.primary};--brand-deep:${B.hover};--brand-soft:${B.soft}}\n`);
writeFileSync(join(root, "admin", "config.js"),
  `window.ADMIN_CONFIG = { apiUrl: "${out.ApiUrl}", authDomain: "${out.AdminAuthDomain}", clientId: "${out.AdminClientId}" };\n`);

if (!args.includes("--skip-app")) {
  if (!existsSync(join(root, "app", "node_modules"))) run("npm ci", join(root, "app"));
  // The build gets this environment's addresses directly; app/.env (used for local and native builds) is left alone.
  // Values already in the environment take precedence over app/.env when Expo loads it.
  const appEnv = {
    EXPO_PUBLIC_API_URL: out.ApiUrl,
    EXPO_PUBLIC_CONTENT_URL: `${out.AppUrl}/free.json`,
    EXPO_PUBLIC_WEB_URL: out.AppUrl,
    EXPO_PUBLIC_AUTH_DOMAIN: out.AuthDomain,
    EXPO_PUBLIC_CLIENT_ID: out.AppClientId,
  };
  if (env === "prod") {
    // Production website files are committed (app/public/landing); rebuilding them must leave git clean.
    run(`node landing/build.mjs ${out.AppUrl} ${out.ApiUrl}`);
    run("npx expo export --platform web", join(root, "app"), appEnv);
  } else {
    // Other environments: export first, then write this environment's website into the build folder only.
    run("npx expo export --platform web", join(root, "app"), appEnv);
    run(`node landing/build.mjs ${out.AppUrl} ${out.ApiUrl}`, root,
      { LANDING_PUBLIC_DIR: join(root, "app", "dist"), ...(cfg.noindex ? { LANDING_NOINDEX: "1" } : {}) });
  }
  // Which commit is live: read by scripts/push-guard.sh to know the previous pipeline run has finished.
  const sha = process.env.GITHUB_SHA || execSync("git rev-parse HEAD", { cwd: root, encoding: "utf8" }).trim();
  writeFileSync(join(root, "app", "dist", "version.json"), JSON.stringify({ sha, env, deployedAt: new Date().toISOString() }) + "\n");
  run(`aws s3 sync dist s3://${out.WebBucketName} --delete${awsArgs}`, join(root, "app"));
  run(`aws cloudfront create-invalidation --distribution-id ${out.WebDistributionId} --paths "/*"${awsArgs}`);
}
if (!args.includes("--skip-admin")) {
  run(`aws s3 sync admin s3://${out.AdminBucketName} --delete --exclude config.example.js${awsArgs}`);
  run(`aws cloudfront create-invalidation --distribution-id ${out.AdminDistributionId} --paths "/*"${awsArgs}`);
}
console.log(`\n✓ ${env} app:   ${out.AppUrl}\n✓ ${env} admin: ${out.AdminUrl}`);

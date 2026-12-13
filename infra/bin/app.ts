#!/usr/bin/env node
// One CDK app, two environments (dev and prod in separate AWS accounts). See docs/environments.md.
//   npm run diff:dev  / npm run deploy:dev
//   npm run diff:prod / npm run deploy:prod
import * as cdk from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import { CitizenshipStack } from "../lib/stack";
import { CertStack } from "../lib/certs";
import { loadEnv } from "../lib/config";
import { CiStack } from "../lib/ci";
import { BaselineStack } from "../lib/baseline";
import { LogRetention } from "../lib/log-retention";
import { AwsSolutionsChecks } from "cdk-nag";
import { applyNagSuppressions } from "../lib/nag";

const app = new cdk.App();
const { name, cfg } = loadEnv(app.node);

// Refuse to deploy one environment's settings into another environment's account.
const account = process.env.CDK_DEFAULT_ACCOUNT;
if (account !== cfg.account) {
  throw new Error(`env=${name} belongs in AWS account ${cfg.account}, but the current credentials are for ${account ?? "no account"}. ` +
    `Use the matching profile, e.g. AWS_PROFILE=citizenship-${name}.`);
}
cdk.Tags.of(app).add("Project", "citizenship");
cdk.Tags.of(app).add("Environment", name);
// No log group may keep data forever (lib/log-retention.ts).
cdk.Aspects.of(app).add(new LogRetention());
const ctx = (k: string) => app.node.tryGetContext(k);
// AWS Solutions security rules (cdk-nag). Every finding must be fixed or suppressed with a reason (lib/nag.ts).
// cdk-nag 3.x runs as a native CDK validation plugin (Validations.of), not an Aspect.
if (ctx("nag")) cdk.Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }));

// A delegated subdomain (dev.truenorthpass.ca) gets its own hosted zone in its own account. It has to exist, and be
// delegated from the parent zone, before certificates can be validated. First run: -c zoneOnly=true.
if (cfg.createZone) {
  const zoneStack = new cdk.Stack(app, "CitizenshipZone", { env: { account, region: "us-east-1" } });
  const zone = new route53.PublicHostedZone(zoneStack, "Zone", { zoneName: cfg.domain });
  zone.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN); // nameservers must not change once the parent delegates to them
  new cdk.CfnOutput(zoneStack, "NameServers", { value: cdk.Fn.join(",", zone.hostedZoneNameServers!) });
}

// GitHub Actions deploy role (OIDC). Deployed by a person, once per account: npm run ci:<env>.
if (ctx("ciOnly")) {
  new CiStack(app, "CitizenshipCi", { env: { account, region: "ca-central-1" }, repo: "hitechparadigm/citizenship-app", repoIds: "hitechparadigm@28654806/citizenship-app@1467845302",
    githubEnvironment: name === "prod" ? "production" : name, planEnvironment: name === "prod" ? "production-plan" : undefined, publishContent: name === "dev" });
} else if (!ctx("zoneOnly")) {
  new BaselineStack(app, "CitizenshipBaseline", { env: { account, region: "ca-central-1" }, envName: name, disposable: cfg.disposable });
  const certs = new CertStack(app, "CitizenshipCerts", { env: { account, region: "us-east-1" }, crossRegionReferences: true, domain: cfg.domain });
  new CitizenshipStack(app, "CitizenshipApp", {
    env: { account, region: "ca-central-1" },
    crossRegionReferences: true,
    envName: name,
    cfg,
    globalCert: certs.certificate,
    appUrl: ctx("appUrl") ?? `https://${cfg.domain}`,
    priceAmount: ctx("priceAmount") ?? "14.99",
    priceCurrency: "CAD",
  });
}

if (ctx("nag")) applyNagSuppressions(app);

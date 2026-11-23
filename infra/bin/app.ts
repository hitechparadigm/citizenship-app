#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { CitizenshipStack } from "../lib/stack";
import { CertStack } from "../lib/certs";

const app = new cdk.App();
cdk.Tags.of(app).add("Project", "citizenship");
cdk.Tags.of(app).add("Environment", app.node.tryGetContext("env") ?? "prod");
const account = process.env.CDK_DEFAULT_ACCOUNT;
// Custom domain (registered in Route 53 in this account), e.g. -c domain=truenorthpass.ca or in cdk.json.
const domain: string | undefined = app.node.tryGetContext("domain");
const certs = domain ? new CertStack(app, "CitizenshipCerts", { env: { account, region: "us-east-1" }, crossRegionReferences: true, domain }) : undefined;
new CitizenshipStack(app, "CitizenshipApp", {
  env: { account, region: process.env.CDK_DEFAULT_REGION ?? "ca-central-1" },
  crossRegionReferences: true,
  domain, globalCert: certs?.certificate,
  // After the first deploy, set this to your custom domain (e.g. https://app.yourdomain.ca) and redeploy.
  appUrl: app.node.tryGetContext("appUrl") ?? (domain ? `https://${domain}` : undefined),
  priceAmount: app.node.tryGetContext("priceAmount") ?? "14.99",
  priceCurrency: "CAD",
  alertEmail: app.node.tryGetContext("alertEmail") ?? "dmytro.malyk@hitechparadigm.com",
  monthlyBudgetUsd: Number(app.node.tryGetContext("budget") ?? 20),
});

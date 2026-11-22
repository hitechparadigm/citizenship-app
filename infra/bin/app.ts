#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { CitizenshipStack } from "../lib/stack";

const app = new cdk.App();
cdk.Tags.of(app).add("Project", "citizenship");
cdk.Tags.of(app).add("Environment", app.node.tryGetContext("env") ?? "prod");
new CitizenshipStack(app, "CitizenshipApp", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? "ca-central-1" },
  // After the first deploy, set this to your custom domain (e.g. https://app.yourdomain.ca) and redeploy.
  appUrl: app.node.tryGetContext("appUrl"),
  priceAmount: app.node.tryGetContext("priceAmount") ?? "14.99",
  priceCurrency: "CAD",
  alertEmail: app.node.tryGetContext("alertEmail") ?? "dmytro.malyk@hitechparadigm.com",
  monthlyBudgetUsd: Number(app.node.tryGetContext("budget") ?? 20),
});

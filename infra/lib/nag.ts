// cdk-nag (AWS Solutions rules) findings we accept on purpose, each with its reason. Applied only when the checks run
// (-c nag=true, in CI and in `npm run nag`), so the deployed templates don't change. A new finding fails CI until it is
// fixed or added here with a reason a reviewer agrees with. See docs/security.md.
import * as cdk from "aws-cdk-lib";
import { NagSuppressions } from "cdk-nag";

const stackWide: { id: string; reason: string }[] = [
  { id: "AwsSolutions-IAM4", reason: "AWSLambdaBasicExecutionRole only lets the functions write their own CloudWatch logs; it is the AWS-recommended baseline for Lambda." },
  { id: "AwsSolutions-L1", reason: "Functions run the newest Node.js LTS runtime CDK offers here (24.x). CDK-internal helper functions pick their own runtime." },
  { id: "AwsSolutions-S1", reason: "No S3 server access logs: the buckets serve public static files or are read only through the API with 10-minute signed URLs; CloudTrail records management access. Request logs would store visitor IPs, which the privacy policy says we don't keep." },
  { id: "AwsSolutions-CFR1", reason: "No geo restriction: applicants study from abroad before moving to Canada." },
  { id: "AwsSolutions-CFR2", reason: "WAF is planned before larger campaigns (docs/roadmap.md). API Gateway throttling (50 req/s per route) and CloudFront's built-in DDoS protection apply meanwhile." },
  { id: "AwsSolutions-CFR3", reason: "No CloudFront access logs: they would store every visitor's IP address, contrary to the 'no tracking' promise (ADR 0004)." },
  { id: "AwsSolutions-COG1", reason: "Length over composition rules, per NIST SP 800-63B: app users need 8+ characters, admins 12+ characters plus TOTP." },
  { id: "AwsSolutions-COG2", reason: "MFA is required for the admin pool. Learner accounts hold study progress and a Premium flag only, so MFA stays optional there." },
  { id: "AwsSolutions-COG8", reason: "Cognito Plus (threat protection) costs per active user; reconsider when sign-ups grow. Admin pool already requires TOTP." },
  { id: "AwsSolutions-SMG4", reason: "The secret holds third-party API keys (Stripe, PayPal, RevenueCat, Anthropic) that can't be rotated by AWS. Rotate them by hand in each provider's dashboard (docs/security.md)." },
];

export function applyNagSuppressions(app: cdk.App) {
  for (const stack of app.node.findAll().filter((c): c is cdk.Stack => cdk.Stack.isStack(c))) {
    NagSuppressions.addStackSuppressions(stack, stackWide);
    const path = (p: string) => `/${stack.stackName}/${p}`;
    const at = (p: string, rules: { id: string; reason: string; appliesTo?: string[] }[]) => {
      if (stack.node.tryFindChild(p.split("/")[0])) NagSuppressions.addResourceSuppressionsByPath(stack, path(p), rules, true);
    };
    at("Api/ServiceRole/DefaultPolicy/Resource", [{
      id: "AwsSolutions-IAM5",
      reason: "grantReadWrite on the content bucket (CDK's S3 action groups, objects in that bucket only); Bedrock cross-region inference routes to several regions, so the configured model's foundation-model ARN needs a region wildcard.",
      appliesTo: ["Action::s3:Abort*", "Action::s3:DeleteObject*", "Action::s3:GetBucket*", "Action::s3:GetObject*", "Action::s3:List*",
        "Resource::<ContentBucket52D4B12C.Arn>/*", { regex: "/^Resource::arn:aws:bedrock:\\*::foundation-model\\/.*$/g" } as any],
    }]);
    at("PreSignUp/ServiceRole/DefaultPolicy/Resource", [{
      id: "AwsSolutions-IAM5",
      reason: "The pre-sign-up trigger can't name its own user pool (circular dependency), so the ARN is userpool/* in this account and region.",
      appliesTo: [{ regex: "/^Resource::arn:aws:cognito-idp:.*:userpool\\/\\*$/g" } as any],
    }]);
    for (const pool of ["Users/AuthCustomDomain", "AdminUsers/AdminAuthCustomDomain"]) {
      at(`${pool}/CloudFrontDomainName/CustomResourcePolicy/Resource`, [{
        id: "AwsSolutions-IAM5", reason: "CDK's own lookup of the Cognito custom domain (DescribeUserPoolDomain has no resource-level permissions).", appliesTo: ["Resource::*"],
      }]);
    }
    for (const r of ["HttpApi/GET--content--free/Resource", "HttpApi/GET--pricing/Resource", "HttpApi/POST--pay--stripe--webhook/Resource", "HttpApi/POST--pay--revenuecat--webhook/Resource"]) {
      at(r, [{ id: "AwsSolutions-APIG4", reason: "Public by design: free content and prices are shown before sign-in; webhooks verify their own signatures (Stripe HMAC, RevenueCat shared secret)." }]);
    }
  }
}

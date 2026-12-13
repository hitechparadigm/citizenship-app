// cdk-nag (AWS Solutions rules) findings we accept on purpose, each with its reason. Applied only when the checks run
// (-c nag=true, in CI and in `npm run nag`), so the deployed templates don't change. A new finding fails CI until it is
// fixed or added here with a reason a reviewer agrees with. See docs/security.md.
// cdk-nag 3.x removed NagSuppressions; acknowledgments go through CDK's own Validations.of(construct).acknowledge().
import * as cdk from "aws-cdk-lib";
import { IConstruct } from "constructs";

// Walk the construct tree from `root` following the given slash-separated child ids (CDK's generated ids, e.g.
// "ServiceRole", "DefaultPolicy", "Resource"), the same path NagSuppressions.addResourceSuppressionsByPath used.
function findByPath(root: IConstruct, relativePath: string): IConstruct | undefined {
  let current: IConstruct | undefined = root;
  for (const segment of relativePath.split("/")) {
    current = current?.node.tryFindChild(segment);
    if (!current) return undefined;
  }
  return current;
}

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
    cdk.Validations.of(stack).acknowledge(...stackWide);
    // `appliesTo` entries become `RuleId[FindingId]` acknowledgments on the resource construct. A finding whose id
    // isn't a fixed literal (e.g. the Bedrock foundation-model ARN, which varies by environment's configured model)
    // can't be matched that way, so that rule is acknowledged whole on that one resource instead.
    const at = (p: string, rules: { id: string; reason: string; appliesTo?: (string | { regex: string })[] }[]) => {
      const target = findByPath(stack, p);
      if (!target) return;
      for (const r of rules) {
        const hasUnmatchableFinding = r.appliesTo?.some((a) => typeof a !== "string");
        if (!r.appliesTo || hasUnmatchableFinding) {
          cdk.Validations.of(target).acknowledge({ id: r.id, reason: r.reason });
        } else {
          for (const finding of r.appliesTo as string[]) cdk.Validations.of(target).acknowledge({ id: `${r.id}[${finding}]`, reason: r.reason });
        }
      }
    };
    at("Api/ServiceRole/DefaultPolicy/Resource", [{
      id: "AwsSolutions-IAM5",
      reason: "grantReadWrite on the content bucket (CDK's S3 action groups, objects in that bucket only); Bedrock cross-region inference routes to several regions, so the configured model's foundation-model ARN needs a region wildcard.",
      appliesTo: ["Action::s3:Abort*", "Action::s3:DeleteObject*", "Action::s3:GetBucket*", "Action::s3:GetObject*", "Action::s3:List*",
        "Resource::<ContentBucket52D4B12C.Arn>/*", { regex: "/^Resource::arn:aws:bedrock:\\*::foundation-model\\/.*$/g" }],
    }]);
    for (const pool of ["Users/AuthCustomDomain", "AdminUsers/AdminAuthCustomDomain"]) {
      at(`${pool}/CloudFrontDomainName/CustomResourcePolicy/Resource`, [{
        id: "AwsSolutions-IAM5", reason: "CDK's own lookup of the Cognito custom domain (DescribeUserPoolDomain has no resource-level permissions).", appliesTo: ["Resource::*"],
      }]);
    }
    for (const r of ["HttpApi/GET--content--free/Resource", "HttpApi/GET--pricing/Resource", "HttpApi/POST--pay--stripe--webhook/Resource", "HttpApi/POST--pay--paypal--webhook/Resource", "HttpApi/POST--pay--revenuecat--webhook/Resource"]) {
      at(r, [{ id: "AwsSolutions-APIG4", reason: "Public by design: free content and prices are shown before sign-in; webhooks verify their own signatures (Stripe HMAC, PayPal verify-webhook-signature, RevenueCat shared secret)." }]);
    }
  }
}

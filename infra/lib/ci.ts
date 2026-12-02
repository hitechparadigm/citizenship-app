import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as iam from "aws-cdk-lib/aws-iam";

/** Lets GitHub Actions deploy this environment with short-lived credentials (OIDC). No AWS keys are stored in GitHub.
 *  The role can only be assumed by jobs of this repository that run in the matching GitHub environment, and it can only:
 *  assume the CDK bootstrap roles (CloudFormation does the actual changes), upload the website and admin files, invalidate
 *  CloudFront, and read stack outputs. Deployed by a person, once per account: npm run ci:<env> (see docs/ci-cd.md). */
export class CiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: cdk.StackProps & { repo: string; repoIds: string; githubEnvironment: string; planEnvironment?: string; publishContent?: boolean }) {
    super(scope, id, props);
    // GitHub's token names this repo by its immutable IDs ("owner@<id>/name@<id>"). Only that form is trusted: a name can be
    // freed up by a rename or deletion and claimed by someone else, an ID cannot.
    const subjects = (env: string) => `repo:${props.repoIds}:environment:${env}`;
    const provider = new iam.OpenIdConnectProvider(this, "GitHub", {
      url: "https://token.actions.githubusercontent.com",
      clientIds: ["sts.amazonaws.com"],
    });
    const role = new iam.Role(this, "DeployRole", {
      roleName: "citizenship-github-deploy",
      description: `GitHub Actions deploys from ${props.repo} (environment ${props.githubEnvironment})`,
      maxSessionDuration: cdk.Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": subjects(props.githubEnvironment),
        },
      }),
    });
    const a = this.account;
    // Only the three bootstrap roles a deploy uses (CloudFormation deploy, asset upload, lookups), not every role CDK created.
    role.addToPolicy(new iam.PolicyStatement({ sid: "CdkBootstrapRoles", actions: ["sts:AssumeRole"],
      resources: ["deploy-role", "file-publishing-role", "lookup-role"].map((n) => `arn:aws:iam::${a}:role/cdk-hnb659fds-${n}-${a}-*`) }));
    role.addToPolicy(new iam.PolicyStatement({
      sid: "SiteBuckets",
      actions: ["s3:ListBucket", "s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      resources: ["citizenshipapp-webbucket*", "citizenshipapp-adminbucket*"].flatMap((b) => [`arn:aws:s3:::${b}`, `arn:aws:s3:::${b}/*`]),
    }));
    role.addToPolicy(new iam.PolicyStatement({ sid: "Invalidate", actions: ["cloudfront:CreateInvalidation"], resources: [`arn:aws:cloudfront::${a}:distribution/*`] }));
    role.addToPolicy(new iam.PolicyStatement({ sid: "ReadStacks", actions: ["cloudformation:DescribeStacks", "cloudformation:DescribeStackResources"], resources: [`arn:aws:cloudformation:*:${a}:stack/Citizenship*/*`] }));
    // After each deploy, give any log group that has no expiry a 30-day retention (scripts/log-retention-sweep.sh).
    role.addToPolicy(new iam.PolicyStatement({ sid: "ListLogGroups", actions: ["logs:DescribeLogGroups"], resources: ["*"] }));
    role.addToPolicy(new iam.PolicyStatement({ sid: "LogRetention", actions: ["logs:PutRetentionPolicy"],
      resources: ["ca-central-1", "us-east-1"].map((r) => `arn:aws:logs:${r}:${a}:log-group:/aws/lambda/Citizenship*`) }));
    // Dev only: publish the repo's content after each deploy (scripts/publish-content.mjs invokes the API function).
    if (props.publishContent) {
      role.addToPolicy(new iam.PolicyStatement({ sid: "PublishContent", actions: ["lambda:InvokeFunction"], resources: [`arn:aws:lambda:ca-central-1:${a}:function:CitizenshipApp-Api*`] }));
    }
    new cdk.CfnOutput(this, "DeployRoleArn", { value: role.roleArn });
    // Production only: a read-only role for `cdk diff`, so the change set is on screen before anyone approves the deploy.
    if (props.planEnvironment) {
      const plan = new iam.Role(this, "PlanRole", {
        roleName: "citizenship-github-plan",
        description: `GitHub Actions cdk diff from ${props.repo} (environment ${props.planEnvironment}), read-only`,
        maxSessionDuration: cdk.Duration.hours(1),
        assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
          StringEquals: {
            "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
            "token.actions.githubusercontent.com:sub": subjects(props.planEnvironment),
          },
        }),
      });
      // The bootstrap lookup role is read-only (ReadOnlyAccess with secrets denied); CDK uses it for lookups and diffs.
      plan.addToPolicy(new iam.PolicyStatement({ sid: "CdkLookupRole", actions: ["sts:AssumeRole"], resources: [`arn:aws:iam::${a}:role/cdk-hnb659fds-lookup-role-*`] }));
      plan.addToPolicy(new iam.PolicyStatement({ sid: "ReadStacks", actions: ["cloudformation:DescribeStacks", "cloudformation:GetTemplate"], resources: [`arn:aws:cloudformation:*:${a}:stack/Citizenship*/*`] }));
      new cdk.CfnOutput(this, "PlanRoleArn", { value: plan.roleArn });
    }
  }
}

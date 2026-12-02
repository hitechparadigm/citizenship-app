import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as accessanalyzer from "aws-cdk-lib/aws-accessanalyzer";
import * as guardduty from "aws-cdk-lib/aws-guardduty";
import * as cloudtrail from "aws-cdk-lib/aws-cloudtrail";
import * as s3 from "aws-cdk-lib/aws-s3";

/** Account-level security services (one of each per account and region), deployed with the app.
 *  - IAM Access Analyzer: flags any role, bucket, key or secret shared outside the account. Free.
 *  - GuardDuty: threat detection on CloudTrail, DNS and network logs (about $1–3/month at this size).
 *  - CloudTrail: a multi-region trail with file validation, kept for a year (the console only shows 90 days). The first
 *    management-events trail is free; storage is cents. */
export class BaselineStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: cdk.StackProps & { envName: string; disposable?: boolean }) {
    super(scope, id, props);
    new accessanalyzer.CfnAnalyzer(this, "AccessAnalyzer", { type: "ACCOUNT", analyzerName: `citizenship-${props.envName}` });
    new guardduty.CfnDetector(this, "GuardDuty", { enable: true, findingPublishingFrequency: "ONE_HOUR" });
    const bucket = new s3.Bucket(this, "TrailBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, enforceSSL: true, versioned: true, encryption: s3.BucketEncryption.S3_MANAGED,
      lifecycleRules: [{ id: "KeepAYear", expiration: cdk.Duration.days(365), noncurrentVersionExpiration: cdk.Duration.days(30) }],
      removalPolicy: props.disposable ? cdk.RemovalPolicy.DESTROY : cdk.RemovalPolicy.RETAIN, autoDeleteObjects: !!props.disposable,
    });
    new cloudtrail.Trail(this, "Trail", { bucket, isMultiRegionTrail: true, includeGlobalServiceEvents: true, enableFileValidation: true });
  }
}

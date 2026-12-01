import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as accessanalyzer from "aws-cdk-lib/aws-accessanalyzer";
import * as guardduty from "aws-cdk-lib/aws-guardduty";

/** Account-level security services (one of each per account and region), deployed with the app.
 *  - IAM Access Analyzer: flags any role, bucket, key or secret shared outside the account. Free.
 *  - GuardDuty: threat detection on CloudTrail, DNS and network logs (about $1–3/month at this size). */
export class BaselineStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: cdk.StackProps & { envName: string }) {
    super(scope, id, props);
    new accessanalyzer.CfnAnalyzer(this, "AccessAnalyzer", { type: "ACCOUNT", analyzerName: `citizenship-${props.envName}` });
    new guardduty.CfnDetector(this, "GuardDuty", { enable: true, findingPublishingFrequency: "ONE_HOUR" });
  }
}

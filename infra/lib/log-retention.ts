import * as cdk from "aws-cdk-lib";
import { IConstruct } from "constructs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";

/** Every Lambda function gets a log group that expires, including the helper functions CDK creates for itself
 *  (custom resources), which otherwise log to a group Lambda creates on first run and keeps forever.
 *  Functions that already name a log group (Api, PreSignUp) are left alone. */
export class LogRetention implements cdk.IAspect {
  constructor(private readonly retention = logs.RetentionDays.ONE_MONTH) {}
  visit(node: IConstruct) {
    if (!(node instanceof cdk.CfnResource) || node.cfnResourceType !== "AWS::Lambda::Function") return;
    if (node instanceof lambda.CfnFunction && (node.loggingConfig as lambda.CfnFunction.LoggingConfigProperty | undefined)?.logGroup) return;
    const scope = node.node.scope!;
    if (scope.node.tryFindChild("Logs")) return;
    const group = new logs.LogGroup(scope, "Logs", { retention: this.retention, removalPolicy: cdk.RemovalPolicy.DESTROY });
    node.addPropertyOverride("LoggingConfig.LogGroup", group.logGroupName);
  }
}

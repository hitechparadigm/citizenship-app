import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as route53 from "aws-cdk-lib/aws-route53";

/** CloudFront and Cognito custom domains need their certificate in us-east-1. One wildcard cert covers
 *  truenorthpass.ca, www., admin., auth. and adminauth. It is validated automatically through Route 53. */
export class CertStack extends cdk.Stack {
  readonly certificate: acm.ICertificate;
  constructor(scope: Construct, id: string, props: cdk.StackProps & { domain: string }) {
    super(scope, id, props);
    const zone = route53.HostedZone.fromLookup(this, "Zone", { domainName: props.domain });
    this.certificate = new acm.Certificate(this, "Cert", {
      domainName: props.domain,
      subjectAlternativeNames: [`*.${props.domain}`],
      validation: acm.CertificateValidation.fromDns(zone),
    });
  }
}

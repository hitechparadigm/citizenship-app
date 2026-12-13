import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as path from "node:path";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as apigw from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { HttpJwtAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as logs from "aws-cdk-lib/aws-logs";
import * as iam from "aws-cdk-lib/aws-iam";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as targets from "aws-cdk-lib/aws-route53-targets";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as events from "aws-cdk-lib/aws-events";
import * as eventTargets from "aws-cdk-lib/aws-events-targets";
import * as cwActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subs from "aws-cdk-lib/aws-sns-subscriptions";
import * as kms from "aws-cdk-lib/aws-kms";
import type { EnvConfig } from "./config";

export interface CitizenshipStackProps extends cdk.StackProps {
  /** Public URL of the web app (custom domain later). Defaults to the CloudFront URL after first deploy. */
  appUrl?: string;
  priceAmount?: string;   // e.g. "14.99"
  priceCurrency?: string; // e.g. "CAD"
  /** "dev" or "prod" (infra/cdk.json → context.environments). */
  envName: string;
  /** Settings for this environment: domain, alerts, mail DNS, protection. */
  cfg: EnvConfig;
  /** us-east-1 wildcard certificate for the domain (CertStack), used by CloudFront and Cognito. */
  globalCert?: acm.ICertificate;
}

export class CitizenshipStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CitizenshipStackProps) {
    super(scope, id, props);
    const { cfg } = props;
    // Production keeps its data stores if the stack is deleted, and refuses deletes outright. Dev is disposable.
    const disposable = !!cfg.disposable;
    const keep = disposable ? cdk.RemovalPolicy.DESTROY : cdk.RemovalPolicy.RETAIN;
    const protect = !disposable;

    // ── Data ────────────────────────────────────────────────
    const table = new dynamodb.TableV2(this, "Table", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      deletionProtection: protect,
      timeToLiveAttribute: "ttl", // transient items (payment orders, deleted-account markers) expire by themselves
      removalPolicy: keep,
    });

    const contentBucket = new s3.Bucket(this, "ContentBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: true,
      removalPolicy: keep,
      autoDeleteObjects: disposable,
      // Each publish replaces free.json and full.json. Keep the 10 latest old versions (to roll back) for 90 days.
      lifecycleRules: [{ id: "ExpireOldVersions", noncurrentVersionExpiration: cdk.Duration.days(90), noncurrentVersionsToRetain: 10,
        abortIncompleteMultipartUploadAfter: cdk.Duration.days(7) }],
      cors: [{ allowedMethods: [s3.HttpMethods.GET], allowedOrigins: ["*"], allowedHeaders: ["*"] }],
    });

    // ── Static hosting: web app (+ /free.json from the content bucket) and admin ──
    const siteBucket = { blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, enforceSSL: true,
      lifecycleRules: [{ id: "AbortIncompleteUploads", abortIncompleteMultipartUploadAfter: cdk.Duration.days(7) }],
      ...(disposable ? { removalPolicy: cdk.RemovalPolicy.DESTROY, autoDeleteObjects: true } : {}) };
    const webBucket = new s3.Bucket(this, "WebBucket", siteBucket);
    const adminBucket = new s3.Bucket(this, "AdminBucket", siteBucket);

    // Security headers for the web app, landing pages and admin: HTTPS only (HSTS), no sniffing,
    // no framing (clickjacking), no plugins, strict referrer.
    const securityHeaders = new cloudfront.ResponseHeadersPolicy(this, "SecurityHeaders", {
      securityHeadersBehavior: {
        strictTransportSecurity: { accessControlMaxAge: cdk.Duration.days(730), includeSubdomains: true, override: true },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
        contentSecurityPolicy: { contentSecurityPolicy: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'", override: true },
      },
      // Test environments stay out of search results.
      customHeadersBehavior: { customHeaders: [
        { header: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self), interest-cohort=()", override: true },
        ...(cfg.noindex ? [{ header: "X-Robots-Tag", value: "noindex, nofollow", override: true }] : []),
      ] },
    });

    const spaRewrite = new cloudfront.Function(this, "SpaRewrite", {
      // "/" shows the landing page to new visitors (and search engines); people who have opened the app
      // (cookie app=1, or ?app=1 from a landing-page button) get the app. "/fr" is the French landing page.
      // Every other extensionless path is an app route.
      code: cloudfront.FunctionCode.fromInline(
        `function handler(e){var r=e.request,u=r.uri,c=r.cookies||{},q=r.querystring||{};` +
        `if(u==='/'||u==='/index.html'){r.uri=(c.app||q.app)?'/index.html':'/landing/index.html';return r;}` +
        `if(u==='/fr'||u==='/fr/'){r.uri='/landing/fr/index.html';return r;}` +
        `if(u==='/en'||u==='/en/'){r.uri='/landing/index.html';return r;}` +
        `if(u==='/practice-questions'||u==='/practice-questions/'){r.uri='/landing/practice-questions/index.html';return r;}` +
        `if(u==='/fr/questions-pratique'||u==='/fr/questions-pratique/'){r.uri='/landing/fr/questions-pratique/index.html';return r;}` +
        `if(/^\\/(privacy|terms|data-deletion|fr\\/confidentialite|fr\\/conditions|fr\\/suppression-des-donnees)\\/?$/.test(u)){r.uri='/landing'+u.replace(/\\/$/,'')+'/index.html';return r;}` +
        `var m=u.match(/^\\/(how-canadian|fr\\/quiz-canadien|passed|fr\\/reussi)(\\/(1[0-9]|20|[0-9]))?\\/?$/);if(m){r.uri='/landing/'+m[1]+(m[3]?'/'+m[3]:'')+'/index.html';return r;}` +
        `if(u.indexOf('.')===-1){r.uri='/index.html';}return r;}`),
    });
    // ── Custom domain (optional): truenorthpass.ca, www., admin., api., auth., adminauth. ──
    const site = cfg.domain;
    const zone = route53.HostedZone.fromLookup(this, "Zone", { domainName: site });
    const cert = props.globalCert;
    const webDist = new cloudfront.Distribution(this, "WebDist", {
      ...(site && cert ? { domainNames: [site, `www.${site}`], certificate: cert } : {}),
      defaultRootObject: "index.html",
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(webBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        functionAssociations: [{ function: spaRewrite, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
        responseHeadersPolicy: securityHeaders,
      },
      additionalBehaviors: {
        // Only free.json is public. full.json is reached through signed URLs from the API.
        "/free.json": {
          origin: origins.S3BucketOrigin.withOriginAccessControl(contentBucket),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.CORS_ALLOW_ALL_ORIGINS,
        },
      },
    });
    const adminDist = new cloudfront.Distribution(this, "AdminDist", {
      ...(site && cert ? { domainNames: [`admin.${site}`], certificate: cert } : {}),
      defaultRootObject: "index.html",
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(adminBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: securityHeaders,
      },
    });
    const appUrl = props.appUrl ?? `https://${webDist.distributionDomainName}`;
    const adminUrl = site ? `https://admin.${site}` : `https://${adminDist.distributionDomainName}`;
    // The CloudFront addresses keep working during the move; links shared earlier still open.
    const webCf = `https://${webDist.distributionDomainName}`, adminCf = `https://${adminDist.distributionDomainName}`;
    let apexRecord: route53.ARecord | undefined;
    if (zone) {
      const web = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(webDist));
      const adm = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(adminDist));
      apexRecord = new route53.ARecord(this, "ApexA", { zone, target: web });
      new route53.AaaaRecord(this, "ApexAAAA", { zone, target: web });
      new route53.ARecord(this, "WwwA", { zone, recordName: "www", target: web });
      new route53.AaaaRecord(this, "WwwAAAA", { zone, recordName: "www", target: web });
      new route53.ARecord(this, "AdminA", { zone, recordName: "admin", target: adm });
      new route53.AaaaRecord(this, "AdminAAAA", { zone, recordName: "admin", target: adm });
      // Subdomains run by other accounts (dev.truenorthpass.ca → the dev account's zone).
      for (const [sub, ns] of Object.entries(cfg.delegations ?? {})) {
        new route53.NsRecord(this, `Delegate-${sub}`, { zone, recordName: sub, values: ns, ttl: cdk.Duration.hours(1) });
      }
    }
    if (zone && cfg.mail) {
      // Email from the domain: the SES domain identity (with its DKIM records) was created in the SES console's
      // "Get set up" wizard, so it is not managed here; its DKIM tokens are published below.
      // Check them against: aws sesv2 get-email-identity --email-identity truenorthpass.ca (DkimAttributes.Tokens).
      const dkimTokens: string[] = cfg.sesDkimTokens ?? [];
      dkimTokens.forEach((t, i) => new route53.CnameRecord(this, `Dkim${i}`, { zone, recordName: `${t}._domainkey`, domainName: `${t}.dkim.amazonses.com` }));
      // DMARC in monitoring mode:
      new route53.TxtRecord(this, "Dmarc", { zone, recordName: "_dmarc", values: [`v=DMARC1; p=none; rua=mailto:dmarc@${site}`] });
      // Incoming mail: free forwarding by ImprovMX (hello@, support@… → your own inbox). Add the domain at improvmx.com.
      new route53.MxRecord(this, "Mx", { zone, values: [{ priority: 10, hostName: "mx1.improvmx.com" }, { priority: 20, hostName: "mx2.improvmx.com" }] });
      // SPF: who may send mail as @domain (ImprovMX forwarding, Amazon SES for app emails).
      new route53.TxtRecord(this, "Spf", { zone, values: ["v=spf1 include:spf.improvmx.com include:amazonses.com ~all"] });
    }

    // ── Auth ───────────────────────────────────────────────
    const userPool = new cognito.UserPool(this, "Users", {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      // A changed address counts as verified only after the new inbox confirms it: the one-trial-per-email rule and account
      // linking rely on a verified address.
      keepOriginal: { email: true },
      passwordPolicy: { minLength: 8, requireSymbols: false },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      deletionProtection: protect,
      removalPolicy: keep,
    });
    new cognito.CfnUserPoolGroup(this, "AdminGroup", { userPoolId: userPool.userPoolId, groupName: "admin" });
    const domain = userPool.addDomain("Domain", {
      cognitoDomain: { domainPrefix: `citizenship-${this.account}` },
      managedLoginVersion: cognito.ManagedLoginVersion.NEWER_MANAGED_LOGIN,
    });
    // Sign-in page at auth.<domain>. Cognito requires the parent domain's A record to exist first.
    let authUrl = `https://${domain.domainName}.auth.${this.region}.amazoncognito.com`;
    if (zone && cert && apexRecord) {
      const custom = userPool.addDomain("AuthCustomDomain", {
        customDomain: { domainName: `auth.${site}`, certificate: cert },
        managedLoginVersion: cognito.ManagedLoginVersion.NEWER_MANAGED_LOGIN,
      });
      custom.node.addDependency(apexRecord);
      new route53.ARecord(this, "AuthA", { zone, recordName: "auth", target: route53.RecordTarget.fromAlias(new targets.UserPoolDomainTarget(custom)) });
      authUrl = `https://auth.${site}`;
    }

    // ── Social sign-in (Google, Facebook) ──
    // Turned on per environment in cdk.json (googleClientId, facebookAppId) or with -c googleClientId=... -c facebookAppId=...
    // The secrets live in the Secrets Manager secret "citizenship/social": {"GOOGLE_CLIENT_SECRET":"...","FACEBOOK_APP_SECRET":"..."}.
    const googleClientId = this.node.tryGetContext("googleClientId") ?? cfg.googleClientId;
    const facebookAppId = this.node.tryGetContext("facebookAppId") ?? cfg.facebookAppId;
    const idpNames = [cognito.UserPoolClientIdentityProvider.COGNITO];
    const idps: cognito.IUserPoolIdentityProvider[] = [];
    if (googleClientId || facebookAppId) {
      const social = secretsmanager.Secret.fromSecretNameV2(this, "SocialSecrets", "citizenship/social");
      if (googleClientId) {
        idps.push(new cognito.UserPoolIdentityProviderGoogle(this, "Google", {
          userPool, clientId: googleClientId, clientSecretValue: social.secretValueFromJson("GOOGLE_CLIENT_SECRET"),
          scopes: ["openid", "email", "profile"],
          attributeMapping: { email: cognito.ProviderAttribute.GOOGLE_EMAIL, emailVerified: cognito.ProviderAttribute.other("email_verified"), givenName: cognito.ProviderAttribute.GOOGLE_GIVEN_NAME },
        }));
        idpNames.push(cognito.UserPoolClientIdentityProvider.GOOGLE);
      }
      if (facebookAppId) {
        idps.push(new cognito.UserPoolIdentityProviderFacebook(this, "Facebook", {
          userPool, clientId: facebookAppId, clientSecret: social.secretValueFromJson("FACEBOOK_APP_SECRET").unsafeUnwrap(),
          scopes: ["public_profile", "email"],
          attributeMapping: { email: cognito.ProviderAttribute.FACEBOOK_EMAIL, givenName: cognito.ProviderAttribute.FACEBOOK_FIRST_NAME },
        }));
        idpNames.push(cognito.UserPoolClientIdentityProvider.FACEBOOK);
      }
    }
    // One account per email: Google/Facebook sign-ins are linked to the email user (see backend/src/triggers/preSignUp.ts).
    const preSignUp = new nodejs.NodejsFunction(this, "PreSignUp", {
      entry: path.join(__dirname, "../lambda/preSignUp.ts"),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      timeout: cdk.Duration.seconds(5),
      logGroup: new logs.LogGroup(this, "PreSignUpLogs", { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: cdk.RemovalPolicy.DESTROY }),
      bundling: { format: nodejs.OutputFormat.ESM, minify: true, externalModules: ["@aws-sdk/*"] },
    });
    userPool.addTrigger(cognito.UserPoolOperation.PRE_SIGN_UP, preSignUp);
    // Only this pool, never the admin pool. A separate policy (not the role's default one) avoids the circular reference
    // between the pool and its trigger.
    new iam.Policy(this, "PreSignUpPoolAccess", {
      roles: [preSignUp.role!],
      statements: [new iam.PolicyStatement({
        actions: ["cognito-idp:ListUsers", "cognito-idp:AdminCreateUser", "cognito-idp:AdminSetUserPassword", "cognito-idp:AdminLinkProviderForUser"],
        resources: [userPool.userPoolArn],
      })],
    });

    const appClient = userPool.addClient("AppClient", {
      generateSecret: false,
      authFlows: { userSrp: true },
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: [...new Set([`${appUrl}/auth`, `${webCf}/auth`, ...(site ? [`https://www.${site}/auth`] : [])])].concat(disposable ? ["http://localhost:8081/auth", "truenorthpass://auth"] : ["truenorthpass://auth"]),
        logoutUrls: [...new Set([`${appUrl}/`, `${webCf}/`, ...(site ? [`https://www.${site}/`] : [])])].concat(disposable ? ["http://localhost:8081/", "truenorthpass://"] : ["truenorthpass://"]),
      },
      supportedIdentityProviders: idpNames,
      refreshTokenValidity: cdk.Duration.days(90), // sign in again after 90 idle days
      preventUserExistenceErrors: true, // sign-in and reset answers don't reveal which emails have accounts
    });
    idps.forEach((p) => appClient.node.addDependency(p));
    // ── Admin sign-in: a separate user pool with REQUIRED two-factor (authenticator app) ──
    // No self sign-up: admins are invited with scripts/make-admin.mjs. App users never touch this pool,
    // and app-user tokens are rejected on /admin/* (different issuer).
    const adminPool = new cognito.UserPool(this, "AdminUsers", {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      passwordPolicy: { minLength: 12, requireSymbols: false },
      mfa: cognito.Mfa.REQUIRED,
      mfaSecondFactor: { sms: false, otp: true },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      deletionProtection: protect,
      removalPolicy: keep,
    });
    new cognito.CfnUserPoolGroup(this, "AdminPoolGroup", { userPoolId: adminPool.userPoolId, groupName: "admin" });
    const adminDomain = adminPool.addDomain("AdminDomain", {
      cognitoDomain: { domainPrefix: `citizenship-admin-${this.account}` },
      managedLoginVersion: cognito.ManagedLoginVersion.NEWER_MANAGED_LOGIN,
    });
    let adminAuthUrl = `https://${adminDomain.domainName}.auth.${this.region}.amazoncognito.com`;
    if (zone && cert && apexRecord) {
      const custom = adminPool.addDomain("AdminAuthCustomDomain", {
        customDomain: { domainName: `adminauth.${site}`, certificate: cert },
        managedLoginVersion: cognito.ManagedLoginVersion.NEWER_MANAGED_LOGIN,
      });
      custom.node.addDependency(apexRecord);
      new route53.ARecord(this, "AdminAuthA", { zone, recordName: "adminauth", target: route53.RecordTarget.fromAlias(new targets.UserPoolDomainTarget(custom)) });
      adminAuthUrl = `https://adminauth.${site}`;
    }
    const adminClient = adminPool.addClient("AdminPanelClient", {
      generateSecret: false,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL],
        callbackUrls: [...new Set([`${adminUrl}/`, `${adminCf}/`])].concat(disposable ? ["http://localhost:5500/"] : []),
        logoutUrls: [...new Set([`${adminUrl}/`, `${adminCf}/`])].concat(disposable ? ["http://localhost:5500/"] : []),
      },
      idTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.hours(12),
      preventUserExistenceErrors: true,
    });
    new cognito.CfnManagedLoginBranding(this, "AppLoginBranding", {
      userPoolId: userPool.userPoolId, clientId: appClient.userPoolClientId, useCognitoProvidedValues: true,
    });
    new cognito.CfnManagedLoginBranding(this, "AdminPanelLoginBranding", {
      userPoolId: adminPool.userPoolId, clientId: adminClient.userPoolClientId, useCognitoProvidedValues: true,
    });

    // ── Secrets (Stripe, PayPal, RevenueCat) ──
    // Imported by ARN, not created, by this stack (ADR 0008 / issue #75): a CDK-managed secretObjectValue renders
    // the *entire* key map as one literal SecretString on every synth, and CloudFormation creates a new secret
    // version whenever that property's rendered value changes — so adding one key here used to regenerate every
    // key, wiping live values set out-of-band via scripts/set-secret.sh. CloudFormation now has no SecretString
    // property left to own for this secret, so a future key addition here can't touch its content. Add or rotate a
    // key with scripts/set-secret.sh, never here; a brand-new environment creates the secret once, out of band,
    // before its first deploy (docs/environments.md).
    // fromSecretCompleteArn, not fromSecretNameV2: this secret's name ends in a hyphen + 6 characters (Secrets
    // Manager's own random suffix pattern) — the exact case CDK's own typings warn can cause an AccessDeniedException
    // with a partial ARN. The complete ARN is per environment (EnvConfig.paymentSecretsArn, infra/cdk.json).
    const secret = secretsmanager.Secret.fromSecretCompleteArn(this, "PaymentSecrets", cfg.paymentSecretsArn);

    // ── API ────────────────────────────────────────────────
    const apiLogs = new logs.LogGroup(this, "ApiLogs", { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: cdk.RemovalPolicy.DESTROY });
    const fn = new nodejs.NodejsFunction(this, "Api", {
      entry: path.join(__dirname, "../lambda/api.ts"),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: cdk.Duration.seconds(20),
      // Explicit log group (avoids the extra log-retention helper Lambda); 1 month keeps storage near zero.
      logGroup: apiLogs,
      bundling: { format: nodejs.OutputFormat.ESM, minify: true, externalModules: ["@aws-sdk/*"] },
      environment: {
        TABLE_NAME: table.tableName,
        CONTENT_BUCKET: contentBucket.bucketName,
        SECRET_ARN: secret.secretArn,
        USER_POOL_ID: userPool.userPoolId,
        APP_URL: appUrl,
        PRICE_AMOUNT: props.priceAmount ?? "14.99",
        PRICE_CURRENCY: props.priceCurrency ?? "CAD",
        BEDROCK_MODEL_ID: this.node.tryGetContext("bedrockModel") ?? cfg.bedrockModel ?? "",
        COACH_MODEL: this.node.tryGetContext("coachModel") ?? cfg.coachModel ?? "",
        COACH_DAILY_MAX: String(cfg.coachDailyMax ?? 3000),
        ENV_NAME: props.envName, // "prod" accepts live payments only (backend/src/lib/environment.ts)
      },
    });
    table.grantReadWriteData(fn);
    contentBucket.grantReadWrite(fn);
    secret.grantRead(fn);
    userPool.grant(fn, "cognito-idp:AdminDeleteUser");
    // Admin "Write with AI" (Amazon Bedrock). Enable the model once: Bedrock console → Model access.
    // Only the configured model: its cross-region inference profile here, and the foundation model in the regions
    // that profile routes to (Bedrock picks the region, so the foundation-model ARN keeps a region wildcard).
    const bedrockModel: string = this.node.tryGetContext("bedrockModel") ?? cfg.bedrockModel ?? "";
    if (bedrockModel) {
      const baseModel = bedrockModel.replace(/^(ca|us|eu|apac|global)\./, "");
      fn.addToRolePolicy(new iam.PolicyStatement({
        actions: ["bedrock:InvokeModel"],
        resources: [`arn:aws:bedrock:*::foundation-model/${baseModel}*`, `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/${bedrockModel}`],
      }));
    }

    // api.<domain> (regional certificate, in this region)
    let apiDomain: apigw.DomainName | undefined;
    if (zone) {
      const apiCert = new acm.Certificate(this, "ApiCert", { domainName: `api.${site}`, validation: acm.CertificateValidation.fromDns(zone) });
      apiDomain = new apigw.DomainName(this, "ApiDomain", { domainName: `api.${site}`, certificate: apiCert });
      new route53.ARecord(this, "ApiA", { zone, recordName: "api", target: route53.RecordTarget.fromAlias(new targets.ApiGatewayv2DomainProperties(apiDomain.regionalDomainName, apiDomain.regionalHostedZoneId)) });
    }
    const api = new apigw.HttpApi(this, "HttpApi", {
      disableExecuteApiEndpoint: !!apiDomain, // only the custom domain answers; the raw *.execute-api URL does not
      ...(apiDomain ? { defaultDomainMapping: { domainName: apiDomain } } : {}),
      corsPreflight: {
        allowOrigins: [...new Set([appUrl, adminUrl, webCf, adminCf, ...(site ? [`https://www.${site}`] : [])])].concat(disposable ? ["http://localhost:8081", "http://localhost:5500"] : []),
        allowMethods: [apigw.CorsHttpMethod.ANY],
        allowHeaders: ["authorization", "content-type", "x-device-id", "x-device-name"],
        maxAge: cdk.Duration.days(1),
      },
    });
    // Rate limit every route: protects the bill from abuse or a runaway client.
    const stage = api.defaultStage!.node.defaultChild as apigw.CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: 50, throttlingBurstLimit: 100 };
    // The AI coach costs money per request, so it gets its own, much lower limit for the whole product (a flood from many
    // accounts is stopped here, before Lambda or the model run). 5 requests a second is far above real use.
    // routeSettings is a free-form map that CDK passes through unchanged, so the keys must be CloudFormation's PascalCase.
    stage.routeSettings = { "POST /coach": { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 } };
    // Access log: one line per request, without IP address, user agent, tokens or bodies (privacy policy: no tracking).
    const accessLogs = new logs.LogGroup(this, "ApiAccessLogs", { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: cdk.RemovalPolicy.DESTROY });
    stage.accessLogSettings = {
      destinationArn: accessLogs.logGroupArn,
      format: JSON.stringify({ requestId: "$context.requestId", time: "$context.requestTime", route: "$context.routeKey",
        status: "$context.status", latencyMs: "$context.responseLatency", integrationError: "$context.integrationErrorMessage",
        authError: "$context.authorizer.error" }),
    };

    const integration = new HttpLambdaIntegration("ApiInt", fn);
    const authorizer = new HttpJwtAuthorizer("Jwt", `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`, {
      jwtAudience: [appClient.userPoolClientId],
      identitySource: ["$request.header.Authorization"],
    });
    const adminAuthorizer = new HttpJwtAuthorizer("AdminJwt", `https://cognito-idp.${this.region}.amazonaws.com/${adminPool.userPoolId}`, {
      jwtAudience: [adminClient.userPoolClientId],
      identitySource: ["$request.header.Authorization"],
    });

    // Public routes (webhooks verify their own signatures)
    for (const [m, p] of [
      [apigw.HttpMethod.GET, "/content/free"],
      [apigw.HttpMethod.GET, "/pricing"],
      [apigw.HttpMethod.POST, "/pay/stripe/webhook"],
      [apigw.HttpMethod.POST, "/pay/paypal/webhook"],
      [apigw.HttpMethod.POST, "/pay/revenuecat/webhook"],
    ] as const) api.addRoutes({ path: p, methods: [m], integration });

    // Signed-in routes (Cognito ID token)
    api.addRoutes({ path: "/content/full", methods: [apigw.HttpMethod.GET], integration, authorizer });
    api.addRoutes({ path: "/me", methods: [apigw.HttpMethod.GET, apigw.HttpMethod.DELETE], integration, authorizer });
    api.addRoutes({ path: "/me/progress", methods: [apigw.HttpMethod.GET, apigw.HttpMethod.PUT], integration, authorizer });
    api.addRoutes({ path: "/me/trial", methods: [apigw.HttpMethod.POST], integration, authorizer });
    api.addRoutes({ path: "/me/devices/{id}", methods: [apigw.HttpMethod.DELETE], integration, authorizer });
    api.addRoutes({ path: "/pay/stripe/checkout", methods: [apigw.HttpMethod.POST], integration, authorizer });
    api.addRoutes({ path: "/pay/paypal/order", methods: [apigw.HttpMethod.POST], integration, authorizer });
    api.addRoutes({ path: "/pay/paypal/capture", methods: [apigw.HttpMethod.POST], integration, authorizer });
    api.addRoutes({ path: "/coach", methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST], integration, authorizer });
    api.addRoutes({
      path: "/admin/{proxy+}",
      methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST, apigw.HttpMethod.PUT, apigw.HttpMethod.DELETE],
      integration, authorizer: adminAuthorizer,
    });

    // ── Cost alert (AWS Budgets is free for the first two budgets) ──
    if (cfg.alertEmail) {
      new budgets.CfnBudget(this, "MonthlyBudget", {
        budget: { budgetType: "COST", timeUnit: "MONTHLY", budgetLimit: { amount: cfg.budgetUsd, unit: "USD" } },
        notificationsWithSubscribers: [50, 100].map((threshold) => ({
          notification: { notificationType: threshold === 100 ? "FORECASTED" : "ACTUAL", comparisonOperator: "GREATER_THAN", threshold, thresholdType: "PERCENTAGE" },
          subscribers: [{ subscriptionType: "EMAIL", address: cfg.alertEmail }],
        })),
      });
    }

    // ── Alarms: email when the API or sign-up breaks (confirm the SNS email once after the first deploy) ──
    // Encrypted at rest with its own key. The AWS-managed SNS key cannot be used here: its policy does not let CloudWatch alarms or
    // EventBridge publish, so alerts would stop with no error. CloudWatch is granted here, from this account only; the EventBridge
    // targets below add their own grant for events.amazonaws.com (CDK's SnsTopic target does that when the topic has a key).
    const alertsKey = new kms.Key(this, "AlertsKey", {
      description: `Encrypts the True North Pass ${props.envName} alerts topic`, enableKeyRotation: true,
      removalPolicy: props.envName === "prod" ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
    });
    alertsKey.addToResourcePolicy(new iam.PolicyStatement({
      sid: "CloudWatchAlarmsPublish", principals: [new iam.ServicePrincipal("cloudwatch.amazonaws.com")],
      actions: ["kms:Decrypt", "kms:GenerateDataKey*"], resources: ["*"],
      conditions: { StringEquals: { "aws:SourceAccount": this.account } },
    }));
    const alerts = new sns.Topic(this, "Alerts", { displayName: `True North Pass ${props.envName} alerts`, enforceSSL: true, masterKey: alertsKey });
    alerts.addSubscription(new subs.EmailSubscription(cfg.alertEmail));
    // The EventBridge targets below give the topic an access policy, which replaces SNS's default one; without this statement
    // CloudWatch alarms can no longer publish (dev alarms failed silently from 2026-12-01 until this fix, citizenship-app #68).
    alerts.addToResourcePolicy(new iam.PolicyStatement({
      sid: "CloudWatchAlarmsPublish", principals: [new iam.ServicePrincipal("cloudwatch.amazonaws.com")],
      actions: ["sns:Publish"], resources: [alerts.topicArn],
      conditions: { ArnLike: { "aws:SourceArn": `arn:${cdk.Aws.PARTITION}:cloudwatch:${this.region}:${this.account}:alarm:*` } },
    }));
    const alarm = (id: string, metric: cloudwatch.IMetric, threshold: number, what: string) => {
      const a = new cloudwatch.Alarm(this, id, {
        alarmName: `tnp-${props.envName}-${id}`, alarmDescription: what, metric, threshold, evaluationPeriods: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      });
      a.addAlarmAction(new cwActions.SnsAction(alerts));
      a.addOkAction(new cwActions.SnsAction(alerts));
    };
    const fiveMin = { period: cdk.Duration.minutes(5), statistic: cloudwatch.Stats.SUM };
    alarm("ApiServerErrors", api.metricServerError(fiveMin), 5, "API returned 5 or more 5xx responses in 5 minutes (payments, sign-in or content may be failing).");
    alarm("ApiFunctionErrors", fn.metricErrors(fiveMin), 3, "The API Lambda crashed or timed out 3 or more times in 5 minutes.");
    alarm("ApiThrottles", fn.metricThrottles(fiveMin), 1, "The API Lambda was throttled: requests are being dropped.");
    alarm("SignUpErrors", preSignUp.metricErrors(fiveMin), 1, "The pre-sign-up trigger failed: new accounts or Google/Facebook sign-in may be blocked.");
    // Log volume: normal days are a few MB. 100 MB in a day means a logging bug or abuse; it costs money and keeps growing.
    const logBytes = (g: logs.ILogGroup) => new cloudwatch.Metric({ namespace: "AWS/Logs", metricName: "IncomingBytes",
      dimensionsMap: { LogGroupName: g.logGroupName }, period: cdk.Duration.days(1), statistic: cloudwatch.Stats.SUM });
    // The daily coach cap was reached (backend logs COACH_CAP_REACHED): a flood, or real growth that needs a higher cap.
    new logs.MetricFilter(this, "CoachCapFilter", { logGroup: apiLogs, metricNamespace: "TrueNorthPass", metricName: "CoachCapReached",
      filterPattern: logs.FilterPattern.literal("COACH_CAP_REACHED"), metricValue: "1", defaultValue: 0 });
    alarm("CoachCapReached", new cloudwatch.Metric({ namespace: "TrueNorthPass", metricName: "CoachCapReached", period: cdk.Duration.minutes(5), statistic: cloudwatch.Stats.SUM }), 1,
      "The AI coach hit its daily question cap. Check Admin / the STATS COACH row for abuse; raise coachDailyMax in infra/cdk.json if it is real demand.");
    // A Stripe, PayPal or RevenueCat webhook failed its signature/shared-secret check (backend logs WEBHOOK_BAD_SIG <provider>,
    // no payload or headers): a few are normal (a rotated secret, a stale retry), a sustained rate is a forgery attempt in progress.
    new logs.MetricFilter(this, "WebhookBadSigFilter", { logGroup: apiLogs, metricNamespace: "TrueNorthPass", metricName: "WebhookBadSignature",
      filterPattern: logs.FilterPattern.literal("WEBHOOK_BAD_SIG"), metricValue: "1", defaultValue: 0 });
    alarm("WebhookBadSignature", new cloudwatch.Metric({ namespace: "TrueNorthPass", metricName: "WebhookBadSignature", period: cdk.Duration.minutes(5), statistic: cloudwatch.Stats.SUM }), 5,
      "5 or more payment webhook signature failures in 5 minutes (Stripe, PayPal or RevenueCat). Check CloudWatch Logs for which provider; could be a forged call or a rotated secret out of sync.");
    alarm("ApiLogVolume", logBytes(apiLogs), 100_000_000, "The API wrote over 100 MB of logs in a day (normal: a few MB). Check for a logging loop or abuse.");
    alarm("AccessLogVolume", logBytes(accessLogs), 100_000_000, "API access logs passed 100 MB in a day (about 400,000 requests). Check for abuse or a runaway client.");

    // ── Security findings go to the same alert email (they otherwise sit unseen in the console) ──
    new events.Rule(this, "GuardDutyFindings", {
      description: "GuardDuty findings of medium severity or higher",
      eventPattern: { source: ["aws.guardduty"], detailType: ["GuardDuty Finding"], detail: { severity: [{ numeric: [">=", 4] }] } },
      targets: [new eventTargets.SnsTopic(alerts)],
    });
    new events.Rule(this, "AccessAnalyzerFindings", {
      description: "IAM Access Analyzer: something is shared outside this account",
      eventPattern: { source: ["aws.access-analyzer"], detailType: ["Access Analyzer Finding"], detail: { status: ["ACTIVE"] } },
      targets: [new eventTargets.SnsTopic(alerts)],
    });

    // ── Outputs (copy these into app/.env and admin/config.js) ──
    const out = (k: string, v: string) => new cdk.CfnOutput(this, k, { value: v });
    // Paste into Google Cloud (Authorized redirect URI) and Meta (Valid OAuth Redirect URI).
    out("SocialRedirectUri", `${authUrl}/oauth2/idpresponse`);
    out("ApiUrl", apiDomain ? `https://api.${site}` : api.apiEndpoint);
    out("AppUrl", appUrl);
    out("AdminUrl", adminUrl);
    out("UserPoolId", userPool.userPoolId);
    out("AppClientId", appClient.userPoolClientId);
    out("AdminClientId", adminClient.userPoolClientId);
    out("AdminPoolId", adminPool.userPoolId);
    out("AdminAuthDomain", adminAuthUrl);
    out("AuthDomain", authUrl);
    out("TableName", table.tableName);
    out("ContentBucketName", contentBucket.bucketName);
    out("WebBucketName", webBucket.bucketName);
    out("AdminBucketName", adminBucket.bucketName);
    out("WebDistributionId", webDist.distributionId);
    out("AdminDistributionId", adminDist.distributionId);
    out("SecretArn", secret.secretArn);
  }
}

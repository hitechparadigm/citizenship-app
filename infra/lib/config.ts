// Environment settings live in cdk.json → context.environments.<name>. Pick one with `-c env=dev` or `-c env=prod`.
// There is deliberately no default: a deploy without -c env fails instead of guessing.
export interface EnvConfig {
  /** AWS account this environment must be deployed to. Deploys to any other account are refused. */
  account: string;
  /** Domain (or subdomain) for the website, app and API, e.g. truenorthpass.ca or dev.truenorthpass.ca. */
  domain: string;
  /** This environment owns its Route 53 zone (a delegated subdomain). Deploy the zone first: -c zoneOnly=true. */
  createZone?: boolean;
  alertEmail: string;
  budgetUsd: number;
  bedrockModel?: string;
  /** Claude model for the AI coach on the Anthropic API (default claude-haiku-5-5). Try a new model in dev first: run scripts/coach-eval.mjs. */
  coachModel?: string;
  /** Most AI coach questions a day across all learners; beyond it the coach says it is busy and an alarm fires. */
  coachDailyMax?: number;
  /** Publish mail DNS for the domain (MX to ImprovMX, SPF, DMARC, SES DKIM). Production only. */
  mail?: boolean;
  sesDkimTokens?: string[];
  /** Subdomains delegated to other accounts: { "dev": ["ns-1.awsdns-..", ...] } adds NS records in this zone. */
  delegations?: Record<string, string[]>;
  /** Test environment: data stores are deleted with the stack and nothing is protected from deletion. */
  disposable?: boolean;
  /** Ask search engines not to index this environment (X-Robots-Tag header and a blocking robots.txt). */
  noindex?: boolean;
  googleClientId?: string;
  facebookAppId?: string;
  /**
   * Complete ARN (region, account and Secrets Manager's own random suffix included) of this environment's
   * already-existing `PaymentSecrets` secret. The stack imports this secret by ARN (ADR 0008); it does not create
   * or own its value, so a key added here is never re-seeded over a live one (issue #75). A brand-new environment
   * creates the secret once, out of band, before its first deploy (docs/environments.md).
   */
  paymentSecretsArn: string;
}

export function loadEnv(node: { tryGetContext(key: string): any }): { name: string; cfg: EnvConfig } {
  const all: Record<string, EnvConfig> = node.tryGetContext("environments") ?? {};
  const name: string | undefined = node.tryGetContext("env");
  if (!name || !all[name]) {
    throw new Error(`Choose an environment with -c env=<name>. Known: ${Object.keys(all).join(", ") || "none"} (infra/cdk.json).`);
  }
  return { name, cfg: all[name] };
}

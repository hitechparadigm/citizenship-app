# Environments: dev and prod

Two environments, each in its own AWS account under the same AWS Organization. One CDK app deploys either one;
the settings for each are in `infra/cdk.json` → `context.environments`.

| | dev | prod |
|---|---|---|
| AWS account | `citizenship-dev` (188951391682) | `citizenship-prod` (318073674129) |
| CLI profile | `citizenship-dev` | `citizenship-prod` |
| Domain | `dev.truenorthpass.ca` (`api.dev.`, `auth.dev.`, `admin.dev.`, `adminauth.dev.`) | `truenorthpass.ca` (`api.`, `auth.`, `admin.`, `adminauth.`) |
| Payments | Stripe test keys, PayPal sandbox, RevenueCat sandbox only | Live keys |
| Data | Test accounts only. Never copy production data into dev | Real users |
| If the stack is deleted | Everything is deleted (`disposable`) | Table, buckets and user pools are kept; the table and both user pools also have deletion protection |
| Search engines | Blocked (`X-Robots-Tag: noindex`, `robots.txt` disallows all) | Indexed |
| Mail DNS (MX, SPF, DMARC, DKIM) | None; Cognito sends its own email | Yes |

Management account (786673323159): billing and IAM Identity Center only. Nothing from the app runs there.

## Safety rails

- **No default environment.** Every CDK command needs `-c env=dev` or `-c env=prod`; the npm scripts add it.
- **Account check.** `infra/bin/app.ts` and `scripts/deploy-frontends.mjs` stop if the signed-in account is not the
  environment's account, so prod settings can't reach the dev account and the reverse.
- **Same stack names in both accounts** (`CitizenshipCerts`, `CitizenshipApp`, `CitizenshipBaseline`, `CitizenshipCi`,
  plus `CitizenshipZone` in dev). Never
  rename the prod stacks: CloudFormation would create new resources and delete the old ones.
- **Deploy order:** dev, check it, then prod. The Deploy run shows the prod change set; a person then starts Deploy prod.

## Commands

```bash
aws sso login --profile citizenship-prod            # one sign-in covers both accounts
cd infra
npm run diff:dev  && npm run deploy:dev             # writes ../cdk-outputs.dev.json
npm run diff:prod && npm run deploy:prod            # writes ../cdk-outputs.prod.json
cd .. && node scripts/deploy-frontends.mjs --env dev   # or --env prod
node scripts/make-admin.mjs you@example.com --env dev
```

Content: import and publish `content/dist/seed.json` in dev's Admin first, check it, then in prod's Admin.

## Domain delegation

`dev.truenorthpass.ca` is a hosted zone in the dev account (`CitizenshipZone` stack). Prod's zone points to it with an
NS record, set from `environments.prod.delegations.dev` in `infra/cdk.json`. If the dev zone is ever recreated, its name
servers change: update `delegations.dev` and deploy prod.

## Creating an environment from scratch (what was done for dev)

1. AWS Organizations → create the account; IAM Identity Center → assign your user with AdministratorAccess.
2. Add a profile to `~/.aws/config` (copy the prod one, change `sso_account_id`).
3. Add the environment to `infra/cdk.json`.
4. `npx cdk bootstrap aws://<ACCOUNT>/ca-central-1 aws://<ACCOUNT>/us-east-1 -c env=<env> -c zoneOnly=true --profile <profile>`
5. If it uses a subdomain: `npx cdk deploy CitizenshipZone -c env=<env> -c zoneOnly=true --profile <profile>`, copy the
   `NameServers` output into `environments.prod.delegations.<sub>`, and deploy prod (review the diff).
6. Create the environment's `PaymentSecrets` secret once, out of band (the stack imports it by ARN, ADR 0008 —
   it does not create one): `aws secretsmanager create-secret --name PaymentSecrets --profile <profile> --region
   ca-central-1 --secret-string '{}'`. Copy the `ARN` from the command's output into
   `environments.<env>.paymentSecretsArn` in `infra/cdk.json`.
7. `npm run deploy:<env>`, then `node scripts/deploy-frontends.mjs --env <env>`, then `make-admin.mjs`, then import and
   publish content in that environment's Admin.
8. Fill the secret with **test** keys, one at a time, with `scripts/set-secret.sh`.

# ADR 0008: `PaymentSecrets` is imported by ARN, not created, by the CDK stack
Status: accepted (2026)
## Context
Issue #75: adding `PAYPAL_WEBHOOK_ID` to `PaymentSecrets`' seed map in `infra/lib/stack.ts` (issue #27) wiped every
other live value in dev back to its CDK placeholder on the next deploy.

The `Secret` construct's `secretObjectValue` renders the *entire* key map as one literal `SecretString` JSON string on
every synth (confirmed in `aws-cdk-lib`'s source: `resolveSecretObjectValue` does `JSON.stringify` over the whole
object; there is no per-key tracking). AWS's own CloudFormation documentation for `AWS::SecretsManager::Secret` says
of `SecretString`: "Update requires: No interruption... When you make a change to this property, a new secret
version is created." So any edit to the rendered JSON — adding one key counts — makes CloudFormation push the whole
literal string as a brand-new secret version, discarding anything written out-of-band since (via
`scripts/set-secret.sh`). Dev's CloudFormation stack events confirm this is exactly what happened on 2026-12-08: the
secret's physical ARN was unchanged (an in-place property update, not a replacement), and the recorded `SecretString`
for that update is the full 8-key JSON with the brand-new key *and every existing key* reset to its template
placeholder. This is inherent to `secretObjectValue`/`generateSecretString`/a literal `SecretString` on a
CloudFormation-owned secret — not a bug specific to this stack's wiring — so narrowing *what* gets added to the seed
map would not have fixed it; the next key addition (or even reordering) would do the same thing again.
## Decision
Stop having CloudFormation own `PaymentSecrets`' value past its first creation. The stack now imports the
already-existing secret by its complete ARN (`secretsmanager.Secret.fromSecretCompleteArn`, `infra/lib/stack.ts`),
the same way it already imports `citizenship/social` (`fromSecretNameV2`, which name-based import doesn't fit here —
see Consequences). The ARN is captured once per environment in `EnvConfig.paymentSecretsArn` (`infra/lib/config.ts`,
`infra/cdk.json`), not derived or guessed. With no `AWS::SecretsManager::Secret` resource synthesized for
`PaymentSecrets` at all, CloudFormation has no `SecretString` property left to regenerate: a future key addition to
the application's `Secrets` interface (`backend/src/lib/secrets.ts`) produces no diff on the secret resource on the
next deploy (verified empty `cdk diff` for the resource once imported). Every key, like `ANTHROPIC_API_KEY` already,
is added and rotated only by hand with `scripts/set-secret.sh`.

Migrating an already-CDK-created, already-populated secret to an import needed two deploys, in order, not one:
1. Override the secret's removal policy to `RETAIN` regardless of `disposable`, with no other property change.
   CloudFormation decides what happens to a resource *removed* from a template using the policy it last *deployed*
   for that resource, not the one in the template doing the removing — so this had to land on its own first, or
   dev's normal DESTROY-on-disposable policy would have deleted the live secret outright on step 2, instead of
   orphaning it.
2. Delete the `Secret` construct and replace it with `fromSecretCompleteArn`. `cdk diff` for this step showed the
   secret resource as `orphan` (kept, not deleted) and the IAM policy/Lambda environment variable/stack output that
   reference it changing only from a `{ "Ref": ... }` intrinsic to the identical literal ARN string — same value,
   no interruption, no replacement.

Rejected alternatives:
- **Seed only the new key, leave the rest alone.** Not expressible: `SecretString` is one opaque property: there is
  no CloudFormation-native way to patch one key into it without re-rendering and resubmitting the whole string. Any
  seed-template-driven approach hits the same "a new version is created" rule on the next key addition; it narrows
  the danger window without removing the risk class.
- **A `DeletionPolicy`/`UpdateReplacePolicy` escape hatch.** Those policies govern deletion and replacement, not an
  in-place property update — they cannot stop CloudFormation from pushing a new `SecretString` version when the
  property's value changes.
## Consequences
- A key is added or rotated only with `scripts/set-secret.sh`; there is no seed map in `infra/lib/stack.ts` to edit
  by mistake any more (the warning in `.kiro/steering/security.md` is now enforced by the absence of a seed, not
  just advised).
- A brand-new environment must create the secret once, out of band (`aws secretsmanager create-secret`), before its
  first deploy, and record its complete ARN in `infra/cdk.json` (`docs/environments.md`).
- `fromSecretCompleteArn`, not `fromSecretNameV2` (unlike `citizenship/social`): this secret's CDK-generated name
  ends in a hyphen plus 6 characters (Secrets Manager's own random-suffix pattern), the exact case CDK's own
  `fromSecretNameV2` documentation warns can cause an `AccessDeniedException` from a partial ARN. The complete ARN
  (with Secrets Manager's suffix) avoids that ambiguity entirely.
- The dev deploy's post-deploy smoke test still failed after this fix landed (`FAIL unsigned Stripe webhook is
  rejected: expected 400, got 500`). Investigation (CloudWatch Logs only; no secret value read) found
  `JSON.parse` throwing inside `backend/src/lib/secrets.ts` on the live secret's current content — the dev secret's
  `SecretString` is presently malformed JSON, not valid placeholder or live values, dated before this fix's own
  deploy and unrelated to it. This is a new, more severe data point for issue #75's still-open AC4 (the owner
  resetting dev's live Stripe/PayPal/RevenueCat/RevenueCat values): the secret needs a valid JSON object written to
  it, not just real values in place of placeholders.

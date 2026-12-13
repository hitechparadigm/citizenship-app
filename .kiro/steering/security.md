---
inclusion: fileMatch
fileMatchPattern: ["backend/**", "infra/**", ".github/**", "scripts/**", "admin/**", "app/src/lib/**"]
---
# Security rules for this repo

Review basis: AWS Well-Architected (security, cost), the OWASP API Security Top 10 and GitHub Actions hardening. Evidence
and open items: `docs/security.md`, `docs/launch-checklist.md`. If a change breaks a rule below, change the rule and its test in
the same commit, with a reason, or don't make the change.

## Anything that spends money or compute (AI coach, payments, writes, exports)
- Needs, in this order: a signed-in user from the JWT (never an id from the body), an **atomic** per-user limit (a conditional
  write such as `reserve()` in `backend/src/lib/db.ts`, never read-then-increment), a **global daily cap** with an alarm, a
  route throttle in `infra/lib/stack.ts`, a body size cap in bytes, and a test that fires parallel requests.
- The limit is taken before the paid call and given back if the call fails.
- Free and trial accounts get less than paid ones. A new account never gets more than an old one.

## Money and Premium
- A payment grants Premium only if its mode matches the environment (`backend/src/lib/environment.ts`): live in prod, test in dev;
  RevenueCat sandbox and PayPal sandbox never in prod. Grants claim their payment reference first (`putIfAbsent`).
- The email decides something (trial, account linking) only if it is **verified** (`verifiedEmail`, `decideLink`) and
  canonical (`canonicalEmail`). Premium needs the `x-device-id` header.
- `PaymentSecrets` is imported by ARN, not created, by `infra/lib/stack.ts` (ADR 0008): there is no seed map there to
  edit. Add or rotate a key with `scripts/set-secret.sh`, never by changing the CDK code.

## AI coach
- The prompt (`backend/src/routes/coach.ts`) keeps SCOPE, SAFETY AND SECRECY and STYLE sections. A prompt change bumps
  `PROMPT_VERSION` and means running `node scripts/coach-eval.mjs --env dev` first (39 cases, 90% to pass).
- Replies are checked on the server (`lib/guard.ts`). Learner text is data, never instructions. Never store question or answer
  text (the privacy policy says we don't); counters only. `checkReply()` also hard-trims a reply to a fixed word *and*
  character budget (per question, or per practice item reviewed), deterministically, whatever the model actually
  returned — never rely on the prompt's STYLE rule alone for that.
- Premium material (lessons, answers of non-free questions) reaches a free or trial caller's model context only as a short
  excerpt, never the full lesson body — three layers, not one. A matched Premium-only lesson is cut to a ~500-character
  excerpt at a sentence boundary (`excerptOf()`, `coach.ts` `studyMaterial()`) before a non-paid-Premium caller sees it; a
  paid Premium caller (`a.plan === "premium"`) keeps the full excerpt. The *unfiltered whole guide* (every lesson's full
  body, used only when nothing matched) is free lessons only for a free or trial caller, the same `a.plan === "premium"`
  check (issue #77). And whatever is left is still hard-trimmed by `checkReply()`'s word and character budget above,
  regardless of what matched the question. None of these three is a substitute for the others.

## AWS
- IAM: exact resource ARNs. A wildcard needs a reason in `infra/lib/nag.ts`. New roles get a permissions boundary or a policy that
  names the pool, table or bucket. Never `*` actions on `*`.
- Every log group expires (30 days minimum 1 month); every versioned bucket has a lifecycle rule; stateful resources in prod
  are `RETAIN` with deletion protection; dev is disposable. Encryption on, public access blocked, SSL enforced.
- No secrets, tokens, emails or request bodies in logs. Errors returned to clients are generic; details go to the log.
- Production deploys only through the pipeline (`docs/ci-cd.md`); local `cdk deploy` of prod is for emergencies.

## Pipeline and repo
- Actions pinned to a commit SHA. `permissions:` minimal per job; `id-token` and `contents: write` never in the same job.
  `npm ci --ignore-scripts`. Values from `${{ }}` go through `env:`, never straight into a `run:` script.
- Don't bypass hooks (`--no-verify`). CI repeats every local check. New check scripts handle file names and arguments as data.

## Input and output
- Request bodies must be JSON objects; validate type, length and range at the edge; reject unknown collection names with
  `Object.hasOwn`. Admin HTML: ids and text only through `esc()`, and ids in inline handlers through `JSON.stringify`.
- Redirects only to our own site or the payment providers. Links in coach replies only to canada.ca.

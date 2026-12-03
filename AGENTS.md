# AGENTS.md — True North Pass

Guide for AI coding agents (Kiro, Claude Code, Codex, Cursor, Copilot and others) and for people new to the repo.
Read this first, then the doc that matches your task (see **Where to look**).

## What this is

**True North Pass** (truenorthpass.ca) is a bilingual (English/French) study app for the **Canadian citizenship test**,
based on the official guide *Discover Canada* (IRCC). One Expo codebase runs on web, iOS and Android; the backend is
serverless on AWS in **ca-central-1 (Montreal)**. Free tier: 3 practice tests of 20 questions, no sign-up. Premium:
a one-time payment for **12 months** (not a subscription), on up to **3 devices**.

It is an independent app, not affiliated with IRCC or the Government of Canada. Never write copy that suggests otherwise.

## Repository map

| Path | What it is |
|---|---|
| `app/` | Expo SDK 54 + Expo Router app (React Native, react-native-web). Screens in `app/app/`, logic in `app/src/` |
| `backend/` | One Lambda API (TypeScript, no web framework). Router in `backend/src/index.ts`, routes in `backend/src/routes/` |
| `infra/` | AWS CDK app: everything in AWS is created by `cdk deploy` (`infra/lib/stack.ts`) |
| `landing/` | Static website generator (Node, no framework): home page, fun quiz, share pages, legal pages, OG images |
| `admin/` | Single-file browser admin panel (`admin/index.html`) |
| `content/` | Question/lesson sources → `content/build.mjs` → `content/dist/seed.json` + `app/src/data/free.json` |
| `scripts/` | Deploy, content publish, admin invite, smoke test, deploy status, push guard, secret and doc checks (list: `.kiro/steering/structure.md`) |
| `.github/`, `.githooks/` | CI/CD workflows (`docs/ci-cd.md`) and git hooks (secret scan, tests, doc check, push guard) |
| `docs/` | Architecture (with diagrams), data model, API, operations, security, decision records |
| `.kiro/` | Kiro steering (`.kiro/steering/`) and feature specs (`.kiro/specs/<feature>/`) |

## Commands

```bash
# Content: rebuild seed.json and the bundled free.json after editing content/source/*
node content/build.mjs

# Website: regenerate app/public/landing/** (pass the real URLs; defaults are placeholders)
node landing/build.mjs https://truenorthpass.ca https://api.truenorthpass.ca
python3 landing/og.py && python3 landing/og-quiz.py   # share images (needs Chrome + fonts)

# One-time per clone: enforce one deploy at a time on push (docs/ci-cd.md)
git config core.hooksPath .githooks

# Checks (CI runs all of them)
cd app && npx tsc --noEmit
cd backend && npx tsc --noEmit && npm test
cd infra && npx tsc --noEmit && npm run nag   # cdk-nag AWS Solutions rules
node --test content/test/*.test.mjs
node scripts/site-check.mjs                    # built website in headless Chrome: layout, share tags, no third-party hosts (after landing/build.mjs)
node scripts/check-docs.mjs                    # docs match the code

# Deploy: push to main → GitHub Actions deploys dev; prod when a person runs Actions → Deploy prod (docs/ci-cd.md).
sh scripts/deploy-status.sh dev                    # running / failed / OK (also: gh run list)
node scripts/publish-content.mjs --env prod        # publish content/dist/seed.json to prod
# Local deploys only to set up an environment or in an emergency (docs/environments.md):
cd infra && npm run diff:dev && npm run deploy:dev
```

Tests: `cd backend && npm test` (pricing rules, Stripe webhook signatures) and `node --test content/test/*.test.mjs` (content
structure, bilingual fields, free tier = Chapter 1 only). They run in CI, before every push to `main`, and in the agent
checks. Add a test with every change to pricing, entitlements, payments or the free tier. Also verify by
type-checking, rebuilding, and (for the website) rendering pages in a headless browser at 390 px and 1280 px widths. `sh scripts/agent-checks.sh` runs the type checks and
generated-file checks for whatever changed; Kiro runs it automatically before ending a turn (`.kiro/hooks/`).

## Rules (read before changing anything)

1. **Content accuracy is the product.** Questions, answers, explanations and lessons must match *Discover Canada*.
   Do not invent facts, dates or numbers. Fun-quiz facts (`content/source/fun.mjs`) must be checked too.
2. **Bilingual always.** Every user-facing string has English and French (`app/src/i18n.ts`, the `S`/`QUIZ` objects in
   `landing/*.mjs`). French follows Canadian usage. A change in one language is incomplete without the other.
3. **Claims must stay true.** The site says: data stored in Canada, no ads, no trackers, no third-party requests on the
   website, card numbers never seen. Don't add analytics, ad tags, external fonts/CDNs or anything that breaks these.
   See `docs/security.md`.
4. **Secrets never in the repo or in chat.** Keys live in AWS Secrets Manager (`PaymentSecrets`, `citizenship/social`).
5. **Never bypass deploy approval.** Locally, never pass `--require-approval never` to CDK: show the `cdk diff` and let a
   human approve. Production deploys normally go through GitHub Actions, where a person starts the prod deploy after
   reading the diff (`docs/ci-cd.md`, ADR 0007).
6. **Server is the source of truth** for price, discounts, Premium status, trial and device limits. The app only displays them.
7. **Keep claims honest in copy:** no "#1", no pass-rate or user-count numbers unless measured and sourced.
8. **Accessibility:** text ≥ 16 px on phones, focus visible, touch targets ≥ 44 px, works at 200% zoom, respects
   reduced motion.
9. **Docs change with the code.** A change to infrastructure, workflows, scripts, routes or app config updates the doc
   that describes it in the same push (`docs/README.md` → *Keeping docs true*). `scripts/check-docs.mjs` enforces it in
   CI and in the pre-push hook; `Docs: none` in a commit message is only for changes no reader relies on.
10. **Generated files are committed.** After editing `landing/*.mjs` or `content/source/*`, run the build and commit the
   output (`app/public/landing/**`, `app/src/data/free.json`, `content/dist/seed.json`).
11. **Security checks are gates.** Don't bypass git hooks (`--no-verify`) or weaken a check. A new cdk-nag finding is
    fixed, or suppressed in `infra/lib/nag.ts` with a reason; new IAM permissions name exact resources where AWS allows it.
    See `docs/security.md` → Automated security checks.
12. Commit messages: imperative subject line, then a short body saying what changed and why.

## Where to look

| Task | Read |
|---|---|
| Understand the system | `docs/architecture.md` |
| Database records / keys | `docs/data-model.md` |
| API routes and auth | `docs/api.md` |
| Dev vs prod, accounts, domains | `docs/environments.md` |
| CI/CD pipeline | `docs/ci-cd.md` |
| Deploy, admin tasks, incidents | `docs/operations.md` |
| Security and privacy claims | `docs/security.md` |
| Why things are the way they are | `docs/decisions/` |
| Product, tech, structure context | `.kiro/steering/` |
| A feature's requirements and design | `.kiro/specs/<feature>/` |
| How work is tracked, verified and reported (board, agent roles, portal) | `docs/end-to-end.md` (the whole journey), `docs/delivery.md`, `.kiro/steering/delivery.md` |
| What's planned | `docs/roadmap.md` |

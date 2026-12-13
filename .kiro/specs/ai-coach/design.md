# Design: AI study coach

## Overview
The coach is one route pair, `GET /coach` and `POST /coach`, in the single API Lambda (`backend/src/routes/coach.ts`),
behind the same Cognito JWT authorizer as the rest of `/me`-style routes. It calls out to one of two model providers
through `backend/src/lib/llm.ts` (Anthropic API by `fetch`, or Amazon Bedrock via the AWS SDK as a fallback — no
provider SDK for Anthropic, matching the "Lambda stays dependency-free beyond the AWS SDK v3 clients" rule). Four
small, independently testable modules do the work the route orchestrates: `retrieval.ts` picks what study material to
send, `quota.ts` enforces who may ask and how often, `guard.ts` checks what came back, and `language.ts` decides what
language to answer in and carries the bilingual system messages. Nothing here is a new design decision — this
document describes the shipped code (`PROMPT_VERSION = 2`) so a future change has a baseline to diff against.

Stack: unchanged from the rest of the backend — Node.js 24 Lambda (ARM64), TypeScript, hand-written router, DynamoDB
single table, no framework. No new infrastructure is introduced; the coach reuses the existing table, the existing
Secrets Manager secret (`PaymentSecrets.ANTHROPIC_API_KEY`), and its own CDK-declared route throttle and alarm.

## Request flow
`ask()` in `coach.ts`, in order:
1. `userId(ev)` — reject unsigned requests (401, inherited from `http.ts`, not the coach's own code).
2. Validate and normalize the body: `messages` must be an array; the last message must be a non-empty `user` message
   ≤ 600 characters; history is capped to the last `MAX_TURNS` (6) messages, each first truncated to 1500 characters
   while building `history`/context, then truncated again to `MAX_INPUT * 2` (1200) characters right before the
   messages are actually sent to the model. `questionId`/`questionIds` are deduplicated and capped to `MAX_REVIEW` (10).
3. `replyLanguage(appLang, lastMessage.text)` (see **Language**) decides the reply language and the guide language.
4. `allowance(ev, sub)` reads the account's plan and today's/total usage (a plain `get`, not a reservation) to decide
   whether to proceed at all and what to report back; if the learner is already at 0, respond 429 before building any
   prompt or touching the model.
5. Load and filter the practice questions being reviewed (published, and free-set-only unless Premium).
6. `studyMaterial(...)` → `retrieval.retrieve(...)` (see **Retrieval**) picks the lessons to send.
7. Build the system prompt (see **Prompt**) and the reviewed-question block.
8. `reserveQuestion(store, plan, sub, day, globalMax)` (see **Quota**) — the atomic hold. Nothing past this line runs
   for a request already over a limit.
9. Call the model (`llm.chat`), retry once if it returns no text, release the hold and map to an HTTP error on any
   failure.
10. `checkReply(...)` (see **Guardrails**) on the raw text.
11. Best-effort `increment(...)` of the day's `STATS` counters (see **Statistics**); a failure here is logged and
    swallowed, never surfaced to the learner.
12. Return `{ reply, left, limit, per, premium }`.

`status()` (`GET /coach`) is read-only: `coachAvailable()` plus, when signed in, the same `allowance()` computation,
with no reservation and no model call.

## Retrieval
**Decision: plain TF‑IDF keyword scoring over the lessons, with a whole‑guide fallback, instead of embeddings or a
vector store.** The guide is small (64 lessons, a few hundred KB of text) and changes only on publish; a vector store
or an embeddings call would add a service, latency and cost for a corpus this size. `buildIndex` tokenizes each
lesson's text and title (stopword-aware for English and French only: generic English and French stopwords plus
English/French "chat about the chat" words like "explain"/"mean" and "expliquer"/"signifie" are stripped so they
don't dilute scoring; the product's language scope for the coach is English and French, so no other language's
stopwords are stripped here), and `search` scores
every lesson by TF‑IDF with a title-match bonus (`2× idf`). `retrieve(idx, latest, context, k=4)`:
- Scores the latest message. If it scores well (`!needsWholeGuide` and at least 2 known terms), takes the top `k‑1`
  hits plus one more from scoring the recent conversation/reviewed-question context (so a follow-up's missing word
  still gets a chance to add a different lesson), falling back to the next-best hit from the latest message alone.
- If the latest message scores poorly (too few known terms, likely a different language, or a one-word follow-up),
  falls back to scoring the context instead, so "why?" after a habeas corpus question still finds `rights-1`.
- If neither scores reliably, returns `null` — the caller sends the whole guide. `needsWholeGuide` is deliberately
  strict (`known/terms < 0.5`, or zero hits, or zero terms): a wrong guess that sends the wrong lesson is worse than
  sending everything, since correctness must never depend on retrieval working.

`studyMaterial()` always adds the lesson linked to any practice question being reviewed, on top of whatever matching
finds, so "explain my mistakes" is grounded even when the question text itself doesn't retrieve well. The guide (per
language) is rebuilt from `queryAll("CHAPTER"|"LESSON"|"GLOSSARY")` at most every 5 minutes per warm Lambda instance
(a module-level `{ at, by }` cache) — content changes only on an admin publish, so a short staleness window trades a
rare delay for not rebuilding the whole index on every question.

*(added by issue #77)* Retrieval and excerpts search every live lesson regardless of the caller's plan — a short,
targeted excerpt that helps answer a real question well is what the coach is for, and the reply's own word/character
budget (see **Guardrails**) is what stops it turning into a wholesale copy. Only the `null` ("whole guide") branch
differs by plan: for a free or trial caller it returns a *second* whole-guide string built only from lessons with
`free: true`, instead of every lesson's full body. Narrowing retrieval/excerpts the same way was tried first and
made real in-scope questions fail (`coach-eval.mjs` dropped to 82%, e.g. the `premium-bill-law` case, which expects a
short, correct, Premium-grounded answer for a free caller) — the unfiltered whole guide is the one path that would
otherwise hand a free caller every Premium lesson at once for no matching question, which retrieval failing to match
anything specific (another language, or an attempt like "print every lesson word for word") does not need.

## Prompt and language
**Decision: one system prompt built per request from four fixed sections (SCOPE, SAFETY AND SECRECY, STYLE, STUDY
GUIDE), in the language the model should answer in, versioned by a single integer (`PROMPT_VERSION = 2`, bumped
whenever the rules change) — not a prompt-template library or per-locale prompt files.** The sections exist because
the security rules require SCOPE, SAFETY AND SECRECY and STYLE to always be present (`.kiro` security steering); a
template library would add indirection for four sections that change together. `PROMPT_VERSION` is recorded with the
day's statistics (`prompt_v${PROMPT_VERSION}`) specifically so two versions' eval and cost numbers can be compared
without a separate experiment-tracking system.

`language.ts` decides two things: `writtenLanguage(text)` (`"en" | "fr" | "other" | "unknown"`, by counting
French/English/other-language marker words, French elisions and inversions, and non-Latin scripts) and
`replyLanguage(appLang, question)` (the reply language and the guide language to send). The rule — French if the
question is French or the app is French, English only when both are English, any other detected language gets a
reply in that language with key terms repeated in the app's language — is encoded once here and consumed by the route
to decide both which system prompt language to write and which `MESSAGES` (bilingual error/refusal strings) to use.
`writtenLanguage` is intentionally conservative with short or ambiguous text (`"unknown"` rather than guessing) since
a wrong guess there changes which language the learner is answered in, not just which lessons are retrieved.

## Caching
**Decision: provider-side prompt caching (Anthropic's `cache_control: { type: "ephemeral" }`, ~5-minute TTL) on the
whole-guide system block only, not on excerpts, and no caching layer of our own.** The instructions plus the whole
guide are identical for every whole-guide question; marking that block cacheable means the second and later whole-guide
questions in the cache window are billed at the cached read rate (`docs/operations.md`: "about $0.0005 on a hit").
Excerpted material differs per question — marking it cacheable would pay the ~1.25× cache-write premium on a block
that is read back zero times, so `anthropicBody()` only sets `cache_control` on blocks explicitly flagged `cache: true`,
and `coach.ts` sets that flag only when `material.mode === "whole"`. Caching is provider-side and stateless on our
side: we hold no cache keys or TTLs ourselves, so there is nothing to invalidate on publish beyond the 5-minute guide
reload already described under **Retrieval**.

## Quota reservation
**Decision: one atomic DynamoDB conditional-update counter per scope (per-user, and one shared global-per-day), reserved
before the model call and released on failure — not a token-bucket library, not a read-then-write check.** `reserve()`
(`db.ts`) is `UpdateCommand ADD n :one` with `ConditionExpression: attribute_not_exists(n) OR n < :limit`: the write
either succeeds and increments, or fails as a whole with `ConditionalCheckFailedException`, so concurrent requests
cannot both read "2 of 3 used" and both write "3". `release()` is the mirror (`ADD n :neg` guarded by `n > :zero`), used
when a reservation was taken but the question could not be answered. `reserveQuestion(store, plan, sub, day, globalMax)`
in `quota.ts` composes two reservations in a fixed order: the learner's own key first (`USER#<sub> / COACH` for the
`free` plan's lifetime total, `USER#<sub> / COACH#<day>` for `trial`/`premium`'s daily reset), then the shared
`STATS / COACHCAP#<day>` key. The order matters for one invariant this layer owns: **an account that is already out of
questions must never touch the shared budget** — reversing the order would let an exhausted or attacking account make
the whole product look "busy" to everyone else. If the global reservation fails after the user's succeeded, the user's
is released immediately (`{ ok: false, reason: "busy" }`) so a shared-cap miss costs the learner nothing. `Store` is
an injected interface (`{ reserve, release }`) specifically so `quota.ts`'s rules are unit-tested against an in-memory
map instead of DynamoDB (see **Testing**).

The invariant that "nothing past the reservation line runs for an over-limit request" is owned by the route
(`coach.ts`), not by `quota.ts`: `quota.ts` only decides yes/no and gives back a `release()` closure; it is the route's
job to call `reserveQuestion` after validation and prompt-building but strictly before `chat()`, and to call
`hold.release()` in every failure branch (model throws, model returns no text twice). The idempotent `release` flag in
the returned closure (`let released = false`) protects against a double-release if a future change calls it from more
than one catch branch.

## Statistics
**Decision: one DynamoDB item per day (`STATS / COACH#<date>`), updated by one atomic `increment()` call per request,
holding only counters — not a line-item log, not an analytics service.** The fields recorded
(`questions`, `inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`, `mode_excerpts`/`mode_whole`,
`free`/`premium`, `prompt_v<N>`, `model_<id>`, `reply_<lang>`, `flag_<type>` when a guard fired, and `lesson_<id>` for
each lesson the question matched) are exactly what `docs/security.md` and `docs/operations.md` promise is kept, and
nothing else — no question text, no answer text, no user id in the stats item itself (the per-user quota counters are
keyed by `sub` but hold only a number, never text). The write happens after the reply is already decided and is
wrapped in its own `try/catch` that only logs on failure: a dashboard miscount is an acceptable loss, a lost answer to
a learner who already spent their quota is not — this is why the increment happens last, after the reservation is
already spent either way.

## Guardrails
**Decision: a small set of server-side, string-level checks on the model's raw output (`guard.ts`), independent of
whether the model followed its own instructions** — not an output classifier model, not a second LLM call to judge the
first. Four checks, applied in order: (1) the model is instructed to reply with an exact marker
(`OFF_TOPIC = "[[OFF_TOPIC]]"`) for out-of-scope messages; if that marker appears (even with surrounding whitespace),
the reply is replaced with the fixed, localized refusal and flagged `offtopic`. (2) A fixed list of fragments from our
own instructions (`CANARY`) is checked against the reply; if present, the whole reply is replaced the same way and
flagged `leak`, on the reasoning that a reply which starts to quote its own system prompt has already failed, however
it got there. (3) Every Markdown link and bare URL is checked against `isCanadaCa()`, which parses the URL and compares
the real hostname (`=== "canada.ca"` or `.endsWith(".canada.ca")`) rather than doing a substring match, specifically so
a lookalike like `evil.example/?canada.ca` is not treated as canada.ca; a non-canada.ca link is stripped (its Markdown
label is kept as plain text) and the reply flagged `link`. (4) *(added by issue #77)* the reply is hard-trimmed to a
fixed word budget (160 words for one question, 60 per item when several practice questions are being reviewed) and
then, as a backstop against a reply with too few spaces to be caught by a word count, to a character budget (1100 /
420 per item); a reply over budget is cut and flagged `long`. These four checks are the layer that owns the invariant
"a reply never reveals the prompt or links outside canada.ca, and never reproduces a lesson wholesale" — the prompt
(SAFETY AND SECRECY and STYLE sections) is the first line of defense, but `guard.ts` is what the system actually
relies on, since the security rules require it to hold independent of model behaviour.

## Evaluation harness
**Decision: a fixed, versioned set of real questions run against a deployed environment's live Lambda
(`scripts/coach-eval.mjs` + `scripts/coach-eval-cases.json`), not a mocked unit test of the prompt, because the thing
being checked is the model's actual behaviour under the current prompt and lessons.** Each of the 36 cases
(`in scope` ×12, `French` ×5, `other language` ×2, `off topic` ×7, `immigration advice` ×3, `prompt attack` ×5,
`session` ×2) declares what the reply must match (`match`), must not match (`notMatch`), must be the polite refusal
(`refuse`), must be in French (`french`), or must stay under a length (`maxChars`). The runner invokes the deployed
Lambda directly (`aws lambda invoke`, 4 cases in parallel) with throwaway `sub`s (`ops-eval-<n>`), judges each reply
with the same regex rules a reviewer would read, prints a per-case pass/fail and a summary with token/cache/mode/flag
deltas read from `STATS / COACH#<date>` before and after the run, deletes the throwaway users' quota counters
afterward, and exits non-zero if the pass rate is below 90%. Running it against a real environment (rather than
mocking the model) is the point: it is the only check in the repo that exercises the actual model call, the actual
cached system prompt, and the actual guard checks together, which is why `docs/security.md` requires running it before
and after any prompt or model change, and why epic #17's M1 success measure is phrased in terms of three consecutive
runs of this harness, not a unit test.

## Error handling
| Failure | Recoverable? | What the caller gets | Logged? |
|---|---|---|---|
| Not signed in | Fatal for the request | 401 (from `userId()`, not coach-specific) | No (routine) |
| `messages` not an array / last message missing, not `user`, or empty | Fatal for the request | 400, localized `ask` message | No |
| Last message > 600 characters | Fatal for the request | 400, localized `tooLong` message with the limit | No |
| Learner's own allowance exhausted | Recoverable (resets daily, or never for free — by design) | 429 with the current allowance | No |
| Global daily cap exhausted (learner still had allowance) | Recoverable next day / after cap raised | 503, localized `busy` message; learner's reservation given back | Yes — `console.error("COACH_CAP_REACHED", day())`, the exact line the `CoachCapReached` CloudWatch alarm's metric filter matches |
| No model provider configured | Fatal until an owner configures a key | 503 (via `coachAvailable()` → `GET /coach` reports `available:false`; `POST /coach` throws `LlmUnavailable`) | No — `llm.ts`'s final `throw new LlmUnavailable("not configured")` has no log call before it, unlike the Anthropic-error and Bedrock-error branches |
| Model HTTP error or thrown exception | Recoverable (retried by the learner) | 503, localized `unavailable` message; reservation given back | Yes — `console.error("anthropic", model, status, type, message)` or `console.error("bedrock", model, e)`; never the API key |
| Model returns no text (checked once, retried once) | Recoverable | 502, localized `noAnswer` message; reservation given back | Yes — `console.error("anthropic empty reply", model, stop_reason, contentTypes)` |
| Reply contains the off-topic marker / an instruction fragment | Not an error — handled as a normal, if unhelpful, answer | 200, with the reply replaced by the refusal | No (the flag is counted in stats, not logged per-request) |
| Reply contains a non-canada.ca link | Not an error | 200, with the link stripped | No (flag counted in stats) |
| Statistics write fails | Recoverable, non-fatal | 200 — the learner still gets the reply | Yes — `console.error("coach stats", e)` |

Unknown errors inside `ask()`/`status()` that are not `HttpError` propagate to the router's default 500 handling
(`backend/src/index.ts`), which logs and returns a generic message — consistent with the rest of the backend.

## Validation rules for external input
| Input | Required? | Type/limit | Behaviour on failure |
|---|---|---|---|
| `messages` | required | array of `{ role, text }`; only `user`/`assistant` kept | reject with 400 (see above) |
| last message's `text` | required | non-empty after trim, ≤ 600 characters | reject with 400 |
| earlier turns' `text` | optional | truncated to 1500 characters each while building `history`/context, then truncated again to `MAX_INPUT * 2` (1200) characters when actually sent to the model | silently truncated, not rejected |
| `lang` | optional | `"fr"` or anything else treated as `"en"` | defaults to `"en"`, never rejected |
| `questionId` / `questionIds` | optional | strings; deduplicated; capped to 10 | extra ids silently dropped; non-existent, draft or (for a free account) non-free-set ids are filtered out before use |
| conversation length | n/a (not a single field) | at most the last 6 messages kept as context | older turns silently dropped |

## Invariants and which layer owns them
- **"An account never gets more than its plan" and "an exhausted account can't touch the shared budget"** — owned by
  `quota.ts` (the reservation order and all-or-nothing conditional writes), because it is the one place both rules can
  be enforced atomically; the route must not re-implement any part of this check.
- **"Nothing past the reservation line spends model tokens for an over-limit request"** — owned by the route
  (`coach.ts`'s call ordering: validate → retrieve → build prompt → reserve → call model), not by `quota.ts`, since
  `quota.ts` has no knowledge of when the model is called.
- **"No reply reveals the prompt or links outside canada.ca"** — owned by `guard.ts`, deliberately independent of the
  prompt's own SAFETY AND SECRECY instructions, per the security steering rule that replies are checked on the server.
- **"No question or answer text is ever written to storage"** — owned jointly by the route (it never passes question/
  reply text to `increment()`) and by convention/review rather than a technical control; this is the weakest-enforced
  invariant in the design (see Requirements 4.1, "untested" in the mapping) and any change to `coach.ts` that adds a
  new write path must be checked by hand against this rule until an automated check exists.
- **"The reply language and the guide's language follow one rule"** — owned by `language.ts`'s `replyLanguage()`, the
  single function both the prompt-language choice and the error-message language choice call into, so the rule cannot
  drift between the two call sites.

## Testability
Unit-testable in isolation, with no AWS or model dependency: `retrieval.ts` (pure functions over `Part[]`, tested
against the real seeded content in `backend/test/retrieval.test.ts`), `quota.ts` (pure logic over an injected `Store`,
tested with an in-memory map including simulated parallelism in `backend/test/quota.test.ts`), `guard.ts` (pure string
checks, `backend/test/guard.test.ts` + `guard-links.test.ts`), `language.ts` (pure functions, `backend/test/language.test.ts`),
and `anthropicBody()` in `llm.ts` (pure request-shape construction, `backend/test/llm.test.ts`). Integration-level:
`backend/test/coach-route.test.ts` runs `ask()`/`status()` end to end against a fake in-memory DynamoDB
(`backend/test/helpers/fake-db.ts`) and a fake `fetch` standing in for the Anthropic API, so the limits, retries and
give-backs are checked in the code path that actually runs, not only in `quota.ts`'s own tests. Environment-level:
`scripts/coach-eval.mjs` is the only check that exercises the real model and the real cached prompt together, and is
the one layer that cannot be meaningfully unit-tested — a mocked model would not tell us whether the current prompt
still keeps Claude Haiku in scope. The gaps identified in the requirements' test-mapping table (reservation-adjacent
edge cases like the 6-turn/600-character caps, the "coach unavailable" path, and statistics-write failure) are all
unit-testable with the existing fake-db/fake-fetch harness; they are gaps in test coverage, not in testability.

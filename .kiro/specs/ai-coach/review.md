# Review: ai-coach retro-spec (#41)

## Scope checked
- `requirements.md`, `design.md`, `tasks.md` against epic #17 and issues #41-#44.
- Every test name and eval-case id cited in `requirements.md`'s mapping table, opened and matched verbatim against
  `backend/test/{coach-route,llm,retrieval,quota,guard,guard-links,language}.test.ts` and
  `scripts/coach-eval-cases.json`.
- The code the spec claims to describe: `backend/src/routes/coach.ts`, `backend/src/lib/{llm,retrieval,quota,guard,language}.ts`,
  `infra/lib/stack.ts` (route throttle), `docs/security.md`/`docs/operations.md` (cited figures).
- House style against `.kiro/specs/study-core/requirements.md`.
- `tasks.md`'s "Delivered"/"Remaining" lists against epic #17's own "Delivered so far" text and issues #42/#43/#44 (read live from GitHub).

## Result
Every cited test name and eval-case id exists exactly as named — all ~45 citations in the mapping table were checked
one by one and matched. Quota numbers (free 3 total, trial 10/day, premium 50/day, 500 fallback cap), the route
throttle (5 req/s, burst 10 in `infra/lib/stack.ts`), the 36-case eval breakdown (12/5/2/7/3/5/2), the prompt sections,
the guard checks, and the language rule all match the code. The previously flagged MAX_INPUT*2 vs. 1500 inconsistency
(issue #41 comment) is fixed: `design.md`'s Request flow step 2 and the Validation rules table now correctly describe
two separate truncations (1500 while building history/context, then `MAX_INPUT * 2` = 1200 right before the model
call), matching `coach.ts`. `tasks.md`'s Delivered list matches epic #17's "Delivered so far" text item for item, and
its Remaining section matches the live bodies of #42, #43 and #44.

Two accuracy problems remain in `design.md`, where it describes code behaviour that isn't what the code does.

## Blockers

### 1. Design.md overstates the languages `retrieval.ts`'s stopword list covers
**Where:** `.kiro/specs/ai-coach/design.md`, "Retrieval" section, first paragraph: *"`buildIndex` tokenizes each
lesson's text and title (stopword- and language-aware: shared English/French/Spanish/Portuguese/Italian 'chat about
the chat' words like 'explain', 'mean', 'pourquoi' are stripped so they don't dilute scoring)"*.

**Evidence:** `backend/src/lib/retrieval.ts` lines 9-16. The `STOP` set is built from English words, French words, and
English/French chat-words ("explain… mean…", "expliquer… signifie…"). It contains no Spanish, Portuguese or Italian
word anywhere (checked with a grep for `qué|cuál|dónde|está|não|perch|cosa|significa|explicar` — zero matches).
Spanish/Portuguese/Italian markers exist only in `backend/src/lib/language.ts`'s `OTHER` set, which is a different
module used to detect that a question is written in "another language", not to strip stopwords before TF-IDF scoring.

**Consequence:** A reader of the retro-spec — the only record of this behaviour now that it's "shipped from chat
instructions" — would believe a Spanish, Portuguese or Italian learner's chat-filler words ("explica", "qué
significa", "perché") are already excluded from retrieval scoring the same way English/French ones are. They are not:
those words are tokenized and scored like any content word, diluting the TF-IDF match for non-English/French
"other"-language questions (the same questions `needsWholeGuide` already has to fall back for) in a way the design
doc denies.

**Correction:** Rewrite the sentence to say the stopword list covers English and French only (list what it actually
strips: generic stopwords, French forms, and English/French chat-words such as "explain"/"mean" and
"expliquer"/"signifie"). Remove the Spanish/Portuguese/Italian claim, or if that's intended future work, state it as
a known gap rather than present-tense shipped behaviour.

### 2. Error-handling table claims a log line that `llm.ts` never writes
**Where:** `.kiro/specs/ai-coach/design.md`, "Error handling" table, row "No model provider configured": *"Logged? …
Yes, from inside `llm.ts` when a call is attempted anyway"*.

**Evidence:** `backend/src/lib/llm.ts`, `chat()`. The Anthropic-error branch logs
(`console.error("anthropic", ANTHROPIC_MODEL, r.status, ...)`), and the Bedrock-error branch logs
(`console.error("bedrock", BEDROCK_MODEL, e)`), but the final line reached only when neither provider is configured —
`throw new LlmUnavailable("not configured");` — has no `console.error` (or any other log call) anywhere before it.

**Consequence:** `docs/operations.md`'s runbook ("Coach log lines to search for in `ApiLogs`") and this design doc
both tell an operator diagnosing a hidden/unavailable coach to expect a log line from `llm.ts` for this case. For the
"not configured" branch specifically, no such line exists, so following the doc to search CloudWatch for it will find
nothing, even though the table says it's logged.

**Correction:** Change that row's "Logged?" cell to "No" (or add the missing `console.error("coach: no model
provider configured")` to `llm.ts` and keep the row as is — either fixes the mismatch; the review doesn't require
which, since behaviour and docs just need to agree).

## Not blockers (checked, found correct)
- Retrieval fallback logic (`needsWholeGuide`, the primary/context scoring order, the k-1-plus-one selection) matches
  `retrieve()` and `search()` in `retrieval.ts`.
- Quota reservation order (user key before global key, release-on-global-failure) matches `quota.ts`.
- Guard's three checks (off-topic marker, canary fragments, non-canada.ca link stripping by real hostname) match
  `guard.ts`, including the `CANARY.slice(0, 5)` exclusion of the unused 6th canary string (the design doc's looser
  wording, "a fixed list of fragments … is checked", doesn't claim an exact count, so it isn't contradicted by that
  detail).
- Caching (`cache_control` only on `mode === "whole"` blocks) matches `llm.ts`/`coach.ts`.
- Route throttle 5 req/s burst 10 on `POST /coach` only (not the default 50/100) matches `infra/lib/stack.ts` lines
  395-399.
- `tasks.md` Delivered items 1-16 cover epic #17's "Delivered so far" sentence in full; Remaining items 17-20 match
  the live bodies of #42 (owner action, prod key), #43 (eval regression cases) and #44 (rating, needs-decision).
- House style (User story + `#### Acceptance criteria` + numbered `THE SYSTEM SHALL`/`WHEN … THE SYSTEM SHALL`
  acceptance criteria) matches the pattern already used in `study-core/requirements.md` Requirement 5.

## Verdict
CHANGES_REQUESTED — two findings above, both in `design.md`, both statements about code behaviour that don't match
the code they describe.

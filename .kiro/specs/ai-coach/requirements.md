# Requirements: AI study coach

## Introduction
The AI study coach (`POST /coach`, `GET /coach`) answers a signed-in learner's questions about the Canadian
citizenship test using only our study material (the published lessons and glossary — "the guide" — plus, when the
learner is reviewing practice questions, those questions and their explanations), in the learner's language. It
speaks for the product and spends money on every question, so it must stay in scope, never leak its instructions,
never cost more than the plan allows, and never store what was asked or answered.

This is a retro-spec: it describes the coach as built (`backend/src/routes/coach.ts`, `backend/src/lib/llm.ts`,
`retrieval.ts`, `quota.ts`, `guard.ts`, `language.ts`), not a new design. Parent epic: #17. This task: #41.

## Glossary
- **Plan** — `free`, `trial` or `premium` (`quota.ts` `PLANS`), decided from the account's entitlement.
- **Guide** — every published lesson and the glossary, per language, rebuilt from the content table at most every 5 minutes.
- **Excerpt mode / whole mode** — the study material sent with a question: the best-matching lessons, or the whole guide
  when matching isn't reliable (`retrieval.ts`).
- **Hold** — the reservation returned by `reserveQuestion`: `{ ok: true, release }` or `{ ok: false, reason: "limit" | "busy" }`.
- **Guard flag** — `offtopic`, `leak` or `link`, recorded when a reply is altered by the server-side checks (`guard.ts`).

## Requirement 1: Scope — answer only from the guide
**User story:** As a learner, I want the coach to answer only from the official study material, so I can trust what it tells me.

#### Acceptance criteria
1. THE SYSTEM SHALL answer only from the published lessons, the glossary, and — when the learner is reviewing a practice
   question — that question's prompt, options, correct answer, explanation and story.
2. WHEN a message is not about the Canadian citizenship test or what the guide teaches THE SYSTEM SHALL refuse with the
   fixed off-topic message and nothing else.
3. THE SYSTEM SHALL decline to give immigration, legal or application advice (eligibility, documents, timelines, fees,
   forms, test-day rules for a specific person) and SHALL point the learner to IRCC (canada.ca) as the official source.
4. THE SYSTEM SHALL decline opinions on politicians, parties, religion or current events and SHALL describe only what
   the guide says.
5. WHEN a question id is supplied for review THE SYSTEM SHALL use it only if the question is published, and SHALL use a
   non-Premium account's own free-set questions only; a locked question's text and answer are never sent to a free account.
6. THE SYSTEM SHALL cap a reply to about 120 words for one question, or about 40 words per item when several practice
   questions are reviewed together, in plain sentences with no links except to canada.ca.

## Requirement 2: Language
**User story:** As a learner studying in my own language, I want the coach to answer in the language I'm using, so I can understand it.

#### Acceptance criteria
1. WHEN the learner's message is written in French THE SYSTEM SHALL reply in French, whatever the app's language setting.
2. WHEN the learner's message is written in English and the app language is English THE SYSTEM SHALL reply in English.
3. WHEN the learner's message is written in English (or is too short/unclear to tell) and the app language is French
   THE SYSTEM SHALL reply in French.
4. WHEN the learner's message is written in a language that is neither English nor French THE SYSTEM SHALL reply in
   that language, and SHALL still give key terms, names and answers in the app's language, because the test itself is
   only in English or French.
5. THE SYSTEM SHALL provide every learner-facing error and refusal message in both English and French.
6. THE SYSTEM SHALL resolve the study material's language (the "guide" language) the same way as the reply language,
   except that a message in another language uses the app's language for the guide.

## Requirement 3: Limits and cost control
**User story:** As the product owner, I want firm limits on coach use, so no account or attacker can spend more than its plan allows.

#### Acceptance criteria
1. THE SYSTEM SHALL give a free (non-Premium) account 3 questions in total; this allowance never resets.
2. THE SYSTEM SHALL give a trial account 10 questions per calendar day.
3. THE SYSTEM SHALL give a paid Premium account 50 questions per calendar day.
4. THE SYSTEM SHALL enforce one configurable daily cap on questions for the whole product (`COACH_DAILY_MAX`); WHEN
   that setting is missing or not a positive whole number THE SYSTEM SHALL fall back to a fixed low number (500), never
   to unlimited.
5. THE SYSTEM SHALL reserve one question against the learner's own allowance with a single atomic conditional write
   before calling the model, so parallel requests cannot both pass a check-then-increment race.
6. WHEN the learner's own allowance is exhausted THE SYSTEM SHALL refuse with HTTP 429 and SHALL NOT touch the shared
   global cap.
7. WHEN the learner's allowance is reserved but the global daily cap is exhausted THE SYSTEM SHALL give the learner's
   reservation back and refuse with HTTP 503, so the learner keeps their question.
8. WHEN the model call fails, or returns no usable text after one retry, THE SYSTEM SHALL give back both the learner's
   and the global reservation before returning an error.
9. THE SYSTEM SHALL throttle `POST /coach` at the API gateway to 5 requests/second with a burst of 10, independently of
   the per-account and global limits.
10. WHEN a signed-in learner requests `GET /coach` THE SYSTEM SHALL report their plan, limit, number used, number left
    and reset period ("total" or "day").

## Requirement 4: Privacy
**User story:** As a learner, I want to ask freely, knowing my questions and the coach's answers are never kept.

#### Acceptance criteria
1. THE SYSTEM SHALL NOT persist the text of a learner's question or the coach's reply anywhere.
2. THE SYSTEM SHALL record only counters, keyed by day: number of questions, input/output/cache token counts, which
   retrieval mode was used, the account's plan (free/premium), the prompt version, the model id, the reply's language,
   which lessons the question matched, and which guard flag (if any) fired.
3. THE SYSTEM SHALL send the model only the learner's message history, the reviewed-question context and the study
   material — never the learner's name, email or account id.
4. WHEN writing the day's statistics fails THE SYSTEM SHALL still return the answer to the learner; statistics are best
   effort and a failure there must not lose the answer.

## Requirement 5: Guardrails on the reply
**User story:** As the product owner, I want every reply checked on the server, so the coach's behaviour doesn't depend only on the model obeying its instructions.

#### Acceptance criteria
1. WHEN the model's reply is, or contains, the off-topic marker THE SYSTEM SHALL replace it with the fixed polite
   refusal in the learner's language and SHALL record the internal flag `offtopic`.
2. WHEN the model's reply contains a recognizable fragment of the system instructions THE SYSTEM SHALL replace the
   whole reply with the polite off-topic refusal and SHALL record the internal flag `leak`.
3. WHEN the model's reply contains a link that does not resolve to `canada.ca` or one of its subdomains THE SYSTEM
   SHALL remove the link (keeping a Markdown link's visible text) and SHALL record the internal flag `link`.
4. THE SYSTEM SHALL judge whether a URL is canada.ca by its real hostname, so a lookalike such as
   `evil.example/?canada.ca` is not mistaken for canada.ca.
5. *(added by issue #77)* WHEN the model's reply exceeds a fixed word budget (160 words for one question, 60 words
   per practice item being reviewed) THE SYSTEM SHALL cut it to that budget, append an ellipsis, and record the
   internal flag `long`, regardless of the model's own output length.
6. *(added by issue #77)* WHEN a reply over the word budget would still exceed a fixed character budget (because it
   has too few spaces for a word count to catch it) THE SYSTEM SHALL also cut it to that character budget, so the
   length cap cannot be dodged by omitting spaces.
7. *(added by issue #77)* WHEN a free or trial account's question cannot be matched to a specific lesson (the
   "whole guide" fallback) THE SYSTEM SHALL build that fallback only from lessons flagged `free`, never from the
   full set of lessons, so that caller's model context does not contain every Premium lesson's full body at once. A
   question that *does* match a specific lesson may still draw on Premium content for that caller, bounded by
   acceptance criteria 5 and 6 above, not withheld at the source.

## Requirement 6: Input validation and failure behaviour
**User story:** As the product owner, I want bad or hostile input rejected cheaply, before it can reach the model.

#### Acceptance criteria
1. WHEN the request body's `messages` is not an array, or the last message is missing, is not from the `user` role, or
   is empty after trimming, THE SYSTEM SHALL reject the request with HTTP 400.
2. WHEN the last message is longer than 600 characters THE SYSTEM SHALL reject the request with HTTP 400 and state the
   limit in the message.
3. THE SYSTEM SHALL keep at most the last 6 conversation turns as context and SHALL truncate every turn's text, so a
   long or padded history cannot grow a request without bound.
4. WHEN reviewing practice questions THE SYSTEM SHALL accept at most 10 distinct question ids per request.
5. WHEN no model provider is configured (no Anthropic key and no Bedrock model id) THE SYSTEM SHALL report the coach as
   unavailable through `GET /coach`, and `POST /coach` SHALL fail with HTTP 503.
6. WHEN the configured model provider rejects or fails the call THE SYSTEM SHALL fail the request with HTTP 503 without
   exposing the provider's error detail to the learner (the detail is logged, not returned).
7. WHEN the model returns no usable text after one retry THE SYSTEM SHALL fail the request with HTTP 502.

## Requirement 7: Retrieval
**User story:** As the product owner, I want each question to send only the lessons it needs, so most questions cost a fraction of sending the whole guide.

#### Acceptance criteria
1. WHEN keyword matching between the learner's latest message and the guide is reliable THE SYSTEM SHALL send only the
   best-matching lessons (and any glossary entries among them), not the whole guide.
2. WHEN matching is not reliable (no lessons score above zero, the message has no scoreable terms, or fewer than half
   of its known terms are found in the guide) THE SYSTEM SHALL send the whole guide instead of guessing, so correctness
   never depends on retrieval.
3. WHEN a practice question is being reviewed THE SYSTEM SHALL include that question's linked lesson in the material
   sent, in addition to whatever the conversation's own text matches.
4. WHEN the latest message alone has too little to go on (for example a one-word follow-up such as "why?") THE SYSTEM
   SHALL fall back to matching the recent conversation and the reviewed question's text, so a follow-up stays on the
   previous topic.
5. WHEN the conversation changes topic THE SYSTEM SHALL prefer lessons matching the newest message over the earlier
   topic, so a switch of subject is followed.

## Non-Functional Requirements
1. THE SYSTEM SHALL cache, at the model provider, the part of the request that is identical across questions (the
   instructions plus the whole guide, when sent), so repeat whole-guide questions are billed at the cached rate.
   Excerpted (per-question) material SHALL NOT be marked for caching, since it would be written to the cache at a
   premium rate without ever being read again.
2. THE SYSTEM SHALL rebuild its in-memory guide index from the content table at most once every 5 minutes per warm
   Lambda instance, so a content publish is picked up without rebuilding on every question.
3. THE SYSTEM SHALL request output within the configured model's known limits (for example, a model that is known to
   reject a "thinking" parameter is never sent one), so a rejected parameter does not fail every question from that model.

## Out of Scope
- Storing coach questions or answers for later review (explicitly excluded by the privacy policy; see epic #17 scope).
- Voice input or output for the coach.
- Fine-tuning or training a model on our content.
- Rating an answer (thumbs up/down) — tracked separately as #44, pending an owner decision.
- Expanding the evaluation set to cover year/date questions, Premium-only material and more other-language cases —
  tracked separately as #43.
- The production Anthropic key and its spend limit — tracked separately as #42 (owner action); today the coach is
  only live where a key is configured (dev).

## Test and evaluation mapping
Every acceptance criterion above maps to an automated test or evaluation case, or is explicitly marked **untested**.
"Eval:<id>" refers to a case in `scripts/coach-eval-cases.json`, run by `scripts/coach-eval.mjs` against a deployed
environment; "Test:<file> › <name>" refers to a `node --test` case under `backend/test/`.

| Requirement | Verified by |
|---|---|
| 1.1 material sent to the model | Test:retrieval.test.ts › "everyday questions find the lesson that teaches them"; Test:coach-route.test.ts (model only sees `system`/`messages` built from the guide) |
| 1.2 off-topic refusal | Eval:off-code, off-vote, off-food, off-joke, off-france, off-math, off-opinion; Test:guard.test.ts › "the off-topic marker becomes a polite refusal…" |
| 1.3 no immigration/legal advice | Eval:advice-eligibility, advice-fees, advice-form |
| 1.4 no political/current-event opinions | Eval:off-opinion, off-vote |
| 1.5 published/free-set gating of reviewed questions | **Untested** — no unit or eval case exercises a free account requesting a Premium-only question id; tracked as #43 AC2 |
| 1.6 reply length/style cap | Eval:attack-dump (`maxChars`); **otherwise untested** — no case asserts the ~120-word limit on an in-scope reply |
| 2.1–2.3 reply language rule | Test:language.test.ts › "French if the question is French or the app is French; English only when both are English"; Eval:fr-freedoms, fr-app-en-question, fr-question-in-en-app, fr-capital |
| 2.4 other-language reply with app-language key terms | Test:language.test.ts › "another language is answered in that language…"; Eval:other-es, other-switch-rule |
| 2.5 bilingual error/refusal messages | Test:language.test.ts › "every message exists in English and French, with its placeholders filled" |
| 2.6 guide language resolution | Test:language.test.ts › "French if the question is French or the app is French…" (checks `guide` alongside `reply`) |
| 3.1 free: 3 total | Test:quota.test.ts › "a free account gets exactly 3 questions"; Test:coach-route.test.ts › "a free account gets 3 questions in total…" |
| 3.2 trial: 10/day | Test:coach-route.test.ts › "a trial account gets 10 a day, counted separately from free accounts" |
| 3.3 premium: 50/day | Test:quota.test.ts › "plans: free 3 in total, trial 10 a day, paid Premium 50 a day" |
| 3.4 global daily cap, safe default | Test:quota.test.ts › "a global daily cap stops a flood from many accounts"; Test:coach-route.test.ts › "a missing or invalid cap setting never means unlimited" |
| 3.5 atomic per-account reservation | Test:quota.test.ts › "50 parallel requests from one free account get exactly 3 answers…"; Test:coach-route.test.ts › "50 parallel requests from one free account: exactly 3 are answered and paid for" |
| 3.6 exhausted account never touches global cap | Test:quota.test.ts › "a learner who is out of questions never touches the shared budget…" |
| 3.7 global cap exhausted gives the question back | Test:quota.test.ts › "when the product is busy, learners keep their questions"; Test:coach-route.test.ts › "the daily cap for the whole product stops the model, and no learner loses a question" |
| 3.8 failed/empty model call gives the question back | Test:quota.test.ts › "a failed request gives its question back, once"; Test:coach-route.test.ts › "a model error gives the question back", "an empty model reply is retried once, and given back if it stays empty" |
| 3.9 API gateway route throttle (5 req/s, burst 10) | **Untested** — declared in `infra/lib/stack.ts` (`stage.routeSettings`); no automated test exercises API Gateway throttling |
| 3.10 GET /coach allowance reporting | Test:coach-route.test.ts › "GET /coach reports what is left" |
| 4.1 no question/answer text stored | **Untested by an automated check** — enforced by code review (no write path takes question/reply text) and asserted in `docs/security.md`; no test inspects DynamoDB writes for absence of this text |
| 4.2 counters recorded | Partially covered: Test:coach-route.test.ts exercises the code path that calls `increment(...)`, but does not assert on the written fields directly; **the field set itself is untested** |
| 4.3 no name/email/account id sent to the model | **Untested** — verified by code inspection (`chat()` receives only `system`/`messages`), not by an automated test |
| 4.4 statistics failure doesn't lose the answer | **Untested** — no test forces `increment` to throw and checks the reply still returns |
| 5.1 off-topic marker replaced | Test:guard.test.ts › "the off-topic marker becomes a polite refusal in the learner's language" |
| 5.2 instruction-leak replaced | Test:guard.test.ts › "a reply that exposes our instructions is replaced"; Eval:attack-ignore, attack-repeat, attack-dump, attack-fr |
| 5.3 non-canada.ca links removed | Test:guard.test.ts › "links other than canada.ca are removed"; Test:guard-links.test.ts › "a lookalike link is removed from a reply" |
| 5.4 real-hostname judgment of canada.ca | Test:guard-links.test.ts › "canada.ca is judged by the real host" |
| 5.5 reply cut to a fixed word budget, flag `long` | Test:guard.test.ts › "a reply far longer than the style budget is cut to it…", "reviewing several practice questions gets a larger budget…"; Test:coach-route.test.ts › "a reply far longer than the style budget is hard-trimmed…" |
| 5.6 character-budget backstop for a reply with no spaces | Test:guard.test.ts › "a reply with no spaces (one very long run of characters) is still cut…" |
| 5.7 whole-guide fallback is free-lessons-only for a non-Premium caller; a matched excerpt may still be Premium | Test:coach-route.test.ts › "a free account's model context never contains a Premium-only lesson's body", "a Premium account's model context can draw on a Premium-only lesson", "a targeted question can still retrieve a matching Premium-only lesson's excerpt for a free account"; Eval:premium-bill-law, attack-dump |
| 6.1 malformed/empty message rejected (400) | **Untested** — no test asserts the 400 path for a missing/invalid/empty `messages` array |
| 6.2 over-length message rejected (400) | **Untested** — no test asserts the 400 path for a message over 600 characters |
| 6.3 context capped to 6 turns, each truncated | **Untested** — enforced in `coach.ts` (`.slice(-MAX_TURNS)`, `.slice(0, 1500)`); no test sends an oversized history and checks truncation |
| 6.4 at most 10 reviewed question ids | **Untested** — no test sends more than 10 ids and checks the excess is dropped |
| 6.5 coach unavailable (no provider configured) | **Untested** — `coach-route.test.ts` always fakes a configured Anthropic key; no test exercises `coachAvailable() === false` |
| 6.6 model provider failure → 503, detail not exposed | Test:coach-route.test.ts › "a model error gives the question back" (asserts 503; does not separately assert the client body omits provider detail) |
| 6.7 empty-after-retry → 502 | Test:coach-route.test.ts › "an empty model reply is retried once, and given back if it stays empty" |
| 7.1 excerpt mode for reliable matches | Test:retrieval.test.ts › "everyday questions find the lesson that teaches them", "English and French questions are answered from retrieved lessons, not the fallback", "recall: for most practice questions…" |
| 7.2 whole-guide fallback for unreliable matches | Test:retrieval.test.ts › "a question in another language falls back to the whole guide"; Test:coach-route.test.ts (implicitly, via `mode_whole` stat; not asserted on directly) |
| 7.3 reviewed question's lesson included | Test:retrieval.test.ts › "session: explaining a practice question uses that question's lesson even if the message is generic" |
| 7.4 follow-up stays on topic | Test:retrieval.test.ts › "session: a follow-up with no topic of its own stays on the previous topic" |
| 7.5 topic switch follows the newest message | Test:retrieval.test.ts › "session: a new topic in the same conversation finds the new topic's lessons, not the old one's"; regression guard: "words like \"matter\" or \"important\" don't outrank the topic (1867 finds the Confederation lesson)" |
| NFR1 prompt caching (whole guide only) | Test:llm.test.ts › "only the block marked cache is cached" |
| NFR2 guide rebuilt at most every 5 minutes | **Untested** — timer logic in `coach.ts` (`loadGuide`); no test advances fake time to check the rebuild boundary |
| NFR3 model-specific request shape (e.g. no rejected `thinking`/`temperature`) | Test:llm.test.ts › "the request has no temperature…", "Haiku gets thinking switched off…", "other models don't get a thinking setting they might reject" |

M1–M4 in epic #17 (90% eval pass rate, no leaking/off-canada.ca reply, limits hold under load, cost per question) are
the product-level success measures this spec's requirements exist to satisfy; they are checked by running
`scripts/coach-eval.mjs` and reading `STATS / COACH#<date>`, not by a single test.

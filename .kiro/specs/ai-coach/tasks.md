# Implementation plan: AI study coach

This is a retro-spec (#41): the tasks below record what is already built against the requirements and design in this
folder, and list what remains. "Delivered so far" matches epic #17's own list; remaining work matches the open
stories #42, #43 and #44 under that epic — this spec does not add new scope beyond them.

## Delivered

- [x] 1. Model access: Anthropic API by `fetch`, Amazon Bedrock fallback, no model configured → coach hidden
  - `backend/src/lib/llm.ts`
  - _Requirements: 6.5, 6.6; NFR3_
- [x] 2. Lesson/glossary retrieval (TF‑IDF) with whole-guide fallback when matching isn't reliable
  - `backend/src/lib/retrieval.ts`
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
- [x] 3. Prompt v2: SCOPE, SAFETY AND SECRECY, STYLE sections; off-topic marker; immigration/legal-advice and
      political-opinion refusal rules
  - `backend/src/routes/coach.ts`
  - _Requirements: 1.1–1.6_
- [x] 4. Server-side reply checks: off-topic marker, instruction-leak canaries, non-canada.ca link stripping by real
      hostname, a fixed word/character length budget (issue #77), and a free-lessons-only whole-guide fallback for
      non-Premium callers (issue #77)
  - `backend/src/lib/guard.ts`, `backend/src/routes/coach.ts`
  - _Requirements: 5.1–5.7_
- [x] 5. Language rule: French-or-French-app replies French, other language keeps its own language with app-language
      key terms, bilingual error/refusal strings
  - `backend/src/lib/language.ts`
  - _Requirements: 2.1–2.6_
- [x] 6. Quotas: free 3 total, trial 10/day, Premium 50/day, one atomic per-account reservation
  - `backend/src/lib/quota.ts`
  - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6_
- [x] 7. Global daily cap with a safe fallback default, released back to the learner when the cap (not their own
      allowance) is what's exhausted
  - `backend/src/lib/quota.ts`, `backend/src/routes/coach.ts`
  - _Requirements: 3.4, 3.7_
- [x] 8. Route throttle (5 req/s, burst 10) on `POST /coach`; `CoachCapReached` CloudWatch alarm on the
      `COACH_CAP_REACHED` log line
  - `infra/lib/stack.ts`
  - _Requirements: 3.9_
- [x] 9. `GET /coach` allowance reporting (plan, limit, used, left, reset period)
  - `backend/src/routes/coach.ts`
  - _Requirements: 3.10_
- [x] 10. Privacy: no question/answer text stored; counters only (tokens, mode, plan, prompt version, model, reply
      language, lesson ids, guard flags), written best-effort after the reply is already decided
  - `backend/src/routes/coach.ts`
  - _Requirements: 4.1, 4.2, 4.3, 4.4_
- [x] 11. Input limits: 600 characters per message, 6 turns of context, 10 reviewed questions per request
  - `backend/src/routes/coach.ts`
  - _Requirements: 6.1–6.4_
- [x] 12. Fix: empty model replies (Haiku 5.5 spending its token budget on hidden reasoning) — `thinking: disabled` for
      models known to accept it, one retry on an empty reply before failing
  - `backend/src/lib/llm.ts`, `backend/src/routes/coach.ts`
  - _Requirements: 6.7; NFR3_
- [x] 13. Fix: year/date questions ("1867", "1982") losing to filler words like "matter"/"important" in retrieval
      scoring
  - `backend/src/lib/retrieval.ts` (stopword list)
  - _Requirements: 7.5_
- [x] 14. Provider-side prompt caching on the whole-guide system block only (not on per-question excerpts)
  - `backend/src/lib/llm.ts`, `backend/src/routes/coach.ts`
  - _Requirements: NFR1_
- [x] 15. Evaluation harness: 36 fixed cases across in-scope, French, other-language, off-topic, immigration-advice,
      prompt-attack and multi-turn session groups; 100% on the last recorded runs
  - `scripts/coach-eval.mjs`, `scripts/coach-eval-cases.json`
  - _Requirements: supports epic #17 M1, M2_
- [x] 16. Write this spec from the shipped code and tests (requirements, design, test mapping)
  - `.kiro/specs/ai-coach/`
  - _Task #41_

## Remaining

- [ ] 17. Add the production Anthropic key and a monthly spend limit; confirm `GET /coach` reports `available: true`
      and one question is answered in prod
  - Owner action; blocks the coach being live anywhere but dev
  - _Issue #42 (`owner-action`, `verify: owner`); Requirement 6.5 in production_
- [ ] 18. Extend the evaluation set with year/date cases (1867, 1982, 1759), a free-account-asks-for-Premium-content
      case, and additional other-language cases (beyond the current Spanish/Ukrainian spot checks); add a unit
      regression test that fails the 1867 case if the filler-word fix (task 13) is reverted
  - `scripts/coach-eval-cases.json`, a new `backend/test/` regression test
  - _Issue #43; closes the "untested" gaps on Requirements 1.5 and 7.5's regression guard_
- [ ] 19. Decide (owner) whether to build thumbs-up/down rating by prompt version, model and lesson, storing only
      counters; if approved, add the route, the atomic counter, and the app UI
  - Needs an owner decision (`needs-decision`) before design; out of scope for this spec until decided
  - _Issue #44_
- [ ] 20. Close the test-coverage gaps the requirements' mapping table lists as "untested" (400 validation paths,
      context-truncation limits, the "coach unavailable" path, statistics-write failure, the API Gateway route
      throttle, and the "no name/email/account id sent to the model" invariant) — not required by any open story, but
      needed before claiming the requirement, not just the code, is verified
  - `backend/test/coach-route.test.ts` and new tests
  - _Backlog: raise as a follow-up task under #17 if the owner wants this closed before sign-off_

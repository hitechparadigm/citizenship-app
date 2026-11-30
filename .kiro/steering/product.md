---
inclusion: always
---

# Product: True North Pass

## Purpose
Help people applying for Canadian citizenship pass the citizenship test, studying in English or French, on any device.
The only official source is *Discover Canada* (IRCC). The app is independent and must say so.

## Users
- Permanent residents preparing for the test, often newcomers studying in their second language.
- Many arrive from community channels (Facebook groups, Telegram, settlement agencies, LINC/ESL classes).
- Phones first: most visitors are on a phone browser; desktop second; iOS/Android apps later.

## The real test (drives the exam simulator)
20 questions, 45 minutes, 15 correct to pass (`TEST` in `app/src/config.ts`). Multiple choice or true/false.

## Free vs Premium
| | Free (no account) | Premium (one-time, 12 months, CAD $14.99 base) |
|---|---|---|
| Practice tests | 3 fixed tests of 20 questions | All 660 questions, unlimited exam simulator |
| Lessons | The whole Rights and Responsibilities chapter + the first lesson of every chapter (Admin "free" flag); a preview of the rest | All 18 lessons, with audio |
| Mistakes | Retry up to `freeMistakes` (default 5) after each test | Every mistake, across all tests |
| Progress | Not saved (best free-test scores kept on the device) | Saved and synced, readiness score, daily plan |
| Extras | Question of the day, Who's who, "Your province" practice set, glossary sample, fun quiz | Flashcards, smart test, stories, AI study coach |

- Premium lasts 365 days; buying again within 30 days of the end adds 12 months to the end date.
- Up to 3 devices at once (devices unused for 30 days drop off).
- 7-day free trial for new accounts (configurable, one per account and per email).
- Discount codes and sales are set in Admin → Pricing; a "launch offer" code can be shown on the fun-quiz result and
  the home-page banner.

## Growth loop
The **"How Canadian are you?"** fun quiz (10 questions: 5 from the guide, 5 fun facts from a bank of 120+) produces a
shareable rank card. Shared links carry `?src=<network>-share`; every channel is counted in Admin → Channels.

## Positioning (keep it true)
- Made in Canada; data stored in Canada (Montreal); no ads, no trackers, no cookie banner; bilingual from day one.
- Never claim "#1", pass rates or user counts that aren't measured. Never imply government affiliation.

## Tone
Plain, warm, direct. Sentence case. Short sentences — many readers are studying in a second language.
French is written for Canadian readers (Canadian vocabulary and typography).
